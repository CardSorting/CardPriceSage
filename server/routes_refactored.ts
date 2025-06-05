// Clean Architecture Routes - Integration layer
import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { DependencyContainer } from "./infrastructure/DependencyContainer";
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
  // Initialize dependency container following Clean Architecture
  const container = DependencyContainer.getInstance();
  const cardAnalysisController = container.getCardAnalysisController();

  // Card analysis endpoint using Clean Architecture
  app.post("/api/claude/chat", upload.single('image'), async (req, res) => {
    await cardAnalysisController.analyzeCard(req as any, res);
  });

  // Get recent analyses - keeping existing functionality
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
        image: null
      }));

      res.json(formattedAnalyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  // Get specific analysis - keeping existing functionality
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