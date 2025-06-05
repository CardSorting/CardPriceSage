// Infrastructure Implementation - Brave Search Service
// Following Dependency Inversion and Single Responsibility Principles

import { IPriceSearchService, SearchQuery, SearchResult } from '../domain/services/IPriceSearchService';

export class BravePriceSearchService implements IPriceSearchService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.search.brave.com/res/v1/web/search';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchCardPricing(query: SearchQuery): Promise<SearchResult[]> {
    console.log(`=== MULTI-MARKETPLACE SEARCH ACTIVATED ===`);
    console.log(`Searching for: ${query.cardName} | Set: ${query.setName} | Number: ${query.cardNumber}`);
    
    const searchQueries = this.buildSearchQueries(query);
    const allResults: SearchResult[] = [];

    for (const searchQuery of searchQueries) {
      try {
        const results = await this.executeSearch(searchQuery);
        const relevantResults = this.filterRelevantResults(results, query);
        allResults.push(...relevantResults);
      } catch (error) {
        console.error(`Search failed for query: ${searchQuery}`, error);
      }
    }

    return this.deduplicateResults(allResults);
  }

  async executeMultipleSearchStrategies(query: SearchQuery): Promise<SearchResult[]> {
    const strategies = [
      this.buildTCGPlayerQueries(query),
      this.buildMarketplaceQueries(query),
      this.buildPricingDiscussionQueries(query)
    ];

    const allResults: SearchResult[] = [];

    for (const strategyQueries of strategies) {
      for (const searchQuery of strategyQueries) {
        try {
          const results = await this.executeSearch(searchQuery);
          const relevantResults = this.filterRelevantResults(results, query);
          allResults.push(...relevantResults);
          
          // Rate limiting between requests
          await this.delay(150);
        } catch (error) {
          console.error(`Strategy search failed for: ${searchQuery}`, error);
        }
      }
    }

    return this.deduplicateResults(allResults);
  }

  private buildSearchQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const allQueries: string[] = [];

    // Primary TCGPlayer search (highest priority)
    const tcgQueries = this.buildTCGPlayerQueries(query);
    allQueries.push(...tcgQueries);

    // eBay marketplace search (secondary priority)
    const ebayQueries = this.buildEbayQueries(query);
    allQueries.push(...ebayQueries);

    // CardMarket and other platforms (tertiary priority)
    const marketplaceQueries = this.buildMarketplaceQueries(query);
    allQueries.push(...marketplaceQueries);

    // General pricing discussion queries (fallback)
    const discussionQueries = this.buildPricingDiscussionQueries(query);
    allQueries.push(...discussionQueries);

    console.log(`Built ${allQueries.length} multi-marketplace search queries for comprehensive pricing coverage`);
    return allQueries;
  }

  private buildTCGPlayerQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const queries = [];
    
    // Specific TCGPlayer product searches
    if (cardNumber && cleanSetName) {
      queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" "${cardNumber}"`);
    }
    if (cleanSetName) {
      queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" price`);
    }
    queries.push(`site:tcgplayer.com "${cleanCardName}" listing available`);
    
    return queries.filter(q => q.trim().length > 20);
  }

  private buildEbayQueries(query: SearchQuery): string[] {
    const { cardName, setName, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const queries = [];
    
    // eBay sold listings for market validation
    if (cleanSetName) {
      queries.push(`site:ebay.com "${cleanCardName}" "${cleanSetName}" sold price`);
      queries.push(`site:ebay.com "${cleanCardName}" "${cleanSetName}" buy it now`);
    }
    queries.push(`site:ebay.com "${cleanCardName}" ${game || 'trading card'} sold listing`);
    queries.push(`site:ebay.com "${cleanCardName}" auction price market value`);
    
    return queries.filter(q => q.trim().length > 20);
  }

  private buildMarketplaceQueries(query: SearchQuery): string[] {
    const { cardName, setName, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const queries = [];
    
    // CardMarket (European marketplace)
    if (cleanSetName) {
      queries.push(`site:cardmarket.com "${cleanCardName}" "${cleanSetName}" price`);
    }
    queries.push(`site:cardmarket.com "${cleanCardName}" ${game || 'trading card'} market`);
    
    // COMC (Check Out My Cards)
    queries.push(`site:comc.com "${cleanCardName}" ${cleanSetName || ''} price`);
    
    // Troll and Toad
    queries.push(`site:trollandtoad.com "${cleanCardName}" ${cleanSetName || ''} price`);
    
    // General marketplace comparisons
    queries.push(`"${cleanCardName}" ${cleanSetName || ''} price market value comparison`);
    queries.push(`"${cleanCardName}" ${game || 'trading card'} current price worth`);
    
    return queries.filter(q => q.trim().length > 20);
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
    url.searchParams.append('count', '15');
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