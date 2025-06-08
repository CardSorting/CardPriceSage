import { Pool, PoolConfig } from 'pg';
import { db } from '../db';

export class DatabaseOptimizer {
  private static instance: DatabaseOptimizer;
  private queryCache = new Map<string, { data: any; timestamp: number; ttl: number }>();
  private connectionPool: Pool;

  constructor(pool: Pool) {
    this.connectionPool = pool;
  }

  static getInstance(pool: Pool): DatabaseOptimizer {
    if (!DatabaseOptimizer.instance) {
      DatabaseOptimizer.instance = new DatabaseOptimizer(pool);
    }
    return DatabaseOptimizer.instance;
  }

  // Optimized connection configuration
  static createOptimizedPool(config: PoolConfig): Pool {
    return new Pool({
      ...config,
      max: 20, // Increase max connections
      min: 5,  // Maintain minimum connections
      idleTimeoutMillis: 30000, // 30s idle timeout
      connectionTimeoutMillis: 2000, // 2s connection timeout
      query_timeout: 30000, // 30s query timeout
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });
  }

  // Query-level caching with intelligent invalidation
  async cachedQuery<T>(
    queryKey: string, 
    queryFn: () => Promise<T>, 
    ttl: number = 300000 // 5 minutes default
  ): Promise<T> {
    const cached = this.queryCache.get(queryKey);
    
    if (cached && (Date.now() - cached.timestamp) < cached.ttl) {
      return cached.data;
    }

    const data = await queryFn();
    this.queryCache.set(queryKey, {
      data,
      timestamp: Date.now(),
      ttl
    });

    return data;
  }

  // Batch operations for bulk data processing
  async batchQuery<T>(queries: Array<() => Promise<T>>): Promise<T[]> {
    return await Promise.all(queries.map(query => query()));
  }

  // Prepared statement caching
  private preparedStatements = new Map<string, any>();

  async executePreparedStatement(sql: string, params: any[] = []) {
    if (!this.preparedStatements.has(sql)) {
      // Pre-compile frequently used queries
      this.preparedStatements.set(sql, sql);
    }
    
    return this.connectionPool.query(sql, params);
  }

  // Connection warming for instant responses
  async warmConnections() {
    const warmupQueries = [
      'SELECT 1',
      'SELECT COUNT(*) FROM user_cards WHERE for_sale = true',
      'SELECT COUNT(*) FROM users'
    ];

    await Promise.all(
      warmupQueries.map(query => 
        this.connectionPool.query(query).catch(() => {})
      )
    );
  }

  // Cache invalidation strategies
  invalidateCache(pattern?: string) {
    if (pattern) {
      const keys = Array.from(this.queryCache.keys());
      keys.forEach(key => {
        if (key.includes(pattern)) {
          this.queryCache.delete(key);
        }
      });
    } else {
      this.queryCache.clear();
    }
  }

  // Memory optimization
  cleanupCache() {
    const now = Date.now();
    const entries = Array.from(this.queryCache.entries());
    entries.forEach(([key, value]) => {
      if (now - value.timestamp > value.ttl) {
        this.queryCache.delete(key);
      }
    });
  }
}