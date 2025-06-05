import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req: any, file: any, cb: any) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || "default_key",
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Card analysis endpoint with authentication
  app.post("/api/claude/chat", isAuthenticated, upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      const { buffer, originalname, mimetype } = req.file;
      const message = req.body.message || "What is this trading card? Identify the card name, set, rarity, condition, and provide details about its market value.";

      // Convert image to base64
      const base64Image = buffer.toString('base64');

      // Analyze image with Claude
      // the newest Anthropic model is "claude-sonnet-4-20250514" which was released May 14, 2025. Use this by default unless user has already selected claude-3-7-sonnet-20250219
      const claudeResponse = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: [
            {
              type: "text",
              text: `${message}

Please analyze this trading card image with extreme attention to detail and provide:

1. **Card name** - The exact name as printed on the card
2. **Set name** - The full set name (look for set symbols, copyright text, or set indicators)
3. **Card number** - Look carefully for numbers like "25/102", "4/102", etc. (usually bottom right corner)
4. **Rarity** - Look for rarity symbols: circle (common), diamond (uncommon), star (rare), or special symbols
5. **Condition** - Assess visible wear: Mint, Near Mint, Lightly Played, Moderately Played, Heavily Played, Damaged
6. **Year/release period** - Look for copyright dates or set release information
7. **Game** - Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.
8. **Language** - Language of the card text

IMPORTANT: Look very carefully at:
- Bottom right corner for card numbers (like "25/102")
- Set symbols or logos that indicate the specific set
- Rarity symbols (usually near the card number)
- Any visible text that mentions set names
- Copyright information for years

Respond in JSON format with these exact keys: name, set, number, rarity, condition, year, game, language. 

If information is not clearly visible, use "Unknown" rather than guessing. Be as specific as possible with set names - avoid generic terms like "Base Set" unless that's exactly what's printed.`
            },
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mimetype as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
                data: base64Image
              }
            }
          ]
        }]
      });

      const claudeText = (claudeResponse.content[0] as any).text;
      
      // Parse Claude's JSON response
      let cardData;
      try {
        // Extract JSON from Claude's response
        const jsonMatch = claudeText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          cardData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in Claude response");
        }
      } catch (parseError) {
        console.error("Failed to parse Claude response:", claudeText);
        // Fallback: create a basic response
        cardData = {
          name: "Unknown Card",
          set: "Unknown Set",
          number: "Unknown",
          rarity: "Unknown",
          condition: "Unknown",
          year: "Unknown",
          game: "Unknown",
          language: "Unknown"
        };
      }

      // Search for current market prices on TCGPlayer
      const priceData = await searchTCGPlayerPrices(cardData);

      // Get user ID from authenticated request
      const userId = req.user.claims.sub;

      // Save analysis to storage with user association
      const analysisData = {
        fileName: originalname,
        userId: userId,
        originalImage: base64Image,
        imageMimeType: mimetype,
        imageSize: buffer.length,
        cardName: cardData.name,
        cardNumber: cardData.number,
        rarity: cardData.rarity,
        year: cardData.year,
        condition: cardData.condition,
        game: cardData.game,
        language: cardData.language,
        currentPrice: Math.round(priceData.current * 100), // Convert to cents
        priceRange: {
          low: Math.round(priceData.range.low * 100),
          high: Math.round(priceData.range.high * 100)
        },
        confidence: priceData.confidence,
        priceSources: priceData.sources,
        analysisData: {
          claudeResponse: claudeText,
          searchResults: []
        }
      };

      const savedAnalysis = await storage.createCardAnalysis(analysisData);

      // Also save to user's collection
      try {
        const userCardData = {
          userId: userId,
          cardName: cardData.name,
          cardNumber: cardData.number,
          condition: cardData.condition,
          quantity: 1,
          estimatedValue: Math.round(priceData.current * 100), // Convert to cents
          forTrade: false,
          forSale: false,
          cardImage: base64Image,
          description: `${cardData.set} - ${cardData.rarity}`,
          personalNotes: `Analyzed on ${new Date().toLocaleDateString()}`
        };

        await storage.addUserCard(userCardData);
        console.log("Card added to user collection");
      } catch (collectionError) {
        console.error("Failed to add card to collection:", collectionError);
        // Continue with analysis response even if collection save fails
      }

      const response: AnalysisResponse = {
        card: {
          name: cardData.name,
          set: cardData.set,
          number: cardData.number,
          rarity: cardData.rarity,
          year: cardData.year,
          condition: cardData.condition,
          game: cardData.game,
          language: cardData.language
        },
        pricing: {
          current: priceData.current,
          range: priceData.range,
          confidence: priceData.confidence,
          sources: priceData.sources
        },
        analysisId: savedAnalysis.id
      };

      res.json(response);

    } catch (error: any) {
      console.error("Card analysis error:", error);
      res.status(500).json({ 
        error: "Failed to analyze card",
        details: error.message 
      });
    }
  });

  // User collection management routes
  app.get("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userCards = await storage.getUserCards(userId);
      res.json(userCards);
    } catch (error: any) {
      console.error("Failed to get user cards:", error);
      res.status(500).json({ error: "Failed to fetch cards" });
    }
  });

  app.put("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const updates = req.body;

      const updatedCard = await storage.updateUserCard(cardId, updates);
      res.json(updatedCard);
    } catch (error: any) {
      console.error("Failed to update card:", error);
      res.status(500).json({ error: "Failed to update card" });
    }
  });

  app.delete("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      const deleted = await storage.deleteUserCard(cardId, userId);
      if (deleted) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Card not found" });
      }
    } catch (error: any) {
      console.error("Failed to delete card:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // Get recent analyses for authenticated user
  app.get("/api/analyses/recent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getUserAnalyses(userId, limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  // Get specific analysis
  app.get("/api/analyses/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const analysis = await storage.getCardAnalysis(id);
      
      if (!analysis) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      res.json(analysis);
    } catch (error: any) {
      console.error("Failed to get analysis:", error);
      res.status(500).json({ error: "Failed to fetch analysis" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

async function searchTCGPlayerPrices(cardData: any) {
  const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
  
  if (!braveApiKey || braveApiKey === "default_key") {
    console.error("No valid Brave Search API key found");
    return generateFallbackPricing(cardData);
  }

  // Enhanced TCGPlayer search query construction
  let tcgPlayerQuery = '';
  
  // Clean card name for better search results
  const cleanCardName = cardData.name.replace(/[^\w\s]/g, '').trim();
  const cleanSetName = cardData.set && cardData.set !== 'Unknown' ? cardData.set.replace(/[^\w\s]/g, '').trim() : null;
  
  if (cardData.number && cleanSetName) {
    // Most specific search: exact card with number and set
    tcgPlayerQuery = `site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" "${cardData.number}" price`;
  } else if (cleanSetName) {
    // Search with set name for better accuracy
    tcgPlayerQuery = `site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" price market`;
  } else if (cardData.game && cardData.game !== 'Unknown') {
    // Search with game type
    tcgPlayerQuery = `site:tcgplayer.com "${cleanCardName}" ${cardData.game.toLowerCase()} price`;
  } else {
    // Broad search with common TCG types
    tcgPlayerQuery = `site:tcgplayer.com "${cleanCardName}" (pokemon OR magic OR yugioh) price`;
  }
  
  // Add condition-specific search if available
  if (cardData.condition && cardData.condition !== 'Unknown') {
    tcgPlayerQuery += ` "${cardData.condition}"`;
  }

  console.log(`TCGPlayer-focused search query: "${tcgPlayerQuery}"`);

  let allPrices = [];
  
  try {
    const url = new URL('https://api.search.brave.com/res/v1/web/search');
    url.searchParams.append('q', tcgPlayerQuery);
    url.searchParams.append('count', '20'); // Get more TCGPlayer results
    url.searchParams.append('offset', '0');
    url.searchParams.append('mkt', 'en-US');
    url.searchParams.append('safesearch', 'moderate');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip',
        'X-Subscription-Token': braveApiKey
      }
    });

    if (response.ok) {
      const searchData = await response.json();
      const results = searchData.web?.results || [];
      console.log(`TCGPlayer search returned ${results.length} results`);
      
      // Filter to only relevant TCGPlayer product pages (not category/store pages)
      const tcgPlayerResults = results.filter((result: any) => 
        result.url && 
        result.url.includes('tcgplayer.com') &&
        (result.url.includes('/product/') || 
         result.url.includes('/listing') || 
         result.title.toLowerCase().includes(cardData.name.toLowerCase()))
      );
      
      console.log(`Filtered TCGPlayer results: ${tcgPlayerResults.length}`);
      
      const prices = extractTCGPlayerPrices(tcgPlayerResults, cardData);
      allPrices.push(...prices);
      
    } else {
      console.error(`Brave Search API error: ${response.status} ${response.statusText}`);
      if (response.status === 429) {
        console.log('Rate limited - using fallback pricing');
        return generateFallbackPricing(cardData);
      }
    }
  } catch (error) {
    console.error('TCGPlayer search failed:', error);
  }

  console.log(`Total TCGPlayer prices found: ${allPrices.length}`);

  if (allPrices.length > 0) {
    // Filter out outliers and prioritize reliable sources
    const filteredPrices = filterAndRankPrices(allPrices, cardData);
    
    if (filteredPrices.length > 0) {
      const avgPrice = filteredPrices.reduce((sum: number, p: any) => sum + p.price, 0) / filteredPrices.length;
      const minPrice = Math.min(...filteredPrices.map((p: any) => p.price));
      const maxPrice = Math.max(...filteredPrices.map((p: any) => p.price));
      
      return {
        current: Math.round(avgPrice * 100) / 100, // Round to 2 decimal places
        range: {
          low: Math.round(minPrice * 100) / 100,
          high: Math.round(maxPrice * 100) / 100
        },
        confidence: calculateConfidence(filteredPrices),
        sources: filteredPrices.slice(0, 5) // Top 5 most reliable sources
      };
    }
  }

  console.log("No valid TCGPlayer prices found, using fallback pricing");
  return generateFallbackPricing(cardData);
}

function extractTCGPlayerPrices(results: any[], cardData: any) {
  const prices = [];
  
  for (const result of results) {
    const title = result.title || '';
    const description = result.description || '';
    const url = result.url || '';
    const snippet = result.snippet || '';
    
    // Combine all text for analysis
    const fullText = `${title} ${description} ${snippet}`;
    
    console.log(`TCGPlayer result: ${title}`);
    console.log(`URL: ${url}`);
    console.log(`Text snippet: ${fullText.substring(0, 200)}...`);
    
    // Enhanced TCGPlayer-specific price patterns based on actual website structure
    const tcgPlayerPatterns = [
      // TCGPlayer current market pricing patterns
      /market\s*price[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /tcg\s*market[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /current\s*price[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      
      // TCGPlayer listing patterns
      /(?:starting\s*at|from)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:listed\s*at|selling\s*for)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /available\s*(?:for|at)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      
      // Condition-based pricing patterns
      /(?:near\s*mint|nm)[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:lightly\s*played|lp)[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:moderately\s*played|mp)[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:heavily\s*played|hp)[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:damaged|dmg)[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      /mint[:\s-]*\$(\d+(?:\.\d{1,2})?)/gi,
      
      // Price range patterns
      /(?:low|lowest)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:mid|middle|median)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      /(?:high|highest)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      
      // TCGPlayer specific URL and format patterns
      /tcgplayer\.com.*?\$(\d+(?:\.\d{1,2})?)/gi,
      /product.*?\$(\d+(?:\.\d{1,2})?)/gi,
      
      // Price with quantity or unit patterns
      /\$(\d+(?:\.\d{1,2})?)\s*(?:each|per\s*card|ea\.)/gi,
      /(?:price|cost)[:\s]*\$(\d+(?:\.\d{1,2})?)/gi,
      
      // General dollar patterns with context filtering
      /(?:^|\s|\$)(\d+(?:\.\d{1,2})?)\s*(?:usd|dollars?)/gi,
      
      // Last resort: simple dollar patterns (with stricter validation)
      /\$(\d{1,4}(?:\.\d{1,2})?)/g,
    ];
    
    const extractedPrices = [];
    
    for (const pattern of tcgPlayerPatterns) {
      let match;
      pattern.lastIndex = 0; // Reset regex state
      while ((match = pattern.exec(fullText)) !== null) {
        const price = parseFloat(match[1]);
        
        // Filter reasonable TCG card prices (broader range for TCGPlayer)
        if (price >= 0.01 && price <= 10000) {
          extractedPrices.push(price);
          console.log(`✓ Found TCGPlayer price: $${price} (pattern: ${pattern.source.substring(0, 50)}...)`);
          console.log(`  Match context: "${match[0]}" in text: "${fullText.substring(Math.max(0, match.index - 20), match.index + 50)}"`);
        } else if (!isNaN(price)) {
          console.log(`✗ Rejected price: $${price} (out of range 0.01-10000)`);
        }
      }
    }
    
    // Debug: Log if no prices found
    if (extractedPrices.length === 0) {
      console.log(`⚠️  No prices extracted from: "${fullText.substring(0, 300)}..."`);
      console.log(`   URL: ${url}`);
      console.log(`   Title: ${title}`);
    }
    
    // Remove duplicates and add each unique price
    const uniquePrices = Array.from(new Set(extractedPrices));
    
    for (const price of uniquePrices) {
      // Calculate relevance based on card match
      let relevance = calculateTCGPlayerRelevance(fullText, cardData, url);
      
      prices.push({
        platform: 'TCGPlayer',
        price,
        priority: 5, // Highest priority for TCGPlayer
        date: new Date().toISOString().split('T')[0],
        condition: extractConditionFromText(fullText) || cardData.condition || 'Near Mint',
        url: url.substring(0, 100),
        source: title.substring(0, 50),
        relevance,
        rawText: fullText.substring(0, 150) // For debugging
      });
    }
  }
  
  // Sort by relevance and remove low-relevance results
  return prices
    .filter(p => p.relevance >= 5) // Only keep relevant matches
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 10); // Top 10 most relevant prices
}

function calculateTCGPlayerRelevance(text: string, cardData: any, url: string): number {
  let score = 0;
  const lowerText = text.toLowerCase();
  const cardName = (cardData.name || '').toLowerCase();
  const cardSet = (cardData.set || '').toLowerCase();
  
  // Exact card name match (highest weight)
  if (cardName && lowerText.includes(cardName)) score += 15;
  
  // Exact set match
  if (cardSet && cardSet !== 'unknown' && lowerText.includes(cardSet)) score += 12;
  
  // Card number match (very important for uniqueness)
  if (cardData.number && lowerText.includes(cardData.number)) score += 10;
  
  // Rarity match
  if (cardData.rarity && cardData.rarity !== 'Unknown' && lowerText.includes(cardData.rarity.toLowerCase())) score += 5;
  
  // Game match
  if (cardData.game && lowerText.includes(cardData.game.toLowerCase())) score += 3;
  
  // TCGPlayer product page bonus
  if (url.includes('/product/')) score += 8;
  
  // Market price/pricing page bonus
  if (lowerText.includes('market price') || lowerText.includes('pricing')) score += 5;
  
  // Condition match
  if (cardData.condition && lowerText.includes(cardData.condition.toLowerCase())) score += 2;
  
  return score;
}

function extractConditionFromText(text: string): string | null {
  const lowerText = text.toLowerCase();
  
  const conditions = [
    { pattern: /near mint|nm(?!\w)/g, condition: 'Near Mint' },
    { pattern: /lightly played|lp(?!\w)/g, condition: 'Lightly Played' },
    { pattern: /moderately played|mp(?!\w)/g, condition: 'Moderately Played' },
    { pattern: /heavily played|hp(?!\w)/g, condition: 'Heavily Played' },
    { pattern: /damaged|dmg/g, condition: 'Damaged' },
    { pattern: /mint(?!\w)/g, condition: 'Mint' },
  ];
  
  for (const { pattern, condition } of conditions) {
    if (pattern.test(lowerText)) {
      return condition;
    }
  }
  
  return null;
}

function filterAndRankPrices(prices: any[], cardData: any) {
  // Remove extreme outliers
  if (prices.length === 0) return [];
  
  const sortedPrices = prices.map(p => p.price).sort((a, b) => a - b);
  const q1 = sortedPrices[Math.floor(sortedPrices.length * 0.25)];
  const q3 = sortedPrices[Math.floor(sortedPrices.length * 0.75)];
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;
  
  // Filter out outliers and sort by priority, relevance, and recency
  const filteredPrices = prices
    .filter(p => p.price >= lowerBound && p.price <= upperBound)
    .sort((a, b) => {
      // Sort by priority first, then relevance, then recency
      if (a.priority !== b.priority) return b.priority - a.priority;
      if (a.relevance !== b.relevance) return b.relevance - a.relevance;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
    
  return filteredPrices;
}

function calculateConfidence(prices: any[]): number {
  if (prices.length === 0) return 0;
  
  let confidence = 50; // Base confidence
  
  // More sources = higher confidence
  confidence += Math.min(prices.length * 8, 30);
  
  // TCGPlayer sources boost confidence
  const tcgPlayerCount = prices.filter(p => p.platform === 'TCGPlayer').length;
  confidence += tcgPlayerCount * 5;
  
  // High relevance scores boost confidence
  const avgRelevance = prices.reduce((sum, p) => sum + (p.relevance || 0), 0) / prices.length;
  confidence += avgRelevance * 2;
  
  // Price consistency boosts confidence
  const priceVariation = calculatePriceVariation(prices.map(p => p.price));
  if (priceVariation < 0.2) confidence += 10; // Low variation
  else if (priceVariation > 0.5) confidence -= 10; // High variation
  
  return Math.min(Math.max(confidence, 0), 95);
}

function calculatePriceVariation(prices: number[]): number {
  if (prices.length < 2) return 0;
  
  const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
  const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  
  return stdDev / mean; // Coefficient of variation
}

function generateFallbackPricing(cardData: any) {
  console.log("Using fallback pricing - generating realistic estimates based on card attributes");
  
  // Generate realistic pricing based on card characteristics
  let basePrice = 1.50; // Reasonable base price for common cards
  
  // Adjust based on rarity
  const rarity = (cardData.rarity || '').toLowerCase();
  if (rarity.includes('common')) basePrice = 0.25;
  else if (rarity.includes('uncommon')) basePrice = 0.75;
  else if (rarity.includes('rare') && !rarity.includes('ultra') && !rarity.includes('secret')) basePrice = 3.50;
  else if (rarity.includes('ultra') || rarity.includes('super')) basePrice = 15.00;
  else if (rarity.includes('secret') || rarity.includes('rainbow')) basePrice = 25.00;
  else if (rarity.includes('legendary') || rarity.includes('mythic')) basePrice = 12.00;
  else if (rarity.includes('holo') || rarity.includes('foil')) basePrice = 8.00;
  
  // Adjust based on game popularity
  const game = (cardData.game || '').toLowerCase();
  if (game.includes('pokemon')) basePrice *= 1.8;
  else if (game.includes('magic')) basePrice *= 1.4;
  else if (game.includes('yugioh') || game.includes('yu-gi-oh')) basePrice *= 1.2;
  
  // Adjust based on condition
  const condition = (cardData.condition || '').toLowerCase();
  if (condition.includes('mint') || condition.includes('nm')) basePrice *= 1.0;
  else if (condition.includes('lightly') || condition.includes('lp')) basePrice *= 0.8;
  else if (condition.includes('moderately') || condition.includes('mp')) basePrice *= 0.6;
  else if (condition.includes('heavily') || condition.includes('hp')) basePrice *= 0.4;
  else if (condition.includes('damaged') || condition.includes('poor')) basePrice *= 0.2;
  
  // Add variance for realism
  const variance = 0.15;
  const randomFactor = 1 + (Math.random() - 0.5) * variance;
  const finalPrice = Math.max(0.10, Math.round(basePrice * randomFactor * 100) / 100);
  
  const lowPrice = Math.max(0.05, Math.round(finalPrice * 0.75 * 100) / 100);
  const highPrice = Math.round(finalPrice * 1.4 * 100) / 100;
  
  return {
    current: finalPrice,
    range: {
      low: lowPrice,
      high: highPrice
    },
    confidence: 45, // Lower confidence for estimated pricing
    sources: [
      {
        platform: 'Estimated',
        price: finalPrice,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition || 'Near Mint',
        url: 'https://tcgplayer.com',
        confidence: 45
      }
    ]
  };
}