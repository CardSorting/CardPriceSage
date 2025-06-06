// Domain Models - Following DDD principles
export interface Card {
  readonly id: number;
  readonly userId: string;
  readonly cardName: string;
  readonly setName: string | null;
  readonly game: string;
  readonly condition: string;
  readonly quantity: number;
  readonly estimatedValue: number | null;
  readonly forSale: boolean;
  readonly salePrice: number | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Money {
  readonly amount: number;
  readonly currency: string;
}

export interface CollectionMetrics {
  readonly totalCards: number;
  readonly totalValue: Money;
  readonly forSaleCards: number;
  readonly forSaleValue: Money;
  readonly averageValue: Money;
  readonly lowStockCards: number;
  readonly conversionRate: number;
}

export interface GameStatistics {
  readonly game: string;
  readonly cardCount: number;
  readonly totalValue: Money;
  readonly percentage: number;
}

export interface InventoryAlert {
  readonly id: string;
  readonly type: 'low_stock' | 'price_change' | 'market_trend' | 'new_listing';
  readonly title: string;
  readonly description: string;
  readonly severity: 'high' | 'medium' | 'low';
  readonly timestamp: string;
  readonly actionRequired: boolean;
}

// Value Objects
export class CardQuantity {
  constructor(private readonly value: number) {
    if (value < 0) throw new Error('Quantity cannot be negative');
  }

  getValue(): number {
    return this.value;
  }

  isLowStock(): boolean {
    return this.value <= 2;
  }
}

export class CardPrice {
  constructor(private readonly amount: number, private readonly currency: string = 'USD') {
    if (amount < 0) throw new Error('Price cannot be negative');
  }

  getAmount(): number {
    return this.amount;
  }

  getCurrency(): string {
    return this.currency;
  }

  toMoney(): Money {
    return { amount: this.amount, currency: this.currency };
  }
}