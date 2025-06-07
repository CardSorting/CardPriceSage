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

export class DatabaseStorage implements IStorage {
  // User operations for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Card analysis operations
  async getCardAnalysis(id: number): Promise<CardAnalysis | undefined> {
    const [analysis] = await db.select().from(cardAnalyses).where(eq(cardAnalyses.id, id));
    return analysis;
  }

  async createCardAnalysis(insertAnalysis: InsertCardAnalysis): Promise<CardAnalysis> {
    const [analysis] = await db
      .insert(cardAnalyses)
      .values(insertAnalysis)
      .returning();
    return analysis;
  }

  async getRecentAnalyses(limit: number = 10): Promise<CardAnalysis[]> {
    const analyses = await db
      .select()
      .from(cardAnalyses)
      .orderBy(desc(cardAnalyses.createdAt))
      .limit(limit);
    return analyses;
  }

  async getUserAnalyses(userId: string, limit: number = 10): Promise<CardAnalysis[]> {
    const analyses = await db
      .select()
      .from(cardAnalyses)
      .where(eq(cardAnalyses.userId, userId))
      .orderBy(desc(cardAnalyses.createdAt))
      .limit(limit);
    return analyses;
  }

  // Card inventory operations
  async getUserCards(userId: string): Promise<UserCard[]> {
    const cards = await db
      .select({
        id: userCards.id,
        userId: userCards.userId,
        collectionId: userCards.collectionId,
        analysisId: userCards.analysisId,
        cardName: userCards.cardName,
        cardSetId: userCards.cardSetId,
        cardNumber: userCards.cardNumber,
        condition: userCards.condition,
        quantity: userCards.quantity,
        description: userCards.description,
        personalNotes: userCards.personalNotes,
        acquiredDate: userCards.acquiredDate,
        estimatedValue: userCards.estimatedValue,
        salePrice: userCards.salePrice,
        forTrade: userCards.forTrade,
        forSale: userCards.forSale,
        cardImage: sql<string | null>`CASE WHEN ${userCards.cardImage} IS NOT NULL THEN 'has_image' ELSE NULL END`.as('cardImage'),
        game: userCards.game,
        setName: userCards.setName,
        rarity: userCards.rarity,
        createdAt: userCards.createdAt,
        updatedAt: userCards.updatedAt,
      })
      .from(userCards)
      .where(eq(userCards.userId, userId))
      .orderBy(desc(userCards.createdAt));
    return cards;
  }

  async addUserCard(card: InsertUserCard): Promise<UserCard> {
    const [newCard] = await db
      .insert(userCards)
      .values(card)
      .returning();
    return newCard;
  }

  async updateUserCard(id: number, updates: Partial<InsertUserCard>): Promise<UserCard> {
    const [updatedCard] = await db
      .update(userCards)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userCards.id, id))
      .returning();
    return updatedCard;
  }

  async deleteUserCard(id: number, userId: string): Promise<boolean> {
    const result = await db
      .delete(userCards)
      .where(and(eq(userCards.id, id), eq(userCards.userId, userId)));
    return (result.rowCount || 0) > 0;
  }

  // Category operations
  async getCategories(): Promise<Category[]> {
    const categoryList = await db
      .select()
      .from(categories)
      .orderBy(categories.name);
    return categoryList;
  }

  async createCategory(category: InsertCategory): Promise<Category> {
    const [newCategory] = await db
      .insert(categories)
      .values(category)
      .returning();
    return newCategory;
  }

  // Card set operations
  async getCardSets(categoryId?: number): Promise<CardSet[]> {
    const query = db.select().from(cardSets);
    if (categoryId) {
      return await query.where(eq(cardSets.categoryId, categoryId));
    }
    return await query.orderBy(cardSets.name);
  }

  async findOrCreateCardSet(name: string, game: string, categoryId?: number): Promise<CardSet> {
    const [existingSet] = await db
      .select()
      .from(cardSets)
      .where(and(eq(cardSets.name, name), eq(cardSets.game, game)));

    if (existingSet) {
      return existingSet;
    }

    const [newSet] = await db
      .insert(cardSets)
      .values({ name, game, categoryId })
      .returning();
    return newSet;
  }
}

export const storage = new DatabaseStorage();
