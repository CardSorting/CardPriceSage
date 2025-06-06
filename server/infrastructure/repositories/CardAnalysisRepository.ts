// Infrastructure Repository - Adapts domain to storage layer
import { ICardAnalysisRepository } from '../../application/handlers/AnalyzeCardHandler';
import { storage } from '../../storage';
import { CollectionService } from '../../services/CollectionService';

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

    // Automatically add the analyzed card to user's inventory using CollectionService
    if (userId) {
      try {
        const collectionService = CollectionService.getInstance();
        
        const cardData = {
          name: analysis.card.name,
          set: analysis.card.set,
          number: analysis.card.number,
          rarity: analysis.card.rarity,
          condition: analysis.card.condition,
          game: analysis.card.game,
          language: analysis.card.language || 'en',
          year: analysis.card.year
        };

        const pricingData = {
          current: analysis.pricing.current,
          range: analysis.pricing.range,
          confidence: analysis.pricing.confidence,
          sources: analysis.pricing.sources
        };

        await collectionService.addCardToCollection(
          userId,
          cardData,
          pricingData,
          savedAnalysis.id,
          imageData ? imageData.buffer.toString('base64') : undefined
        );

        console.log(`Card "${analysis.card.name}" automatically added to user's collection via CollectionService`);
      } catch (collectionError) {
        console.error("Failed to add card to collection after analysis:", collectionError);
        // Continue with analysis response even if collection save fails
      }
    }

    return {
      id: savedAnalysis.id,
      card: analysis.card,
      pricing: analysis.pricing,
      fileName: analysis.fileName,
      createdAt: savedAnalysis.createdAt
    };
  }
}