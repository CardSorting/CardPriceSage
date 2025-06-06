// Dependency Injection Container - Following Dependency Inversion Principle
import { apiRequest } from "@/lib/queryClient";
import { 
  CommandBus, 
  UpdateCardCommandHandler, 
  BulkUpdateCardsCommandHandler, 
  DeleteCardCommandHandler 
} from "../application/commands/CardCommands";
import { 
  QueryBus, 
  GetInventoryQueryHandler, 
  GetCollectionMetricsQueryHandler, 
  GetGameStatisticsQueryHandler 
} from "../application/queries/CardQueries";

// API Client Adapter
class ApiClient {
  async get(url: string): Promise<any> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`API Error: ${response.statusText}`);
    return response.json();
  }

  async patch(url: string, data: any): Promise<any> {
    return apiRequest(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  async delete(url: string): Promise<any> {
    return apiRequest(url, {
      method: 'DELETE'
    });
  }
}

// Container - IoC Container Pattern
export class DependencyContainer {
  private static instance: DependencyContainer;
  private _apiClient: ApiClient;
  private _commandBus: CommandBus;
  private _queryBus: QueryBus;

  private constructor() {
    this._apiClient = new ApiClient();
    this._commandBus = new CommandBus();
    this._queryBus = new QueryBus();
    
    this.registerHandlers();
  }

  static getInstance(): DependencyContainer {
    if (!DependencyContainer.instance) {
      DependencyContainer.instance = new DependencyContainer();
    }
    return DependencyContainer.instance;
  }

  private registerHandlers(): void {
    // Register Command Handlers
    this._commandBus.register('UPDATE_CARD', new UpdateCardCommandHandler(this._apiClient));
    this._commandBus.register('BULK_UPDATE_CARDS', new BulkUpdateCardsCommandHandler(this._apiClient));
    this._commandBus.register('DELETE_CARD', new DeleteCardCommandHandler(this._apiClient));

    // Register Query Handlers
    this._queryBus.register('GET_INVENTORY', new GetInventoryQueryHandler(this._apiClient));
    this._queryBus.register('GET_COLLECTION_METRICS', new GetCollectionMetricsQueryHandler(this._apiClient));
    this._queryBus.register('GET_GAME_STATISTICS', new GetGameStatisticsQueryHandler(this._apiClient));
  }

  get commandBus(): CommandBus {
    return this._commandBus;
  }

  get queryBus(): QueryBus {
    return this._queryBus;
  }

  get apiClient(): ApiClient {
    return this._apiClient;
  }
}

// Factory Pattern for Container Access
export const container = DependencyContainer.getInstance();