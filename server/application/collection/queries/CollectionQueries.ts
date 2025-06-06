// CQRS Queries for Collection Management - Shopify-inspired read models
import { CardCondition, CollectionVisibility, Money } from '../../../domain/collection/CollectionAggregate';

// Query interfaces
export interface GetCollectionQuery {
  readonly collectionId: string;
  readonly userId?: string; // For authorization
}

export interface GetUserCollectionsQuery {
  readonly userId: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface SearchCollectionCardsQuery {
  readonly collectionId: string;
  readonly userId?: string;
  readonly filters?: {
    readonly searchTerm?: string;
    readonly game?: string;
    readonly condition?: CardCondition;
    readonly minValue?: number;
    readonly maxValue?: number;
    readonly forTrade?: boolean;
    readonly forSale?: boolean;
    readonly rarity?: string;
  };
  readonly sorting?: {
    readonly sortBy: 'name' | 'value' | 'quantity' | 'dateAdded' | 'condition';
    readonly sortOrder: 'asc' | 'desc';
  };
  readonly pagination?: {
    readonly limit: number;
    readonly offset: number;
  };
}

export interface GetCollectionAnalyticsQuery {
  readonly collectionId: string;
  readonly userId: string;
  readonly timeRange?: 'week' | 'month' | 'quarter' | 'year';
}

export interface GetTradingDashboardQuery {
  readonly userId: string;
}

// Read Models - Optimized for UI display
export interface CollectionSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly visibility: CollectionVisibility;
  readonly stats: {
    readonly totalCards: number;
    readonly uniqueCards: number;
    readonly totalValue: Money;
    readonly lastUpdated: Date;
  };
  readonly previewCards: CardPreview[];
  readonly owner: {
    readonly id: string;
    readonly name?: string;
  };
}

export interface DetailedCollection {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly visibility: CollectionVisibility;
  readonly settings: {
    readonly allowTrades: boolean;
    readonly autoAcceptTrades: boolean;
    readonly notifyOnPriceChanges: boolean;
  };
  readonly stats: CollectionAnalytics;
  readonly cards: CollectionCardDetail[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CollectionCardDetail {
  readonly id: string;
  readonly name: string;
  readonly setName?: string;
  readonly cardNumber?: string;
  readonly condition: CardCondition;
  readonly quantity: number;
  readonly estimatedValue: Money;
  readonly imageUrl?: string;
  readonly metadata: {
    readonly game: string;
    readonly rarity?: string;
    readonly artist?: string;
    readonly year?: number;
    readonly language: string;
    readonly notes?: string;
  };
  readonly tradingInfo: {
    readonly forTrade: boolean;
    readonly forSale: boolean;
    readonly minSalePrice?: Money;
    readonly tradingNotes?: string;
  };
  readonly addedAt: Date;
  readonly priceHistory?: PriceHistoryPoint[];
}

export interface CardPreview {
  readonly id: string;
  readonly name: string;
  readonly imageUrl?: string;
  readonly estimatedValue: Money;
  readonly condition: CardCondition;
}

export interface CollectionAnalytics {
  readonly summary: {
    readonly totalCards: number;
    readonly uniqueCards: number;
    readonly totalValue: Money;
    readonly averageValue: Money;
    readonly growth: {
      readonly cardsAdded: number;
      readonly valueChange: Money;
      readonly period: string;
    };
  };
  readonly breakdown: {
    readonly byGame: GameBreakdown[];
    readonly byCondition: ConditionBreakdown[];
    readonly byRarity: RarityBreakdown[];
    readonly byValue: ValueRangeBreakdown[];
  };
  readonly trading: {
    readonly forTrade: number;
    readonly forSale: number;
    readonly totalTradeValue: Money;
    readonly totalSaleValue: Money;
    readonly averageTradeValue: Money;
  };
  readonly trends: {
    readonly topGainers: CardTrend[];
    readonly topLosers: CardTrend[];
    readonly recentActivity: ActivityItem[];
  };
}

export interface GameBreakdown {
  readonly game: string;
  readonly count: number;
  readonly value: Money;
  readonly percentage: number;
  readonly averageValue: Money;
}

export interface ConditionBreakdown {
  readonly condition: CardCondition;
  readonly count: number;
  readonly percentage: number;
  readonly totalValue: Money;
}

export interface RarityBreakdown {
  readonly rarity: string;
  readonly count: number;
  readonly value: Money;
  readonly percentage: number;
}

export interface ValueRangeBreakdown {
  readonly range: string; // e.g., "$0-$1", "$1-$10", "$10-$100", "$100+"
  readonly count: number;
  readonly percentage: number;
}

export interface CardTrend {
  readonly cardId: string;
  readonly cardName: string;
  readonly currentValue: Money;
  readonly previousValue: Money;
  readonly changePercentage: number;
  readonly imageUrl?: string;
}

export interface ActivityItem {
  readonly type: 'card_added' | 'card_removed' | 'price_updated' | 'card_traded';
  readonly cardName: string;
  readonly cardId: string;
  readonly details: string;
  readonly timestamp: Date;
}

export interface PriceHistoryPoint {
  readonly date: Date;
  readonly value: Money;
  readonly source: string;
}

export interface TradingDashboard {
  readonly summary: {
    readonly activeListings: number;
    readonly completedTrades: number;
    readonly totalTradeValue: Money;
    readonly averageTradeTime: number; // in days
  };
  readonly listings: {
    readonly forTrade: TradingListing[];
    readonly forSale: TradingListing[];
  };
  readonly recentActivity: TradingActivity[];
  readonly marketInsights: MarketInsight[];
}

export interface TradingListing {
  readonly cardId: string;
  readonly cardName: string;
  readonly condition: CardCondition;
  readonly quantity: number;
  readonly askingPrice?: Money;
  readonly imageUrl?: string;
  readonly listedAt: Date;
  readonly views: number;
  readonly offers: number;
}

export interface TradingActivity {
  readonly type: 'offer_received' | 'offer_accepted' | 'trade_completed' | 'listing_viewed';
  readonly cardName: string;
  readonly counterparty?: string;
  readonly value?: Money;
  readonly timestamp: Date;
}

export interface MarketInsight {
  readonly type: 'price_alert' | 'demand_spike' | 'similar_listing' | 'trade_opportunity';
  readonly title: string;
  readonly description: string;
  readonly cardId?: string;
  readonly actionable: boolean;
  readonly priority: 'low' | 'medium' | 'high';
}

// Pagination and Search Results
export interface SearchResult<T> {
  readonly items: T[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;
  readonly filters?: any;
  readonly sorting?: any;
}

// Query Validation
export class CollectionQueryValidator {
  static validateGetCollection(query: GetCollectionQuery): string[] {
    const errors: string[] = [];
    
    if (!query.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }
    
    return errors;
  }
  
  static validateSearchCards(query: SearchCollectionCardsQuery): string[] {
    const errors: string[] = [];
    
    if (!query.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }
    
    if (query.pagination?.limit && (query.pagination.limit < 1 || query.pagination.limit > 100)) {
      errors.push('Limit must be between 1 and 100');
    }
    
    if (query.pagination?.offset && query.pagination.offset < 0) {
      errors.push('Offset must be non-negative');
    }
    
    if (query.filters?.minValue && query.filters.minValue < 0) {
      errors.push('Minimum value must be non-negative');
    }
    
    if (query.filters?.maxValue && query.filters.maxValue < 0) {
      errors.push('Maximum value must be non-negative');
    }
    
    if (query.filters?.minValue && query.filters?.maxValue && 
        query.filters.minValue > query.filters.maxValue) {
      errors.push('Minimum value cannot be greater than maximum value');
    }
    
    return errors;
  }
  
  static validateGetAnalytics(query: GetCollectionAnalyticsQuery): string[] {
    const errors: string[] = [];
    
    if (!query.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }
    
    if (!query.userId?.trim()) {
      errors.push('User ID is required');
    }
    
    return errors;
  }
}