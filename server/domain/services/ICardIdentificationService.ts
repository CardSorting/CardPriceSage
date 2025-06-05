// Domain Service Interface - Business logic contracts
import { Card } from '../entities/Card';

export interface ICardIdentificationService {
  identifyCard(imageBuffer: Buffer, mimeType: string): Promise<Card>;
}

export interface SearchResult {
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly snippet: string;
}

export interface IPriceSearchService {
  searchPrices(card: Card): Promise<SearchResult[]>;
}

export interface IPriceExtractionService {
  extractPrices(searchResults: SearchResult[], card: Card): Promise<import('./IPriceExtractionService').PriceMatch[]>;
}

export interface IPricingCalculationService {
  calculatePricing(priceMatches: import('./IPriceExtractionService').PriceMatch[], cardContext: any): import('./IPricingCalculationService').CalculatedPricing;
}