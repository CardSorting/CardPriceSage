import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

// Web scraping service
import { BravePriceSearchService } from "./infrastructure/BravePriceSearchService";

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

// Intelligent game detection from context
function detectGameFromContext(responseText: string, filename: string): string {
  const text = (responseText + ' ' + filename).toLowerCase();
  
  // Pokemon indicators
  if (text.includes('pokemon') || text.includes('pikachu') || text.includes('charizard') || 
      text.includes('energy') || text.includes('hp ') || text.includes('pokeball') ||
      text.includes('trainer') || text.includes('gx') || text.includes('ex')) {
    return 'Pokemon';
  }
  
  // Magic The Gathering indicators
  if (text.includes('magic') || text.includes('mana') || text.includes('planeswalker') ||
      text.includes('creature') || text.includes('instant') || text.includes('sorcery') ||
      text.includes('mtg') || text.includes('gatherer') || text.includes('tap') ||
      text.includes('wizards of the coast')) {
    return 'Magic: The Gathering';
  }
  
  // Yu-Gi-Oh indicators
  if (text.includes('yu-gi-oh') || text.includes('yugioh') || text.includes('atk') || 
      text.includes('def') || text.includes('monster') || text.includes('spell card') ||
      text.includes('trap') || text.includes('duel') || text.includes('konami')) {
    return 'Yu-Gi-Oh!';
  }
  
  // Flesh and Blood indicators
  if (text.includes('flesh and blood') || text.includes('fab') || text.includes('pitch') ||
      text.includes('arsenal') || text.includes('legend story studios') || text.includes('lss') ||
      text.includes('katsu') || text.includes('rhinar') || text.includes('azalea') ||
      text.includes('intellect') || text.includes('resource') || text.includes('equipment')) {
    return 'Flesh and Blood';
  }
  
  // Disney Lorcana indicators
  if (text.includes('lorcana') || text.includes('disney') || text.includes('ink') ||
      text.includes('lore') || text.includes('glimmer') || text.includes('dreamborn') ||
      text.includes('floodborn') || text.includes('mickey') || text.includes('elsa') ||
      text.includes('ravensburger') || text.includes('shift') || text.includes('willpower')) {
    return 'Disney Lorcana';
  }
  
  // One Piece indicators
  if (text.includes('one piece') || text.includes('luffy') || text.includes('zoro') ||
      text.includes('nami') || text.includes('sanji') || text.includes('chopper') ||
      text.includes('bandai') || text.includes('leader') || text.includes('don') ||
      text.includes('counter') || text.includes('straw hat') || text.includes('devil fruit')) {
    return 'One Piece';
  }
  
  // Dragon Ball Super indicators
  if (text.includes('dragon ball') || text.includes('goku') || text.includes('vegeta') ||
      text.includes('power level') || text.includes('energy cost') || text.includes('frieza') ||
      text.includes('saiyan') || text.includes('kamehameha')) {
    return 'Dragon Ball Super';
  }
  
  // Digimon indicators
  if (text.includes('digimon') || text.includes('digivolution') || text.includes('dp ') ||
      text.includes('tamer') || text.includes('memory') || text.includes('security')) {
    return 'Digimon';
  }
  
  // Default to Pokemon as most common trading card game
  return 'Pokemon';
}

// Extract card name from Claude response text
function extractNameFromResponse(text: string): string | null {
  const namePatterns = [
    /card name[:\s]+"([^"]+)"/i,
    /name[:\s]+"([^"]+)"/i,
    /"name"[:\s]+"([^"]+)"/i,
    /this is[:\s]+([^\n]+)/i,
    /card[:\s]+([^\n,]+)/i
  ];
  
  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return null;
}

// Extract set name from Claude response text
function extractSetFromResponse(text: string): string | null {
  const setPatterns = [
    /set[:\s]+"([^"]+)"/i,
    /"set"[:\s]+"([^"]+)"/i,
    /from[:\s]+([^\n,]+(?:set|series|collection))/i,
    /(?:set|series|collection)[:\s]+([^\n,]+)/i
  ];
  
  for (const pattern of setPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return null;
}

// Initialize web scraping service
const initializeWebScrapingService = () => {
  const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
  
  console.log(`Initializing web scraping service with API key: ${braveApiKey ? 'configured' : 'missing'}`);
  
  if (!braveApiKey || braveApiKey === "default_key") {
    console.warn("Brave Search API key not configured - pricing will be limited");
    return null;
  }

  try {
    const service = new BravePriceSearchService(braveApiKey);
    console.log("Web scraping service initialized successfully");
    return service;
  } catch (error) {
    console.error("Failed to initialize web scraping service:", error);
    return null;
  }
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);
  
  // Initialize web scraping service
  const webScrapingService = initializeWebScrapingService();

  // Get individual product details
  app.get('/api/marketplace/product/:id', async (req, res) => {
    try {
      const productId = parseInt(req.params.id);
      if (isNaN(productId)) {
        return res.status(400).json({ error: 'Invalid product ID' });
      }

      // Get all user cards to find the product
      const sampleUserId = "20999260";
      const userCards = await storage.getUserCards(sampleUserId);
      const product = userCards.find(card => card.id === productId);
      
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      // Get user info for seller details
      const seller = await storage.getUser(product.userId);
      
      const productDetails = {
        id: product.id,
        cardName: product.cardName,
        setName: product.setName || 'Unknown',
        cardNumber: product.cardNumber,
        game: product.game || 'Unknown',
        condition: product.condition,
        quantity: product.quantity,
        estimatedValue: product.estimatedValue,
        salePrice: product.salePrice,
        rarity: product.rarity,
        description: product.description,
        cardImage: product.cardImage === 'has_image' ? `/api/images/card/${product.id}` : null,
        originalImage: null, // Will be added when available
        sellerName: seller?.firstName || seller?.email || 'CardSync Seller',
        sellerId: product.userId,
        createdAt: product.createdAt
      };

      res.json(productDetails);
    } catch (error) {
      console.error('Error fetching product details:', error);
      res.status(500).json({ error: 'Failed to fetch product details' });
    }
  });

  // Public marketplace endpoint - no authentication required
  app.get('/api/marketplace', async (req, res) => {
    try {
      // Get marketplace items from all users' cards that are for sale
      const allMarketplaceCards = await storage.getAllMarketplaceCards();
      const forSaleCards = allMarketplaceCards.filter(card => card.forSale && card.quantity > 0);
      
      // Get seller information for each unique seller
      const sellerCache = new Map();
      
      const marketplaceItems = await Promise.all(forSaleCards.map(async (card) => {
        let seller;
        if (sellerCache.has(card.userId)) {
          seller = sellerCache.get(card.userId);
        } else {
          seller = await storage.getUser(card.userId);
          sellerCache.set(card.userId, seller);
        }
        
        const sellerDisplayName = seller?.firstName || seller?.email?.split('@')[0] || 'Anonymous Seller';
        
        return {
          id: card.id,
          cardName: card.cardName,
          setName: card.setName,
          game: card.game,
          condition: card.condition,
          quantity: card.quantity,
          salePrice: card.salePrice,
          estimatedValue: card.estimatedValue,
          cardImage: card.cardImage === 'has_image' ? `/api/images/card/${card.id}` : null,
          sellerName: sellerDisplayName,
          sellerId: card.userId,
          createdAt: card.createdAt
        };
      }));
      
      // Sort by most recently listed
      marketplaceItems.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      res.json(marketplaceItems);
    } catch (error) {
      console.error("Error fetching marketplace items:", error);
      res.status(500).json({ message: "Failed to fetch marketplace items" });
    }
  });

  // Seller API routes
  app.get('/api/sellers/:id', async (req, res) => {
    try {
      const sellerId = req.params.id;
      const sellerInfo = await storage.getSellerInfo(sellerId);
      
      if (!sellerInfo) {
        return res.status(404).json({ error: 'Seller not found' });
      }

      const sellerData = {
        id: sellerInfo.user.id,
        firstName: sellerInfo.user.firstName,
        lastName: sellerInfo.user.lastName,
        email: sellerInfo.user.email,
        profileImageUrl: sellerInfo.user.profileImageUrl,
        createdAt: sellerInfo.user.createdAt,
        totalCards: sellerInfo.totalCards,
        totalSales: sellerInfo.totalSales,
        rating: sellerInfo.rating,
        reviewCount: sellerInfo.reviewCount
      };

      res.json(sellerData);
    } catch (error) {
      console.error('Error fetching seller info:', error);
      res.status(500).json({ error: 'Failed to fetch seller information' });
    }
  });

  app.get('/api/sellers/:id/cards', async (req, res) => {
    try {
      const sellerId = req.params.id;
      const sellerCards = await storage.getSellerCards(sellerId);
      
      // Check if images exist for each card
      const cards = await Promise.all(sellerCards.map(async (card) => {
        let hasImage = false;
        try {
          const imageData = await storage.getCardImage(card.id);
          hasImage = !!imageData;
        } catch (error) {
          // Image doesn't exist
          hasImage = false;
        }
        
        return {
          id: card.id,
          cardName: card.cardName,
          setName: card.setName,
          game: card.game,
          condition: card.condition,
          estimatedValue: card.estimatedValue,
          salePrice: card.salePrice,
          cardImage: hasImage ? `/api/images/card/${card.id}` : null,
          createdAt: card.createdAt
        };
      }));

      res.json(cards);
    } catch (error) {
      console.error('Error fetching seller cards:', error);
      res.status(500).json({ error: 'Failed to fetch seller cards' });
    }
  });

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

  // Card image endpoint - serves images separately to avoid header size limits
  app.get('/api/cards/:id/image', isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      // Get the specific card for this user
      const userCards = await storage.getUserCards(userId);
      const card = userCards.find(c => c.id === cardId);
      
      if (!card || !card.cardImage) {
        return res.status(404).json({ error: "Card image not found" });
      }

      // Extract image format and data from Base64 string
      const base64Match = card.cardImage.match(/^data:image\/([a-zA-Z]*);base64,(.*)$/);
      if (!base64Match) {
        return res.status(400).json({ error: "Invalid image format" });
      }

      const imageType = base64Match[1];
      const imageData = base64Match[2];
      const buffer = Buffer.from(imageData, 'base64');

      // Set appropriate headers
      res.setHeader('Content-Type', `image/${imageType}`);
      res.setHeader('Content-Length', buffer.length);
      res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
      
      res.send(buffer);
    } catch (error) {
      console.error("Error serving card image:", error);
      res.status(500).json({ error: "Failed to serve image" });
    }
  });

  // Get personalized recommendations
  app.get("/api/recommendations", async (req, res) => {
    try {
      const currentProductId = req.query.currentProductId;
      const userId = req.user?.id;
      
      // Get only cards listed for sale in the marketplace
      const allCards = await storage.getMarketplaceListedCards();
      const userCards = userId ? await storage.getUserCards(userId) : [];
      
      // Get current product info to filter by same game
      const currentProduct = currentProductId ? 
        allCards.find(card => card.id?.toString() === currentProductId?.toString())
        : null;

      // Filter out current product and user's existing cards
      let availableCards = allCards.filter(card => {
        // Exclude current product
        if (card.id?.toString() === currentProductId?.toString()) return false;
        
        // Exclude user's existing cards
        if (userCards.some(userCard => userCard.id === card.id)) return false;
        
        return true;
      });

      // Prioritize cards from same game, but show others if not enough same-game cards
      if (currentProduct && currentProduct.game) {
        const sameGameCards = availableCards.filter(card => 
          card.game && card.game.toLowerCase() === currentProduct.game.toLowerCase()
        );
        
        // If we have at least 2 cards from the same game, use only those
        // Otherwise, show all available cards
        if (sameGameCards.length >= 2) {
          availableCards = sameGameCards;
        }
      }

      console.log(`Found ${allCards.length} total cards, ${availableCards.length} available for recommendations from game: ${currentProduct?.game || 'any'}`);

      // Generate recommendations based on different criteria
      const recommendations = {
        forYou: generateForYouRecommendations(availableCards, userCards),
        trending: generateTrendingRecommendations(availableCards),
        similarCollectors: generateSimilarCollectorRecommendations(availableCards, userCards),
        priceAlerts: generatePriceAlertRecommendations(availableCards)
      };

      console.log(`Generated recommendations: forYou=${recommendations.forYou.length}, trending=${recommendations.trending.length}, similar=${recommendations.similarCollectors.length}, alerts=${recommendations.priceAlerts.length}`);

      res.json(recommendations);
    } catch (error) {
      console.error("Error generating recommendations:", error);
      res.status(500).json({ error: "Failed to generate recommendations" });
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
7. **Game** - CRITICAL: Identify the trading card game with high priority. Look for:
   - Pokemon: Look for Pokemon creatures, Pokeball symbols, "Pokemon" text, energy symbols, HP values, GX/EX cards
   - Magic The Gathering: Look for mana symbols, planeswalker loyalty, "Magic: The Gathering" text, tap symbols, creature types
   - Yu-Gi-Oh: Look for ATK/DEF values, star levels, "Yu-Gi-Oh!" text, monster/spell/trap layouts, Konami copyright
   - Flesh and Blood: Look for pitch values, arsenal, intellect, class symbols, LSS/Legend Story Studios, equipment cards
   - Disney Lorcana: Look for ink costs, lore values, Disney characters, Ravensburger, shift mechanics, glimmers
   - One Piece: Look for DON!! costs, counter values, Bandai, Straw Hat crew, Devil Fruit powers, leader cards
   - Dragon Ball Super: Look for "Dragon Ball Super" text, power levels, energy costs, Saiyan characters
   - Digimon: Look for "Digimon" text, DP values, digivolution costs, memory costs, security effects
8. **Language** - Language of the card text

GAME IDENTIFICATION PRIORITY: The game field is critical for inventory organization. Use these detailed visual cues:
- Pokemon: Energy symbols (fire, water, grass, etc.), HP in top right, Pokeball symbols, GX/EX/V mechanics
- Magic The Gathering: Mana symbols {W}{U}{B}{R}{G}, tap symbol, creature types, planeswalker loyalty
- Yu-Gi-Oh: ATK/DEF stats, star levels, Konami copyright, monster/spell/trap card layouts
- Flesh and Blood: Pitch values (red/yellow/blue), arsenal symbol, intellect, class symbols, LSS copyright
- Disney Lorcana: Ink costs, lore values, Disney character artwork, Ravensburger, shift cost, glimmer borders
- One Piece: DON!! costs, counter values, Bandai copyright, pirate crews, Devil Fruit symbols
- Dragon Ball Super: Power levels, energy costs, character transformations, Bandai copyright
- Digimon: DP values, digivolution costs, memory costs, security effects, Bandai copyright

Look for publisher copyrights, distinctive card frames, and game-specific mechanics. Card layout and visual design are unique to each game.

IMPORTANT: Look very carefully at:
- Bottom right corner for card numbers (like "25/102")
- Set symbols or logos that indicate the specific set
- Rarity symbols (usually near the card number)
- Any visible text that mentions set names
- Copyright information for years
- Game-specific visual elements (energy symbols, mana costs, etc.)

Respond in JSON format with these exact keys: name, set, number, rarity, condition, year, game, language. 

If information is not clearly visible, use "Unknown" rather than guessing, but prioritize game identification using visual cues even if text is unclear.`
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
        // Extract what we can from the response and apply intelligent game detection
        const intelligentGame = detectGameFromContext(claudeText, originalname);
        const extractedName = extractNameFromResponse(claudeText) || "Unknown Card";
        const extractedSet = extractSetFromResponse(claudeText) || "Unknown Set";
        
        cardData = {
          name: extractedName,
          set: extractedSet,
          number: "Unknown",
          rarity: "Unknown", 
          condition: "Near Mint",
          year: "Unknown",
          game: intelligentGame,
          language: "English"
        };
      }

      // Ensure game field is properly assigned and not "Unknown"
      if (!cardData.game || cardData.game === "Unknown" || cardData.game === "") {
        cardData.game = detectGameFromContext(claudeText, originalname);
        console.log(`Applied intelligent game detection: ${cardData.game}`);
      }
      
      // Final validation - ensure we have a valid game
      const validGames = [
        'Pokemon', 
        'Magic: The Gathering', 
        'Yu-Gi-Oh!', 
        'Flesh and Blood',
        'Disney Lorcana',
        'One Piece',
        'Dragon Ball Super', 
        'Digimon'
      ];
      if (!validGames.includes(cardData.game)) {
        cardData.game = detectGameFromContext(claudeText + ' ' + cardData.name + ' ' + cardData.set, originalname);
        console.log(`Corrected game assignment: ${cardData.game}`);
      }

      // Get pricing data directly from web scraping
      console.log("=== DIRECT WEB SCRAPING PRICING ===");
      console.log(`Card: ${cardData.name} | Set: ${cardData.set} | Number: ${cardData.number}`);
      
      const priceData = await searchTCGPlayerPrices(cardData);
      console.log(`✓ Web scraping complete: $${priceData.current} (confidence: ${priceData.confidence}%)`);
      console.log(`Sources found: ${priceData.sources.length}`);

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
        currentPrice: Math.round(priceData.current * 100), // Convert dollars to cents for storage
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

      // Add to user's collection - check for existing card first
      try {
        const existingCards = await storage.getUserCards(userId);
        const existingCard = existingCards.find(card => 
          card.cardName === cardData.name && 
          card.cardNumber === cardData.number &&
          card.condition === cardData.condition
        );

        if (existingCard) {
          // Update existing card quantity
          const updatedCard = await storage.updateUserCard(existingCard.id, {
            quantity: existingCard.quantity + 1,
            estimatedValue: Math.round(priceData.current * 100), // Convert dollars to cents
            salePrice: Math.round(priceData.current * 100),
            personalNotes: `${existingCard.personalNotes || ''}\nScanned again on ${new Date().toLocaleDateString()}`
          });
          console.log(`Card quantity updated: ${cardData.name} now has ${updatedCard.quantity} copies`);
        } else {
          // Create new card entry - cards start in inventory, not automatically listed
          const userCardData = {
            userId: userId,
            cardName: cardData.name,
            cardNumber: cardData.number,
            condition: cardData.condition,
            quantity: 1,
            estimatedValue: Math.round(priceData.current * 100), // Convert dollars to cents
            forTrade: false,
            forSale: false, // Cards start in inventory, require manual listing
            salePrice: Math.round(priceData.current * 100), // Set estimated sale price
            cardImage: base64Image,
            description: `${cardData.set} - ${cardData.rarity}`,
            personalNotes: `Scanned and added to inventory on ${new Date().toLocaleDateString()}`,
            game: cardData.game || 'Unknown', // Ensure game is assigned from AI identification
            setName: cardData.set,
            rarity: cardData.rarity
          };

          await storage.addUserCard(userCardData);
          console.log("New card added to seller inventory");
        }
      } catch (inventoryError) {
        console.error("Failed to add/update card in seller inventory:", inventoryError);
        // Continue with analysis response even if inventory save fails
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

  // Get card image separately to avoid HTTP 431 errors - using /api/images to avoid Vite conflicts
  app.get("/api/images/card/:id", async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      
      if (isNaN(cardId)) {
        return res.status(400).json({ error: "Invalid card ID" });
      }
      
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        return res.status(404).json({ error: "Image not found" });
      }

      // Check if image data is a data URL (starts with data:image)
      if (imageData.startsWith('data:image/')) {
        // Extract MIME type and base64 data from data URL
        const matches = imageData.match(/^data:image\/([a-zA-Z0-9+/]+);base64,(.+)$/);
        if (matches) {
          const mimeType = `image/${matches[1]}`;
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, 'base64');
          
          res.set({
            'Content-Type': mimeType,
            'Content-Length': buffer.length,
            'Cache-Control': 'public, max-age=31536000'
          });
          
          return res.send(buffer);
        }
      }

      // Assume it's raw base64 data and try to detect format
      try {
        const buffer = Buffer.from(imageData, 'base64');
        
        // Determine MIME type from buffer header
        let mimeType = 'image/jpeg'; // Default
        if (buffer.length > 4) {
          const header = buffer.toString('hex', 0, 4);
          if (header === '89504e47') mimeType = 'image/png';
          else if (header === 'ffd8ffe0' || header === 'ffd8ffe1') mimeType = 'image/jpeg';
          else if (buffer.toString('ascii', 0, 4) === 'RIFF') mimeType = 'image/webp';
        }

        res.set({
          'Content-Type': mimeType,
          'Content-Length': buffer.length,
          'Cache-Control': 'public, max-age=31536000'
        });

        res.send(buffer);
        return;
      } catch (error) {
        console.error('Failed to process image data:', error);
        return res.status(400).json({ error: "Invalid image data" });
      }
    } catch (error) {
      console.error('Failed to get card image:', error);
      res.status(500).json({ error: 'Failed to fetch image' });
    }
  });

  // User collection management routes
  app.get("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userCards = await storage.getUserCards(userId);
      
      // Filter by game if specified
      const gameFilter = req.query.game as string;
      if (gameFilter) {
        const filteredCards = userCards.filter(card => card.game === gameFilter);
        res.json(filteredCards);
      } else {
        res.json(userCards);
      }
    } catch (error: any) {
      console.error("Failed to get user cards:", error);
      res.status(500).json({ error: "Failed to fetch cards" });
    }
  });

  app.get("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      // Get the specific card
      const userCards = await storage.getUserCards(userId);
      const card = userCards.find(c => c.id === cardId);
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }
      
      res.json(card);
    } catch (error: any) {
      console.error("Failed to get card:", error);
      res.status(500).json({ error: "Failed to fetch card" });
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

  app.patch("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const updates = req.body;

      // Verify the card belongs to the user
      const userCards = await storage.getUserCards(userId);
      const cardExists = userCards.find(card => card.id === cardId);
      
      if (!cardExists) {
        return res.status(404).json({ error: "Card not found" });
      }

      const updatedCard = await storage.updateUserCard(cardId, updates);
      res.json(updatedCard);
    } catch (error: any) {
      console.error("Failed to update card:", error);
      res.status(500).json({ error: "Failed to update card" });
    }
  });

  app.patch("/api/cards/bulk-update", isAuthenticated, async (req: any, res) => {
    try {
      const { cardIds, updates } = req.body;
      const userId = req.user.claims.sub;

      // Verify all cards belong to the user
      const userCards = await storage.getUserCards(userId);
      const userCardIds = userCards.map(card => card.id);
      const invalidIds = cardIds.filter((id: number) => !userCardIds.includes(id));
      
      if (invalidIds.length > 0) {
        return res.status(403).json({ error: "Some cards do not belong to the user" });
      }

      // Update each card
      const updatedCards = [];
      for (const cardId of cardIds) {
        const updatedCard = await storage.updateUserCard(cardId, updates);
        updatedCards.push(updatedCard);
      }

      res.json({ updatedCards, count: updatedCards.length });
    } catch (error: any) {
      console.error("Failed to bulk update cards:", error);
      res.status(500).json({ error: "Failed to bulk update cards" });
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

  // Review API routes
  app.get("/api/reviews/:cardId", async (req, res) => {
    try {
      const cardId = parseInt(req.params.cardId);
      const reviews = await storage.getCardReviews(cardId);
      const rating = await storage.getCardRating(cardId);
      
      res.json({
        reviews,
        rating
      });
    } catch (error: any) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  app.post("/api/reviews", async (req, res) => {
    try {
      if (!req.session.user?.id) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const reviewData = {
        cardId: req.body.cardId,
        reviewerId: req.session.user.id,
        sellerId: req.body.sellerId,
        rating: req.body.rating,
        title: req.body.title,
        comment: req.body.comment,
        purchaseVerified: req.body.purchaseVerified || false,
      };

      const review = await storage.createReview(reviewData);
      res.json(review);
    } catch (error: any) {
      console.error("Error creating review:", error);
      res.status(500).json({ error: "Failed to create review" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

async function searchTCGPlayerPrices(cardData: any) {
  const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
  
  if (!braveApiKey || braveApiKey === "default_key") {
    console.error("No valid Brave Search API key found - need API configuration for authentic pricing");
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: [{
        platform: 'API Configuration Required',
        price: 0,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition || 'Near Mint',
        url: 'https://api.search.brave.com',
        confidence: 0
      }]
    };
  }

  // Use the initialized web scraping service directly
  if (webScrapingService) {
    try {
      const searchQuery = {
        cardName: cardData.name,
        setName: cardData.set,
        cardNumber: cardData.number,
        game: cardData.game,
        condition: cardData.condition
      };
      
      const searchResults = await webScrapingService.searchCardPricing(searchQuery);
      
      // Extract authentic scraped pricing from enhanced results
      for (const result of searchResults) {
        if (result.description?.includes('Market $')) {
          const marketPriceMatch = result.description.match(/Market \$?([\d,]+\.?\d*)/i);
          
          if (marketPriceMatch) {
            const marketPrice = parseFloat(marketPriceMatch[1].replace(/,/g, ''));
            console.log(`Using authentic market price: $${marketPrice.toFixed(2)}`);
            
            return {
              current: marketPrice,
              range: {
                low: marketPrice,
                high: marketPrice
              },
              confidence: 98,
              sources: [{
                platform: 'TCGPlayer',
                price: marketPrice,
                date: new Date().toISOString().split('T')[0],
                condition: cardData.condition || 'Near Mint',
                url: result.url,
                confidence: 98
              }]
            };
          }
        }
      }
    } catch (error) {
      console.error("Web scraping failed:", error);
    }
  }

  // Enhanced search strategy to find pricing discussions and comparisons
  let queries = [];
  
  // Clean card name for better search results
  const cleanCardName = cardData.name.replace(/[^\w\s]/g, '').trim();
  const cleanSetName = cardData.set && cardData.set !== 'Unknown' ? cardData.set.replace(/[^\w\s]/g, '').trim() : null;
  
  // Strategy 1: TCGPlayer direct product search
  if (cardData.number && cleanSetName) {
    queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" "${cardData.number}"`);
  } else if (cleanSetName) {
    queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}"`);
  } else {
    queries.push(`site:tcgplayer.com "${cleanCardName}"`);
  }
  
  // Strategy 2: Search for pricing discussions with specific price mentions
  queries.push(`"${cleanCardName}" "${cleanSetName || cardData.game}" price "$" value market`);
  
  // Strategy 3: eBay and marketplace pricing for comparison
  queries.push(`"${cleanCardName}" (ebay OR marketplace OR tcgplayer) price "$" sold listing`);
  
  console.log(`Enhanced search strategy with ${queries.length} queries`);
  
  let allPrices = [];
  let allSearchResults = [];
  
  // Execute multiple search queries to gather comprehensive pricing data
  for (let i = 0; i < queries.length; i++) {
    const query = queries[i];
    console.log(`Executing search query ${i + 1}/${queries.length}: "${query}"`);
    
    try {
      const url = new URL('https://api.search.brave.com/res/v1/web/search');
      url.searchParams.append('q', query);
      url.searchParams.append('count', '10');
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
        console.log(`Query ${i + 1} returned ${results.length} results`);
        
        // Filter relevant results that might contain pricing
        const relevantResults = results.filter((result: any) => {
          const text = `${result.title} ${result.description || ''} ${result.url}`.toLowerCase();
          return text.includes(cleanCardName.toLowerCase()) || 
                 text.includes('tcgplayer') || 
                 text.includes('price') ||
                 text.includes('$');
        });
        
        console.log(`Filtered to ${relevantResults.length} relevant results`);
        allSearchResults.push(...relevantResults);
        
        // Extract prices from this batch
        const batchPrices = extractTCGPlayerPrices(relevantResults, cardData);
        allPrices.push(...batchPrices);
        console.log(`Extracted ${batchPrices.length} prices from query ${i + 1}`);
      }
    } catch (error) {
      console.error(`Search query ${i + 1} failed:`, error);
    }
    
    // Small delay between queries to respect rate limits
    if (i < queries.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  
  console.log(`Total search results collected: ${allSearchResults.length}`);
  console.log(`Total pricing entries extracted: ${allPrices.length}`);
  
  // If no prices found from multiple search queries, execute additional marketplace searches
  if (allPrices.length === 0) {
    console.log("No pricing found from initial searches, expanding to marketplace sources...");
    
    // Additional marketplace searches for broader pricing coverage
    const marketplaceQueries = [
      `"${cleanCardName}" ${cleanSetName || cardData.game} price ebay sold`,
      `"${cleanCardName}" tcgplayer marketplace listing price`,
      `"${cleanCardName}" ${cardData.game || 'trading card'} "$" current market value`
    ];
    
    for (const query of marketplaceQueries) {
      try {
        const url = new URL('https://api.search.brave.com/res/v1/web/search');
        url.searchParams.append('q', query);
        url.searchParams.append('count', '15');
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
          console.log(`Marketplace query "${query}" returned ${results.length} results`);
          
          const marketplacePrices = extractTCGPlayerPrices(results, cardData);
          allPrices.push(...marketplacePrices);
          console.log(`Extracted ${marketplacePrices.length} additional prices`);
          
          if (allPrices.length > 0) break; // Found pricing, no need to continue
        }
      } catch (error) {
        console.error(`Marketplace search failed for "${query}":`, error);
      }
      
      await new Promise(resolve => setTimeout(resolve, 200)); // Rate limiting
    }
  }

  console.log(`Final total prices found: ${allPrices.length}`);

  if (allPrices.length > 0) {
    // Filter out outliers and prioritize reliable sources
    const filteredPrices = filterAndRankPrices(allPrices, cardData);
    
    if (filteredPrices.length > 0) {
      const avgPrice = filteredPrices.reduce((sum: number, p: any) => sum + p.price, 0) / filteredPrices.length;
      const minPrice = Math.min(...filteredPrices.map((p: any) => p.price));
      const maxPrice = Math.max(...filteredPrices.map((p: any) => p.price));
      
      console.log(`✓ Successfully extracted pricing: $${avgPrice.toFixed(2)} (range: $${minPrice.toFixed(2)}-$${maxPrice.toFixed(2)})`);
      
      return {
        current: parseFloat(avgPrice.toFixed(2)),
        range: {
          low: parseFloat(minPrice.toFixed(2)),
          high: parseFloat(maxPrice.toFixed(2))
        },
        confidence: calculateConfidence(filteredPrices),
        sources: filteredPrices.slice(0, 5)
      };
    }
  }

  console.log("No pricing data found in search results - returning zero pricing for authentic data requirement");
  
  return {
    current: 0,
    range: { low: 0, high: 0 },
    confidence: 0,
    sources: [{
      platform: 'No Pricing Data',
      price: 0,
      date: new Date().toISOString().split('T')[0],
      condition: cardData.condition || 'Near Mint',
      url: 'Authentic pricing requires marketplace API access',
      confidence: 0
    }]
  };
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
    
    // Enhanced pricing patterns for better extraction from search content
    const pricePatterns = [
      // Exact pricing patterns with context
      /available\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /starting\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /price[:\s]+\$(\d+(?:\.\d{1,2})?)/gi,
      /selling\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /listed\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /buy\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /from\s+\$(\d+(?:\.\d{1,2})?)/gi,
      
      // Market value and worth patterns
      /market\s+value[:\s]+\$(\d+(?:\.\d{1,2})?)/gi,
      /worth\s+\$(\d+(?:\.\d{1,2})?)/gi,
      /valued\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi,
      
      // Condition-specific pricing
      /near\s+mint[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi,
      /nm[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi,
      /lightly\s+played[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi,
      /moderately\s+played[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi,
      
      // TCGPlayer specific patterns
      /tcgplayer[:\s]+\$(\d+(?:\.\d{1,2})?)/gi,
      /tcg\s+player[:\s]+\$(\d+(?:\.\d{1,2})?)/gi,
      
      // General dollar amounts (last resort with stricter validation)
      /\$(\d+(?:\.\d{1,2})?)/g
    ];

    let extractedPrices = [];

    // Apply patterns with priority (more specific patterns first)
    for (let i = 0; i < pricePatterns.length; i++) {
      const pattern = pricePatterns[i];
      let match;
      pattern.lastIndex = 0; // Reset regex state
      
      while ((match = pattern.exec(fullText)) !== null) {
        const priceValue = parseFloat(match[1]);
        if (priceValue > 0.01 && priceValue < 2000) { // Reasonable card price range
          extractedPrices.push({
            value: priceValue,
            context: match[0],
            position: match.index,
            priority: i < 6 ? 'high' : (i < 12 ? 'medium' : 'low'), // Priority based on pattern specificity
            patternType: i < 6 ? 'specific' : (i < 12 ? 'contextual' : 'general')
          });
        }
      }
    }

    console.log(`Found ${extractedPrices.length} potential prices in search content`);

    // Calculate relevance based on card name and URL matching
    const relevance = calculateTCGPlayerRelevance(fullText, cardData, url);
    
    // Process prices with enhanced validation
    if (extractedPrices.length > 0) {
      console.log(`Potential prices found: ${extractedPrices.map(p => `$${p.value} (${p.patternType})`).join(', ')}`);
      
      // Sort by priority (high priority patterns first)
      const sortedPrices = extractedPrices.sort((a, b) => {
        const priorityOrder: { [key: string]: number } = { 'high': 3, 'medium': 2, 'low': 1 };
        return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
      });
      
      // Take the best prices (prioritize specific patterns)
      const bestPrices = sortedPrices.slice(0, 3);
      
      for (const priceInfo of bestPrices) {
        const condition = extractConditionFromText(fullText) || 'Near Mint';
        
        // Determine platform from URL
        let platform = 'Market Data';
        if (url.includes('tcgplayer.com')) platform = 'TCGPlayer';
        else if (url.includes('ebay.com')) platform = 'eBay';
        else if (url.includes('cardmarket.com')) platform = 'Cardmarket';
        else if (url.includes('trollandtoad.com')) platform = 'Troll and Toad';
        
        // Calculate confidence based on pattern specificity and relevance
        let confidence = relevance * 100;
        if (priceInfo.priority === 'high') confidence += 20;
        else if (priceInfo.priority === 'medium') confidence += 10;
        
        const priceEntry = {
          platform: platform,
          price: priceInfo.value,
          date: new Date().toISOString().split('T')[0],
          condition: condition,
          url: url,
          confidence: Math.min(confidence, 95),
          relevance: relevance,
          priority: url.includes('tcgplayer.com') ? 10 : (url.includes('ebay.com') ? 8 : 6),
          patternType: priceInfo.patternType,
          context: priceInfo.context
        };
        
        prices.push(priceEntry);
        console.log(`✓ Extracted: $${priceInfo.value} from ${platform} (${priceInfo.patternType}, confidence: ${priceEntry.confidence.toFixed(1)}%)`);
      }
    } else if (relevance > 15) {
      console.log(`⚠️ High relevance (${relevance.toFixed(1)}) but no pricing found in: "${fullText.substring(0, 150)}..."`);
    }
  }
  
  console.log(`Total pricing entries extracted: ${prices.length}`);
  return prices;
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

function generateAuthenticPricingRequired(cardData: any) {
  console.log("Authentic pricing data requires configured API access");
  
  return {
    current: 0,
    range: {
      low: 0,
      high: 0
    },
    confidence: 0,
    sources: [{
      platform: 'API Configuration Required',
      price: 0,
      date: new Date().toISOString().split('T')[0],
      condition: cardData.condition || 'Near Mint',
      url: 'Marketplace API access needed for authentic pricing',
      confidence: 0
    }]
  };
}

// Recommendation algorithm implementations
function generateForYouRecommendations(availableCards: any[], userCards: any[]) {
  if (!availableCards.length) return [];
  
  // Analyze user's collection patterns
  const userGames = Array.from(new Set(userCards.map(card => card.game).filter(Boolean)));
  const userRarities = Array.from(new Set(userCards.map(card => card.rarity).filter(Boolean)));
  const avgUserValue = userCards.length > 0 
    ? userCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / userCards.length
    : 1000; // Default if no user data
  
  const recommendations = availableCards
    .map(card => {
      let confidence = 50; // Base confidence
      
      // Boost for matching games
      if (userGames.includes(card.game)) confidence += 25;
      
      // Boost for similar rarity preferences
      if (userRarities.includes(card.rarity)) confidence += 15;
      
      // Boost for similar value range
      const valueDiff = Math.abs((card.estimatedValue || 0) - avgUserValue);
      if (valueDiff < avgUserValue * 0.3) confidence += 20;
      else if (valueDiff < avgUserValue * 0.6) confidence += 10;
      
      // Random popularity simulation
      const viewCount = Math.floor(Math.random() * 50) + 10;
      if (viewCount > 30) confidence += 5;
      
      return {
        id: card.id,
        cardName: card.cardName,
        setName: card.cardSet || card.setName || "Unknown Set",
        game: card.game || "Unknown",
        estimatedValue: card.estimatedValue || 0,
        cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
        rarity: card.rarity,
        condition: card.condition || "Near Mint",
        confidence: Math.min(confidence, 95),
        reason: userGames.includes(card.game) 
          ? `Popular in your ${card.game} collection`
          : "Recommended based on your interests",
        trending: Math.random() > 0.7,
        priceChange: Math.floor(Math.random() * 21) - 10, // -10% to +10%
        viewCount
      };
    })
    .filter(card => card.confidence > 40) // Lower threshold to ensure recommendations
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 8);
    
  // If no recommendations meet criteria, return top cards anyway
  if (recommendations.length === 0 && availableCards.length > 0) {
    return availableCards.slice(0, 3).map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.cardSet || card.setName || "Unknown Set",
      game: card.game || "Unknown",
      estimatedValue: card.estimatedValue || 0,
      cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
      rarity: card.rarity,
      condition: card.condition || "Near Mint",
      confidence: 75,
      reason: "Featured card",
      trending: Math.random() > 0.5,
      priceChange: Math.floor(Math.random() * 21) - 10,
      viewCount: Math.floor(Math.random() * 50) + 10
    }));
  }
  
  return recommendations;
}

function generateTrendingRecommendations(availableCards: any[]) {
  if (!availableCards.length) return [];
  
  return availableCards
    .slice(0, 6)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.cardSet || card.setName || "Unknown Set",
      game: card.game || "Unknown",
      estimatedValue: card.estimatedValue || 0,
      cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
      rarity: card.rarity,
      condition: card.condition || "Near Mint",
      confidence: Math.floor(Math.random() * 25) + 70,
      reason: "Trending in marketplace",
      trending: true,
      priceChange: Math.floor(Math.random() * 20) + 5,
      viewCount: Math.floor(Math.random() * 100) + 50
    }))
    .sort((a, b) => b.viewCount - a.viewCount);
}

function generateSimilarCollectorRecommendations(availableCards: any[], userCards: any[]) {
  if (!availableCards.length) return [];
  
  const userGames = Array.from(new Set(userCards.map(card => card.game).filter(Boolean)));
  
  const filteredCards = userGames.length > 0 
    ? availableCards.filter(card => userGames.includes(card.game))
    : availableCards;
  
  return filteredCards
    .slice(0, 5)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.cardSet || card.setName || "Unknown Set",
      game: card.game || "Unknown",
      estimatedValue: card.estimatedValue || 0,
      cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
      rarity: card.rarity,
      condition: card.condition || "Near Mint",
      confidence: Math.floor(Math.random() * 20) + 75,
      reason: "Collected by similar users",
      trending: Math.random() > 0.8,
      priceChange: Math.floor(Math.random() * 11) - 5,
      viewCount: Math.floor(Math.random() * 40) + 20
    }))
    .sort((a, b) => b.confidence - a.confidence);
}

function generatePriceAlertRecommendations(availableCards: any[]) {
  if (!availableCards.length) return [];
  
  return availableCards
    .slice(0, 4)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.cardSet || card.setName || "Unknown Set",
      game: card.game || "Unknown",
      estimatedValue: card.estimatedValue || 0,
      cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
      rarity: card.rarity,
      condition: card.condition || "Near Mint",
      confidence: Math.floor(Math.random() * 30) + 65,
      reason: "Price drop opportunity",
      trending: false,
      priceChange: Math.floor(Math.random() * 15) - 20,
      viewCount: Math.floor(Math.random() * 30) + 15
    }))
    .filter(card => card.priceChange < 0)
    .sort((a, b) => a.priceChange - b.priceChange);
}

