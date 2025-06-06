// Domain Entity - Card Aggregate Root following DDD principles
export interface Card {
  readonly id: string;
  readonly name: string;
  readonly set: CardSet;
  readonly number?: string;
  readonly rarity: Rarity;
  readonly game: Game;
  readonly metadata: CardMetadata;
  readonly pricing: PricingData;
  readonly images: CardImages;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CardSet {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly releaseDate: Date;
  readonly game: Game;
}

export interface CardMetadata {
  readonly artist?: string;
  readonly flavor?: string;
  readonly language: Language;
  readonly foil: boolean;
  readonly attributes: Record<string, unknown>;
}

export interface PricingData {
  readonly current: Money;
  readonly history: PriceHistory[];
  readonly market: MarketData;
  readonly lastUpdated: Date;
}

export interface PriceHistory {
  readonly date: Date;
  readonly price: Money;
  readonly source: string;
  readonly condition: CardCondition;
}

export interface MarketData {
  readonly low: Money;
  readonly median: Money;
  readonly high: Money;
  readonly volume: number;
  readonly trend: PriceTrend;
}

export interface CardImages {
  readonly front: string; // Base64 or URL
  readonly back?: string;
  readonly thumbnails: Record<string, string>;
}

export type Game = 
  | 'pokemon' 
  | 'magic' 
  | 'yugioh' 
  | 'sports' 
  | 'other';

export type Rarity = 
  | 'common' 
  | 'uncommon' 
  | 'rare' 
  | 'rare_holo' 
  | 'ultra_rare' 
  | 'secret_rare' 
  | 'promo';

export type Language = 'en' | 'jp' | 'es' | 'fr' | 'de' | 'it' | 'pt' | 'ko';

export type PriceTrend = 'rising' | 'falling' | 'stable';

export interface Money {
  readonly amount: number; // In cents
  readonly currency: string;
}

export type CardCondition = 
  | 'mint' 
  | 'near_mint' 
  | 'excellent' 
  | 'good' 
  | 'light_played' 
  | 'played' 
  | 'poor';

// Value Objects
export class CardIdentifier {
  constructor(
    public readonly name: string,
    public readonly setCode: string,
    public readonly number?: string
  ) {
    if (!name || name.trim().length === 0) {
      throw new Error('Card name cannot be empty');
    }
    if (!setCode || setCode.trim().length === 0) {
      throw new Error('Set code cannot be empty');
    }
  }

  equals(other: CardIdentifier): boolean {
    return this.name === other.name && 
           this.setCode === other.setCode && 
           this.number === other.number;
  }

  toString(): string {
    return `${this.name} (${this.setCode}${this.number ? ` #${this.number}` : ''})`;
  }
}

// Domain Events
export interface CardCreated {
  readonly type: 'card.created';
  readonly cardId: string;
  readonly name: string;
  readonly timestamp: Date;
}

export interface CardPricingUpdated {
  readonly type: 'card.pricing.updated';
  readonly cardId: string;
  readonly oldPrice: Money;
  readonly newPrice: Money;
  readonly timestamp: Date;
}