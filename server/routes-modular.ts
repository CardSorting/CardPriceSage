import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer } from "ws";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

// Import modular services
import { CardAnalysisService } from "./application/services/CardAnalysisService";
import { MarketplaceService } from "./application/services/MarketplaceService";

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

// Initialize services
const cardAnalysisService = new CardAnalysisService();
const marketplaceService = new MarketplaceService();

export async function registerRoutes(app: Express): Promise<Server> {
  await setupAuth(app);

  // ===== CARD ANALYSIS ENDPOINTS =====
  
  // Card scanning and analysis - primary functionality
  app.post("/api/analyze-card", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const { buffer, originalname, mimetype } = req.file;
      const userId = req.user.claims.sub;

      console.log(`=== CARD ANALYSIS START ===`);
      console.log(`User: ${userId}`);
      console.log(`File: ${originalname} (${mimetype}, ${buffer.length} bytes)`);

      const result = await cardAnalysisService.analyzeCard({
        fileName: originalname,
        imageBuffer: buffer,
        mimeType: mimetype,
        userId: userId
      });

      console.log(`=== CARD ANALYSIS COMPLETE ===`);
      console.log(`Card: ${result.card.name} - ${result.card.set}`);
      console.log(`Price: $${result.pricing.current}`);

      res.json(result);
    } catch (error: any) {
      console.error("Card analysis error:", error);
      res.status(500).json({ 
        error: "Failed to analyze card",
        details: error.message 
      });
    }
  });

  // ===== MARKETPLACE ENDPOINTS =====
  
  // Get marketplace listings
  app.get("/api/marketplace", async (req, res) => {
    try {
      const cards = await marketplaceService.getMarketplaceListings();
      res.json(cards);
    } catch (error: any) {
      console.error("Failed to get marketplace cards:", error);
      res.status(500).json({ error: "Failed to fetch marketplace" });
    }
  });

  // Get recommendations
  app.get("/api/recommendations", async (req, res) => {
    try {
      const recommendations = await marketplaceService.getRecommendations();
      res.json(recommendations);
    } catch (error: any) {
      console.error("Failed to get recommendations:", error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Get product details
  app.get("/api/product/:id", async (req, res) => {
    try {
      const productId = parseInt(req.params.id);
      if (isNaN(productId)) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }

      const product = await marketplaceService.getProductDetails(productId);
      
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      res.json(product);
    } catch (error: any) {
      console.error("Error fetching product details:", error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  });

  // ===== USER COLLECTION ENDPOINTS =====
  
  // Get user's cards
  app.get("/api/user/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cards = await storage.getUserCardsWithImages(userId);
      res.json(cards);
    } catch (error: any) {
      console.error("Failed to get user cards:", error);
      res.status(500).json({ error: "Failed to fetch user cards" });
    }
  });

  // Update card details
  app.put("/api/user/cards/:id", isAuthenticated, async (req: any, res) => {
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

  // Delete card from collection
  app.delete("/api/user/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      const success = await storage.deleteUserCard(cardId, userId);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Card not found or not authorized" });
      }
    } catch (error: any) {
      console.error("Failed to delete card:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // Get card image
  app.get("/api/images/card/:id", async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        res.status(404).json({ error: "Image not found" });
        return;
      }

      const imageBuffer = Buffer.from(imageData, 'base64');
      res.set('Content-Type', 'image/jpeg');
      res.set('Cache-Control', 'public, max-age=86400');
      res.send(imageBuffer);
    } catch (error: any) {
      console.error("Failed to get card image:", error);
      res.status(500).json({ error: "Failed to fetch image" });
    }
  });

  // ===== ANALYSIS HISTORY ENDPOINTS =====
  
  // Get user's analysis history
  app.get("/api/user/analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getUserAnalyses(userId, limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get user analyses:", error);
      res.status(500).json({ error: "Failed to fetch analyses" });
    }
  });

  // Get recent analyses (public)
  app.get("/api/analyses/recent", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getRecentAnalyses(limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  // ===== METADATA ENDPOINTS =====
  
  // Get categories
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error("Failed to get categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  // Get card sets
  app.get("/api/card-sets", async (req, res) => {
    try {
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      const cardSets = await storage.getCardSets(categoryId);
      res.json(cardSets);
    } catch (error) {
      console.error("Failed to get card sets:", error);
      res.status(500).json({ error: "Failed to fetch card sets" });
    }
  });

  // ===== REVIEW SYSTEM ENDPOINTS =====
  
  // Get card reviews
  app.get("/api/cards/:id/reviews", async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const reviews = await storage.getCardReviews(cardId);
      res.json(reviews);
    } catch (error) {
      console.error("Failed to get reviews:", error);
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  // Create card review
  app.post("/api/cards/:id/reviews", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const { rating, comment } = req.body;

      const review = await storage.createReview({
        cardId,
        reviewerId: userId,
        sellerId: userId, // For now, assume reviewer is also seller
        rating,
        comment
      });

      res.json(review);
    } catch (error) {
      console.error("Failed to create review:", error);
      res.status(500).json({ error: "Failed to create review" });
    }
  });

  // Get card rating summary
  app.get("/api/cards/:id/rating", async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const rating = await storage.getCardRating(cardId);
      res.json(rating);
    } catch (error) {
      console.error("Failed to get rating:", error);
      res.status(500).json({ error: "Failed to fetch rating" });
    }
  });

  // ===== SELLER ENDPOINTS =====
  
  // Get seller information
  app.get("/api/sellers/:id", async (req, res) => {
    try {
      const sellerId = req.params.id;
      const sellerInfo = await storage.getSellerInfo(sellerId);
      
      if (!sellerInfo) {
        res.status(404).json({ error: "Seller not found" });
        return;
      }

      res.json(sellerInfo);
    } catch (error) {
      console.error("Failed to get seller info:", error);
      res.status(500).json({ error: "Failed to fetch seller info" });
    }
  });

  // Get seller's cards
  app.get("/api/sellers/:id/cards", async (req, res) => {
    try {
      const sellerId = req.params.id;
      const cards = await storage.getSellerCards(sellerId);
      res.json(cards);
    } catch (error) {
      console.error("Failed to get seller cards:", error);
      res.status(500).json({ error: "Failed to fetch seller cards" });
    }
  });

  // ===== WEBSOCKET SETUP =====
  
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws: any) => {
    console.log('WebSocket client connected');
    
    ws.on('message', (message: any) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('Received message:', data);
        
        // Echo back for now - can be enhanced for real-time features
        ws.send(JSON.stringify({ 
          type: 'echo', 
          data,
          timestamp: new Date().toISOString() 
        }));
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });
  });

  console.log("✅ Modular routes registered successfully");
  console.log("📊 Available endpoints:");
  console.log("  - POST /api/analyze-card (Card scanning)");
  console.log("  - GET  /api/marketplace (Marketplace listings)");
  console.log("  - GET  /api/recommendations (AI recommendations)");
  console.log("  - GET  /api/user/cards (User collection)");
  console.log("  - GET  /api/product/:id (Product details)");

  return server;
}