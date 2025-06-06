// Domain Entity - Collection Aggregate Root
export interface Collection {
  readonly id: string;
  readonly userId: string;
  readonly name: string;
  readonly description?: string;
  readonly isDefault: boolean;
  readonly visibility: 'private' | 'public' | 'friends';
  readonly cards: CollectionCard[];
  readonly metadata: CollectionMetadata;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CollectionCard {
  readonly id: string;
  readonly cardId: string;
  readonly quantity: number;
  readonly condition: CardCondition;
  readonly notes?: string;
  readonly acquiredDate: Date;
  readonly estimatedValue: Money;
  readonly tradingStatus: TradingStatus;
}

export interface CollectionMetadata {
  readonly totalCards: number;
  readonly totalValue: Money;
  readonly lastUpdated: Date;
  readonly tags: string[];
}

export interface Money {
  readonly amount: number; // In cents
  readonly currency: string;
}

export type CardCondition = 
  | 'mint' 
  | 'near_mint' 
  | 'excellent' 
  | 'good' 
  | 'light_played' 
  | 'played' 
  | 'poor';

export type TradingStatus = {
  readonly forTrade: boolean;
  readonly forSale: boolean;
  readonly minPrice?: Money;
};

// Domain Events
export interface CollectionCreated {
  readonly type: 'collection.created';
  readonly collectionId: string;
  readonly userId: string;
  readonly timestamp: Date;
}

export interface CardAddedToCollection {
  readonly type: 'card.added';
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity: number;
  readonly timestamp: Date;
}

export interface CardRemovedFromCollection {
  readonly type: 'card.removed';
  readonly collectionId: string;
  readonly cardId: string;
  readonly timestamp: Date;
}