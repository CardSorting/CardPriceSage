// Application Layer - Repository Interfaces following DDD and Clean Architecture
import { Collection } from '../../domain/entities/Collection';

export interface ICollectionRepository {
  // Command operations
  create(collection: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'>): Promise<Collection>;
  update(collection: Collection): Promise<Collection>;
  delete(id: string): Promise<boolean>;
  
  // Query operations
  findById(id: string): Promise<Collection | null>;
  findByUserId(userId: string, limit?: number, offset?: number): Promise<Collection[]>;
  findByUserIdAndName(userId: string, name: string): Promise<Collection | null>;
  findPublicCollections(limit?: number, offset?: number): Promise<Collection[]>;
  
  // Advanced queries
  searchCollections(criteria: CollectionSearchCriteria): Promise<CollectionSearchResult>;
  getUserCollectionCount(userId: string): Promise<number>;
  getCollectionStats(collectionId: string): Promise<CollectionStats | null>;
}

export interface CollectionSearchCriteria {
  readonly userId?: string;
  readonly searchTerm?: string;
  readonly visibility?: 'private' | 'public' | 'friends';
  readonly hasCards?: boolean;
  readonly minValue?: number;
  readonly maxValue?: number;
  readonly sortBy?: 'name' | 'value' | 'cardCount' | 'lastUpdated';
  readonly sortOrder?: 'asc' | 'desc';
  readonly limit?: number;
  readonly offset?: number;
}

export interface CollectionSearchResult {
  readonly collections: Collection[];
  readonly total: number;
  readonly hasMore: boolean;
}

export interface CollectionStats {
  readonly totalCards: number;
  readonly uniqueCards: number;
  readonly totalValue: number; // in cents
  readonly averageValue: number; // in cents
  readonly gameBreakdown: { [game: string]: number };
  readonly conditionBreakdown: { [condition: string]: number };
  readonly rarityBreakdown: { [rarity: string]: number };
  readonly tradingCardCount: number;
  readonly saleCardCount: number;
  readonly lastUpdated: Date;
}