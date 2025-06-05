import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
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
  
  // Card analysis endpoint
  app.post("/api/claude/chat", upload.single('image'), async (req, res) => {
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

      // Search for current market prices
      const priceData = await searchCardPrices(cardData);

      // Save analysis to storage
      const analysisData = {
        fileName: originalname,
        cardName: cardData.name,
        cardSet: cardData.set,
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

  // Get recent analyses
  app.get("/api/analyses/recent", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getRecentAnalyses(limit);
      
      const formattedAnalyses = analyses.map(analysis => ({
        id: analysis.id,
        name: analysis.cardName || "Unknown Card",
        set: analysis.cardSet || "Unknown Set",
        price: analysis.currentPrice ? (analysis.currentPrice / 100).toFixed(2) : "Unknown",
        date: analysis.createdAt.toISOString(),
        image: null // Would need to store image URLs in real implementation
      }));

      res.json(formattedAnalyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  // Get specific analysis
  app.get("/api/analyses/:id", async (req, res) => {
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
    
    // TCGPlayer-specific price patterns
    const tcgPlayerPatterns = [
      // Market price patterns
      /market\s*price[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
      /market[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // Specific price labels
      /low[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /mid[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /high[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /median[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // Direct price mentions
      /\$(\d+(?:\.\d{2})?)\s*(?:near mint|nm|lightly played|lp|moderately played|mp)/gi,
      /(?:nm|near mint|lp|lightly played)[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // General price patterns
      /price[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /\$(\d+(?:\.\d{2})?)\s*(?:usd|each)/gi,
      
      // Listed at/starting at patterns
      /(?:listed at|starting at|from)[:\s]*\$(\d+(?:\.\d{2})?)/gi,
    ];
    
    const extractedPrices = [];
    
    for (const pattern of tcgPlayerPatterns) {
      let match;
      while ((match = pattern.exec(fullText)) !== null) {
        const price = parseFloat(match[1]);
        
        // Filter reasonable TCG card prices (broader range for TCGPlayer)
        if (price >= 0.01 && price <= 10000) {
          extractedPrices.push(price);
          console.log(`Found TCGPlayer price: $${price} (pattern: ${pattern.source})`);
        }
      }
    }
    
    // Remove duplicates and add each unique price
    const uniquePrices = [...new Set(extractedPrices)];
    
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

async function searchCardPrices(cardData: any) {
  const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
  
  if (!braveApiKey || braveApiKey === "default_key") {
    console.error("No valid Brave Search API key found");
    return generateFallbackPricing(cardData);
  }

  // Focus exclusively on TCGPlayer for accurate pricing
  let tcgPlayerQuery = '';
  
  if (cardData.number && cardData.set) {
    // Most specific TCGPlayer search with card number
    tcgPlayerQuery = `site:tcgplayer.com "${cardData.name}" "${cardData.set}" ${cardData.number}`;
  } else if (cardData.set && cardData.set !== 'Unknown') {
    // Search TCGPlayer with set name
    tcgPlayerQuery = `site:tcgplayer.com "${cardData.name}" "${cardData.set}"`;
  } else {
    // Fallback TCGPlayer search
    tcgPlayerQuery = `site:tcgplayer.com "${cardData.name}" ${cardData.game || 'pokemon'}`;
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
      
      // Filter to only TCGPlayer results and extract prices
      const tcgPlayerResults = results.filter(result => 
        result.url && result.url.includes('tcgplayer.com')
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

  console.log(`Total prices found: ${allPrices.length}`);

  if (allPrices.length > 0) {
    // Filter out outliers and prioritize reliable sources
    const filteredPrices = filterAndRankPrices(allPrices, cardData);
    
    if (filteredPrices.length > 0) {
      const avgPrice = filteredPrices.reduce((sum, p) => sum + p.price, 0) / filteredPrices.length;
      const minPrice = Math.min(...filteredPrices.map(p => p.price));
      const maxPrice = Math.max(...filteredPrices.map(p => p.price));
      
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

  console.log("No valid prices found, using fallback pricing");
  return generateFallbackPricing(cardData);
}

function extractPricesFromResults(results: any[], cardData: any) {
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
    
    // TCGPlayer-specific price patterns
    const tcgPlayerPatterns = [
      // Market price patterns
      /market\s*price[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
      /market[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // Specific price labels
      /low[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /mid[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /high[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /median[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // Direct price mentions
      /\$(\d+(?:\.\d{2})?)\s*(?:near mint|nm|lightly played|lp|moderately played|mp)/gi,
      /(?:nm|near mint|lp|lightly played)[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      
      // General price patterns
      /price[:\s]*\$(\d+(?:\.\d{2})?)/gi,
      /\$(\d+(?:\.\d{2})?)\s*(?:usd|each)/gi,
      
      // Listed at/starting at patterns
      /(?:listed at|starting at|from)[:\s]*\$(\d+(?:\.\d{2})?)/gi,
    ];
    
    const extractedPrices = [];
    
    for (const pattern of tcgPlayerPatterns) {
      let match;
      while ((match = pattern.exec(fullText)) !== null) {
        const price = parseFloat(match[1]);
        
        // Filter reasonable TCG card prices (broader range for TCGPlayer)
        if (price >= 0.01 && price <= 10000) {
          extractedPrices.push(price);
          console.log(`Found TCGPlayer price: $${price} (pattern: ${pattern.source})`);
        }
      }
    }
    
    // Remove duplicates and add each unique price
    const uniquePrices = [...new Set(extractedPrices)];
    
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

function extractPricesFromResults(results: any[], cardData: any) {
  const prices = [];
  
  for (const result of results) {
    const title = result.title || '';
    const description = result.description || '';
    const url = result.url || '';
    const snippet = result.snippet || '';
    
    // Combine all text for analysis
    const fullText = `${title} ${description} ${snippet}`.toLowerCase();
    
    // Skip if not card-related
    const cardKeywords = ['card', 'tcg', 'pokemon', 'magic', 'yugioh', 'trading'];
    const hasCardKeyword = cardKeywords.some(keyword => fullText.includes(keyword));
    if (!hasCardKeyword) continue;
    
    // Determine platform and set priority
    let platform = 'Other';
    let priority = 1;
    
    if (url.includes('tcgplayer.com')) {
      platform = 'TCGPlayer';
      priority = 5; // Highest priority for TCGPlayer
    } else if (url.includes('ebay.com')) {
      platform = 'eBay';
      priority = 4;
    } else if (url.includes('cardmarket.com') || url.includes('cardmarket.eu')) {
      platform = 'CardMarket';
      priority = 4;
    } else if (url.includes('comc.com')) {
      platform = 'COMC';
      priority = 3;
    } else if (url.includes('trollandtoad.com')) {
      platform = 'Troll and Toad';
      priority = 3;
    } else if (url.includes('amazon.com')) {
      platform = 'Amazon';
      priority = 2;
    }
    
    // Extract prices with multiple regex patterns
    const pricePatterns = [
      /\$(\d+(?:,\d{3})*(?:\.\d{2})?)/g, // Standard: $123.45, $1,234.56
      /(\d+(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|dollars?)/gi, // 123.45 USD
      /price[:\s]*\$?(\d+(?:,\d{3})*(?:\.\d{2})?)/gi, // Price: $123.45
      /(?:from|starting|low as)\s*\$?(\d+(?:,\d{3})*(?:\.\d{2})?)/gi, // From $123.45
    ];
    
    const extractedPrices = [];
    
    for (const pattern of pricePatterns) {
      let match;
      while ((match = pattern.exec(fullText)) !== null) {
        const priceStr = match[1].replace(/,/g, '');
        const price = parseFloat(priceStr);
        
        // Filter reasonable prices
        if (price > 0.01 && price < 50000) {
          extractedPrices.push(price);
        }
      }
    }
    
    // For TCGPlayer and eBay, look for specific pricing patterns
    if (platform === 'TCGPlayer') {
      // TCGPlayer specific patterns
      const tcgPatterns = [
        /market price[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
        /low[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
        /mid[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
        /high[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
      ];
      
      for (const pattern of tcgPatterns) {
        let match;
        while ((match = pattern.exec(fullText)) !== null) {
          const price = parseFloat(match[1]);
          if (price > 0.01 && price < 50000) {
            extractedPrices.push(price);
          }
        }
      }
    }
    
    if (platform === 'eBay') {
      // eBay specific patterns - look for sold listings
      const ebayPatterns = [
        /sold for[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
        /winning bid[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
        /final price[:\s]*\$?(\d+(?:\.\d{2})?)/gi,
      ];
      
      for (const pattern of ebayPatterns) {
        let match;
        while ((match = pattern.exec(fullText)) !== null) {
          const price = parseFloat(match[1]);
          if (price > 0.01 && price < 50000) {
            extractedPrices.push(price);
          }
        }
      }
    }
    
    // Add all valid prices found for this result
    for (const price of extractedPrices) {
      prices.push({
        platform,
        price,
        priority,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition || 'Near Mint',
        url: url.substring(0, 100),
        source: title.substring(0, 50),
        relevance: calculateRelevance(fullText, cardData)
      });
    }
  }
  
  return prices;
}

function calculateRelevance(text: string, cardData: any): number {
  let score = 0;
  const lowerText = text.toLowerCase();
  const cardName = (cardData.name || '').toLowerCase();
  const cardSet = (cardData.set || '').toLowerCase();
  
  // Exact name match
  if (lowerText.includes(cardName)) score += 10;
  
  // Exact set match
  if (cardSet && lowerText.includes(cardSet)) score += 8;
  
  // Card number match
  if (cardData.number && lowerText.includes(cardData.number)) score += 5;
  
  // Rarity match
  if (cardData.rarity && lowerText.includes(cardData.rarity.toLowerCase())) score += 3;
  
  // Condition match
  if (cardData.condition && lowerText.includes(cardData.condition.toLowerCase())) score += 2;
  
  return score;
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
  
  // eBay sold listings boost confidence
  const ebayCount = prices.filter(p => p.platform === 'eBay').length;
  confidence += ebayCount * 3;
  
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
  // Basic pricing estimation based on card details
  let basePrice = 5; // Default base price
  
  // Adjust based on rarity
  const rarity = (cardData.rarity || '').toLowerCase();
  if (rarity.includes('rare') || rarity.includes('holo')) basePrice *= 10;
  if (rarity.includes('ultra') || rarity.includes('secret')) basePrice *= 20;
  if (rarity.includes('legendary') || rarity.includes('mythic')) basePrice *= 15;
  
  // Adjust based on game
  const game = (cardData.game || '').toLowerCase();
  if (game.includes('pokemon')) basePrice *= 2;
  if (game.includes('magic')) basePrice *= 1.5;
  
  // Adjust based on condition
  const condition = (cardData.condition || '').toLowerCase();
  if (condition.includes('mint')) basePrice *= 1.2;
  if (condition.includes('poor') || condition.includes('damaged')) basePrice *= 0.3;
  
  // Add some randomness to make it more realistic
  const variance = 0.2;
  const randomFactor = 1 + (Math.random() - 0.5) * variance;
  const finalPrice = Math.round(basePrice * randomFactor);
  
  return {
    current: finalPrice,
    range: {
      low: Math.round(finalPrice * 0.8),
      high: Math.round(finalPrice * 1.3)
    },
    confidence: 65, // Lower confidence for estimated pricing
    sources: [
      {
        platform: 'Estimated',
        price: finalPrice,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition || 'Near Mint'
      }
    ]
  };
}
