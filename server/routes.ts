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

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Authentication endpoints
  app.get("/api/auth/user", async (req: any, res) => {
    try {
      if (req.isAuthenticated && req.isAuthenticated() && req.user) {
        res.json(req.user);
      } else {
        res.status(401).json({ message: "Unauthorized" });
      }
    } catch (error: any) {
      console.error("Auth user error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  // Card analysis endpoint
  app.post("/api/claude/chat", isAuthenticated, upload.single('image'), async (req: any, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      const { buffer, originalname, mimetype } = file;
      const base64Image = buffer.toString('base64');

      // Get Claude analysis
      const message = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        messages: [{
          role: "user",
          content: [{
            type: "image",
            source: {
              type: "base64",
              media_type: mimetype as any,
              data: base64Image,
            },
          }, {
            type: "text",
            text: `Analyze this trading card image and extract the following information:
            - Card name
            - Set name
            - Card number (if visible)
            - Rarity
            - Year/release date
            - Game (Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.)
            - Condition assessment
            - Language

            Respond in JSON format with these exact field names:
            {
              "name": "card name",
              "set": "set name", 
              "number": "card number",
              "rarity": "rarity level",
              "year": "release year",
              "condition": "card condition",
              "game": "game name",
              "language": "language"
            }`
          }]
        }]
      });

      const claudeText = message.content[0].type === 'text' ? message.content[0].text : '';
      
      // Parse card data from Claude response
      let cardData;
      try {
        const jsonMatch = claudeText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          cardData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Failed to parse Claude response:", parseError);
        cardData = {
          name: "Unknown Card",
          set: "Unknown Set",
          number: "",
          rarity: "Unknown",
          year: "",
          condition: "Near Mint",
          game: "Unknown",
          language: "English"
        };
      }

      // Get pricing data
      const priceData = await searchTCGPlayerPrices(cardData);

      // Get user ID from authenticated request
      const userId = req.user.claims.sub;

      // Save analysis to storage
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

      // Add to user's collection
      try {
        console.log(`Adding card to inventory for user ${userId}:`, {
          name: cardData.name,
          set: cardData.set,
          number: cardData.number,
          condition: cardData.condition,
          price: priceData.current
        });

        const existingCards = await storage.getUserCards(userId);
        console.log(`User has ${existingCards.length} existing cards`);
        
        const existingCard = existingCards.find(card => 
          card.cardName === cardData.name && 
          card.cardNumber === cardData.number &&
          card.condition === cardData.condition
        );

        if (existingCard) {
          console.log('Updating existing card quantity');
          const updatedCard = await storage.updateUserCard(existingCard.id, {
            quantity: existingCard.quantity + 1,
            estimatedValue: Math.round(priceData.current * 100), // Convert to cents
            salePrice: Math.round(priceData.current * 100), // Convert to cents
          });
          console.log('Card updated successfully:', updatedCard);
        } else {
          console.log('Creating new card entry');
          // Create new card entry
          const userCardData = {
            userId: userId,
            cardName: cardData.name,
            cardNumber: cardData.number || '',
            condition: cardData.condition,
            quantity: 1,
            estimatedValue: Math.round(priceData.current * 100), // Convert to cents
            forTrade: false,
            forSale: false,
            salePrice: Math.round(priceData.current * 100), // Convert to cents
            cardImage: `data:${mimetype};base64,${base64Image}`,
            description: `${cardData.set} - ${cardData.rarity}`,
            personalNotes: `Scanned and added on ${new Date().toLocaleDateString()}`,
            game: cardData.game || 'Pokemon',
            setName: cardData.set || 'Unknown Set',
            rarity: cardData.rarity || 'Common'
          };

          console.log('Card data to save:', userCardData);
          const savedCard = await storage.addUserCard(userCardData);
          console.log('Card saved successfully:', savedCard);
        }
      } catch (inventoryError) {
        console.error("Failed to add/update card in inventory:", inventoryError);
        if (inventoryError instanceof Error) {
          console.error("Error details:", inventoryError.message);
          console.error("Stack trace:", inventoryError.stack);
        }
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

  // Marketplace routes
  app.get("/api/marketplace", async (req, res) => {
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
    } catch (error: any) {
      console.error("Failed to get marketplace cards:", error);
      res.status(500).json({ error: "Failed to fetch marketplace data" });
    }
  });

  // User collection routes
  app.get("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const game = req.query.game as string;
      
      console.log(`Fetching cards for user ${userId}, game filter: ${game}`);
      
      let userCards = await storage.getUserCards(userId);
      console.log(`Found ${userCards.length} total cards for user`);
      
      // Filter by game if specified
      if (game) {
        const decodedGame = decodeURIComponent(game);
        console.log(`Filtering by decoded game: ${decodedGame}`);
        userCards = userCards.filter(card => {
          const match = card.game === decodedGame;
          if (!match) {
            console.log(`Card game "${card.game}" does not match "${decodedGame}"`);
          }
          return match;
        });
        console.log(`Filtered to ${userCards.length} cards for game ${decodedGame}`);
      }
      
      res.json(userCards);
    } catch (error: any) {
      console.error("Failed to get user cards:", error);
      res.status(500).json({ error: "Failed to fetch cards" });
    }
  });

  // Update card route (for PATCH /api/cards/:id)
  app.patch("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(cardId)) {
        return res.status(400).json({ error: 'Invalid card ID' });
      }

      // Verify the card belongs to the authenticated user
      const userCards = await storage.getUserCards(userId);
      const existingCard = userCards.find(card => card.id === cardId);
      
      if (!existingCard) {
        return res.status(404).json({ error: 'Card not found or unauthorized' });
      }

      // Update the card with provided data
      const updatedCard = await storage.updateUserCard(cardId, req.body);
      res.json(updatedCard);
    } catch (error: any) {
      console.error("Failed to update card:", error);
      res.status(500).json({ error: "Failed to update card" });
    }
  });

  // Delete card route
  app.delete("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(cardId)) {
        return res.status(400).json({ error: 'Invalid card ID' });
      }

      const success = await storage.deleteUserCard(cardId, userId);
      
      if (!success) {
        return res.status(404).json({ error: 'Card not found or unauthorized' });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to delete card:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // Product details route
  app.get('/api/marketplace/product/:id', async (req, res) => {
    try {
      const productId = parseInt(req.params.id);
      if (isNaN(productId)) {
        return res.status(400).json({ error: 'Invalid product ID' });
      }

      // First try to find the product in marketplace listings
      const marketplaceCards = await storage.getMarketplaceListedCards();
      let product = marketplaceCards.find(card => card.id === productId);
      
      // If not found in marketplace, try to find in all user cards
      if (!product) {
        const allUsers = await storage.getAllUsers();
        for (const user of allUsers) {
          const userCards = await storage.getUserCards(user.id);
          const foundCard = userCards.find(card => card.id === productId);
          if (foundCard) {
            product = foundCard;
            break;
          }
        }
      }
      
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      // Enhance product data with seller information
      const seller = await storage.getUser(product.userId);
      const enhancedProduct = {
        ...product,
        cardImage: product.cardImage && product.cardImage !== 'null' ? `/api/images/card/${product.id}` : null,
        originalImage: product.originalImage && product.originalImage !== 'null' ? `/api/images/card/${product.id}` : null,
        sellerName: seller ? `${seller.firstName} ${seller.lastName}` : 'Unknown Seller',
        sellerId: product.userId
      };

      res.json(enhancedProduct);
    } catch (error: any) {
      console.error("Failed to get product details:", error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  });

  // Recommendations endpoint
  app.get('/api/recommendations', async (req, res) => {
    try {
      const marketplaceCards = await storage.getAllMarketplaceCards();
      const userCards = await storage.getUserCards("20999260");
      
      const recommendations = {
        forYou: generateForYouRecommendations(marketplaceCards, userCards),
        trending: generateTrendingRecommendations(marketplaceCards),
        similar: generateSimilarCollectorRecommendations(marketplaceCards, userCards),
        alerts: generatePriceAlertRecommendations(marketplaceCards)
      };

      res.json(recommendations);
    } catch (error: any) {
      console.error("Failed to get recommendations:", error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Card image serving endpoint - public access for marketplace
  app.get('/api/images/card/:id', async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      if (isNaN(cardId)) {
        return res.status(400).json({ error: 'Invalid card ID' });
      }

      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        return res.status(404).json({ error: "Card image not found" });
      }

      // For cards marked as 'has_image', return a placeholder SVG
      if (imageData === 'has_image') {
        const placeholderSvg = `
          <svg width="200" height="280" xmlns="http://www.w3.org/2000/svg">
            <rect width="200" height="280" fill="#f3f4f6" stroke="#d1d5db" stroke-width="2" rx="8"/>
            <rect width="180" height="120" x="10" y="10" fill="#e5e7eb" rx="4"/>
            <text x="100" y="160" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#6b7280">Trading Card</text>
            <text x="100" y="180" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#9ca3af">Image</text>
            <circle cx="100" cy="220" r="20" fill="#ddd6fe"/>
            <text x="100" y="226" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#7c3aed">★</text>
          </svg>
        `;
        
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        return res.send(placeholderSvg);
      }

      // Handle both data URL format and raw base64
      let imageType = 'jpeg'; // default
      let imageBuffer = imageData;
      
      console.log(`Processing image for card ${cardId}, data length: ${imageData.length}, starts with: ${imageData.substring(0, 20)}`);
      
      const base64Match = imageData.match(/^data:image\/([a-zA-Z]*);base64,(.*)$/);
      if (base64Match) {
        // Full data URL format
        imageType = base64Match[1];
        imageBuffer = base64Match[2];
        console.log(`Found data URL format, type: ${imageType}`);
      } else {
        // Raw base64 data - detect format from magic bytes
        if (imageData.startsWith('/9j/') || imageData.startsWith('FFD8')) {
          imageType = 'jpeg';
          console.log('Detected JPEG format from magic bytes');
        } else if (imageData.startsWith('iVBORw0KGgo') || imageData.startsWith('89504E47')) {
          imageType = 'png';
          console.log('Detected PNG format from magic bytes');
        } else if (imageData.startsWith('R0lGODlh') || imageData.startsWith('R0lGODdh')) {
          imageType = 'gif';
          console.log('Detected GIF format from magic bytes');
        } else {
          console.log('Unknown format, defaulting to JPEG');
        }
        imageBuffer = imageData;
      }
      
      let buffer: Buffer;
      try {
        buffer = Buffer.from(imageBuffer, 'base64');
        console.log(`Successfully created buffer of ${buffer.length} bytes`);
      } catch (bufferError) {
        console.error('Failed to create buffer from base64:', bufferError);
        return res.status(400).json({ error: "Invalid base64 image data" });
      }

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

  const httpServer = createServer(app);
  return httpServer;
}

// Recommendation algorithm implementations
function generateForYouRecommendations(availableCards: any[], userCards: any[]) {
  if (!availableCards.length) return [];
  
  const userGames = Array.from(new Set(userCards.map(card => card.game).filter(Boolean)));
  const recommendations = availableCards
    .slice(0, 8)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.setName || "Unknown Set",
      game: card.game || "Unknown",
      estimatedValue: card.estimatedValue || 0,
      cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
      rarity: card.rarity,
      condition: card.condition || "Near Mint",
      confidence: userGames.includes(card.game) ? 85 : 65,
      reason: userGames.includes(card.game) 
        ? `Popular in your ${card.game} collection`
        : "Recommended based on your interests",
      trending: Math.random() > 0.7,
      priceChange: Math.floor(Math.random() * 21) - 10,
      viewCount: Math.floor(Math.random() * 50) + 10
    }));
    
  return recommendations;
}

function generateTrendingRecommendations(availableCards: any[]) {
  if (!availableCards.length) return [];
  
  return availableCards
    .slice(0, 6)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.setName || "Unknown Set",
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
    }));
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
      setName: card.setName || "Unknown Set",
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
    }));
}

function generatePriceAlertRecommendations(availableCards: any[]) {
  if (!availableCards.length) return [];
  
  return availableCards
    .slice(0, 4)
    .map(card => ({
      id: card.id,
      cardName: card.cardName,
      setName: card.setName || "Unknown Set",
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
    .filter(card => card.priceChange < 0);
}

async function searchTCGPlayerPrices(cardData: any) {
  const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
  
  if (!braveApiKey || braveApiKey === "default_key") {
    console.error("No valid Brave Search API key found");
    return {
      current: 15.00,
      range: { low: 10.00, high: 20.00 },
      confidence: 50,
      sources: [{
        platform: 'Default Pricing',
        price: 15.00,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition || 'Near Mint',
        url: 'Internal estimation',
        confidence: 50
      }]
    };
  }

  try {
    const webScrapingService = new BravePriceSearchService(braveApiKey);
    const searchQuery = {
      cardName: cardData.name,
      setName: cardData.set,
      cardNumber: cardData.number,
      game: cardData.game,
      condition: cardData.condition
    };
    
    const searchResults = await webScrapingService.searchCardPricing(searchQuery);
    
    // Extract pricing from enhanced results
    for (const result of searchResults) {
      console.log(`Checking result: ${result.description}`);
      if (result.description?.includes('Market Price:')) {
        const marketPriceMatch = result.description.match(/Market Price:\s*\$?([\d,]*\.?\d+)/i);
        
        if (marketPriceMatch) {
          const marketPrice = parseFloat(marketPriceMatch[1].replace(/,/g, ''));
          console.log(`✓ EXTRACTED AUTHENTIC PRICE: $${marketPrice.toFixed(2)} from TCGPlayer`);
          
          return {
            current: marketPrice,
            range: {
              low: Math.max(0.01, marketPrice * 0.8),
              high: marketPrice * 1.2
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

  // Return default pricing if web scraping fails
  return {
    current: 15.00,
    range: { low: 10.00, high: 20.00 },
    confidence: 50,
    sources: [{
      platform: 'Default Pricing',
      price: 15.00,
      date: new Date().toISOString().split('T')[0],
      condition: cardData.condition || 'Near Mint',
      url: 'Internal estimation',
      confidence: 50
    }]
  };
}