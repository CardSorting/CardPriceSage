// Domain Entity - Core business object following DDD principles
export interface Card {
  readonly name: string;
  readonly set: string;
  readonly number?: string;
  readonly rarity?: string;
  readonly condition?: string;
  readonly year?: string;
  readonly game?: string;
  readonly language?: string;
}

export interface PriceSource {
  readonly platform: string;
  readonly price: number;
  readonly date: string;
  readonly condition: string;
  readonly url?: string;
  readonly confidence: number;
}

export interface CardPricing {
  readonly current: number;
  readonly range: {
    readonly low: number;
    readonly high: number;
  };
  readonly confidence: number;
  readonly sources: ReadonlyArray<PriceSource>;
}

export interface CardAnalysis {
  readonly id: number;
  readonly card: Card;
  readonly pricing: CardPricing;
  readonly fileName: string;
  readonly createdAt: Date;
}