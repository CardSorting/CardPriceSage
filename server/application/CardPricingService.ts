// Application Service - Card Pricing Orchestrator
// Following Clean Architecture and CQRS principles

import { IPriceSearchService, SearchQuery } from '../domain/services/IPriceSearchService';
import { IPriceExtractionService, ExtractionContext } from '../domain/services/IPriceExtractionService';
import { IPricingCalculationService, CalculatedPricing } from '../domain/services/IPricingCalculationService';

export interface CardPricingQuery {
  readonly cardName: string;
  readonly setName?: string;
  readonly cardNumber?: string;
  readonly game?: string;
  readonly condition?: string;
  readonly rarity?: string;
}

export class CardPricingService {
  constructor(
    private readonly searchService: IPriceSearchService,
    private readonly extractionService: IPriceExtractionService,
    private readonly calculationService: IPricingCalculationService
  ) {}

  async getPricing(query: CardPricingQuery): Promise<CalculatedPricing> {
    console.log(`Starting pricing analysis for: ${query.cardName}`);
    
    try {
      // Phase 1: Execute search strategies
      const searchQuery = this.buildSearchQuery(query);
      const searchResults = await this.searchService.executeMultipleSearchStrategies(searchQuery);
      
      console.log(`Search completed: ${searchResults.length} results found`);
      
      if (searchResults.length === 0) {
        console.log('No search results found, returning empty pricing');
        return this.calculationService.calculatePricing([], query);
      }

      // Phase 2: Extract pricing data from results
      const extractionContext = this.buildExtractionContext(query);
      const allPriceMatches = [];

      for (const result of searchResults) {
        const relevanceScore = this.extractionService.calculateRelevanceScore(result, extractionContext);
        
        if (relevanceScore > 15) { // Only process relevant results
          const priceMatches = this.extractionService.extractPricesFromResult(result, extractionContext);
          allPriceMatches.push(...priceMatches);
          
          console.log(`Extracted ${priceMatches.length} prices from: ${result.title.substring(0, 50)}... (relevance: ${relevanceScore.toFixed(1)})`);
        }
      }

      console.log(`Total price matches extracted: ${allPriceMatches.length}`);

      // Phase 3: Calculate final pricing
      const calculatedPricing = this.calculationService.calculatePricing(allPriceMatches, query);
      
      console.log(`Pricing calculation complete: $${calculatedPricing.current} (confidence: ${calculatedPricing.confidence}%)`);
      
      return calculatedPricing;

    } catch (error) {
      console.error('Error in pricing service:', error);
      return this.calculationService.calculatePricing([], query);
    }
  }

  private buildSearchQuery(query: CardPricingQuery): SearchQuery {
    return {
      cardName: query.cardName,
      setName: query.setName,
      cardNumber: query.cardNumber,
      game: query.game,
      condition: query.condition
    };
  }

  private buildExtractionContext(query: CardPricingQuery): ExtractionContext {
    return {
      cardName: query.cardName,
      setName: query.setName,
      cardNumber: query.cardNumber,
      game: query.game,
      condition: query.condition
    };
  }
}