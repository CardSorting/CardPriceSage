// Domain Service Interface - Price Extraction Service
// Following Single Responsibility and Interface Segregation Principles

import { SearchResult } from './IPriceSearchService';

export interface PriceMatch {
  readonly value: number;
  readonly context: string;
  readonly confidence: number;
  readonly patternType: 'specific' | 'contextual' | 'general';
  readonly priority: 'high' | 'medium' | 'low';
  readonly sourceText: string;
}

export interface ExtractionContext {
  readonly cardName: string;
  readonly setName?: string;
  readonly cardNumber?: string;
  readonly game?: string;
  readonly condition?: string;
}

export interface IPriceExtractionService {
  /**
   * Extract pricing information from multiple search results
   * @param searchResults - Array of search results to analyze
   * @param card - Card object for context
   * @returns Promise of array of price matches
   */
  extractPrices(searchResults: SearchResult[], card: any): Promise<PriceMatch[]>;
  
  /**
   * Extract pricing information from search result content
   * @param searchResult - The search result to analyze
   * @param context - Card context for relevance scoring
   * @returns Array of price matches with confidence scores
   */
  extractPricesFromResult(searchResult: SearchResult, context: ExtractionContext): PriceMatch[];
  
  /**
   * Calculate relevance score for a search result against card context
   * @param searchResult - The search result to score
   * @param context - Card context for comparison
   * @returns Relevance score (0-100)
   */
  calculateRelevanceScore(searchResult: SearchResult, context: ExtractionContext): number;
  
  /**
   * Extract card condition information from text content
   * @param text - Text content to analyze
   * @returns Detected condition or null
   */
  extractCondition(text: string): string | null;
}