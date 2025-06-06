// Collection Aggregate Root - Following DDD principles with Apple's simplicity philosophy
export interface CollectionId {
  readonly value: string;
}

export interface UserId {
  readonly value: string;
}

export interface CardId {
  readonly value: string;
}

export interface Money {
  readonly amount: number; // in cents
  readonly currency: string;
}

export interface CollectionCard {
  readonly id: CardId;
  readonly name: string;
  readonly setName?: string;
  readonly cardNumber?: string;
  readonly condition: CardCondition;
  readonly quantity: number;
  readonly estimatedValue: Money;
  readonly imageUrl?: string;
  readonly metadata: CardMetadata;
  readonly tradingInfo: TradingInfo;
  readonly addedAt: Date;
}

export interface CardMetadata {
  readonly game: string;
  readonly rarity?: string;
  readonly artist?: string;
  readonly year?: number;
  readonly language: string;
  readonly notes?: string;
}

export interface TradingInfo {
  readonly forTrade: boolean;
  readonly forSale: boolean;
  readonly minSalePrice?: Money;
  readonly tradingNotes?: string;
}

export type CardCondition = 
  | 'mint' 
  | 'near_mint' 
  | 'excellent' 
  | 'good' 
  | 'light_played' 
  | 'played' 
  | 'poor';

export type CollectionVisibility = 'private' | 'public' | 'friends_only';

export interface CollectionStats {
  readonly totalCards: number;
  readonly uniqueCards: number;
  readonly totalValue: Money;
  readonly averageValue: Money;
  readonly lastUpdated: Date;
}

export interface CollectionSettings {
  readonly visibility: CollectionVisibility;
  readonly allowTrades: boolean;
  readonly autoAcceptTrades: boolean;
  readonly notifyOnPriceChanges: boolean;
}

// Collection Aggregate Root
export class Collection {
  private constructor(
    private readonly _id: CollectionId,
    private readonly _ownerId: UserId,
    private _name: string,
    private _description: string,
    private _cards: Map<string, CollectionCard>,
    private _settings: CollectionSettings,
    private _createdAt: Date,
    private _updatedAt: Date
  ) {}

  // Factory method
  static create(
    id: CollectionId,
    ownerId: UserId,
    name: string,
    description: string = '',
    settings: CollectionSettings = {
      visibility: 'private',
      allowTrades: true,
      autoAcceptTrades: false,
      notifyOnPriceChanges: true
    }
  ): Collection {
    if (!name.trim()) {
      throw new CollectionError('Collection name cannot be empty');
    }

    return new Collection(
      id,
      ownerId,
      name.trim(),
      description.trim(),
      new Map(),
      settings,
      new Date(),
      new Date()
    );
  }

  // Getters
  get id(): CollectionId { return this._id; }
  get ownerId(): UserId { return this._ownerId; }
  get name(): string { return this._name; }
  get description(): string { return this._description; }
  get settings(): CollectionSettings { return this._settings; }
  get createdAt(): Date { return this._createdAt; }
  get updatedAt(): Date { return this._updatedAt; }

  // Business methods
  addCard(card: CollectionCard): void {
    const existingCard = this._cards.get(card.id.value);
    
    if (existingCard) {
      // Update quantity if card already exists
      const updatedCard: CollectionCard = {
        ...existingCard,
        quantity: existingCard.quantity + card.quantity,
        estimatedValue: card.estimatedValue, // Use latest price
        addedAt: card.addedAt
      };
      this._cards.set(card.id.value, updatedCard);
    } else {
      this._cards.set(card.id.value, card);
    }
    
    this._updatedAt = new Date();
  }

  removeCard(cardId: CardId, quantity?: number): void {
    const card = this._cards.get(cardId.value);
    
    if (!card) {
      throw new CollectionError(`Card with ID ${cardId.value} not found in collection`);
    }

    if (quantity && quantity < card.quantity) {
      // Reduce quantity
      const updatedCard: CollectionCard = {
        ...card,
        quantity: card.quantity - quantity
      };
      this._cards.set(cardId.value, updatedCard);
    } else {
      // Remove completely
      this._cards.delete(cardId.value);
    }
    
    this._updatedAt = new Date();
  }

  updateCard(cardId: CardId, updates: Partial<CollectionCard>): void {
    const card = this._cards.get(cardId.value);
    
    if (!card) {
      throw new CollectionError(`Card with ID ${cardId.value} not found in collection`);
    }

    const updatedCard: CollectionCard = {
      ...card,
      ...updates,
      id: card.id, // Preserve ID
      addedAt: card.addedAt // Preserve original add date
    };

    this._cards.set(cardId.value, updatedCard);
    this._updatedAt = new Date();
  }

  updateSettings(settings: Partial<CollectionSettings>): void {
    this._settings = { ...this._settings, ...settings };
    this._updatedAt = new Date();
  }

  updateInfo(name?: string, description?: string): void {
    if (name !== undefined) {
      if (!name.trim()) {
        throw new CollectionError('Collection name cannot be empty');
      }
      this._name = name.trim();
    }
    
    if (description !== undefined) {
      this._description = description.trim();
    }
    
    this._updatedAt = new Date();
  }

  getCard(cardId: CardId): CollectionCard | null {
    return this._cards.get(cardId.value) || null;
  }

  getAllCards(): CollectionCard[] {
    return Array.from(this._cards.values());
  }

  getCardsByGame(game: string): CollectionCard[] {
    return this.getAllCards().filter(card => 
      card.metadata.game.toLowerCase() === game.toLowerCase()
    );
  }

  getCardsByCondition(condition: CardCondition): CollectionCard[] {
    return this.getAllCards().filter(card => card.condition === condition);
  }

  getCardsForTrade(): CollectionCard[] {
    return this.getAllCards().filter(card => card.tradingInfo.forTrade);
  }

  getCardsForSale(): CollectionCard[] {
    return this.getAllCards().filter(card => card.tradingInfo.forSale);
  }

  calculateStats(): CollectionStats {
    const cards = this.getAllCards();
    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    const totalValue = cards.reduce((sum, card) => 
      sum + (card.estimatedValue.amount * card.quantity), 0
    );

    return {
      totalCards,
      uniqueCards: cards.length,
      totalValue: { amount: totalValue, currency: 'USD' },
      averageValue: { 
        amount: totalCards > 0 ? Math.round(totalValue / totalCards) : 0, 
        currency: 'USD' 
      },
      lastUpdated: this._updatedAt
    };
  }

  canAcceptTrade(proposedCards: CardId[]): boolean {
    if (!this._settings.allowTrades) {
      return false;
    }

    return proposedCards.every(cardId => {
      const card = this.getCard(cardId);
      return card && card.tradingInfo.forTrade;
    });
  }

  getGameBreakdown(): { [game: string]: { count: number; value: Money } } {
    const breakdown: { [game: string]: { count: number; value: number } } = {};
    
    this.getAllCards().forEach(card => {
      const game = card.metadata.game;
      if (!breakdown[game]) {
        breakdown[game] = { count: 0, value: 0 };
      }
      breakdown[game].count += card.quantity;
      breakdown[game].value += card.estimatedValue.amount * card.quantity;
    });

    const result: { [game: string]: { count: number; value: Money } } = {};
    Object.entries(breakdown).forEach(([game, data]) => {
      result[game] = {
        count: data.count,
        value: { amount: data.value, currency: 'USD' }
      };
    });

    return result;
  }
}

// Domain Events
export interface CollectionCreated {
  readonly type: 'collection.created';
  readonly collectionId: string;
  readonly ownerId: string;
  readonly name: string;
  readonly timestamp: Date;
}

export interface CardAddedToCollection {
  readonly type: 'collection.card_added';
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity: number;
  readonly timestamp: Date;
}

export interface CardRemovedFromCollection {
  readonly type: 'collection.card_removed';
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity: number;
  readonly timestamp: Date;
}

export interface CollectionSettingsUpdated {
  readonly type: 'collection.settings_updated';
  readonly collectionId: string;
  readonly settings: CollectionSettings;
  readonly timestamp: Date;
}

// Domain Exceptions
export class CollectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CollectionError';
  }
}

export class CardNotFoundError extends CollectionError {
  constructor(cardId: string) {
    super(`Card with ID ${cardId} not found`);
    this.name = 'CardNotFoundError';
  }
}

export class InsufficientQuantityError extends CollectionError {
  constructor(cardId: string, requested: number, available: number) {
    super(`Insufficient quantity for card ${cardId}. Requested: ${requested}, Available: ${available}`);
    this.name = 'InsufficientQuantityError';
  }
}