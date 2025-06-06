// Application Layer - Query Handlers following CQRS pattern
import {
  GetCollectionQuery,
  GetUserCollectionsQuery,
  SearchCollectionCardsQuery,
  GetCollectionStatsQuery,
  GetTradingOpportunitiesQuery,
  CollectionSummary,
  DetailedCollection,
  CollectionStats,
  TradingOpportunity,
  SearchResult,
  DetailedCollectionCard,
  QueryValidator
} from '../../queries/CollectionQueries';
import { ICollectionRepository } from '../../repositories/ICollectionRepository';
import { ICardRepository } from '../../repositories/ICardRepository';
import { ICollectionDomainService } from '../../../domain/services/CollectionDomainService';

export class GetCollectionQueryHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly cardRepository: ICardRepository,
    private readonly domainService: ICollectionDomainService
  ) {}

  async handle(query: GetCollectionQuery): Promise<DetailedCollection | null> {
    const validationErrors = QueryValidator.validateGetCollection(query);
    if (validationErrors.length > 0) {
      throw new Error(`Invalid query: ${validationErrors.join(', ')}`);
    }

    const collection = await this.collectionRepository.findById(query.collectionId);
    if (!collection) {
      return null;
    }

    // Authorization check
    if (query.userId && collection.userId !== query.userId && collection.visibility === 'private') {
      return null;
    }

    // Enrich collection with card details
    const detailedCards: DetailedCollectionCard[] = [];
    for (const collectionCard of collection.cards) {
      const card = await this.cardRepository.findById(collectionCard.cardId);
      if (card) {
        detailedCards.push({
          id: collectionCard.id,
          card: {
            id: card.id,
            name: card.name,
            set: card.set.name,
            number: card.number,
            rarity: card.rarity,
            game: card.game,
            images: {
              thumbnail: card.images.thumbnails.small || card.images.front,
              full: card.images.front
            },
            currentPrice: card.pricing.current
          },
          quantity: collectionCard.quantity,
          condition: collectionCard.condition,
          notes: collectionCard.notes,
          acquiredDate: collectionCard.acquiredDate,
          estimatedValue: collectionCard.estimatedValue,
          tradingStatus: collectionCard.tradingStatus
        });
      }
    }

    // Calculate stats
    const stats: CollectionStats = {
      totalCards: collection.metadata.totalCards,
      uniqueCards: collection.cards.length,
      totalValue: this.domainService.calculateCollectionValue(collection),
      averageValue: {
        amount: collection.cards.length > 0 
          ? Math.floor(this.domainService.calculateCollectionValue(collection).amount / collection.cards.length)
          : 0,
        currency: 'USD'
      },
      gameBreakdown: this.calculateGameBreakdown(detailedCards),
      conditionBreakdown: this.calculateConditionBreakdown(detailedCards),
      rarityBreakdown: this.calculateRarityBreakdown(detailedCards),
      tradingStats: {
        forTrade: detailedCards.filter(c => c.tradingStatus.forTrade).length,
        forSale: detailedCards.filter(c => c.tradingStatus.forSale).length,
        totalTradeValue: {
          amount: detailedCards
            .filter(c => c.tradingStatus.forTrade)
            .reduce((sum, c) => sum + c.estimatedValue.amount * c.quantity, 0),
          currency: 'USD'
        },
        totalSaleValue: {
          amount: detailedCards
            .filter(c => c.tradingStatus.forSale)
            .reduce((sum, c) => sum + c.estimatedValue.amount * c.quantity, 0),
          currency: 'USD'
        }
      },
      valueHistory: [] // Could be populated from historical data
    };

    return {
      id: collection.id,
      name: collection.name,
      description: collection.description,
      isDefault: collection.isDefault,
      visibility: collection.visibility,
      cards: detailedCards,
      stats,
      createdAt: collection.createdAt,
      updatedAt: collection.updatedAt
    };
  }

  private calculateGameBreakdown(cards: DetailedCollectionCard[]) {
    const breakdown: Record<string, { count: number; value: number }> = {};
    
    cards.forEach(card => {
      const game = card.card.game;
      if (!breakdown[game]) {
        breakdown[game] = { count: 0, value: 0 };
      }
      breakdown[game].count += card.quantity;
      breakdown[game].value += card.estimatedValue.amount * card.quantity;
    });

    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    
    return Object.entries(breakdown).map(([game, data]) => ({
      game,
      count: data.count,
      value: { amount: data.value, currency: 'USD' },
      percentage: totalCards > 0 ? Math.round((data.count / totalCards) * 100) : 0
    }));
  }

  private calculateConditionBreakdown(cards: DetailedCollectionCard[]) {
    const breakdown: Record<string, number> = {};
    
    cards.forEach(card => {
      const condition = card.condition;
      breakdown[condition] = (breakdown[condition] || 0) + card.quantity;
    });

    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    
    return Object.entries(breakdown).map(([condition, count]) => ({
      condition,
      count,
      percentage: totalCards > 0 ? Math.round((count / totalCards) * 100) : 0
    }));
  }

  private calculateRarityBreakdown(cards: DetailedCollectionCard[]) {
    const breakdown: Record<string, { count: number; value: number }> = {};
    
    cards.forEach(card => {
      const rarity = card.card.rarity;
      if (!breakdown[rarity]) {
        breakdown[rarity] = { count: 0, value: 0 };
      }
      breakdown[rarity].count += card.quantity;
      breakdown[rarity].value += card.estimatedValue.amount * card.quantity;
    });

    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    
    return Object.entries(breakdown).map(([rarity, data]) => ({
      rarity,
      count: data.count,
      value: { amount: data.value, currency: 'USD' },
      percentage: totalCards > 0 ? Math.round((data.count / totalCards) * 100) : 0
    }));
  }
}

export class GetUserCollectionsQueryHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly domainService: ICollectionDomainService
  ) {}

  async handle(query: GetUserCollectionsQuery): Promise<SearchResult<CollectionSummary>> {
    const collections = await this.collectionRepository.findByUserId(
      query.userId,
      query.limit || 20,
      query.offset || 0
    );

    const summaries: CollectionSummary[] = collections.map(collection => ({
      id: collection.id,
      name: collection.name,
      description: collection.description,
      isDefault: collection.isDefault,
      visibility: collection.visibility,
      cardCount: collection.metadata.totalCards,
      totalValue: this.domainService.calculateCollectionValue(collection),
      lastUpdated: collection.metadata.lastUpdated,
      previewCards: collection.cards.slice(0, 4).map(card => ({
        id: card.id,
        cardId: card.cardId,
        cardName: 'Card Name', // Would need card lookup for actual name
        quantity: card.quantity,
        condition: card.condition,
        estimatedValue: card.estimatedValue,
        cardImage: undefined,
        forTrade: card.tradingStatus.forTrade,
        forSale: card.tradingStatus.forSale
      }))
    }));

    const total = await this.collectionRepository.getUserCollectionCount(query.userId);

    return {
      items: summaries,
      total,
      limit: query.limit || 20,
      offset: query.offset || 0,
      hasMore: (query.offset || 0) + summaries.length < total
    };
  }
}

export class GetTradingOpportunitiesQueryHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly domainService: ICollectionDomainService
  ) {}

  async handle(query: GetTradingOpportunitiesQuery): Promise<TradingOpportunity[]> {
    const collections = await this.collectionRepository.findByUserId(query.userId);
    const opportunities: TradingOpportunity[] = [];

    for (const collection of collections) {
      const tradingCardIds = this.domainService.suggestTradingOpportunities(collection);
      
      for (const cardId of tradingCardIds) {
        const collectionCard = collection.cards.find(c => c.cardId === cardId);
        if (collectionCard) {
          opportunities.push({
            cardId,
            cardName: 'Card Name', // Would need card lookup
            currentQuantity: collectionCard.quantity,
            suggestedAction: 'trade',
            reason: 'Multiple copies available for trading',
            estimatedValue: collectionCard.estimatedValue,
            marketTrend: 'stable' // Would come from pricing service
          });
        }
      }
    }

    return opportunities.filter(opp => {
      if (query.game && !opp.cardName.toLowerCase().includes(query.game.toLowerCase())) {
        return false;
      }
      if (query.minValue && opp.estimatedValue.amount < query.minValue * 100) {
        return false;
      }
      return true;
    });
  }
}