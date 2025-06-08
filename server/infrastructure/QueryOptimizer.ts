import { sql, SQL } from "drizzle-orm";
import { db } from "../db";
import NodeCache from "node-cache";

export class QueryOptimizer {
  private static instance: QueryOptimizer;
  private queryCache: NodeCache;
  private preparedStatements = new Map<string, any>();
  private queryStats = new Map<string, { count: number; totalTime: number; avgTime: number }>();

  constructor() {
    this.queryCache = new NodeCache({
      stdTTL: 180, // 3 minutes
      checkperiod: 30,
      useClones: false,
      maxKeys: 200,
    });
  }

  static getInstance(): QueryOptimizer {
    if (!QueryOptimizer.instance) {
      QueryOptimizer.instance = new QueryOptimizer();
    }
    return QueryOptimizer.instance;
  }

  // Ultra-fast single query for product details with all data
  async getProductDetailsOptimized(cardId: number) {
    const cacheKey = `product_full:${cardId}`;
    const cached = this.queryCache.get(cacheKey);
    if (cached) return cached;

    const startTime = Date.now();
    
    // Single optimized query to get all product data in one shot
    const result = await db.execute(sql`
      WITH card_data AS (
        SELECT 
          uc.*,
          u.first_name,
          u.last_name,
          u.id as seller_id
        FROM user_cards uc
        LEFT JOIN users u ON uc.user_id = u.id
        WHERE uc.id = ${cardId} AND uc.for_sale = true
      ),
      rating_data AS (
        SELECT 
          COALESCE(AVG(r.rating), 0) as avg_rating,
          COUNT(r.id) as review_count
        FROM reviews r
        WHERE r.card_id = ${cardId}
      ),
      seller_stats AS (
        SELECT 
          COUNT(DISTINCT uc2.id) as total_cards,
          COUNT(DISTINCT p.id) as total_sales
        FROM user_cards uc2
        LEFT JOIN purchases p ON p.seller_id = uc2.user_id
        WHERE uc2.user_id = (SELECT user_id FROM card_data LIMIT 1)
      )
      SELECT 
        cd.*,
        rd.avg_rating,
        rd.review_count,
        ss.total_cards,
        ss.total_sales
      FROM card_data cd
      CROSS JOIN rating_data rd
      CROSS JOIN seller_stats ss
    `);

    const endTime = Date.now();
    this.trackQueryPerformance('getProductDetailsOptimized', endTime - startTime);

    const data = result.rows[0] || null;
    if (data) {
      this.queryCache.set(cacheKey, data, 300); // 5 minute cache
    }

    return data;
  }

  // Ultra-fast marketplace listing with minimal data transfer
  async getMarketplaceCardsOptimized(limit: number = 50, offset: number = 0) {
    const cacheKey = `marketplace:${limit}:${offset}`;
    const cached = this.queryCache.get(cacheKey);
    if (cached) return cached;

    const startTime = Date.now();

    // Optimized query with only essential fields
    const result = await db.execute(sql`
      SELECT 
        uc.id,
        uc.card_name,
        uc.set_name,
        uc.game,
        uc.condition,
        uc.sale_price,
        uc.estimated_value,
        uc.rarity,
        CASE WHEN uc.card_image IS NOT NULL THEN 'has_image' ELSE NULL END as card_image,
        uc.created_at,
        u.first_name,
        u.last_name
      FROM user_cards uc
      LEFT JOIN users u ON uc.user_id = u.id
      WHERE uc.for_sale = true
      ORDER BY uc.created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `);

    const endTime = Date.now();
    this.trackQueryPerformance('getMarketplaceCardsOptimized', endTime - startTime);

    const data = result.rows;
    this.queryCache.set(cacheKey, data, 120); // 2 minute cache

    return data;
  }

  // Batch query for multiple cards
  async getCardsBatch(cardIds: number[]) {
    if (cardIds.length === 0) return [];

    const cacheKey = `cards_batch:${cardIds.sort().join(',')}`;
    const cached = this.queryCache.get(cacheKey);
    if (cached) return cached;

    const startTime = Date.now();
    
    const placeholders = cardIds.map(() => '?').join(',');
    const result = await db.execute(sql.raw(`
      SELECT 
        uc.*,
        u.first_name,
        u.last_name,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(r.id) as review_count
      FROM user_cards uc
      LEFT JOIN users u ON uc.user_id = u.id
      LEFT JOIN reviews r ON r.card_id = uc.id
      WHERE uc.id IN (${placeholders})
      GROUP BY uc.id, u.first_name, u.last_name
    `, cardIds));

    const endTime = Date.now();
    this.trackQueryPerformance('getCardsBatch', endTime - startTime);

    const data = result.rows;
    this.queryCache.set(cacheKey, data, 300); // 5 minute cache

    return data;
  }

  // Optimized user data query
  async getUserDataOptimized(userId: string) {
    const cacheKey = `user_data:${userId}`;
    const cached = this.queryCache.get(cacheKey);
    if (cached) return cached;

    const startTime = Date.now();

    const result = await db.execute(sql`
      WITH user_stats AS (
        SELECT 
          COUNT(DISTINCT uc.id) as total_cards,
          COUNT(DISTINCT CASE WHEN uc.for_sale THEN uc.id END) as cards_for_sale,
          COUNT(DISTINCT p.id) as total_sales,
          COALESCE(AVG(r.rating), 0) as avg_rating,
          COUNT(DISTINCT r.id) as total_reviews
        FROM user_cards uc
        LEFT JOIN purchases p ON p.seller_id = ${userId}
        LEFT JOIN reviews r ON r.card_id = uc.id
        WHERE uc.user_id = ${userId}
      )
      SELECT 
        u.*,
        us.total_cards,
        us.cards_for_sale,
        us.total_sales,
        us.avg_rating,
        us.total_reviews
      FROM users u
      CROSS JOIN user_stats us
      WHERE u.id = ${userId}
    `);

    const endTime = Date.now();
    this.trackQueryPerformance('getUserDataOptimized', endTime - startTime);

    const data = result.rows[0] || null;
    if (data) {
      this.queryCache.set(cacheKey, data, 600); // 10 minute cache
    }

    return data;
  }

  // Query performance tracking
  private trackQueryPerformance(queryName: string, executionTime: number) {
    const stats = this.queryStats.get(queryName) || { count: 0, totalTime: 0, avgTime: 0 };
    stats.count++;
    stats.totalTime += executionTime;
    stats.avgTime = stats.totalTime / stats.count;
    this.queryStats.set(queryName, stats);

    if (executionTime > 1000) {
      console.warn(`Slow query detected: ${queryName} took ${executionTime}ms`);
    }
  }

  // Cache invalidation
  invalidateCache(pattern: string) {
    const keys = this.queryCache.keys();
    keys.forEach(key => {
      if (key.includes(pattern)) {
        this.queryCache.del(key);
      }
    });
  }

  // Get performance statistics
  getPerformanceStats() {
    return Object.fromEntries(this.queryStats);
  }

  // Clear all caches
  clearCache() {
    this.queryCache.flushAll();
    this.queryStats.clear();
  }
}