// CQRS Commands for Collection Management - Following Apple's Design Philosophy
import { CardCondition, CollectionVisibility, Money } from '../../../domain/collection/CollectionAggregate';

// Command interfaces
export interface CreateCollectionCommand {
  readonly userId: string;
  readonly name: string;
  readonly description?: string;
  readonly visibility?: CollectionVisibility;
}

export interface AddCardToCollectionCommand {
  readonly collectionId: string;
  readonly userId: string;
  readonly cardData: {
    readonly name: string;
    readonly setName?: string;
    readonly cardNumber?: string;
    readonly game: string;
    readonly rarity?: string;
    readonly condition: CardCondition;
    readonly imageUrl?: string;
  };
  readonly quantity: number;
  readonly estimatedValue: Money;
  readonly tradingInfo?: {
    readonly forTrade: boolean;
    readonly forSale: boolean;
    readonly minSalePrice?: Money;
  };
}

export interface UpdateCardInCollectionCommand {
  readonly collectionId: string;
  readonly cardId: string;
  readonly userId: string;
  readonly updates: {
    readonly quantity?: number;
    readonly condition?: CardCondition;
    readonly notes?: string;
    readonly forTrade?: boolean;
    readonly forSale?: boolean;
    readonly minSalePrice?: Money;
  };
}

export interface RemoveCardFromCollectionCommand {
  readonly collectionId: string;
  readonly cardId: string;
  readonly userId: string;
  readonly quantity?: number;
}

export interface UpdateCollectionCommand {
  readonly collectionId: string;
  readonly userId: string;
  readonly updates: {
    readonly name?: string;
    readonly description?: string;
    readonly visibility?: CollectionVisibility;
  };
}

export interface BulkUpdateCardsCommand {
  readonly collectionId: string;
  readonly userId: string;
  readonly cardIds: string[];
  readonly updates: {
    readonly condition?: CardCondition;
    readonly forTrade?: boolean;
    readonly forSale?: boolean;
  };
}

// Command Results
export interface CommandResult<T = void> {
  readonly success: boolean;
  readonly data?: T;
  readonly errors?: string[];
}

export interface CreateCollectionResult {
  readonly collectionId: string;
  readonly name: string;
}

export interface AddCardToCollectionResult {
  readonly cardId: string;
  readonly quantity: number;
  readonly totalValue: Money;
}

export interface UpdateCardResult {
  readonly cardId: string;
  readonly updatedFields: string[];
}

export interface BulkUpdateResult {
  readonly updatedCount: number;
  readonly failedUpdates: { cardId: string; error: string; }[];
}

// Command Validation
export class CollectionCommandValidator {
  static validateCreateCollection(command: CreateCollectionCommand): string[] {
    const errors: string[] = [];

    if (!command.userId?.trim()) {
      errors.push('User ID is required');
    }

    if (!command.name?.trim()) {
      errors.push('Collection name is required');
    }

    if (command.name && command.name.length > 100) {
      errors.push('Collection name must be 100 characters or less');
    }

    if (command.description && command.description.length > 500) {
      errors.push('Description must be 500 characters or less');
    }

    return errors;
  }

  static validateAddCard(command: AddCardToCollectionCommand): string[] {
    const errors: string[] = [];

    if (!command.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }

    if (!command.userId?.trim()) {
      errors.push('User ID is required');
    }

    if (!command.cardData.name?.trim()) {
      errors.push('Card name is required');
    }

    if (command.quantity <= 0) {
      errors.push('Quantity must be greater than 0');
    }

    if (command.quantity > 999) {
      errors.push('Quantity cannot exceed 999');
    }

    if (command.estimatedValue.amount < 0) {
      errors.push('Estimated value cannot be negative');
    }

    return errors;
  }

  static validateUpdateCard(command: UpdateCardInCollectionCommand): string[] {
    const errors: string[] = [];

    if (!command.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }

    if (!command.cardId?.trim()) {
      errors.push('Card ID is required');
    }

    if (!command.userId?.trim()) {
      errors.push('User ID is required');
    }

    if (command.updates.quantity !== undefined && command.updates.quantity <= 0) {
      errors.push('Quantity must be greater than 0');
    }

    if (command.updates.quantity !== undefined && command.updates.quantity > 999) {
      errors.push('Quantity cannot exceed 999');
    }

    return errors;
  }

  static validateBulkUpdate(command: BulkUpdateCardsCommand): string[] {
    const errors: string[] = [];

    if (!command.collectionId?.trim()) {
      errors.push('Collection ID is required');
    }

    if (!command.userId?.trim()) {
      errors.push('User ID is required');
    }

    if (!Array.isArray(command.cardIds) || command.cardIds.length === 0) {
      errors.push('At least one card ID is required');
    }

    if (command.cardIds.length > 100) {
      errors.push('Cannot update more than 100 cards at once');
    }

    if (Object.keys(command.updates).length === 0) {
      errors.push('At least one update field is required');
    }

    return errors;
  }
}