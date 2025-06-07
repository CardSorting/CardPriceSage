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
3. **Card number** - The collector number (usually found at the bottom)
4. **Rarity** - Common, Uncommon, Rare, Holo, Ultra Rare, etc.
5. **Condition** - Based on visible wear: Mint, Near Mint, Lightly Played, Moderately Played, Heavily Played, or Damaged
6. **Year** - Copyright year or release year if visible
7. **Game** - Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.
8. **Language** - The language of the card text

Return your response in this exact JSON format:
{
  "name": "Card Name",
  "set": "Set Name", 
  "number": "123/456",
  "rarity": "Rare",
  "condition": "Near Mint",
  "year": "2023",
  "game": "Pokemon",
  "language": "English"
}

Be extremely accurate with the card name and set information. If any detail is unclear, mark it as "Unknown" rather than guessing.`
            },
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mimetype,
                data: base64Image
              }
            }
          ]
        }]
      });

      const claudeText = claudeResponse.content[0].type === 'text' ? claudeResponse.content[0].text : '';
      
      // Parse Claude's response to extract card data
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

      // Get authentic pricing directly from web scraping
      const priceData = await getAuthenticPricing(cardData, webScrapingService);
      console.log(`✓ Authentic pricing: $${priceData.current} (confidence: ${priceData.confidence}%)`);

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

      // Add to user's seller inventory - check for existing card first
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
          // Create new card entry
          const userCardData = {
            userId: userId,
            cardName: cardData.name,
            cardNumber: cardData.number,
            condition: cardData.condition,
            quantity: 1,
            estimatedValue: Math.round(priceData.current * 100), // Convert dollars to cents
            forTrade: false,
            forSale: false, // Cards start in inventory, user manually lists them
            salePrice: Math.round(priceData.current * 100), // Set sale price to market value
            cardImage: base64Image,
            description: `${cardData.set} - ${cardData.rarity}`,
            personalNotes: `Scanned and added to seller inventory on ${new Date().toLocaleDateString()}`,
            game: cardData.game,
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
    console.log(`[IMAGE ENDPOINT] Processing request for card ID: ${req.params.id}`);
    try {
      const cardId = parseInt(req.params.id);
      
      if (isNaN(cardId)) {
        console.log(`[IMAGE ENDPOINT] Invalid card ID: ${req.params.id}`);
        return res.status(400).json({ error: "Invalid card ID" });
      }
      
      console.log(`[IMAGE ENDPOINT] Fetching image for card ID: ${cardId}`);
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        console.log(`[IMAGE ENDPOINT] No image data found for card ID: ${cardId}`);
        return res.status(404).json({ error: "Image not found" });
      }

      console.log(`[IMAGE ENDPOINT] Raw image data type: ${typeof imageData}, value: ${imageData ? 'EXISTS' : 'NULL'}`);
      
      // Handle the case where storage returns 'has_image' placeholder
      if (imageData === 'has_image') {
        console.log(`[IMAGE ENDPOINT] Found placeholder value, need to get actual image data`);
        return res.status(404).json({ error: "Image data is placeholder" });
      }

      console.log(`[IMAGE ENDPOINT] Image data length: ${imageData.length}, starts with: ${imageData.substring(0, 50)}`);

      let mimeType = 'image/jpeg'; // Default MIME type
      let base64Data = imageData;

      // Check if it's a data URL format
      const dataUrlMatches = imageData.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (dataUrlMatches && dataUrlMatches.length === 3) {
        mimeType = dataUrlMatches[1];
        base64Data = dataUrlMatches[2];
        console.log(`[IMAGE ENDPOINT] Found data URL format with MIME type: ${mimeType}`);
      } else {
        // Raw Base64 data - detect format from first few bytes
        try {
          const firstBytes = Buffer.from(base64Data.substring(0, 20), 'base64');
          const header = firstBytes.toString('ascii', 0, 4);
          
          if (header.startsWith('RIFF')) {
            mimeType = 'image/webp';
          } else if (firstBytes[0] === 0xFF && firstBytes[1] === 0xD8) {
            mimeType = 'image/jpeg';
          } else if (firstBytes[0] === 0x89 && firstBytes[1] === 0x50) {
            mimeType = 'image/png';
          }
          
          console.log(`[IMAGE ENDPOINT] Detected MIME type from raw Base64: ${mimeType}`);
        } catch (e) {
          console.log(`[IMAGE ENDPOINT] Using default MIME type: ${mimeType}`);
        }
      }

      const buffer = Buffer.from(base64Data, 'base64');

      res.set({
        'Content-Type': mimeType,
        'Content-Length': buffer.length,
        'Cache-Control': 'public, max-age=31536000' // Cache for 1 year
      });

      res.send(buffer);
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
      res.json(userCards);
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
      const analysisId = parseInt(req.params.id);
      const analysis = await storage.getCardAnalysis(analysisId);
      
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

// Clean function to get authentic pricing from web scraping only
async function getAuthenticPricing(cardData: any, webScrapingService: any) {
  if (!webScrapingService) {
    console.log("Web scraping service not available - returning zero pricing");
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: []
    };
  }

  try {
    const searchQuery = {
      cardName: cardData.name,
      setName: cardData.set,
      cardNumber: cardData.number,
      game: cardData.game,
      condition: cardData.condition
    };
    
    console.log(`=== AUTHENTIC WEB SCRAPING ===`);
    console.log(`Searching for: ${cardData.name} | Set: ${cardData.set} | Number: ${cardData.number}`);
    
    const searchResults = await webScrapingService.searchCardPricing(searchQuery);
    
    // Extract authentic scraped pricing from enhanced results
    for (const result of searchResults) {
      console.log(`Checking result description: ${result.description}`);
      
      // Look for "Market $X.XX" pattern from web scraping
      if (result.description?.includes('Market $')) {
        const marketPriceMatch = result.description.match(/Market \$(\d+\.?\d*)/i);
        
        if (marketPriceMatch) {
          const marketPrice = parseFloat(marketPriceMatch[1]);
          console.log(`✓ Found authentic market price: $${marketPrice.toFixed(2)}`);
          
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
      
      // Also check for snippet format "Market price $X.XX"
      if (result.snippet?.includes('Market price $')) {
        const marketPriceMatch = result.snippet.match(/Market price \$(\d+\.?\d*)/i);
        
        if (marketPriceMatch) {
          const marketPrice = parseFloat(marketPriceMatch[1]);
          console.log(`✓ Found authentic market price in snippet: $${marketPrice.toFixed(2)}`);
          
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
    
    // If no pricing found through web scraping, return zero
    console.log("No authentic pricing found through web scraping");
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: []
    };
    
  } catch (error) {
    console.error("Web scraping failed:", error);
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: []
    };
  }
}