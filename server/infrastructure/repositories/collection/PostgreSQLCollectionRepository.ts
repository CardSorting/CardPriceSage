// Infrastructure Layer - PostgreSQL Collection Repository Implementation
import { ICollectionRepository, CollectionSearchCriteria, CollectionSearchResult, CollectionStats } from '../../../application/repositories/ICollectionRepository';
import { Collection, CollectionCard } from '../../../domain/entities/Collection';
import { db } from '../../../db';
import { collections, userCards } from '../../../../shared/schema';
import { eq, and, like, gte, lte, desc, asc, count, sql } from 'drizzle-orm';

export class PostgreSQLCollectionRepository implements ICollectionRepository {
  async create(collection: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'>): Promise<Collection> {
    const [newCollection] = await db
      .insert(collections)
      .values({
        userId: collection.userId,
        name: collection.name,
        description: collection.description,
        isDefault: collection.isDefault,
        visibility: collection.visibility,
        metadata: collection.metadata,
        cards: collection.cards
      })
      .returning();

    return this.mapToCollection(newCollection);
  }

  async update(collection: Collection): Promise<Collection> {
    const [updatedCollection] = await db
      .update(collections)
      .set({
        name: collection.name,
        description: collection.description,
        visibility: collection.visibility,
        metadata: collection.metadata,
        cards: collection.cards,
        updatedAt: new Date()
      })
      .where(eq(collections.id, parseInt(collection.id)))
      .returning();

    return this.mapToCollection(updatedCollection);
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .delete(collections)
      .where(eq(collections.id, parseInt(id)));
    
    return (result.rowCount || 0) > 0;
  }

  async findById(id: string): Promise<Collection | null> {
    const result = await db
      .select()
      .from(collections)
      .where(eq(collections.id, parseInt(id)))
      .limit(1);

    return result.length > 0 ? this.mapToCollection(result[0]) : null;
  }

  async findByUserId(userId: string, limit = 20, offset = 0): Promise<Collection[]> {
    const results = await db
      .select()
      .from(collections)
      .where(eq(collections.userId, userId))
      .orderBy(desc(collections.updatedAt))
      .limit(limit)
      .offset(offset);

    return results.map(this.mapToCollection);
  }

  async findByUserIdAndName(userId: string, name: string): Promise<Collection | null> {
    const result = await db
      .select()
      .from(collections)
      .where(and(
        eq(collections.userId, userId),
        eq(collections.name, name)
      ))
      .limit(1);

    return result.length > 0 ? this.mapToCollection(result[0]) : null;
  }

  async findPublicCollections(limit = 20, offset = 0): Promise<Collection[]> {
    const results = await db
      .select()
      .from(collections)
      .where(eq(collections.visibility, 'public'))
      .orderBy(desc(collections.updatedAt))
      .limit(limit)
      .offset(offset);

    return results.map(this.mapToCollection);
  }

  async searchCollections(criteria: CollectionSearchCriteria): Promise<CollectionSearchResult> {
    let query = db.select().from(collections);
    let countQuery = db.select({ count: count() }).from(collections);

    const conditions = [];

    if (criteria.userId) {
      conditions.push(eq(collections.userId, criteria.userId));
    }

    if (criteria.searchTerm) {
      conditions.push(like(collections.name, `%${criteria.searchTerm}%`));
    }

    if (criteria.visibility) {
      conditions.push(eq(collections.visibility, criteria.visibility));
    }

    if (conditions.length > 0) {
      const whereCondition = conditions.length === 1 ? conditions[0] : and(...conditions);
      query = query.where(whereCondition);
      countQuery = countQuery.where(whereCondition);
    }

    // Sorting
    if (criteria.sortBy) {
      const sortColumn = criteria.sortBy === 'name' ? collections.name :
                        criteria.sortBy === 'lastUpdated' ? collections.updatedAt :
                        collections.updatedAt;
      
      query = criteria.sortOrder === 'asc' ? 
        query.orderBy(asc(sortColumn)) : 
        query.orderBy(desc(sortColumn));
    }

    // Pagination
    query = query.limit(criteria.limit || 20).offset(criteria.offset || 0);

    const [results, totalResult] = await Promise.all([
      query,
      countQuery
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      collections: results.map(this.mapToCollection),
      total,
      hasMore: (criteria.offset || 0) + results.length < total
    };
  }

  async getUserCollectionCount(userId: string): Promise<number> {
    const result = await db
      .select({ count: count() })
      .from(collections)
      .where(eq(collections.userId, userId));

    return result[0]?.count || 0;
  }

  async getCollectionStats(collectionId: string): Promise<CollectionStats | null> {
    const collection = await this.findById(collectionId);
    if (!collection) return null;

    // Calculate stats from collection data
    const cards = collection.cards;
    const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
    const totalValue = cards.reduce((sum, card) => sum + (card.estimatedValue.amount * card.quantity), 0);

    // Game breakdown
    const gameBreakdown: { [game: string]: number } = {};
    // Note: In a real implementation, we'd join with card data to get the game
    
    // Condition breakdown
    const conditionBreakdown: { [condition: string]: number } = {};
    cards.forEach(card => {
      conditionBreakdown[card.condition] = (conditionBreakdown[card.condition] || 0) + card.quantity;
    });

    // Trading stats
    const tradingCardCount = cards.filter(card => card.tradingStatus.forTrade).length;
    const saleCardCount = cards.filter(card => card.tradingStatus.forSale).length;

    return {
      totalCards,
      uniqueCards: cards.length,
      totalValue,
      averageValue: cards.length > 0 ? Math.floor(totalValue / cards.length) : 0,
      gameBreakdown,
      conditionBreakdown,
      rarityBreakdown: {}, // Would need card data join
      tradingCardCount,
      saleCardCount,
      lastUpdated: collection.metadata.lastUpdated
    };
  }

  private mapToCollection(row: any): Collection {
    return {
      id: row.id.toString(),
      userId: row.userId,
      name: row.name,
      description: row.description,
      isDefault: row.isDefault,
      visibility: row.visibility,
      cards: row.cards || [],
      metadata: row.metadata || {
        totalCards: 0,
        totalValue: { amount: 0, currency: 'USD' },
        lastUpdated: new Date(),
        tags: []
      },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    };
  }
}