// Command - CQRS pattern for write operations
export interface AnalyzeCardCommand {
  readonly imageBuffer: Buffer;
  readonly mimeType: string;
  readonly fileName: string;
  readonly message?: string;
}

export interface AnalyzeCardResult {
  readonly analysisId: number;
  readonly card: import('../../domain/entities/Card').Card;
  readonly pricing: import('../../domain/entities/Card').CardPricing;
}