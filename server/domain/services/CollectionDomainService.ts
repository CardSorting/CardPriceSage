// Domain Service - Collection Business Logic following DDD
import { Collection, CollectionCard, Money, CardCondition, TradingStatus } from '../entities/Collection';
import { Card } from '../entities/Card';

export interface ICollectionDomainService {
  calculateCollectionValue(collection: Collection): Money;
  canAddCard(collection: Collection, cardId: string, quantity: number): boolean;
  validateTradingStatus(card: CollectionCard, tradingStatus: TradingStatus): boolean;
  suggestOptimalCondition(marketData: Card['pricing']['market']): CardCondition;
}

export class CollectionDomainService implements ICollectionDomainService {
  calculateCollectionValue(collection: Collection): Money {
    const totalCents = collection.cards.reduce((total, collectionCard) => {
      return total + (collectionCard.estimatedValue.amount * collectionCard.quantity);
    }, 0);

    return {
      amount: totalCents,
      currency: 'USD' // Default currency, could be configurable
    };
  }

  canAddCard(collection: Collection, cardId: string, quantity: number): boolean {
    if (quantity <= 0) {
      return false;
    }

    // Business rule: Maximum 999 copies of any single card
    const existingCard = collection.cards.find(c => c.cardId === cardId);
    const currentQuantity = existingCard?.quantity || 0;
    
    return (currentQuantity + quantity) <= 999;
  }

  validateTradingStatus(card: CollectionCard, tradingStatus: TradingStatus): boolean {
    // Business rule: Can't sell for less than 10% of estimated value
    if (tradingStatus.forSale && tradingStatus.minPrice) {
      const minimumPrice = Math.floor(card.estimatedValue.amount * 0.1);
      return tradingStatus.minPrice.amount >= minimumPrice;
    }

    // Business rule: High-value cards (>$100) require explicit approval for trading
    if (tradingStatus.forTrade && card.estimatedValue.amount > 10000) {
      // This would typically trigger a workflow for approval
      return true; // Simplified for this example
    }

    return true;
  }

  suggestOptimalCondition(marketData: Card['pricing']['market']): CardCondition {
    // Business logic: Suggest condition based on market trends
    const priceRange = marketData.high.amount - marketData.low.amount;
    const medianPosition = (marketData.median.amount - marketData.low.amount) / priceRange;

    if (medianPosition > 0.8) {
      return 'mint';
    } else if (medianPosition > 0.6) {
      return 'near_mint';
    } else if (medianPosition > 0.4) {
      return 'excellent';
    } else {
      return 'good';
    }
  }

  // Additional domain logic methods
  isCollectionComplete(collection: Collection, targetCardIds: string[]): boolean {
    const collectionCardIds = new Set(collection.cards.map(c => c.cardId));
    return targetCardIds.every(cardId => collectionCardIds.has(cardId));
  }

  calculateDiversityScore(collection: Collection): number {
    // Simple diversity metric based on unique vs total cards
    const uniqueCards = collection.cards.length;
    const totalCards = collection.cards.reduce((sum, card) => sum + card.quantity, 0);
    
    return totalCards === 0 ? 0 : uniqueCards / totalCards;
  }

  suggestTradingOpportunities(collection: Collection): string[] {
    // Business logic for identifying trading opportunities
    return collection.cards
      .filter(card => card.quantity > 1 && card.estimatedValue.amount > 1000) // Duplicates worth >$10
      .map(card => card.cardId);
  }
}