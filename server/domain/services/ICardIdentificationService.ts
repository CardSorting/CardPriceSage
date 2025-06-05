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
  extractPrices(searchResults: SearchResult[], card: Card): Promise<import('../entities/Card').PriceSource[]>;
}

export interface IPricingCalculationService {
  calculatePricing(priceSources: import('../entities/Card').PriceSource[], cardContext: any): import('../entities/Card').CardPricing;
}