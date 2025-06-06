// Application Layer - Card Repository Interface following DDD and Clean Architecture
import { Card } from '../../domain/entities/Card';

export interface ICardRepository {
  // Command operations
  create(card: Omit<Card, 'id' | 'createdAt' | 'updatedAt'>): Promise<Card>;
  update(card: Card): Promise<Card>;
  delete(id: string): Promise<boolean>;
  
  // Query operations
  findById(id: string): Promise<Card | null>;
  findByName(name: string): Promise<Card[]>;
  findBySetAndNumber(setCode: string, number: string): Promise<Card | null>;
  
  // Advanced queries
  searchCards(criteria: CardSearchCriteria): Promise<CardSearchResult>;
  getCardsByGame(game: string, limit?: number, offset?: number): Promise<Card[]>;
  getCardsWithPriceUpdates(since: Date): Promise<Card[]>;
}

export interface CardSearchCriteria {
  readonly searchTerm?: string;
  readonly game?: string;
  readonly setCode?: string;
  readonly rarity?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly language?: string;
  readonly sortBy?: 'name' | 'price' | 'rarity' | 'releaseDate';
  readonly sortOrder?: 'asc' | 'desc';
  readonly limit?: number;
  readonly offset?: number;
}

export interface CardSearchResult {
  readonly cards: Card[];
  readonly total: number;
  readonly hasMore: boolean;
}