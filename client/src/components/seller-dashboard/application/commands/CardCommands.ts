// Commands - CQRS Write Operations
import { Card } from "../../domain/models";

// Command Interfaces - Following Command Pattern
export interface Command {
  readonly type: string;
}

export interface UpdateCardCommand extends Command {
  readonly type: 'UPDATE_CARD';
  readonly cardId: number;
  readonly updates: Partial<Pick<Card, 'quantity' | 'condition' | 'forSale' | 'salePrice' | 'notes'>>;
}

export interface BulkUpdateCardsCommand extends Command {
  readonly type: 'BULK_UPDATE_CARDS';
  readonly cardIds: readonly number[];
  readonly updates: Partial<Pick<Card, 'forSale' | 'salePrice'>>;
}

export interface DeleteCardCommand extends Command {
  readonly type: 'DELETE_CARD';
  readonly cardId: number;
}

// Command Handlers - Following Single Responsibility Principle
export interface CommandHandler<T extends Command> {
  handle(command: T): Promise<void>;
}

export class UpdateCardCommandHandler implements CommandHandler<UpdateCardCommand> {
  constructor(private readonly apiClient: any) {}

  async handle(command: UpdateCardCommand): Promise<void> {
    await this.apiClient.patch(`/api/cards/${command.cardId}`, command.updates);
  }
}

export class BulkUpdateCardsCommandHandler implements CommandHandler<BulkUpdateCardsCommand> {
  constructor(private readonly apiClient: any) {}

  async handle(command: BulkUpdateCardsCommand): Promise<void> {
    await this.apiClient.patch('/api/cards/bulk-update', {
      cardIds: command.cardIds,
      updates: command.updates
    });
  }
}

export class DeleteCardCommandHandler implements CommandHandler<DeleteCardCommand> {
  constructor(private readonly apiClient: any) {}

  async handle(command: DeleteCardCommand): Promise<void> {
    await this.apiClient.delete(`/api/cards/${command.cardId}`);
  }
}

// Command Bus - Mediator Pattern
export class CommandBus {
  private handlers = new Map<string, CommandHandler<any>>();

  register<T extends Command>(commandType: string, handler: CommandHandler<T>): void {
    this.handlers.set(commandType, handler);
  }

  async dispatch<T extends Command>(command: T): Promise<void> {
    const handler = this.handlers.get(command.type);
    if (!handler) {
      throw new Error(`No handler registered for command type: ${command.type}`);
    }
    await handler.handle(command);
  }
}