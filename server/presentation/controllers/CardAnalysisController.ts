// Presentation Layer - Card Analysis Controller
// Handles HTTP requests and responses for card analysis operations

import { Request, Response } from "express";
import { CardAnalysisService } from "../../application/services/CardAnalysisService";
import { AnalysisResponse } from "@shared/schema";

export class CardAnalysisController {
  constructor(private readonly cardAnalysisService: CardAnalysisService) {}

  async analyzeCard(req: any, res: Response): Promise<void> {
    try {
      const { buffer, originalname, mimetype } = req.file;
      const userId = req.user.claims.sub;

      console.log(`=== CARD ANALYSIS START ===`);
      console.log(`User: ${userId}`);
      console.log(`File: ${originalname} (${mimetype}, ${buffer.length} bytes)`);

      const result = await this.cardAnalysisService.analyzeCard({
        fileName: originalname,
        imageBuffer: buffer,
        mimeType: mimetype,
        userId: userId
      });

      res.json(result);
    } catch (error: any) {
      console.error("Card analysis error:", error);
      res.status(500).json({ 
        error: "Failed to analyze card",
        details: error.message 
      });
    }
  }
}