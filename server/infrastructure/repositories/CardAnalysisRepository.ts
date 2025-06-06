// Infrastructure Repository - Adapts domain to storage layer
import { ICardAnalysisRepository } from '../../application/handlers/AnalyzeCardHandler';
import { CardAnalysis } from '../../domain/entities/Card';
import { storage } from '../../storage';

export class CardAnalysisRepository implements ICardAnalysisRepository {
  async save(analysis: Omit<CardAnalysis, 'id'>, userId?: string, imageData?: { buffer: Buffer, mimeType: string }): Promise<CardAnalysis> {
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

    // Automatically add the analyzed card to user's inventory
    if (userId) {
      try {
        const userCardData = {
          userId: userId,
          analysisId: savedAnalysis.id,
          cardName: analysis.card.name,
          cardNumber: analysis.card.number,
          condition: analysis.card.condition || 'Near Mint',
          quantity: 1,
          estimatedValue: Math.round(analysis.pricing.current * 100), // Convert to cents
          forTrade: false,
          forSale: false,
          cardImage: imageData ? imageData.buffer.toString('base64') : null,
          description: `${analysis.card.set || ''} - ${analysis.card.rarity || ''}`.trim().replace(/^- | -$/, '') || null,
          personalNotes: `Analyzed on ${new Date().toLocaleDateString()}`
        };

        await storage.addUserCard(userCardData);
        console.log(`Card "${analysis.card.name}" automatically added to user's collection`);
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