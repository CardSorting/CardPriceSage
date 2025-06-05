// Domain Service - Business logic for pricing calculations
import { IPricingCalculationService } from './ICardIdentificationService';
import { PriceSource, CardPricing } from '../entities/Card';
import { PriceRange } from '../valueObjects/SearchQuery';

export class PricingCalculationService implements IPricingCalculationService {
  calculatePricing(priceSources: PriceSource[]): CardPricing {
    if (priceSources.length === 0) {
      return this.createFallbackPricing();
    }

    const filteredPrices = this.filterOutliers(priceSources);
    
    if (filteredPrices.length === 0) {
      return this.createFallbackPricing();
    }

    const prices = filteredPrices.map(source => source.price);
    const avgPrice = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    const priceRange = new PriceRange(minPrice, maxPrice);
    const confidence = this.calculateConfidence(filteredPrices);

    return {
      current: Math.round(avgPrice * 100) / 100,
      range: {
        low: Math.round(priceRange.low * 100) / 100,
        high: Math.round(priceRange.high * 100) / 100
      },
      confidence,
      sources: filteredPrices.slice(0, 5) // Top 5 sources
    };
  }

  private filterOutliers(priceSources: PriceSource[]): PriceSource[] {
    if (priceSources.length < 3) return priceSources;

    const prices = priceSources.map(s => s.price).sort((a, b) => a - b);
    const q1 = prices[Math.floor(prices.length * 0.25)];
    const q3 = prices[Math.floor(prices.length * 0.75)];
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    return priceSources
      .filter(source => source.price >= lowerBound && source.price <= upperBound)
      .sort((a, b) => b.confidence - a.confidence);
  }

  private calculateConfidence(priceSources: PriceSource[]): number {
    let confidence = 50; // Base confidence

    // More sources = higher confidence
    confidence += Math.min(priceSources.length * 8, 30);

    // TCGPlayer sources boost confidence
    const tcgPlayerCount = priceSources.filter(s => s.platform === 'TCGPlayer').length;
    confidence += tcgPlayerCount * 5;

    // High relevance scores boost confidence
    const avgConfidence = priceSources.reduce((sum, s) => sum + s.confidence, 0) / priceSources.length;
    confidence += avgConfidence * 2;

    // Price consistency
    const priceVariation = this.calculatePriceVariation(priceSources.map(s => s.price));
    if (priceVariation < 0.2) confidence += 10;
    else if (priceVariation > 0.5) confidence -= 10;

    return Math.min(Math.max(confidence, 0), 95);
  }

  private calculatePriceVariation(prices: number[]): number {
    if (prices.length < 2) return 0;
    
    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return stdDev / mean;
  }

  private createFallbackPricing(): CardPricing {
    return {
      current: 0,
      range: { low: 0, high: 0 },
      confidence: 0,
      sources: []
    };
  }
}