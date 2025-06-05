// Application Service - Orchestrates domain services and infrastructure
import { AnalyzeCardCommand, AnalyzeCardResult } from '../commands/AnalyzeCardCommand';
import { ICardIdentificationService } from '../../domain/services/ICardIdentificationService';
import { IPriceSearchService } from '../../domain/services/IPriceSearchService';
import { IPriceExtractionService } from '../../domain/services/IPriceExtractionService';
import { IPricingCalculationService } from '../../domain/services/IPricingCalculationService';
import { CardAnalysis } from '../../domain/entities/Card';

export interface ICardAnalysisRepository {
  save(analysis: Omit<CardAnalysis, 'id'>, userId?: string, imageData?: { buffer: Buffer, mimeType: string }): Promise<CardAnalysis>;
}

export class AnalyzeCardHandler {
  constructor(
    private readonly cardIdentificationService: ICardIdentificationService,
    private readonly priceSearchService: IPriceSearchService,
    private readonly priceExtractionService: IPriceExtractionService,
    private readonly pricingCalculationService: IPricingCalculationService,
    private readonly repository: ICardAnalysisRepository
  ) {}

  async handle(command: AnalyzeCardCommand, userId?: string): Promise<AnalyzeCardResult> {
    // Single Responsibility: Each service handles one aspect
    const card = await this.cardIdentificationService.identifyCard(
      command.imageBuffer, 
      command.mimeType
    );

    const searchQuery = {
      cardName: card.name,
      setName: card.set,
      cardNumber: card.number,
      game: card.game,
      condition: card.condition,
      rarity: card.rarity
    };
    const searchResults = await this.priceSearchService.searchCardPricing(searchQuery);
    const pricing = this.extractScrapedPricing(searchResults);

    const analysis = await this.repository.save({
      card,
      pricing,
      fileName: command.fileName,
      createdAt: new Date()
    }, userId, {
      buffer: command.imageBuffer,
      mimeType: command.mimeType
    });

    return {
      analysisId: analysis.id,
      card: analysis.card,
      pricing: analysis.pricing
    };
  }

  private extractScrapedPricing(searchResults: any[]): any {
    // Look for authentic scraped pricing data
    for (const result of searchResults) {
      if (result.description?.includes('Market Price:') || result.description?.includes('Market $')) {
        const marketPriceMatch = result.description.match(/Market (?:Price:\s*)?\$?([\d,]+\.?\d*)/i);
        
        if (marketPriceMatch) {
          const marketPrice = parseFloat(marketPriceMatch[1].replace(/,/g, ''));
          console.log(`Using authentic market price: $${marketPrice.toFixed(2)}`);
          
          return {
            current: Math.round(marketPrice * 100) / 100,
            range: {
              low: Math.round(marketPrice * 100) / 100,
              high: Math.round(marketPrice * 100) / 100
            },
            confidence: 98,
            sources: [{
              platform: 'TCGPlayer',
              price: marketPrice,
              date: new Date().toISOString(),
              condition: 'Near Mint',
              url: result.url,
              confidence: 98
            }]
          };
        }
      }
    }

    // Fallback if no scraped data found
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: []
    };
  }
}