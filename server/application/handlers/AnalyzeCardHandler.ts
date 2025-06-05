// Application Service - Orchestrates domain services and infrastructure
import { AnalyzeCardCommand, AnalyzeCardResult } from '../commands/AnalyzeCardCommand';
import { ICardIdentificationService, IPriceExtractionService, IPricingCalculationService } from '../../domain/services/ICardIdentificationService';
import { IPriceSearchService } from '../../domain/services/IPriceSearchService';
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
    const priceSources = await this.priceExtractionService.extractPrices(searchResults, card);
    const pricing = this.pricingCalculationService.calculatePricing(priceSources, card);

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
}