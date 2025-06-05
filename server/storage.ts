import { 
  users, 
  cardAnalyses, 
  userCards, 
  categories, 
  cardSets,
  type User,
  type UpsertUser,
  type CardAnalysis, 
  type InsertCardAnalysis,
  type UserCard,
  type InsertUserCard,
  type Category,
  type InsertCategory,
  type CardSet,
  type InsertCardSet
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // User operations for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Card analysis operations
  getCardAnalysis(id: number): Promise<CardAnalysis | undefined>;
  createCardAnalysis(analysis: InsertCardAnalysis): Promise<CardAnalysis>;
  getRecentAnalyses(limit?: number): Promise<CardAnalysis[]>;
  getUserAnalyses(userId: string, limit?: number): Promise<CardAnalysis[]>;
  
  // Card inventory operations
  getUserCards(userId: string): Promise<UserCard[]>;
  addUserCard(card: InsertUserCard): Promise<UserCard>;
  updateUserCard(id: number, updates: Partial<InsertUserCard>): Promise<UserCard>;
  deleteUserCard(id: number, userId: string): Promise<boolean>;
  
  // Category operations
  getCategories(): Promise<Category[]>;
  createCategory(category: InsertCategory): Promise<Category>;
  
  // Card set operations
  getCardSets(categoryId?: number): Promise<CardSet[]>;
  findOrCreateCardSet(name: string, game: string, categoryId?: number): Promise<CardSet>;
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
