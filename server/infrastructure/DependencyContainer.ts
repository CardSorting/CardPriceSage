// Dependency Injection Container - Following SOLID principles
import { AnthropicCardIdentificationService } from './external/AnthropicCardIdentificationService';
import { BravePriceSearchService } from './BravePriceSearchService';
import { PriceExtractionService } from './PriceExtractionService';
import { PricingCalculationService } from './PricingCalculationService';
import { TCGPlayerAPIService } from './TCGPlayerAPIService';
import { AnalyzeCardHandler } from '../application/handlers/AnalyzeCardHandler';
import { CardAnalysisRepository } from './repositories/CardAnalysisRepository';
import { CardAnalysisController } from '../presentation/controllers/CardAnalysisController';

export class DependencyContainer {
  private static instance: DependencyContainer;
  
  // Services
  private cardIdentificationService!: AnthropicCardIdentificationService;
  private priceSearchService!: BravePriceSearchService;
  private priceExtractionService!: PriceExtractionService;
  private pricingCalculationService!: PricingCalculationService;
  private tcgPlayerAPIService!: TCGPlayerAPIService;
  
  // Repository
  private cardAnalysisRepository!: CardAnalysisRepository;
  
  // Handlers
  private analyzeCardHandler!: AnalyzeCardHandler;
  
  // Controllers
  private cardAnalysisController!: CardAnalysisController;

  private constructor() {
    this.initializeServices();
    this.initializeRepository();
    this.initializeHandlers();
    this.initializeControllers();
  }

  public static getInstance(): DependencyContainer {
    if (!DependencyContainer.instance) {
      DependencyContainer.instance = new DependencyContainer();
    }
    return DependencyContainer.instance;
  }

  private initializeServices(): void {
    const anthropicApiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;
    const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;

    if (!anthropicApiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    if (!braveApiKey) {
      throw new Error('BRAVE_SEARCH_API_KEY environment variable is required');
    }

    this.cardIdentificationService = new AnthropicCardIdentificationService(anthropicApiKey);
    this.priceSearchService = new BravePriceSearchService(braveApiKey);
    this.priceExtractionService = new PriceExtractionService();
    this.pricingCalculationService = new PricingCalculationService();
  }

  private initializeRepository(): void {
    this.cardAnalysisRepository = new CardAnalysisRepository();
  }

  private initializeHandlers(): void {
    this.analyzeCardHandler = new AnalyzeCardHandler(
      this.cardIdentificationService,
      this.priceSearchService,
      this.priceExtractionService,
      this.pricingCalculationService,
      this.cardAnalysisRepository
    );
  }

  private initializeControllers(): void {
    this.cardAnalysisController = new CardAnalysisController(this.analyzeCardHandler);
  }

  // Public getters following Apple's clarity principle
  public getCardAnalysisController(): CardAnalysisController {
    return this.cardAnalysisController;
  }

  public getAnalyzeCardHandler(): AnalyzeCardHandler {
    return this.analyzeCardHandler;
  }
}