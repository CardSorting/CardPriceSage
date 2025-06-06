// Infrastructure Repository - Adapts domain to storage layer
import { ICardAnalysisRepository } from '../../application/handlers/AnalyzeCardHandler';
import { storage } from '../../storage';

export class CardAnalysisRepository implements ICardAnalysisRepository {
  async save(analysis: any, userId?: string, imageData?: { buffer: Buffer, mimeType: string }): Promise<any> {
    const insertData = {
      userId: userId || null,
      fileName: analysis.fileName,
      originalImage: imageData ? imageData.buffer.toString('base64') : null,
      imageMimeType: imageData?.mimeType || null,
      imageSize: imageData?.buffer.length || null,
      cardName: analysis.card.name,
      cardNumber: analysis.card.number || null,
      rarity: analysis.card.rarity || null,
      year: analysis.card.year || null,
      condition: analysis.card.condition || null,
      game: analysis.card.game || null,
      language: analysis.card.language || null,
      currentPrice: Math.round(analysis.pricing.current * 100),
      priceRange: {
        low: Math.round(analysis.pricing.range.low * 100),
        high: Math.round(analysis.pricing.range.high * 100)
      },
      confidence: analysis.pricing.confidence,
      priceSources: analysis.pricing.sources as any,
      analysisData: {
        claudeResponse: 'Card identified via Clean Architecture',
        searchResults: []
      }
    };

    const savedAnalysis = await storage.createCardAnalysis(insertData);

    // Note: Card inventory management is handled in the main routes.ts file
    // This ensures cards are added to seller inventory with proper forSale flags

    return {
      id: savedAnalysis.id,
      card: analysis.card,
      pricing: analysis.pricing,
      fileName: analysis.fileName,
      createdAt: savedAnalysis.createdAt
    };
  }
}