// Collection Service - Handles automatic card collection following Apple's design philosophy of simplicity
import { storage } from '../storage';
import { CardIdentification, PriceData } from '@shared/schema';

export interface CollectionCard {
  id?: number;
  userId: string;
  collectionId?: number;
  analysisId?: number;
  cardName: string;
  cardNumber?: string;
  condition: string;
  quantity: number;
  description?: string;
  personalNotes?: string;
  estimatedValue: number; // in cents
  forTrade: boolean;
  forSale: boolean;
  cardImage?: string;
}

export interface UserCollection {
  id?: number;
  userId: string;
  name: string;
  description?: string;
  isDefault: boolean;
  visibility: 'private' | 'public' | 'friends';
  cardCount: number;
  totalValue: number; // in cents
}

export class CollectionService {
  private static instance: CollectionService;

  public static getInstance(): CollectionService {
    if (!CollectionService.instance) {
      CollectionService.instance = new CollectionService();
    }
    return CollectionService.instance;
  }

  private constructor() {}

  async getOrCreateDefaultCollection(userId: string): Promise<UserCollection> {
    try {
      // First, try to find existing default collection
      const existingCollections = await this.getUserCollections(userId);
      const defaultCollection = existingCollections.find(c => c.isDefault);
      
      if (defaultCollection) {
        return defaultCollection;
      }

      // Create default collection if none exists
      return await this.createCollection(userId, {
        name: 'My Collection',
        description: 'Your primary card collection',
        isDefault: true,
        visibility: 'private'
      });
    } catch (error) {
      console.error('Error getting/creating default collection:', error);
      throw error;
    }
  }

  async createCollection(
    userId: string, 
    data: {
      name: string;
      description?: string;
      isDefault: boolean;
      visibility: 'private' | 'public' | 'friends';
    }
  ): Promise<UserCollection> {
    try {
      // Create collection metadata
      const collection: UserCollection = {
        userId,
        name: data.name,
        description: data.description,
        isDefault: data.isDefault,
        visibility: data.visibility,
        cardCount: 0,
        totalValue: 0
      };

      // In a real implementation, we'd save this to a collections table
      // For now, we'll use the existing user cards structure
      console.log(`Created collection "${data.name}" for user ${userId}`);
      
      return {
        id: Date.now(), // Temporary ID
        ...collection
      };
    } catch (error) {
      console.error('Error creating collection:', error);
      throw error;
    }
  }

  async addCardToCollection(
    userId: string,
    cardData: CardIdentification,
    pricing: PriceData,
    analysisId?: number,
    imageData?: string
  ): Promise<CollectionCard> {
    try {
      // Get or create default collection
      const collection = await this.getOrCreateDefaultCollection(userId);

      // Check if card already exists in collection
      const existingCards = await storage.getUserCards(userId);
      const existingCard = existingCards.find(card => 
        card.cardName === cardData.name && 
        card.cardNumber === cardData.number
      );

      if (existingCard) {
        // Update existing card quantity and value
        const updatedCard = await storage.updateUserCard(existingCard.id, {
          quantity: existingCard.quantity + 1,
          estimatedValue: Math.round(pricing.current * 100),
          cardImage: imageData || existingCard.cardImage,
          personalNotes: `Last updated: ${new Date().toLocaleDateString()}`
        });

        console.log(`Updated existing card "${cardData.name}" - New quantity: ${updatedCard.quantity}`);
        return this.mapToCollectionCard(updatedCard);
      } else {
        // Add new card to collection
        const newCardData: CollectionCard = {
          userId,
          analysisId,
          cardName: cardData.name,
          cardNumber: cardData.number,
          condition: cardData.condition || 'Near Mint',
          quantity: 1,
          estimatedValue: Math.round(pricing.current * 100),
          forTrade: false,
          forSale: false,
          cardImage: imageData,
          description: `${cardData.set || ''} - ${cardData.rarity || ''}`.trim().replace(/^- | -$/, '') || undefined,
          personalNotes: `Added from analysis on ${new Date().toLocaleDateString()}`
        };

        const addedCard = await storage.addUserCard(newCardData);
        console.log(`Added new card "${cardData.name}" to collection`);
        return this.mapToCollectionCard(addedCard);
      }
    } catch (error) {
      console.error('Error adding card to collection:', error);
      throw error;
    }
  }

  async getUserCollections(userId: string): Promise<UserCollection[]> {
    try {
      // For now, return a default collection based on user cards
      const userCards = await storage.getUserCards(userId);
      
      if (userCards.length === 0) {
        return [];
      }

      const totalValue = userCards.reduce((sum, card) => 
        sum + ((card.estimatedValue || 0) * card.quantity), 0
      );

      const totalCards = userCards.reduce((sum, card) => 
        sum + card.quantity, 0
      );

      return [{
        id: 1,
        userId,
        name: 'My Collection',
        description: 'Your primary card collection',
        isDefault: true,
        visibility: 'private',
        cardCount: totalCards,
        totalValue
      }];
    } catch (error) {
      console.error('Error getting user collections:', error);
      return [];
    }
  }

  async getCollectionStats(userId: string): Promise<{
    totalCards: number;
    totalValue: number;
    uniqueCards: number;
    gameBreakdown: { [game: string]: number };
    conditionBreakdown: { [condition: string]: number };
    tradingStats: {
      forTrade: number;
      forSale: number;
    };
  }> {
    try {
      const userCards = await storage.getUserCards(userId);

      const stats = {
        totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
        totalValue: userCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) * card.quantity), 0),
        uniqueCards: userCards.length,
        gameBreakdown: {} as { [game: string]: number },
        conditionBreakdown: {} as { [condition: string]: number },
        tradingStats: {
          forTrade: userCards.filter(card => card.forTrade).length,
          forSale: userCards.filter(card => card.forSale).length
        }
      };

      // Calculate game breakdown (simplified)
      userCards.forEach(card => {
        const game = this.extractGameFromCard(card.cardName);
        stats.gameBreakdown[game] = (stats.gameBreakdown[game] || 0) + card.quantity;
      });

      // Calculate condition breakdown
      userCards.forEach(card => {
        const condition = card.condition || 'Unknown';
        stats.conditionBreakdown[condition] = (stats.conditionBreakdown[condition] || 0) + card.quantity;
      });

      return stats;
    } catch (error) {
      console.error('Error getting collection stats:', error);
      throw error;
    }
  }

  private extractGameFromCard(cardName: string): string {
    const name = cardName.toLowerCase();
    if (name.includes('pokemon') || name.includes('pikachu') || name.includes('charizard')) {
      return 'Pokemon';
    }
    if (name.includes('magic') || name.includes('mtg') || name.includes('planeswalker')) {
      return 'Magic: The Gathering';
    }
    if (name.includes('yugioh') || name.includes('yu-gi-oh') || name.includes('duel monsters')) {
      return 'Yu-Gi-Oh!';
    }
    return 'Other';
  }

  private mapToCollectionCard(userCard: any): CollectionCard {
    return {
      id: userCard.id,
      userId: userCard.userId,
      analysisId: userCard.analysisId,
      cardName: userCard.cardName,
      cardNumber: userCard.cardNumber,
      condition: userCard.condition || 'Near Mint',
      quantity: userCard.quantity,
      description: userCard.description,
      personalNotes: userCard.personalNotes,
      estimatedValue: userCard.estimatedValue || 0,
      forTrade: userCard.forTrade || false,
      forSale: userCard.forSale || false,
      cardImage: userCard.cardImage
    };
  }
}