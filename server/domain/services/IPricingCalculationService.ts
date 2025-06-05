// Domain Service Interface - Pricing Calculation Service
// Following Single Responsibility Principle and Open/Closed Principle

import { PriceMatch } from './IPriceExtractionService';

export interface PriceSource {
  readonly platform: string;
  readonly price: number;
  readonly date: string;
  readonly condition: string;
  readonly url: string;
  readonly confidence: number;
  readonly relevance: number;
  readonly priority: number;
}

export interface PriceRange {
  readonly low: number;
  readonly high: number;
}

export interface CalculatedPricing {
  readonly current: number;
  readonly range: PriceRange;
  readonly confidence: number;
  readonly sources: readonly PriceSource[];
}

export interface IPricingCalculationService {
  /**
   * Calculate comprehensive pricing from extracted price matches
   * @param priceMatches - Array of price matches from various sources
   * @param cardContext - Card context for additional validation
   * @returns Calculated pricing with confidence metrics
   */
  calculatePricing(priceMatches: PriceMatch[], cardContext: any): CalculatedPricing;
  
  /**
   * Filter and rank price sources by reliability and relevance
   * @param priceSources - Array of price sources to filter
   * @returns Filtered and ranked price sources
   */
  filterAndRankSources(priceSources: PriceSource[]): PriceSource[];
  
  /**
   * Calculate confidence score for pricing calculation
   * @param priceSources - Sources used in calculation
   * @returns Confidence score (0-100)
   */
  calculateConfidence(priceSources: PriceSource[]): number;
}