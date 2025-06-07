// Presentation Layer - Collection Controller
// Handles user collection operations

import { Request, Response } from "express";
import { storage } from "../../storage";

export class CollectionController {
  async getUserCards(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        res.status(401).json({ error: "User not authenticated" });
        return;
      }

      const cards = await storage.getUserCardsWithImages(userId);
      res.json(cards);
    } catch (error: any) {
      console.error("Failed to get user cards:", error);
      res.status(500).json({ error: "Failed to fetch user cards" });
    }
  }

  async updateCard(req: Request, res: Response): Promise<void> {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user?.claims?.sub;
      
      if (!userId) {
        res.status(401).json({ error: "User not authenticated" });
        return;
      }

      const updates = req.body;
      const updatedCard = await storage.updateUserCard(cardId, updates);
      res.json(updatedCard);
    } catch (error: any) {
      console.error("Failed to update card:", error);
      res.status(500).json({ error: "Failed to update card" });
    }
  }

  async deleteCard(req: Request, res: Response): Promise<void> {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user?.claims?.sub;
      
      if (!userId) {
        res.status(401).json({ error: "User not authenticated" });
        return;
      }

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
  }

  async getCardImage(req: Request, res: Response): Promise<void> {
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
  }

  async getUserAnalyses(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        res.status(401).json({ error: "User not authenticated" });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getUserAnalyses(userId, limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get user analyses:", error);
      res.status(500).json({ error: "Failed to fetch analyses" });
    }
  }

  async getRecentAnalyses(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getRecentAnalyses(limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Failed to get recent analyses:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  }
}