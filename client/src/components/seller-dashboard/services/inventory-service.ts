// Service Layer - Following Dependency Inversion Principle
import { UserCard, CollectionMetrics, GameStatistics, Money, GetInventoryQuery } from "../types";

// Interface Segregation Principle - Separate concerns
export interface IInventoryQueryService {
  getInventory(query: GetInventoryQuery): Promise<UserCard[]>;
  getCollectionMetrics(): Promise<CollectionMetrics>;
  getGameStatistics(): Promise<GameStatistics[]>;
}

export interface IInventoryCommandService {
  updateCard(cardId: number, updates: Partial<UserCard>): Promise<void>;
  bulkUpdateCards(cardIds: number[], updates: Partial<UserCard>): Promise<void>;
  deleteCard(cardId: number): Promise<void>;
}

// Domain Service - Business Logic Layer
export class InventoryService implements IInventoryQueryService, IInventoryCommandService {
  constructor(
    private readonly apiClient: any, // Would be injected dependency
    private readonly metricsCalculator: IMetricsCalculator
  ) {}

  async getInventory(query: GetInventoryQuery): Promise<UserCard[]> {
    const cards = await this.apiClient.get('/api/cards');
    return this.applyFilters(cards, query);
  }

  async getCollectionMetrics(): Promise<CollectionMetrics> {
    const cards = await this.apiClient.get('/api/cards');
    return this.metricsCalculator.calculateMetrics(cards);
  }

  async getGameStatistics(): Promise<GameStatistics[]> {
    const cards = await this.apiClient.get('/api/cards');
    return this.metricsCalculator.calculateGameStatistics(cards);
  }

  async updateCard(cardId: number, updates: Partial<UserCard>): Promise<void> {
    await this.apiClient.patch(`/api/cards/${cardId}`, updates);
  }

  async bulkUpdateCards(cardIds: number[], updates: Partial<UserCard>): Promise<void> {
    await this.apiClient.patch('/api/cards/bulk-update', { cardIds, updates });
  }

  async deleteCard(cardId: number): Promise<void> {
    await this.apiClient.delete(`/api/cards/${cardId}`);
  }

  private applyFilters(cards: UserCard[], query: GetInventoryQuery): UserCard[] {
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

    // Apply sorting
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

// Metrics Calculator - Single Responsibility Principle
export interface IMetricsCalculator {
  calculateMetrics(cards: UserCard[]): CollectionMetrics;
  calculateGameStatistics(cards: UserCard[]): GameStatistics[];
}

export class MetricsCalculator implements IMetricsCalculator {
  calculateMetrics(cards: UserCard[]): CollectionMetrics {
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

  calculateGameStatistics(cards: UserCard[]): GameStatistics[] {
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