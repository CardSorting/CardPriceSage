// Domain Types - Following DDD principles
export interface UserCard {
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

// Value Objects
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

// Command DTOs (CQRS Pattern)
export interface UpdateCardCommand {
  readonly cardId: number;
  readonly updates: Partial<Pick<UserCard, 'quantity' | 'condition' | 'forSale' | 'salePrice' | 'notes'>>;
}

export interface BulkUpdateCommand {
  readonly cardIds: readonly number[];
  readonly updates: Partial<Pick<UserCard, 'forSale' | 'salePrice'>>;
}

// Query DTOs
export interface GetInventoryQuery {
  readonly searchTerm?: string;
  readonly gameFilter?: string;
  readonly conditionFilter?: string;
  readonly saleStatusFilter?: 'all' | 'for-sale' | 'not-for-sale';
  readonly sortBy?: 'name' | 'value' | 'quantity' | 'game' | 'date';
  readonly sortOrder?: 'asc' | 'desc';
}

// Navigation Structure
export interface NavigationItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly path?: string;
  readonly children?: readonly NavigationItem[];
  readonly badge?: string | number;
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