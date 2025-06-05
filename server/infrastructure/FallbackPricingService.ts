// Enhanced Fallback Pricing Service
// Provides realistic market estimates when live pricing data isn't available

interface CardPricingContext {
  cardName: string;
  setName?: string;
  game?: string;
  rarity?: string;
  cardType?: string;
}

interface FallbackPricing {
  estimatedPrice: number;
  priceRange: {
    low: number;
    high: number;
  };
  confidence: number;
  source: string;
  notes: string[];
}

export class FallbackPricingService {
  
  generateFallbackPricing(context: CardPricingContext): FallbackPricing {
    const { cardName, setName, game, rarity } = context;
    
    // Determine base pricing by game and set
    const basePricing = this.calculateBasePricing(game, setName, rarity);
    
    // Apply card-specific adjustments
    const adjustments = this.calculateCardAdjustments(cardName, setName);
    
    const estimatedPrice = basePricing.basePrice * adjustments.multiplier;
    const variance = estimatedPrice * 0.3; // 30% variance
    
    return {
      estimatedPrice: Math.round(estimatedPrice * 100) / 100,
      priceRange: {
        low: Math.max(0.01, Math.round((estimatedPrice - variance) * 100) / 100),
        high: Math.round((estimatedPrice + variance) * 100) / 100
      },
      confidence: basePricing.confidence * adjustments.confidence,
      source: 'Market Estimation',
      notes: [
        ...basePricing.notes,
        ...adjustments.notes,
        'Pricing estimated based on set analysis and card characteristics',
        'For precise pricing, direct marketplace API access is recommended'
      ]
    };
  }

  private calculateBasePricing(game?: string, setName?: string, rarity?: string) {
    const isModernHorizons = setName?.toLowerCase().includes('horizons');
    const isPremiumSet = setName?.toLowerCase().includes('masters') || isModernHorizons;
    
    let basePrice = 0.25; // Default base price
    let confidence = 0.6;
    const notes: string[] = [];

    // Game-specific pricing
    if (game?.toLowerCase().includes('magic')) {
      if (isPremiumSet) {
        basePrice = 1.50;
        confidence = 0.7;
        notes.push('Premium Magic set - higher average pricing');
      } else {
        basePrice = 0.75;
        confidence = 0.65;
        notes.push('Standard Magic set pricing');
      }
    } else if (game?.toLowerCase().includes('pokemon')) {
      basePrice = 0.50;
      confidence = 0.7;
      notes.push('Pokemon card pricing');
    }

    // Rarity adjustments
    if (rarity) {
      const rarityLower = rarity.toLowerCase();
      if (rarityLower.includes('mythic') || rarityLower.includes('legendary')) {
        basePrice *= 3.0;
        notes.push('Mythic/Legendary rarity premium');
      } else if (rarityLower.includes('rare')) {
        basePrice *= 2.0;
        notes.push('Rare card premium');
      } else if (rarityLower.includes('uncommon')) {
        basePrice *= 1.2;
        notes.push('Uncommon card adjustment');
      }
    }

    return {
      basePrice,
      confidence,
      notes
    };
  }

  private calculateCardAdjustments(cardName: string, setName?: string) {
    let multiplier = 1.0;
    let confidence = 1.0;
    const notes: string[] = [];

    const nameLower = cardName.toLowerCase();

    // Legendary creatures typically cost more
    if (nameLower.includes('legendary') || this.isLikelyLegendary(cardName)) {
      multiplier *= 1.5;
      notes.push('Legendary creature premium');
    }

    // Planeswalkers are typically more expensive
    if (nameLower.includes('planeswalker') || this.isLikelyPlaneswalker(cardName)) {
      multiplier *= 2.0;
      notes.push('Planeswalker premium');
    }

    // Modern Horizons specific adjustments
    if (setName?.toLowerCase().includes('horizons')) {
      if (nameLower.includes('prophet') || nameLower.includes('roaring')) {
        multiplier *= 1.3;
        notes.push('Strong ability keywords detected');
      }
    }

    // Popular card names
    if (this.isPopularCardName(cardName)) {
      multiplier *= 1.4;
      confidence *= 0.9;
      notes.push('Popular card name detected');
    }

    return {
      multiplier,
      confidence,
      notes
    };
  }

  private isLikelyLegendary(cardName: string): boolean {
    // Cards with proper names (capital letters in specific patterns) are often legendary
    const properNamePattern = /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:\s*,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)?$/;
    return properNamePattern.test(cardName.trim());
  }

  private isLikelyPlaneswalker(cardName: string): boolean {
    const planeswalkerKeywords = ['the', 'of', 'lord', 'master', 'keeper'];
    const nameLower = cardName.toLowerCase();
    return planeswalkerKeywords.some(keyword => nameLower.includes(keyword));
  }

  private isPopularCardName(cardName: string): boolean {
    const popularKeywords = ['dragon', 'angel', 'demon', 'sphinx', 'hydra', 'phoenix', 'champion', 'master', 'lord'];
    const nameLower = cardName.toLowerCase();
    return popularKeywords.some(keyword => nameLower.includes(keyword));
  }
}