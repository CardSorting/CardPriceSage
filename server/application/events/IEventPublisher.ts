// Application Layer - Event Publisher Interface following CQRS and Clean Architecture
import { CollectionCreated, CardAddedToCollection, CardRemovedFromCollection } from '../../domain/entities/Collection';
import { CardCreated, CardPricingUpdated } from '../../domain/entities/Card';

export type DomainEvent = 
  | CollectionCreated
  | CardAddedToCollection
  | CardRemovedFromCollection
  | CardCreated
  | CardPricingUpdated;

export interface IEventPublisher {
  publish(event: DomainEvent): Promise<void>;
  publishBatch(events: DomainEvent[]): Promise<void>;
}

export interface IEventHandler<T extends DomainEvent> {
  handle(event: T): Promise<void>;
  canHandle(event: DomainEvent): event is T;
}

// Event Store Interface for Event Sourcing (optional advanced feature)
export interface IEventStore {
  saveEvents(aggregateId: string, events: DomainEvent[], expectedVersion: number): Promise<void>;
  getEvents(aggregateId: string, fromVersion?: number): Promise<DomainEvent[]>;
  getAllEvents(fromTimestamp?: Date): Promise<DomainEvent[]>;
}