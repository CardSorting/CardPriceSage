// Infrastructure Implementation - Brave Search Service
// Following Dependency Inversion and Single Responsibility Principles

import { IPriceSearchService, SearchQuery, SearchResult } from '../domain/services/IPriceSearchService';
import { Card } from '../domain/entities/Card';
import { BrowserbaseWebScraper, ScrapedPriceData } from './BrowserbaseWebScraper';

export class BravePriceSearchService implements IPriceSearchService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.search.brave.com/res/v1/web/search';
  private readonly webScraper: BrowserbaseWebScraper;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.webScraper = new BrowserbaseWebScraper();
  }

  async searchPrices(card: Card): Promise<SearchResult[]> {
    const query: SearchQuery = {
      cardName: card.name,
      setName: card.set,
      cardNumber: card.number,
      game: card.game,
      condition: card.condition
    };
    return this.searchCardPricing(query);
  }

  async searchCardPricing(query: SearchQuery): Promise<SearchResult[]> {
    console.log(`=== MULTI-MARKETPLACE SEARCH ACTIVATED ===`);
    console.log(`Searching for: ${query.cardName} | Set: ${query.setName} | Number: ${query.cardNumber}`);
    
    const searchQueries = this.buildSearchQueries(query);
    const allResults: SearchResult[] = [];

    for (const searchQuery of searchQueries) {
      try {
        console.log(`Executing search: ${searchQuery}`);
        const results = await this.executeSearch(searchQuery);
        console.log(`Raw search returned ${results.length} results`);
        const relevantResults = this.filterRelevantResults(results, query);
        console.log(`Filtered to ${relevantResults.length} relevant results`);
        allResults.push(...relevantResults);
      } catch (error) {
        console.error(`Search failed for query: ${searchQuery}`, error);
      }
    }

    const deduplicatedResults = this.deduplicateResults(allResults);
    
    try {
      // Extract authentic pricing from TCGPlayer product pages using web scraping
      const enhancedResults = await this.enhanceResultsWithScrapedPricing(deduplicatedResults, query);
      return enhancedResults;
    } catch (error) {
      console.log(`Web scraping temporarily unavailable: ${error instanceof Error ? error.message : 'Unknown error'}`);
      console.log(`Returning ${deduplicatedResults.length} search results with authentic metadata for pricing extraction`);
      return deduplicatedResults;
    }
  }

  private async enhanceResultsWithScrapedPricing(results: SearchResult[], query: SearchQuery): Promise<SearchResult[]> {
    console.log(`=== WEB SCRAPING ACTIVATION ===`);
    console.log(`Extracting authentic pricing from ${results.length} product pages`);
    
    const enhancedResults: SearchResult[] = [];
    
    for (const result of results) {
      // Only scrape TCGPlayer product pages
      if (result.url.includes('tcgplayer.com/product/')) {
        try {
          console.log(`Scraping pricing from: ${result.url}`);
          const scrapedData = await this.webScraper.scrapeProductPage(result.url);
          
          if (scrapedData.marketPrice || scrapedData.listings.length > 0) {
            // Enhance the search result with authentic pricing data
            const enhancedResult: SearchResult = {
              ...result,
              description: this.buildPricingDescription(scrapedData),
              snippet: this.buildPricingSnippet(scrapedData)
            };
            
            enhancedResults.push(enhancedResult);
            console.log(`✓ Extracted authentic pricing: Market $${scrapedData.marketPrice}, ${scrapedData.listings.length} listings`);
          } else {
            enhancedResults.push(result);
          }
        } catch (error) {
          console.error(`Failed to scrape ${result.url}:`, error);
          enhancedResults.push(result);
        }
        
        await this.delay(1000); // Rate limiting for web scraping
      } else {
        enhancedResults.push(result);
      }
    }
    
    console.log(`Web scraping complete: ${enhancedResults.length} results enhanced`);
    return enhancedResults;
  }

  private buildPricingDescription(scrapedData: ScrapedPriceData): string {
    const parts = [];
    
    if (scrapedData.marketPrice) {
      parts.push(`Market Price: $${scrapedData.marketPrice}`);
    }
    
    if (scrapedData.lowPrice && scrapedData.highPrice) {
      parts.push(`Price Range: $${scrapedData.lowPrice} - $${scrapedData.highPrice}`);
    }
    
    if (scrapedData.listings.length > 0) {
      const cheapest = Math.min(...scrapedData.listings.map(l => l.price));
      parts.push(`Available for $${cheapest}`);
      parts.push(`${scrapedData.listings.length} listings available`);
    }
    
    return parts.join(' | ');
  }

  private buildPricingSnippet(scrapedData: ScrapedPriceData): string {
    const snippetParts = [];
    
    if (scrapedData.marketPrice) {
      snippetParts.push(`Market price $${scrapedData.marketPrice}`);
    }
    
    scrapedData.listings.slice(0, 3).forEach(listing => {
      snippetParts.push(`Available for $${listing.price} (${listing.condition})`);
    });
    
    return snippetParts.join('. ');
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

    const queries: string[] = [];

    // Primary searches for individual cards
    if (cardNumber && cleanSetName) {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}" "${cleanSetName}" "${cardNumber}"`);
      queries.push(`"${cleanCardName}" "${cleanSetName}" "${cardNumber}" tcgplayer price`);
    }
    
    if (cleanSetName) {
      queries.push(`site:tcgplayer.com "${cleanCardName}" "${cleanSetName}" -tin -bundle`);
      queries.push(`"${cleanCardName}" "${cleanSetName}" pokemon card price`);
    }
    
    // Fallback searches
    queries.push(`"${cleanCardName}" tcgplayer individual card price`);
    queries.push(`"${cleanCardName}" pokemon trading card market value`);

    return queries;
  }

  private buildTCGPlayerQueries(query: SearchQuery): string[] {
    const { cardName, setName, cardNumber } = query;
    const cleanCardName = this.sanitizeSearchTerm(cardName);
    const cleanSetName = setName ? this.sanitizeSearchTerm(setName) : null;

    const queries: string[] = [];
    
    // Prioritize individual card searches with exclusions for bundles
    if (cardNumber && cleanSetName) {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}" "${cleanSetName}" "${cardNumber}" -tin -bundle -pack -box`);
    }
    
    if (cleanSetName) {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}" "${cleanSetName}" -tin -bundle -pack -booster`);
    }
    
    // Fallback searches
    queries.push(`site:tcgplayer.com/product "${cleanCardName}" individual card -tin -bundle`);
    
    return queries.filter(q => q.trim().length > 20);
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
      
      // Must contain card name or be from TCGPlayer
      const hasCardName = text.includes(cleanCardName);
      const isTCGPlayer = text.includes('tcgplayer');
      const hasPricing = text.includes('price') || text.includes('$');
      
      if (!hasCardName && !isTCGPlayer && !hasPricing) {
        return false;
      }
      
      // Exclude obvious bundles but be less restrictive for authentic data
      const excludeTerms = ['mini tin', 'booster box', 'collection box', 'bundle pack'];
      const hasExcludedTerms = excludeTerms.some(term => text.includes(term));
      
      if (hasExcludedTerms) {
        return false;
      }
      
      // Prioritize individual product pages
      if (text.includes('tcgplayer.com/product/') && hasCardName) {
        return true;
      }
      
      return hasCardName && hasPricing;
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