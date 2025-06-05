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

    for (let i = 0; i < searchQueries.length; i++) {
      const searchQuery = searchQueries[i];
      try {
        console.log(`Executing search: ${searchQuery}`);
        const results = await this.executeSearch(searchQuery);
        console.log(`Raw search returned ${results.length} results`);
        const relevantResults = this.filterRelevantResults(results, query);
        console.log(`Filtered to ${relevantResults.length} relevant results`);
        allResults.push(...relevantResults);
        
        // Add delay between searches to avoid rate limiting
        if (i < searchQueries.length - 1) {
          await this.delay(1000);
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('429')) {
          console.log(`Rate limited - waiting before next search`);
          await this.delay(2000);
        } else {
          console.error(`Search failed for query: ${searchQuery}`, error);
        }
      }
    }

    const deduplicatedResults = this.deduplicateResults(allResults);
    
    try {
      // Extract authentic pricing from TCGPlayer product pages using web scraping
      const enhancedResults = await this.enhanceResultsWithScrapedPricing(deduplicatedResults, query);
      
      // If we have authentic scraped pricing, prioritize it over text extraction
      const hasScrapedPricing = enhancedResults.some(result => 
        result.description?.includes('Market $') || result.description?.includes('listings available')
      );
      
      if (hasScrapedPricing) {
        console.log('Using authentic scraped pricing data - skipping text extraction');
        return enhancedResults;
      }
      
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

    // Start with most specific search first
    if (cardNumber && cleanSetName) {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}" "${cleanSetName}" "${cardNumber}"`);
    } else if (cleanSetName) {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}" "${cleanSetName}"`);
    } else {
      queries.push(`site:tcgplayer.com/product "${cleanCardName}"`);
    }

    // Return just the most specific query to avoid rate limiting
    return queries.slice(0, 1);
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
    const cardNameWords = query.cardName.toLowerCase().split(' ');
    
    return results.filter(result => {
      const text = `${result.title} ${result.description} ${result.url}`.toLowerCase();
      
      // Check if most card name words are present (allows for variations)
      const matchingWords = cardNameWords.filter(word => word.length > 2 && text.includes(word));
      const hasCardMatch = matchingWords.length >= Math.max(1, cardNameWords.length * 0.6);
      
      // TCGPlayer product pages are always relevant
      if (text.includes('tcgplayer.com/product/')) {
        return true;
      }
      
      // Include if has card match and pricing indicators
      if (hasCardMatch && (text.includes('tcgplayer') || text.includes('price') || text.includes('$'))) {
        return true;
      }
      
      return false;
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