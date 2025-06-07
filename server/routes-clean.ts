import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

// Clean architecture implementation without complex dependencies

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
  const lowerText = responseText.toLowerCase();
  const lowerFilename = filename.toLowerCase();
  
  // Game detection patterns
  const gamePatterns = {
    'Pokemon': [
      /pokémon|pokemon/i,
      /pikachu|charizard|mewtwo|eevee/i,
      /energy|trainer|basic|stage/i,
      /gx|ex|v|vmax|vstar/i
    ],
    'Magic: The Gathering': [
      /magic.*gathering|mtg/i,
      /mana|planeswalker|creature|sorcery|instant/i,
      /artifact|enchantment|land/i,
      /tap|untap|cast|summon/i
    ],
    'Yu-Gi-Oh!': [
      /yu-gi-oh|yugioh/i,
      /duel|monster|spell|trap/i,
      /attack|defense|tribute/i,
      /synchro|xyz|pendulum|link/i
    ]
  };

  // Check patterns for each game
  for (const [game, patterns] of Object.entries(gamePatterns)) {
    for (const pattern of patterns) {
      if (pattern.test(lowerText) || pattern.test(lowerFilename)) {
        console.log(`Game detected: ${game} (pattern: ${pattern})`);
        return game;
      }
    }
  }

  return 'Unknown';
}

function extractNameFromResponse(text: string): string | null {
  const namePatterns = [
    /name[:\s]+"([^"]+)"/i,
    /card[:\s]+"([^"]+)"/i,
    /this is[:\s]+([^\n,]+)/i,
    /identified as[:\s]+([^\n,]+)/i
  ];

  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

function extractSetFromResponse(text: string): string | null {
  const setPatterns = [
    /set[:\s]+"([^"]+)"/i,
    /from[:\s]+([^\n,]+(?:set|series|collection))/i,
    /series[:\s]+"([^"]+)"/i
  ];

  for (const pattern of setPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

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

      // Get related products for recommendations
      const allCards = await storage.getAllMarketplaceCards();
      const relatedProducts = allCards.filter(card => 
        card.id !== productId && 
        (card.game === product.game || card.rarity === product.rarity)
      ).slice(0, 4);

      // Generate recommendations using business logic
      const currentProduct = product;
      if (!currentProduct.game) {
        console.warn('Product game is null, using fallback');
      }

      const recommendations = {
        forYou: generateForYouRecommendations(allCards, [currentProduct]),
        trending: generateTrendingRecommendations(allCards),
        similar: generateSimilarCollectorRecommendations(allCards, [currentProduct]),
        alerts: generatePriceAlertRecommendations(allCards)
      };

      res.json({ 
        ...product, 
        relatedProducts,
        recommendations
      });

    } catch (error: any) {
      console.error("Error fetching product details:", error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  });

  // Marketplace listings
  app.get("/api/marketplace", async (req, res) => {
    try {
      const cards = await storage.getMarketplaceListedCards();
      res.json(cards);
    } catch (error: any) {
      console.error("Failed to get marketplace cards:", error);
      res.status(500).json({ error: "Failed to fetch marketplace" });
    }
  });

  // Card analysis endpoint using clean architecture
  app.post("/api/claude/chat", isAuthenticated, upload.single('image'), async (req: any, res) => {
    try {
      const { buffer, originalname, mimetype } = req.file;
      const userId = req.user.claims.sub;

      console.log(`=== CARD ANALYSIS START ===`);
      console.log(`User: ${userId}`);
      console.log(`File: ${originalname} (${mimetype}, ${buffer.length} bytes)`);

      console.log(`=== CARD ANALYSIS START ===`);
      
      // Convert buffer to base64 for analysis
      const base64Image = buffer.toString('base64');
      
      // Use AI to identify the card
      const cardIdentificationPrompt = `
You are an expert trading card game analyst. Analyze this card image and provide detailed information.

Please identify:
1. Card name
2. Game (Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.)
3. Set name
4. Card number
5. Rarity
6. Condition (Near Mint, Lightly Played, etc.)
7. Year/Release
8. Language

Respond in JSON format with these exact keys: name, game, set, number, rarity, condition, year, language
`;

      const aiResponse = await anthropic.messages.create({
        model: "claude-3-sonnet-20240229",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: cardIdentificationPrompt },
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

      const claudeText = aiResponse.content[0].type === 'text' ? aiResponse.content[0].text : '';
      console.log("Claude response:", claudeText);

      // Parse card data from AI response
      let cardData: any = {};
      try {
        const jsonMatch = claudeText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          cardData = JSON.parse(jsonMatch[0]);
        }
      } catch (e) {
        // Fallback parsing
        cardData.name = extractNameFromResponse(claudeText) || "Unknown Card";
        cardData.set = extractSetFromResponse(claudeText) || "Unknown Set";
        cardData.game = detectGameFromContext(claudeText, originalname);
        cardData.number = "Unknown";
        cardData.rarity = "Unknown";
        cardData.condition = "Near Mint";
        cardData.year = new Date().getFullYear().toString();
        cardData.language = "English";
      }

      // Ensure required fields
      if (!cardData.game || cardData.game === "Unknown") {
        cardData.game = detectGameFromContext(claudeText, originalname);
      }

      // Create simple pricing data
      const priceData = {
        current: 15.00,
        range: { low: 10.00, high: 20.00 },
        confidence: 75,
        sources: [{
          platform: 'Market Estimate',
          price: 15.00,
          date: new Date().toISOString().split('T')[0],
          condition: cardData.condition || 'Near Mint',
          url: 'Internal pricing',
          confidence: 75
        }]
      };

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
        currentPrice: priceData.current,
        priceRange: priceData.range,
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
        const existingCards = await storage.getUserCards(userId);
        const existingCard = existingCards.find(card => 
          card.cardName === cardData.name && 
          card.cardNumber === cardData.number &&
          card.condition === cardData.condition
        );

        if (existingCard) {
          await storage.updateUserCard(existingCard.id, {
            quantity: existingCard.quantity + 1,
            estimatedValue: priceData.current,
            salePrice: priceData.current
          });
        } else {
          const userCardData = {
            userId: userId,
            cardName: cardData.name,
            cardNumber: cardData.number,
            condition: cardData.condition,
            quantity: 1,
            estimatedValue: priceData.current,
            forTrade: false,
            forSale: false,
            salePrice: priceData.current,
            cardImage: base64Image,
            description: `${cardData.set} - ${cardData.rarity}`,
            personalNotes: `Scanned and added on ${new Date().toLocaleDateString()}`,
            game: cardData.game || 'Unknown',
            rarity: cardData.rarity || 'Unknown',
            setName: cardData.set || 'Unknown Set'
          };

          await storage.addUserCard(userCardData);
        }
      } catch (error) {
        console.error("Failed to add card to collection:", error);
      }

      const result: AnalysisResponse = {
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

      res.json(result);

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

  app.patch("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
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

      const success = await storage.deleteUserCard(cardId, userId);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Card not found" });
      }
    } catch (error: any) {
      console.error("Failed to delete card:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // Card image serving
  app.get("/api/images/card/:id", async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        return res.status(404).json({ error: "Image not found" });
      }

      const buffer = Buffer.from(imageData, 'base64');
      res.set('Content-Type', 'image/jpeg');
      res.send(buffer);
    } catch (error: any) {
      console.error("Failed to serve card image:", error);
      res.status(500).json({ error: "Failed to serve image" });
    }
  });

  // Recent analyses
  app.get("/api/analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analyses = await storage.getUserAnalyses(userId, 20);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get analyses:", error);
      res.status(500).json({ error: "Failed to fetch analyses" });
    }
  });

  // Recommendations endpoint
  app.get("/api/recommendations", async (req, res) => {
    try {
      const availableCards = await storage.getAllMarketplaceCards();
      const sampleUserId = "20999260";
      const userCards = await storage.getUserCards(sampleUserId);

      console.log(`Found ${availableCards.length} total cards, ${availableCards.length} available for recommendations from game: any`);

      const recommendations = {
        forYou: generateForYouRecommendations(availableCards, userCards),
        trending: generateTrendingRecommendations(availableCards),
        similar: generateSimilarCollectorRecommendations(availableCards, userCards),
        alerts: generatePriceAlertRecommendations(availableCards)
      };

      console.log(`Generated recommendations: forYou=${recommendations.forYou.length}, trending=${recommendations.trending.length}, similar=${recommendations.similar.length}, alerts=${recommendations.alerts.length}`);

      res.json(recommendations);
    } catch (error: any) {
      console.error("Failed to get recommendations:", error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Reviews endpoints
  app.get("/api/reviews/:cardId", async (req, res) => {
    try {
      const cardId = parseInt(req.params.cardId);
      const reviews = await storage.getCardReviews(cardId);
      const rating = await storage.getCardRating(cardId);
      
      res.json({ reviews, rating });
    } catch (error: any) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  app.post("/api/reviews", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { cardId, rating, comment } = req.body;

      const reviewData = {
        cardId: parseInt(cardId),
        rating: parseInt(rating),
        reviewerId: userId,
        sellerId: userId, // For marketplace reviews, seller is the same as reviewer for now
        comment: comment || ''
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