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
    // Intelligent query prioritization for rate limit efficiency
    const prioritizedQueries = this.buildPrioritizedQueries(query);
    
    console.log(`=== INTELLIGENT MULTI-MARKETPLACE SEARCH ===`);
    console.log(`Executing ${prioritizedQueries.length} prioritized queries with rate limit optimization`);

    const allResults: SearchResult[] = [];
    let delayMs = 300; // Start with conservative delay
    let consecutiveFailures = 0;

    for (let i = 0; i < prioritizedQueries.length; i++) {
      const searchQuery = prioritizedQueries[i];
      
      try {
        const results = await this.executeSearch(searchQuery);
        const relevantResults = this.filterRelevantResults(results, query);
        allResults.push(...relevantResults);
        
        console.log(`Query ${i + 1}/${prioritizedQueries.length}: Found ${relevantResults.length} results`);
        
        // Reset failure count on success
        consecutiveFailures = 0;
        
        // Stop early if we have sufficient high-quality results
        if (allResults.length >= 8 && i >= 2) {
          console.log(`Found ${allResults.length} results from priority sources, optimizing search`);
          break;
        }
        
        await this.delay(delayMs);
        
      } catch (error) {
        consecutiveFailures++;
        
        if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
          // Progressive backoff for rate limiting
          delayMs = Math.min(2000, delayMs + 200);
          console.log(`Rate limit hit, increasing delay to ${delayMs}ms (failure ${consecutiveFailures})`);
          
          // Stop if too many consecutive failures
          if (consecutiveFailures >= 3) {
            console.log(`Multiple rate limit failures, preserving ${allResults.length} existing results`);
            break;
          }
          
          await this.delay(delayMs);
        } else {
          console.error(`Search failed for: ${searchQuery}`, error.message);
        }
      }
    }

    console.log(`Completed intelligent search with ${allResults.length} total results`);
    return this.deduplicateResults(allResults);
  }

  private buildPrioritizedQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber, game } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    // Priority 1: High-value TCGPlayer queries (most likely to have pricing)
    const priority1: string[] = [];
    if (cardNumber && cleanSetName) {
      priority1.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" "${cardNumber}"`);
    }
    if (cleanSetName) {
      priority1.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" price`);
    }
    priority1.push(`site:tcgplayer.com "${cleanCardName}" listing available`);

    // Priority 2: eBay sold listings (reliable market data)
    const priority2: string[] = [];
    if (cleanSetName) {
      priority2.push(`site:ebay.com "${cleanCardName}" "${cleanSetName}" sold price`);
    }
    priority2.push(`site:ebay.com "${cleanCardName}" ${game || 'trading card'} sold listing`);

    // Priority 3: Other marketplace platforms
    const priority3: string[] = [];
    if (cleanSetName) {
      priority3.push(`site:cardmarket.com "${cleanCardName}" "${cleanSetName}" price`);
    }
    priority3.push(`site:comc.com "${cleanCardName}" ${cleanSetName || ''} price`);

    // Priority 4: General price discussions (fallback)
    const priority4: string[] = [];
    priority4.push(`"${cleanCardName}" ${cleanSetName || ''} price market value comparison`);
    priority4.push(`"${cleanCardName}" ${game || 'trading card'} current price worth`);

    // Combine in priority order
    const prioritizedQueries = [...priority1, ...priority2, ...priority3, ...priority4];
    
    console.log(`Built ${prioritizedQueries.length} prioritized queries: ${priority1.length} TCGPlayer, ${priority2.length} eBay, ${priority3.length} marketplace, ${priority4.length} general`);
    return prioritizedQueries;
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