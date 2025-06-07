// Modular Routes - Clean Architecture Implementation
// Integrates controllers with proper dependency injection

import { Express, Server } from "express";
import multer from "multer";
import { isAuthenticated } from "../../replitAuth";
import { CardAnalysisService } from "../../application/services/CardAnalysisService";
import { MarketplaceService } from "../../application/services/MarketplaceService";
import { CardAnalysisController } from "../controllers/CardAnalysisController";
import { MarketplaceController } from "../controllers/MarketplaceController";
import { CollectionController } from "../controllers/CollectionController";
import { storage } from "../../storage";

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

export async function registerModularRoutes(app: Express): Promise<Server> {
  // Initialize services and controllers
  const cardAnalysisService = new CardAnalysisService();
  const marketplaceService = new MarketplaceService();
  
  const cardAnalysisController = new CardAnalysisController(cardAnalysisService);
  const marketplaceController = new MarketplaceController(marketplaceService);
  const collectionController = new CollectionController();

  // Card Analysis Routes
  app.post('/api/analyze-card', 
    isAuthenticated, 
    upload.single('file'), 
    (req, res) => cardAnalysisController.analyzeCard(req, res)
  );

  // Marketplace Routes
  app.get('/api/marketplace', (req, res) => marketplaceController.getMarketplaceListings(req, res));
  app.get('/api/recommendations', (req, res) => marketplaceController.getRecommendations(req, res));
  app.get('/api/product/:id', (req, res) => marketplaceController.getProductDetails(req, res));

  // Collection Management Routes
  app.get('/api/user/cards', isAuthenticated, (req, res) => collectionController.getUserCards(req, res));
  app.put('/api/user/cards/:id', isAuthenticated, (req, res) => collectionController.updateCard(req, res));
  app.delete('/api/user/cards/:id', isAuthenticated, (req, res) => collectionController.deleteCard(req, res));
  app.get('/api/images/card/:id', (req, res) => collectionController.getCardImage(req, res));

  // Analysis History Routes
  app.get('/api/user/analyses', isAuthenticated, (req, res) => collectionController.getUserAnalyses(req, res));
  app.get('/api/analyses/recent', (req, res) => collectionController.getRecentAnalyses(req, res));

  // Additional utility routes
  app.get('/api/categories', async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error("Failed to get categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get('/api/card-sets', async (req, res) => {
    try {
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      const cardSets = await storage.getCardSets(categoryId);
      res.json(cardSets);
    } catch (error) {
      console.error("Failed to get card sets:", error);
      res.status(500).json({ error: "Failed to fetch card sets" });
    }
  });

  // Review system routes
  app.get('/api/cards/:id/reviews', async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const reviews = await storage.getCardReviews(cardId);
      res.json(reviews);
    } catch (error) {
      console.error("Failed to get reviews:", error);
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  app.post('/api/cards/:id/reviews', isAuthenticated, async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user?.claims?.sub;
      const { rating, comment } = req.body;

      if (!userId) {
        res.status(401).json({ error: "User not authenticated" });
        return;
      }

      const review = await storage.createReview({
        cardId,
        userId,
        rating,
        comment
      });

      res.json(review);
    } catch (error) {
      console.error("Failed to create review:", error);
      res.status(500).json({ error: "Failed to create review" });
    }
  });

  app.get('/api/cards/:id/rating', async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const rating = await storage.getCardRating(cardId);
      res.json(rating);
    } catch (error) {
      console.error("Failed to get rating:", error);
      res.status(500).json({ error: "Failed to fetch rating" });
    }
  });

  // Seller information routes
  app.get('/api/sellers/:id', async (req, res) => {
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

  app.get('/api/sellers/:id/cards', async (req, res) => {
    try {
      const sellerId = req.params.id;
      const cards = await storage.getSellerCards(sellerId);
      res.json(cards);
    } catch (error) {
      console.error("Failed to get seller cards:", error);
      res.status(500).json({ error: "Failed to fetch seller cards" });
    }
  });

  console.log("✅ Modular routes registered successfully");
  return {} as Server;
}