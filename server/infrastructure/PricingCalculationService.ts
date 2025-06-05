// Infrastructure Implementation - Pricing Calculation Service
// Following Single Responsibility and Open/Closed Principles

import { IPricingCalculationService, PriceSource, PriceRange, CalculatedPricing } from '../domain/services/IPricingCalculationService';
import { PriceMatch } from '../domain/services/IPriceExtractionService';

export class PricingCalculationService implements IPricingCalculationService {
  
  calculatePricing(priceMatches: PriceMatch[], cardContext: any): CalculatedPricing {
    if (priceMatches.length === 0) {
      return this.createEmptyPricing();
    }

    // Convert price matches to price sources
    const priceSources = this.convertMatchesToSources(priceMatches, cardContext);
    
    // Check for authentic scraped pricing data and prioritize it
    const scrapedSources = priceSources.filter(source => 
      source.sourceText.includes('Market Price:') || 
      source.sourceText.includes('Market $') ||
      source.sourceText.includes('listings available')
    );

    if (scrapedSources.length > 0) {
      console.log('Prioritizing authentic scraped pricing data');
      
      // Extract market price from authentic scraped data
      const marketPriceSources = scrapedSources.filter(source => {
        const text = source.sourceText;
        const marketPriceMatch = text.match(/Market (?:Price:\s*)?\$?([\d,]+\.?\d*)/i);
        return marketPriceMatch && parseFloat(marketPriceMatch[1]) === source.price;
      });

      if (marketPriceSources.length > 0) {
        const marketPrice = marketPriceSources[0].price;
        console.log(`Using authentic market price: $${marketPrice.toFixed(2)}`);
        
        return {
          current: Math.round(marketPrice * 100) / 100,
          range: {
            low: Math.round(marketPrice * 100) / 100,
            high: Math.round(marketPrice * 100) / 100
          },
          confidence: 98, // High confidence for authentic scraped data
          sources: marketPriceSources.slice(0, 1)
        };
      }
    }
    
    // Filter and rank sources for fallback
    const filteredSources = this.filterAndRankSources(priceSources);
    
    if (filteredSources.length === 0) {
      return this.createEmptyPricing();
    }

    // Calculate pricing metrics
    const prices = filteredSources.map(source => source.price);
    const currentPrice = this.calculateCurrentPrice(prices);
    const priceRange = this.calculatePriceRange(prices);
    const confidence = this.calculateConfidence(filteredSources);

    console.log(`Calculated pricing: $${currentPrice.toFixed(2)} (range: $${priceRange.low.toFixed(2)}-$${priceRange.high.toFixed(2)}, confidence: ${confidence.toFixed(1)}%)`);

    return {
      current: Math.round(currentPrice * 100) / 100,
      range: {
        low: Math.round(priceRange.low * 100) / 100,
        high: Math.round(priceRange.high * 100) / 100
      },
      confidence: Math.round(confidence),
      sources: filteredSources.slice(0, 5) // Top 5 sources
    };
  }

  filterAndRankSources(priceSources: PriceSource[]): PriceSource[] {
    if (priceSources.length === 0) return [];
    
    // Remove extreme outliers using IQR method
    const prices = priceSources.map(p => p.price).sort((a, b) => a - b);
    const q1 = this.getPercentile(prices, 25);
    const q3 = this.getPercentile(prices, 75);
    const iqr = q3 - q1;
    const lowerBound = Math.max(0.01, q1 - 1.5 * iqr);
    const upperBound = q3 + 1.5 * iqr;
    
    // Filter outliers and sort by composite score
    const filteredSources = priceSources
      .filter(source => source.price >= lowerBound && source.price <= upperBound)
      .map(source => ({
        ...source,
        compositeScore: this.calculateCompositeScore(source)
      }))
      .sort((a, b) => b.compositeScore - a.compositeScore);
    
    console.log(`Filtered ${priceSources.length} sources to ${filteredSources.length} after outlier removal`);
    
    return filteredSources;
  }

  calculateConfidence(priceSources: PriceSource[]): number {
    if (priceSources.length === 0) return 0;
    
    let confidence = 30; // Base confidence
    
    // Source count bonus
    confidence += Math.min(priceSources.length * 8, 25);
    
    // Platform diversity bonus
    const platforms = new Set(priceSources.map(s => s.platform));
    confidence += Math.min(platforms.size * 5, 15);
    
    // TCGPlayer source bonus
    const tcgPlayerSources = priceSources.filter(s => s.platform === 'TCGPlayer');
    confidence += Math.min(tcgPlayerSources.length * 8, 20);
    
    // Average source confidence
    const avgSourceConfidence = priceSources.reduce((sum, s) => sum + s.confidence, 0) / priceSources.length;
    confidence += avgSourceConfidence * 0.3;
    
    // Price consistency bonus
    const priceVariation = this.calculatePriceVariation(priceSources.map(s => s.price));
    if (priceVariation < 0.2) confidence += 10;
    else if (priceVariation > 0.5) confidence -= 10;
    
    return Math.min(Math.max(confidence, 0), 95);
  }

  private convertMatchesToSources(priceMatches: PriceMatch[], cardContext: any): PriceSource[] {
    return priceMatches.map(match => ({
      platform: this.determinePlatform(match.sourceText),
      price: match.value,
      date: new Date().toISOString().split('T')[0],
      condition: cardContext?.condition || 'Near Mint',
      url: match.sourceText.includes('tcgplayer') ? 'TCGPlayer Product Page' : 'Marketplace Listing',
      confidence: match.confidence,
      relevance: match.confidence, // Using confidence as relevance proxy
      priority: this.getPriorityScore(match.priority)
    }));
  }

  private determinePlatform(sourceText: string): string {
    const text = sourceText.toLowerCase();
    if (text.includes('tcgplayer')) return 'TCGPlayer';
    if (text.includes('ebay')) return 'eBay';
    if (text.includes('cardmarket')) return 'Cardmarket';
    if (text.includes('trollandtoad')) return 'Troll and Toad';
    return 'Market Data';
  }

  private getPriorityScore(priority: string): number {
    switch (priority) {
      case 'high': return 10;
      case 'medium': return 7;
      case 'low': return 4;
      default: return 1;
    }
  }

  private calculateCurrentPrice(prices: number[]): number {
    if (prices.length === 1) return prices[0];
    
    // Use weighted average favoring middle values
    const sortedPrices = prices.sort((a, b) => a - b);
    const median = this.getMedian(sortedPrices);
    const mean = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    
    // Weight median more heavily for stability
    return (median * 0.7) + (mean * 0.3);
  }

  private calculatePriceRange(prices: number[]): PriceRange {
    if (prices.length === 1) {
      const variance = prices[0] * 0.15; // 15% variance for single price
      return {
        low: Math.max(0.01, prices[0] - variance),
        high: prices[0] + variance
      };
    }
    
    const sortedPrices = prices.sort((a, b) => a - b);
    return {
      low: sortedPrices[0],
      high: sortedPrices[sortedPrices.length - 1]
    };
  }

  private calculateCompositeScore(source: PriceSource): number {
    let score = 0;
    
    // Platform weight
    if (source.platform === 'TCGPlayer') score += 30;
    else if (source.platform === 'eBay') score += 20;
    else score += 15;
    
    // Confidence weight
    score += source.confidence * 0.4;
    
    // Priority weight
    score += source.priority * 2;
    
    // Relevance weight
    score += source.relevance * 0.3;
    
    return score;
  }

  private calculatePriceVariation(prices: number[]): number {
    if (prices.length < 2) return 0;
    
    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return stdDev / mean; // Coefficient of variation
  }

  private getPercentile(sortedArray: number[], percentile: number): number {
    const index = (percentile / 100) * (sortedArray.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index % 1;
    
    if (upper >= sortedArray.length) return sortedArray[sortedArray.length - 1];
    
    return sortedArray[lower] * (1 - weight) + sortedArray[upper] * weight;
  }

  private getMedian(sortedPrices: number[]): number {
    const mid = Math.floor(sortedPrices.length / 2);
    if (sortedPrices.length % 2 === 0) {
      return (sortedPrices[mid - 1] + sortedPrices[mid]) / 2;
    }
    return sortedPrices[mid];
  }

  private createEmptyPricing(): CalculatedPricing {
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: [{
        platform: 'No Data Available',
        price: 0,
        date: new Date().toISOString().split('T')[0],
        condition: 'N/A',
        url: 'Requires authentic pricing sources',
        confidence: 0,
        relevance: 0,
        priority: 0
      }]
    };
  }
}