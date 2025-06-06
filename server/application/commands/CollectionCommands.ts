// Application Layer - Commands following CQRS pattern
import { CardCondition, TradingStatus, Money } from '../../domain/entities/Collection';

// Command Objects - Immutable data structures
export interface CreateCollectionCommand {
  readonly userId: string;
  readonly name: string;
  readonly description?: string;
  readonly visibility: 'private' | 'public' | 'friends';
  readonly isDefault: boolean;
}

export interface AddCardToCollectionCommand {
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity: number;
  readonly condition: CardCondition;
  readonly notes?: string;
  readonly estimatedValue: Money;
  readonly tradingStatus: TradingStatus;
}

export interface UpdateCardInCollectionCommand {
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity?: number;
  readonly condition?: CardCondition;
  readonly notes?: string;
  readonly estimatedValue?: Money;
  readonly tradingStatus?: TradingStatus;
}

export interface RemoveCardFromCollectionCommand {
  readonly collectionId: string;
  readonly cardId: string;
  readonly quantity?: number; // If not specified, remove all
}

export interface UpdateCollectionCommand {
  readonly collectionId: string;
  readonly name?: string;
  readonly description?: string;
  readonly visibility?: 'private' | 'public' | 'friends';
}

export interface DeleteCollectionCommand {
  readonly collectionId: string;
  readonly userId: string; // For authorization
}

// Command Results
export interface CreateCollectionResult {
  readonly collectionId: string;
  readonly success: boolean;
  readonly errors?: string[];
}

export interface AddCardToCollectionResult {
  readonly success: boolean;
  readonly cardId: string;
  readonly newQuantity: number;
  readonly collectionValue: Money;
  readonly errors?: string[];
}

export interface UpdateCardInCollectionResult {
  readonly success: boolean;
  readonly cardId: string;
  readonly updatedFields: string[];
  readonly errors?: string[];
}

export interface RemoveCardFromCollectionResult {
  readonly success: boolean;
  readonly cardId: string;
  readonly removedQuantity: number;
  readonly remainingQuantity: number;
  readonly errors?: string[];
}

export interface UpdateCollectionResult {
  readonly success: boolean;
  readonly collectionId: string;
  readonly updatedFields: string[];
  readonly errors?: string[];
}

export interface DeleteCollectionResult {
  readonly success: boolean;
  readonly collectionId: string;
  readonly errors?: string[];
}

// Command Validation
export class CommandValidator {
  static validateCreateCollection(command: CreateCollectionCommand): string[] {
    const errors: string[] = [];
    
    if (!command.userId || command.userId.trim().length === 0) {
      errors.push('User ID is required');
    }
    
    if (!command.name || command.name.trim().length === 0) {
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
    
    if (!command.collectionId || command.collectionId.trim().length === 0) {
      errors.push('Collection ID is required');
    }
    
    if (!command.cardId || command.cardId.trim().length === 0) {
      errors.push('Card ID is required');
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
    
    if (!command.collectionId || command.collectionId.trim().length === 0) {
      errors.push('Collection ID is required');
    }
    
    if (!command.cardId || command.cardId.trim().length === 0) {
      errors.push('Card ID is required');
    }
    
    if (command.quantity !== undefined && command.quantity <= 0) {
      errors.push('Quantity must be greater than 0');
    }
    
    if (command.quantity !== undefined && command.quantity > 999) {
      errors.push('Quantity cannot exceed 999');
    }
    
    if (command.estimatedValue && command.estimatedValue.amount < 0) {
      errors.push('Estimated value cannot be negative');
    }
    
    return errors;
  }
}