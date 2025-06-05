// Query - CQRS pattern for read operations
export interface GetCardAnalysisQuery {
  readonly analysisId: number;
}

export interface GetRecentAnalysesQuery {
  readonly limit?: number;
}

export interface CardAnalysisSummary {
  readonly id: number;
  readonly cardName: string;
  readonly setName: string;
  readonly currentPrice: string;
  readonly createdAt: string;
}