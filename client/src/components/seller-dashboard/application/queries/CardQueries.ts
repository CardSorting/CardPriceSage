// Queries - CQRS Read Operations
import { Card, CollectionMetrics, GameStatistics } from "../../domain/models";

// Query Interfaces
export interface Query {
  readonly type: string;
}

export interface GetInventoryQuery extends Query {
  readonly type: 'GET_INVENTORY';
  readonly searchTerm?: string;
  readonly gameFilter?: string;
  readonly conditionFilter?: string;
  readonly saleStatusFilter?: 'all' | 'for-sale' | 'not-for-sale';
  readonly sortBy?: 'name' | 'value' | 'quantity' | 'game' | 'date';
  readonly sortOrder?: 'asc' | 'desc';
}

export interface GetCollectionMetricsQuery extends Query {
  readonly type: 'GET_COLLECTION_METRICS';
}

export interface GetGameStatisticsQuery extends Query {
  readonly type: 'GET_GAME_STATISTICS';
}

// Query Handlers
export interface QueryHandler<TQuery extends Query, TResult> {
  handle(query: TQuery): Promise<TResult>;
}

export class GetInventoryQueryHandler implements QueryHandler<GetInventoryQuery, Card[]> {
  constructor(private readonly apiClient: any) {}

  async handle(query: GetInventoryQuery): Promise<Card[]> {
    const cards = await this.apiClient.get('/api/cards');
    return this.applyFilters(cards, query);
  }

  private applyFilters(cards: Card[], query: GetInventoryQuery): Card[] {
    let filtered = [...cards];

    if (query.searchTerm) {
      const searchLower = query.searchTerm.toLowerCase();
      filtered = filtered.filter(card => 
        card.cardName.toLowerCase().includes(searchLower) ||
        card.setName?.toLowerCase().includes(searchLower)
      );
    }

    if (query.gameFilter && query.gameFilter !== 'all') {
      filtered = filtered.filter(card => card.game === query.gameFilter);
    }

    if (query.conditionFilter && query.conditionFilter !== 'all') {
      filtered = filtered.filter(card => card.condition === query.conditionFilter);
    }

    if (query.saleStatusFilter && query.saleStatusFilter !== 'all') {
      filtered = filtered.filter(card => {
        if (query.saleStatusFilter === 'for-sale') return card.forSale;
        if (query.saleStatusFilter === 'not-for-sale') return !card.forSale;
        return true;
      });
    }

    if (query.sortBy) {
      filtered.sort((a, b) => {
        let aValue: any, bValue: any;
        
        switch (query.sortBy) {
          case 'name':
            aValue = a.cardName;
            bValue = b.cardName;
            break;
          case 'value':
            aValue = a.estimatedValue || 0;
            bValue = b.estimatedValue || 0;
            break;
          case 'quantity':
            aValue = a.quantity;
            bValue = b.quantity;
            break;
          case 'game':
            aValue = a.game;
            bValue = b.game;
            break;
          case 'date':
            aValue = new Date(a.updatedAt);
            bValue = new Date(b.updatedAt);
            break;
          default:
            return 0;
        }

        if (typeof aValue === 'string') {
          const result = aValue.localeCompare(bValue);
          return query.sortOrder === 'desc' ? -result : result;
        } else {
          const result = aValue - bValue;
          return query.sortOrder === 'desc' ? -result : result;
        }
      });
    }

    return filtered;
  }
}

export class GetCollectionMetricsQueryHandler implements QueryHandler<GetCollectionMetricsQuery, CollectionMetrics> {
  constructor(private readonly apiClient: any) {}

  async handle(query: GetCollectionMetricsQuery): Promise<CollectionMetrics> {
    const cards: Card[] = await this.apiClient.get('/api/cards');
    
    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    const totalValue = cards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0);
    const forSaleCards = cards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0);
    const forSaleValue = cards.filter(card => card.forSale)
      .reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0);
    const lowStockCards = cards.filter(card => card.quantity <= 2).length;
    const averageValue = cards.length > 0 ? totalValue / totalCards : 0;
    const conversionRate = totalCards > 0 ? (forSaleCards / totalCards) * 100 : 0;

    return {
      totalCards,
      totalValue: { amount: totalValue, currency: 'USD' },
      forSaleCards,
      forSaleValue: { amount: forSaleValue, currency: 'USD' },
      averageValue: { amount: averageValue, currency: 'USD' },
      lowStockCards,
      conversionRate
    };
  }
}

export class GetGameStatisticsQueryHandler implements QueryHandler<GetGameStatisticsQuery, GameStatistics[]> {
  constructor(private readonly apiClient: any) {}

  async handle(query: GetGameStatisticsQuery): Promise<GameStatistics[]> {
    const cards: Card[] = await this.apiClient.get('/api/cards');
    
    const gameMap = new Map<string, { count: number; value: number }>();
    const totalValue = cards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0);

    cards.forEach(card => {
      const existing = gameMap.get(card.game) || { count: 0, value: 0 };
      gameMap.set(card.game, {
        count: existing.count + card.quantity,
        value: existing.value + (card.estimatedValue || 0) * card.quantity
      });
    });

    return Array.from(gameMap.entries())
      .map(([game, stats]) => ({
        game,
        cardCount: stats.count,
        totalValue: { amount: stats.value, currency: 'USD' },
        percentage: totalValue > 0 ? (stats.value / totalValue) * 100 : 0
      }))
      .sort((a, b) => b.totalValue.amount - a.totalValue.amount);
  }
}

// Query Bus
export class QueryBus {
  private handlers = new Map<string, QueryHandler<any, any>>();

  register<TQuery extends Query, TResult>(queryType: string, handler: QueryHandler<TQuery, TResult>): void {
    this.handlers.set(queryType, handler);
  }

  async dispatch<TQuery extends Query, TResult>(query: TQuery): Promise<TResult> {
    const handler = this.handlers.get(query.type);
    if (!handler) {
      throw new Error(`No handler registered for query type: ${query.type}`);
    }
    return await handler.handle(query);
  }
}