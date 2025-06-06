// Collection Command Handlers - Following CQRS and Clean Architecture
import {
  CreateCollectionCommand,
  AddCardToCollectionCommand,
  UpdateCardInCollectionCommand,
  RemoveCardFromCollectionCommand,
  UpdateCollectionCommand,
  BulkUpdateCardsCommand,
  CommandResult,
  CreateCollectionResult,
  AddCardToCollectionResult,
  UpdateCardResult,
  BulkUpdateResult,
  CollectionCommandValidator
} from '../commands/CollectionCommands';
import {
  Collection,
  CollectionId,
  UserId,
  CardId,
  CollectionCard,
  CollectionError
} from '../../../domain/collection/CollectionAggregate';
import { storage } from '../../../storage';

export class CreateCollectionCommandHandler {
  async handle(command: CreateCollectionCommand): Promise<CommandResult<CreateCollectionResult>> {
    const validationErrors = CollectionCommandValidator.validateCreateCollection(command);
    if (validationErrors.length > 0) {
      return { success: false, errors: validationErrors };
    }

    try {
      // Check if user already has a collection with this name
      const existingCollections = await storage.getUserCards(command.userId);
      // For now, we'll use the existing user cards structure
      
      const collectionId = Date.now().toString();
      
      // In a full implementation, we'd save the collection metadata
      console.log(`Created collection "${command.name}" for user ${command.userId}`);
      
      return {
        success: true,
        data: {
          collectionId,
          name: command.name
        }
      };
    } catch (error) {
      return {
        success: false,
        errors: [`Failed to create collection: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class AddCardToCollectionCommandHandler {
  async handle(command: AddCardToCollectionCommand): Promise<CommandResult<AddCardToCollectionResult>> {
    const validationErrors = CollectionCommandValidator.validateAddCard(command);
    if (validationErrors.length > 0) {
      return { success: false, errors: validationErrors };
    }

    try {
      // Check if card already exists in user's collection
      const existingCards = await storage.getUserCards(command.userId);
      const existingCard = existingCards.find(card => 
        card.cardName === command.cardData.name && 
        card.cardNumber === command.cardData.cardNumber
      );

      if (existingCard) {
        // Update existing card
        const updatedCard = await storage.updateUserCard(existingCard.id, {
          quantity: existingCard.quantity + command.quantity,
          estimatedValue: command.estimatedValue.amount,
          condition: command.cardData.condition,
          forTrade: command.tradingInfo?.forTrade || false,
          forSale: command.tradingInfo?.forSale || false,
          personalNotes: `Updated on ${new Date().toLocaleDateString()}`
        });

        return {
          success: true,
          data: {
            cardId: existingCard.id.toString(),
            quantity: updatedCard.quantity,
            totalValue: { 
              amount: updatedCard.estimatedValue * updatedCard.quantity, 
              currency: 'USD' 
            }
          }
        };
      } else {
        // Add new card
        const newCardData = {
          userId: command.userId,
          cardName: command.cardData.name,
          cardNumber: command.cardData.cardNumber,
          condition: command.cardData.condition,
          quantity: command.quantity,
          estimatedValue: command.estimatedValue.amount,
          forTrade: command.tradingInfo?.forTrade || false,
          forSale: command.tradingInfo?.forSale || false,
          cardImage: command.cardData.imageUrl,
          description: `${command.cardData.setName || ''} - ${command.cardData.rarity || ''}`.trim().replace(/^- | -$/, '') || undefined,
          personalNotes: `Added on ${new Date().toLocaleDateString()}`
        };

        const addedCard = await storage.addUserCard(newCardData);

        return {
          success: true,
          data: {
            cardId: addedCard.id.toString(),
            quantity: addedCard.quantity,
            totalValue: { 
              amount: addedCard.estimatedValue * addedCard.quantity, 
              currency: 'USD' 
            }
          }
        };
      }
    } catch (error) {
      return {
        success: false,
        errors: [`Failed to add card: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class UpdateCardInCollectionCommandHandler {
  async handle(command: UpdateCardInCollectionCommand): Promise<CommandResult<UpdateCardResult>> {
    const validationErrors = CollectionCommandValidator.validateUpdateCard(command);
    if (validationErrors.length > 0) {
      return { success: false, errors: validationErrors };
    }

    try {
      const cardId = parseInt(command.cardId);
      const updates: any = {};
      const updatedFields: string[] = [];

      if (command.updates.quantity !== undefined) {
        updates.quantity = command.updates.quantity;
        updatedFields.push('quantity');
      }

      if (command.updates.condition !== undefined) {
        updates.condition = command.updates.condition;
        updatedFields.push('condition');
      }

      if (command.updates.notes !== undefined) {
        updates.personalNotes = command.updates.notes;
        updatedFields.push('notes');
      }

      if (command.updates.forTrade !== undefined) {
        updates.forTrade = command.updates.forTrade;
        updatedFields.push('forTrade');
      }

      if (command.updates.forSale !== undefined) {
        updates.forSale = command.updates.forSale;
        updatedFields.push('forSale');
      }

      updates.updatedAt = new Date();

      await storage.updateUserCard(cardId, updates);

      return {
        success: true,
        data: {
          cardId: command.cardId,
          updatedFields
        }
      };
    } catch (error) {
      return {
        success: false,
        errors: [`Failed to update card: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class RemoveCardFromCollectionCommandHandler {
  async handle(command: RemoveCardFromCollectionCommand): Promise<CommandResult<void>> {
    try {
      const cardId = parseInt(command.cardId);
      
      if (command.quantity) {
        // Reduce quantity
        const card = await storage.getUserCards(command.userId);
        const targetCard = card.find(c => c.id === cardId);
        
        if (!targetCard) {
          return { success: false, errors: ['Card not found'] };
        }

        if (targetCard.quantity <= command.quantity) {
          // Remove completely if quantity would be 0 or less
          await storage.deleteUserCard(cardId, command.userId);
        } else {
          // Just reduce quantity
          await storage.updateUserCard(cardId, {
            quantity: targetCard.quantity - command.quantity
          });
        }
      } else {
        // Remove completely
        await storage.deleteUserCard(cardId, command.userId);
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        errors: [`Failed to remove card: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class BulkUpdateCardsCommandHandler {
  async handle(command: BulkUpdateCardsCommand): Promise<CommandResult<BulkUpdateResult>> {
    const validationErrors = CollectionCommandValidator.validateBulkUpdate(command);
    if (validationErrors.length > 0) {
      return { success: false, errors: validationErrors };
    }

    try {
      let updatedCount = 0;
      const failedUpdates: { cardId: string; error: string; }[] = [];

      for (const cardId of command.cardIds) {
        try {
          const updates: any = {};

          if (command.updates.condition !== undefined) {
            updates.condition = command.updates.condition;
          }

          if (command.updates.forTrade !== undefined) {
            updates.forTrade = command.updates.forTrade;
          }

          if (command.updates.forSale !== undefined) {
            updates.forSale = command.updates.forSale;
          }

          updates.updatedAt = new Date();

          await storage.updateUserCard(parseInt(cardId), updates);
          updatedCount++;
        } catch (error) {
          failedUpdates.push({
            cardId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return {
        success: true,
        data: {
          updatedCount,
          failedUpdates
        }
      };
    } catch (error) {
      return {
        success: false,
        errors: [`Bulk update failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}