// Presentation Layer - Express controller following Clean Architecture
import { Request, Response } from 'express';
import { AnalyzeCardHandler } from '../../application/handlers/AnalyzeCardHandler';
import { AnalyzeCardCommand } from '../../application/commands/AnalyzeCardCommand';

export class CardAnalysisController {
  constructor(private readonly analyzeCardHandler: AnalyzeCardHandler) {}

  async analyzeCard(req: Request & { file?: any, userId?: string }, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({ error: "No image file provided" });
        return;
      }

      const { buffer, originalname, mimetype } = req.file;
      const message = req.body.message || "Identify this trading card";
      const userId = req.userId;

      const command: AnalyzeCardCommand = {
        imageBuffer: buffer,
        mimeType: mimetype,
        fileName: originalname,
        message
      };

      const result = await this.analyzeCardHandler.handle(command, userId);

      res.json({
        card: result.card,
        pricing: result.pricing,
        analysisId: result.analysisId
      });

    } catch (error: any) {
      console.error("Card analysis error:", error);
      res.status(500).json({ 
        error: "Failed to analyze card",
        details: error.message 
      });
    }
  }
}