// Application Layer - Queries following CQRS pattern
import { Collection, CollectionCard, Money } from '../../domain/entities/Collection';
import { Card } from '../../domain/entities/Card';

// Query Objects - Read-only data structures
export interface GetCollectionQuery {
  readonly collectionId: string;
  readonly userId?: string; // For authorization
}

export interface GetUserCollectionsQuery {
  readonly userId: string;
  readonly includePublic?: boolean;
  readonly limit?: number;
  readonly offset?: number;
}

export interface SearchCollectionCardsQuery {
  readonly collectionId: string;
  readonly searchTerm?: string;
  readonly game?: string;
  readonly condition?: string;
  readonly minValue?: number;
  readonly maxValue?: number;
  readonly forTrade?: boolean;
  readonly forSale?: boolean;
  readonly sortBy?: 'name' | 'value' | 'quantity' | 'date';
  readonly sortOrder?: 'asc' | 'desc';
  readonly limit?: number;
  readonly offset?: number;
}

export interface GetCollectionStatsQuery {
  readonly collectionId: string;
  readonly userId?: string; // For authorization
}

export interface GetTradingOpportunitiesQuery {
  readonly userId: string;
  readonly game?: string;
  readonly minValue?: number;
}

// Query Results - Read Models optimized for UI
export interface CollectionSummary {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly isDefault: boolean;
  readonly visibility: 'private' | 'public' | 'friends';
  readonly cardCount: number;
  readonly totalValue: Money;
  readonly lastUpdated: Date;
  readonly previewCards: CollectionCardSummary[];
}

export interface CollectionCardSummary {
  readonly id: string;
  readonly cardId: string;
  readonly cardName: string;
  readonly quantity: number;
  readonly condition: string;
  readonly estimatedValue: Money;
  readonly cardImage?: string;
  readonly forTrade: boolean;
  readonly forSale: boolean;
}

export interface DetailedCollection {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly isDefault: boolean;
  readonly visibility: 'private' | 'public' | 'friends';
  readonly cards: DetailedCollectionCard[];
  readonly stats: CollectionStats;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface DetailedCollectionCard {
  readonly id: string;
  readonly card: CardSummary;
  readonly quantity: number;
  readonly condition: string;
  readonly notes?: string;
  readonly acquiredDate: Date;
  readonly estimatedValue: Money;
  readonly tradingStatus: {
    readonly forTrade: boolean;
    readonly forSale: boolean;
    readonly minPrice?: Money;
  };
}

export interface CardSummary {
  readonly id: string;
  readonly name: string;
  readonly set: string;
  readonly number?: string;
  readonly rarity: string;
  readonly game: string;
  readonly images: {
    readonly thumbnail: string;
    readonly full: string;
  };
  readonly currentPrice: Money;
}

export interface CollectionStats {
  readonly totalCards: number;
  readonly uniqueCards: number;
  readonly totalValue: Money;
  readonly averageValue: Money;
  readonly gameBreakdown: GameBreakdown[];
  readonly conditionBreakdown: ConditionBreakdown[];
  readonly rarityBreakdown: RarityBreakdown[];
  readonly tradingStats: TradingStats;
  readonly valueHistory: ValueHistoryPoint[];
}

export interface GameBreakdown {
  readonly game: string;
  readonly count: number;
  readonly value: Money;
  readonly percentage: number;
}

export interface ConditionBreakdown {
  readonly condition: string;
  readonly count: number;
  readonly percentage: number;
}

export interface RarityBreakdown {
  readonly rarity: string;
  readonly count: number;
  readonly value: Money;
  readonly percentage: number;
}

export interface TradingStats {
  readonly forTrade: number;
  readonly forSale: number;
  readonly totalTradeValue: Money;
  readonly totalSaleValue: Money;
}

export interface ValueHistoryPoint {
  readonly date: Date;
  readonly value: Money;
}

export interface TradingOpportunity {
  readonly cardId: string;
  readonly cardName: string;
  readonly currentQuantity: number;
  readonly suggestedAction: 'trade' | 'sell' | 'hold';
  readonly reason: string;
  readonly estimatedValue: Money;
  readonly marketTrend: 'rising' | 'falling' | 'stable';
}

export interface SearchResult<T> {
  readonly items: T[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;
}

// Query Validation
export class QueryValidator {
  static validateGetCollection(query: GetCollectionQuery): string[] {
    const errors: string[] = [];
    
    if (!query.collectionId || query.collectionId.trim().length === 0) {
      errors.push('Collection ID is required');
    }
    
    return errors;
  }
  
  static validateSearchCards(query: SearchCollectionCardsQuery): string[] {
    const errors: string[] = [];
    
    if (!query.collectionId || query.collectionId.trim().length === 0) {
      errors.push('Collection ID is required');
    }
    
    if (query.limit && (query.limit < 1 || query.limit > 100)) {
      errors.push('Limit must be between 1 and 100');
    }
    
    if (query.offset && query.offset < 0) {
      errors.push('Offset must be non-negative');
    }
    
    if (query.minValue && query.minValue < 0) {
      errors.push('Minimum value must be non-negative');
    }
    
    if (query.maxValue && query.maxValue < 0) {
      errors.push('Maximum value must be non-negative');
    }
    
    if (query.minValue && query.maxValue && query.minValue > query.maxValue) {
      errors.push('Minimum value cannot be greater than maximum value');
    }
    
    return errors;
  }
}