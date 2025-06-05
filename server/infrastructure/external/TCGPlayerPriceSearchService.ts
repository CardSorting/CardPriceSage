// Infrastructure Implementation - TCGPlayer specific search service
import { IPriceSearchService, SearchResult } from '../../domain/services/ICardIdentificationService';
import { Card } from '../../domain/entities/Card';
import { SearchQuery } from '../../domain/valueObjects/SearchQuery';

export class TCGPlayerPriceSearchService implements IPriceSearchService {
  constructor(private readonly braveApiKey: string) {}

  async searchPrices(card: Card): Promise<SearchResult[]> {
    const searchQuery = new SearchQuery(
      card.name,
      card.set,
      card.number,
      'tcgplayer'
    );

    console.log(`TCGPlayer search query: "${searchQuery.value}"`);

    try {
      const url = new URL('https://api.search.brave.com/res/v1/web/search');
      url.searchParams.append('q', searchQuery.value);
      url.searchParams.append('count', '20');
      url.searchParams.append('offset', '0');
      url.searchParams.append('mkt', 'en-US');
      url.searchParams.append('safesearch', 'moderate');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': this.braveApiKey
        }
      });

      if (!response.ok) {
        if (response.status === 429) {
          console.log('Rate limited by Brave Search API');
        }
        throw new Error(`Search API error: ${response.status} ${response.statusText}`);
      }

      const searchData = await response.json();
      const results = searchData.web?.results || [];
      
      console.log(`Search returned ${results.length} results`);

      // Filter to only relevant TCGPlayer product pages
      const filteredResults = results.filter((result: any) => 
        result.url && 
        result.url.includes('tcgplayer.com') &&
        (result.url.includes('/product/') || 
         result.url.includes('/listing') || 
         result.title.toLowerCase().includes(card.name.toLowerCase()))
      );

      console.log(`Filtered to ${filteredResults.length} TCGPlayer results`);

      return filteredResults.map((result: any) => ({
        title: result.title || '',
        description: result.description || '',
        url: result.url || '',
        snippet: result.snippet || ''
      }));

    } catch (error) {
      console.error('TCGPlayer price search failed:', error);
      throw error;
    }
  }
}