// Domain Service Interface - Price Search Service
// Following Interface Segregation Principle and Dependency Inversion

export interface SearchQuery {
  readonly cardName: string;
  readonly setName?: string;
  readonly cardNumber?: string;
  readonly game?: string;
  readonly condition?: string;
}

export interface SearchResult {
  readonly title: string;
  readonly url: string;
  readonly description?: string;
  readonly snippet?: string;
  readonly metadata?: Record<string, any>;
}

export interface IPriceSearchService {
  /**
   * Execute a targeted search for card pricing information
   * @param query - Structured search parameters
   * @returns Promise of search results
   */
  searchCardPricing(query: SearchQuery): Promise<SearchResult[]>;
  
  /**
   * Execute multiple search strategies for comprehensive coverage
   * @param query - Structured search parameters
   * @returns Promise of aggregated search results
   */
  executeMultipleSearchStrategies(query: SearchQuery): Promise<SearchResult[]>;
}