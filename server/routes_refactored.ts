// Clean Architecture Routes with Replit Auth - Integration layer
import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { DependencyContainer } from "./infrastructure/DependencyContainer";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { storage } from "./storage";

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

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup Replit Auth middleware
  await setupAuth(app);

  // Initialize dependency container following Clean Architecture
  const container = DependencyContainer.getInstance();
  const cardAnalysisController = container.getCardAnalysisController();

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

  // Card analysis endpoint with user association
  app.post("/api/claude/chat", isAuthenticated, upload.single('image'), async (req: any, res) => {
    const userId = req.user.claims.sub;
    // Add userId to the request for the controller
    req.userId = userId;
    await cardAnalysisController.analyzeCard(req, res);
  });

  // User's card inventory management with image association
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

  app.post("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cardData = { ...req.body, userId };
      const newCard = await storage.addUserCard(cardData);
      res.json(newCard);
    } catch (error: any) {
      console.error("Failed to add card:", error);
      res.status(500).json({ error: "Failed to add card" });
    }
  });

  // Add card to inventory from analysis
  app.post("/api/cards/from-analysis/:analysisId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analysisId = parseInt(req.params.analysisId);
      const { quantity = 1, personalNotes, forTrade = false, forSale = false } = req.body;
      
      const analysis = await storage.getCardAnalysis(analysisId);
      if (!analysis || analysis.userId !== userId) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      const cardData = {
        userId,
        analysisId,
        cardName: analysis.cardName || "Unknown Card",
        cardNumber: analysis.cardNumber,
        condition: analysis.condition,
        quantity,
        personalNotes,
        forTrade,
        forSale,
        estimatedValue: analysis.currentPrice,
        cardImage: analysis.originalImage, // Copy image from analysis
      };

      const newCard = await storage.addUserCard(cardData);
      res.json(newCard);
    } catch (error: any) {
      console.error("Failed to add card from analysis:", error);
      res.status(500).json({ error: "Failed to add card to inventory" });
    }
  });

  app.put("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      const cardId = parseInt(req.params.id);
      const deleted = await storage.deleteUserCard(cardId, userId);
      res.json({ success: deleted });
    } catch (error: any) {
      console.error("Failed to delete card:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // User's analysis history
  app.get("/api/analyses/my", isAuthenticated, async (req: any, res) => {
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

  // Categories and card sets
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error: any) {
      console.error("Failed to get categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get("/api/card-sets", async (req, res) => {
    try {
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      const cardSets = await storage.getCardSets(categoryId);
      res.json(cardSets);
    } catch (error: any) {
      console.error("Failed to get card sets:", error);
      res.status(500).json({ error: "Failed to fetch card sets" });
    }
  });

  // Public recent analyses (no auth required)
  app.get("/api/analyses/recent", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getRecentAnalyses(limit);
      
      const formattedAnalyses = analyses.map(analysis => ({
        id: analysis.id,
        name: analysis.cardName || "Unknown Card",
        price: analysis.currentPrice ? (analysis.currentPrice / 100).toFixed(2) : "Unknown",
        date: analysis.createdAt.toISOString(),
      }));

      res.json(formattedAnalyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}