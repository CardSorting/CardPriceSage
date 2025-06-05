// Infrastructure Implementation - Brave Search Service
// Following Dependency Inversion and Single Responsibility Principles

import { IPriceSearchService, SearchQuery, SearchResult } from '../domain/services/IPriceSearchService';

export class BravePriceSearchService implements IPriceSearchService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.search.brave.com/res/v1/web/search';
  private searchCache = new Map<string, SearchResult[]>();
  private lastRequestTime = 0;
  private readonly minRequestInterval = 2000; // 2 seconds between requests

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchCardPricing(query: SearchQuery): Promise<SearchResult[]> {
    console.log(`=== OPTIMIZED SEARCH ACTIVATED ===`);
    console.log(`Searching for: ${query.cardName} | Set: ${query.setName}`);
    
    // Build single focused query to minimize API calls
    const searchQuery = this.buildOptimalQuery(query);
    
    // Check cache first
    const cacheKey = `${query.cardName}-${query.setName}`;
    if (this.searchCache.has(cacheKey)) {
      console.log('Returning cached results');
      return this.searchCache.get(cacheKey)!;
    }
    
    try {
      // Enforce rate limiting
      await this.enforceRateLimit();
      
      console.log(`Executing single search: ${searchQuery}`);
      const results = await this.executeSearch(searchQuery);
      const relevantResults = this.filterRelevantResults(results, query);
      
      // Cache results for future use
      this.searchCache.set(cacheKey, relevantResults);
      
      return relevantResults;
    } catch (error) {
      console.error(`Search failed for: ${searchQuery}`, error);
      return [];
    }
  }

  private buildOptimalQuery(query: SearchQuery): string {
    const { cardName, setName, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    // Single focused query based on card type
    const isMagic = game?.toLowerCase()?.includes('magic') || setName?.toLowerCase()?.includes('horizons');
    
    if (cleanSetName) {
      return `site:tcgplayer.com "${cleanCardName}" "${cleanSetName}"`;
    } else {
      return `site:tcgplayer.com "${cleanCardName}" ${isMagic ? 'magic' : ''}`;
    }
  }

  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.minRequestInterval) {
      const waitTime = this.minRequestInterval - timeSinceLastRequest;
      console.log(`Rate limiting: waiting ${waitTime}ms`);
      await this.delay(waitTime);
    }
    
    this.lastRequestTime = Date.now();
  }

  async executeMultipleSearchStrategies(query: SearchQuery): Promise<SearchResult[]> {
    // Limit to only TCGPlayer queries to avoid rate limiting
    const strategies = [
      this.buildTCGPlayerQueries(query).slice(0, 1) // Only use first query
    ];

    const allResults: SearchResult[] = [];

    for (const strategyQueries of strategies) {
      for (const searchQuery of strategyQueries) {
        try {
          console.log(`Searching: ${searchQuery}`);
          const results = await this.executeSearch(searchQuery);
          const relevantResults = this.filterRelevantResults(results, query);
          allResults.push(...relevantResults);
          
          // Longer delay to prevent rate limiting
          await this.delay(1000);
        } catch (error) {
          console.error(`Search failed for: ${searchQuery}`, error);
          // Break on 429 errors to prevent further rate limiting
          if (String(error).includes('429')) {
            console.log('Rate limit hit, stopping additional searches');
            break;
          }
        }
      }
    }

    return this.deduplicateResults(allResults);
  }

  private buildSearchQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const queries: string[] = [];

    // Game-specific search optimization
    const isMagic = game?.toLowerCase()?.includes('magic') || setName?.toLowerCase()?.includes('horizons');
    const isPokemon = game?.toLowerCase()?.includes('pokemon') || setName?.toLowerCase()?.includes('sword');

    console.log(`Building search queries for ${isMagic ? 'Magic' : isPokemon ? 'Pokemon' : 'Generic'} card`);

    // Single focused query to avoid rate limiting
    if (isMagic) {
      // Magic cards: Don't use card numbers, focus on name + set
      if (cleanSetName) {
        queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}"`);
      } else {
        queries.push(`site:tcgplayer.com "${cleanCardName}" magic`);
      }
      
    } else if (isPokemon) {
      // Pokemon cards: Include card numbers as they're more standardized
      if (cardNumber && cleanSetName) {
        queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" "${cardNumber}"`);
      } else if (cleanSetName) {
        queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}"`);
      } else {
        queries.push(`site:tcgplayer.com "${cleanCardName}" pokemon`);
      }
      
    } else {
      // Generic fallback
      if (cleanSetName) {
        queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}"`);
      } else {
        queries.push(`site:tcgplayer.com "${cleanCardName}"`);
      }
    }

    return queries;
  }

  private buildTCGPlayerQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    return [
      `site:tcgplayer.com "${cleanCardName}" ${cleanSetName || ''} price`,
      `site:tcgplayer.com "${cleanCardName}" ${cardNumber || ''} market value`,
      `site:tcgplayer.com "${cleanCardName}" listing available`
    ].filter(q => q.trim().length > 20);
  }

  private buildMarketplaceQueries(query: SearchQuery): string[] {
    const { cardName, setName, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    
    return [
      `"${cleanCardName}" ${setName || game || ''} price ebay sold`,
      `"${cleanCardName}" marketplace listing "$" current`,
      `"${cleanCardName}" tcgplayer ebay price comparison`
    ];
  }

  private buildPricingDiscussionQueries(query: SearchQuery): string[] {
    const { cardName, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    
    return [
      `"${cleanCardName}" ${game || 'trading card'} market value "$"`,
      `"${cleanCardName}" price discussion worth selling`
    ];
  }

  private async executeSearch(searchQuery: string): Promise<SearchResult[]> {
    const url = new URL(this.baseUrl);
    url.searchParams.append('q', searchQuery);
    url.searchParams.append('count', '3');
    url.searchParams.append('offset', '0');
    url.searchParams.append('mkt', 'en-US');
    url.searchParams.append('safesearch', 'moderate');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip',
        'X-Subscription-Token': this.apiKey
      }
    });

    if (response.status === 429) {
      console.error('Rate limit exceeded - implementing backoff');
      await this.delay(5000); // 5 second backoff on rate limit
      throw new Error(`Search API error: ${response.status} ${response.statusText}`);
    }

    if (!response.ok) {
      throw new Error(`Search API error: ${response.status} ${response.statusText}`);
    }

    const searchData = await response.json();
    const results = searchData.web?.results || [];

    return results.map((result: any) => ({
      title: result.title || '',
      url: result.url || '',
      description: result.description || '',
      snippet: result.snippet || '',
      metadata: {
        age: result.age,
        language: result.language
      }
    }));
  }

  private filterRelevantResults(results: SearchResult[], query: SearchQuery): SearchResult[] {
    const cleanCardName = query.cardName.toLowerCase();
    
    return results.filter(result => {
      const text = `${result.title} ${result.description} ${result.url}`.toLowerCase();
      return text.includes(cleanCardName) || 
             text.includes('tcgplayer') || 
             text.includes('price') ||
             text.includes('$');
    });
  }

  private deduplicateResults(results: SearchResult[]): SearchResult[] {
    const seen = new Set<string>();
    return results.filter(result => {
      const key = result.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private sanitizeSearchTerm(term: string): string {
    return term.replace(/[^\w\s]/g, '').trim();
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}