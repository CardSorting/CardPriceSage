// Application Layer - Command Handlers following CQRS and Clean Architecture
import { 
  CreateCollectionCommand, 
  AddCardToCollectionCommand,
  UpdateCardInCollectionCommand,
  RemoveCardFromCollectionCommand,
  UpdateCollectionCommand,
  DeleteCollectionCommand,
  CreateCollectionResult,
  AddCardToCollectionResult,
  UpdateCardInCollectionResult,
  RemoveCardFromCollectionResult,
  UpdateCollectionResult,
  DeleteCollectionResult,
  CommandValidator
} from '../commands/CollectionCommands';
import { ICollectionRepository } from '../repositories/ICollectionRepository';
import { ICardRepository } from '../repositories/ICardRepository';
import { ICollectionDomainService } from '../../domain/services/CollectionDomainService';
import { IEventPublisher } from '../events/IEventPublisher';
import { Collection, CollectionCard } from '../../domain/entities/Collection';

export class CreateCollectionCommandHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly domainService: ICollectionDomainService,
    private readonly eventPublisher: IEventPublisher
  ) {}

  async handle(command: CreateCollectionCommand): Promise<CreateCollectionResult> {
    // Validate command
    const validationErrors = CommandValidator.validateCreateCollection(command);
    if (validationErrors.length > 0) {
      return {
        collectionId: '',
        success: false,
        errors: validationErrors
      };
    }

    try {
      // Create collection entity
      const collection: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'> = {
        userId: command.userId,
        name: command.name,
        description: command.description,
        isDefault: command.isDefault,
        visibility: command.visibility,
        cards: [],
        metadata: {
          totalCards: 0,
          totalValue: { amount: 0, currency: 'USD' },
          lastUpdated: new Date(),
          tags: []
        }
      };

      // Save to repository
      const savedCollection = await this.collectionRepository.create(collection);

      // Publish domain event
      await this.eventPublisher.publish({
        type: 'collection.created',
        collectionId: savedCollection.id,
        userId: command.userId,
        timestamp: new Date()
      });

      return {
        collectionId: savedCollection.id,
        success: true
      };
    } catch (error) {
      return {
        collectionId: '',
        success: false,
        errors: [`Failed to create collection: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class AddCardToCollectionCommandHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly cardRepository: ICardRepository,
    private readonly domainService: ICollectionDomainService,
    private readonly eventPublisher: IEventPublisher
  ) {}

  async handle(command: AddCardToCollectionCommand): Promise<AddCardToCollectionResult> {
    // Validate command
    const validationErrors = CommandValidator.validateAddCard(command);
    if (validationErrors.length > 0) {
      return {
        success: false,
        cardId: command.cardId,
        newQuantity: 0,
        collectionValue: { amount: 0, currency: 'USD' },
        errors: validationErrors
      };
    }

    try {
      // Get collection and card
      const collection = await this.collectionRepository.findById(command.collectionId);
      if (!collection) {
        return {
          success: false,
          cardId: command.cardId,
          newQuantity: 0,
          collectionValue: { amount: 0, currency: 'USD' },
          errors: ['Collection not found']
        };
      }

      const card = await this.cardRepository.findById(command.cardId);
      if (!card) {
        return {
          success: false,
          cardId: command.cardId,
          newQuantity: 0,
          collectionValue: { amount: 0, currency: 'USD' },
          errors: ['Card not found']
        };
      }

      // Apply business rules
      if (!this.domainService.canAddCard(collection, command.cardId, command.quantity)) {
        return {
          success: false,
          cardId: command.cardId,
          newQuantity: 0,
          collectionValue: { amount: 0, currency: 'USD' },
          errors: ['Cannot add card: quantity limit exceeded']
        };
      }

      // Find existing card or create new entry
      const existingCardIndex = collection.cards.findIndex(c => c.cardId === command.cardId);
      let newQuantity: number;

      if (existingCardIndex >= 0) {
        // Update existing card quantity
        const existingCard = collection.cards[existingCardIndex];
        newQuantity = existingCard.quantity + command.quantity;
        
        const updatedCard: CollectionCard = {
          ...existingCard,
          quantity: newQuantity,
          estimatedValue: command.estimatedValue,
          tradingStatus: command.tradingStatus
        };

        const updatedCards = [...collection.cards];
        updatedCards[existingCardIndex] = updatedCard;

        const updatedCollection: Collection = {
          ...collection,
          cards: updatedCards,
          metadata: {
            ...collection.metadata,
            totalCards: collection.metadata.totalCards + command.quantity,
            lastUpdated: new Date()
          }
        };

        await this.collectionRepository.update(updatedCollection);
      } else {
        // Add new card to collection
        newQuantity = command.quantity;
        
        const newCollectionCard: CollectionCard = {
          id: `${command.collectionId}-${command.cardId}-${Date.now()}`,
          cardId: command.cardId,
          quantity: command.quantity,
          condition: command.condition,
          notes: command.notes,
          acquiredDate: new Date(),
          estimatedValue: command.estimatedValue,
          tradingStatus: command.tradingStatus
        };

        const updatedCollection: Collection = {
          ...collection,
          cards: [...collection.cards, newCollectionCard],
          metadata: {
            ...collection.metadata,
            totalCards: collection.metadata.totalCards + command.quantity,
            lastUpdated: new Date()
          }
        };

        await this.collectionRepository.update(updatedCollection);
      }

      // Calculate new collection value
      const updatedCollection = await this.collectionRepository.findById(command.collectionId);
      const collectionValue = this.domainService.calculateCollectionValue(updatedCollection!);

      // Publish domain event
      await this.eventPublisher.publish({
        type: 'card.added',
        collectionId: command.collectionId,
        cardId: command.cardId,
        quantity: command.quantity,
        timestamp: new Date()
      });

      return {
        success: true,
        cardId: command.cardId,
        newQuantity,
        collectionValue
      };
    } catch (error) {
      return {
        success: false,
        cardId: command.cardId,
        newQuantity: 0,
        collectionValue: { amount: 0, currency: 'USD' },
        errors: [`Failed to add card: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}

export class RemoveCardFromCollectionCommandHandler {
  constructor(
    private readonly collectionRepository: ICollectionRepository,
    private readonly domainService: ICollectionDomainService,
    private readonly eventPublisher: IEventPublisher
  ) {}

  async handle(command: RemoveCardFromCollectionCommand): Promise<RemoveCardFromCollectionResult> {
    try {
      const collection = await this.collectionRepository.findById(command.collectionId);
      if (!collection) {
        return {
          success: false,
          cardId: command.cardId,
          removedQuantity: 0,
          remainingQuantity: 0,
          errors: ['Collection not found']
        };
      }

      const cardIndex = collection.cards.findIndex(c => c.cardId === command.cardId);
      if (cardIndex === -1) {
        return {
          success: false,
          cardId: command.cardId,
          removedQuantity: 0,
          remainingQuantity: 0,
          errors: ['Card not found in collection']
        };
      }

      const existingCard = collection.cards[cardIndex];
      const quantityToRemove = command.quantity || existingCard.quantity;
      
      if (quantityToRemove > existingCard.quantity) {
        return {
          success: false,
          cardId: command.cardId,
          removedQuantity: 0,
          remainingQuantity: existingCard.quantity,
          errors: ['Cannot remove more cards than available']
        };
      }

      const remainingQuantity = existingCard.quantity - quantityToRemove;
      let updatedCards: CollectionCard[];

      if (remainingQuantity === 0) {
        // Remove card completely
        updatedCards = collection.cards.filter((_, index) => index !== cardIndex);
      } else {
        // Update quantity
        updatedCards = [...collection.cards];
        updatedCards[cardIndex] = {
          ...existingCard,
          quantity: remainingQuantity
        };
      }

      const updatedCollection: Collection = {
        ...collection,
        cards: updatedCards,
        metadata: {
          ...collection.metadata,
          totalCards: collection.metadata.totalCards - quantityToRemove,
          lastUpdated: new Date()
        }
      };

      await this.collectionRepository.update(updatedCollection);

      // Publish domain event
      await this.eventPublisher.publish({
        type: 'card.removed',
        collectionId: command.collectionId,
        cardId: command.cardId,
        timestamp: new Date()
      });

      return {
        success: true,
        cardId: command.cardId,
        removedQuantity: quantityToRemove,
        remainingQuantity
      };
    } catch (error) {
      return {
        success: false,
        cardId: command.cardId,
        removedQuantity: 0,
        remainingQuantity: 0,
        errors: [`Failed to remove card: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }
}