import { cardAnalyses, type CardAnalysis, type InsertCardAnalysis } from "@shared/schema";

export interface IStorage {
  getCardAnalysis(id: number): Promise<CardAnalysis | undefined>;
  createCardAnalysis(analysis: InsertCardAnalysis): Promise<CardAnalysis>;
  getRecentAnalyses(limit?: number): Promise<CardAnalysis[]>;
}

export class MemStorage implements IStorage {
  private analyses: Map<number, CardAnalysis>;
  private currentId: number;

  constructor() {
    this.analyses = new Map();
    this.currentId = 1;
  }

  async getCardAnalysis(id: number): Promise<CardAnalysis | undefined> {
    return this.analyses.get(id);
  }

  async createCardAnalysis(insertAnalysis: InsertCardAnalysis): Promise<CardAnalysis> {
    const id = this.currentId++;
    const analysis: CardAnalysis = { 
      ...insertAnalysis, 
      id, 
      createdAt: new Date() 
    };
    this.analyses.set(id, analysis);
    return analysis;
  }

  async getRecentAnalyses(limit: number = 10): Promise<CardAnalysis[]> {
    return Array.from(this.analyses.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}

export const storage = new MemStorage();
