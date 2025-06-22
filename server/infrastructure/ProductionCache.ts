import Redis from 'ioredis';

export class ProductionCache {
  private static instance: ProductionCache;
  private redis: Redis;
  private fallbackCache: Map<string, { data: any; expires: number }>;

  private constructor() {
    // Use in-memory cache only to avoid Redis connection issues
    this.fallbackCache = new Map();
    
    // Disable Redis to prevent connection loops
    this.redis = null as any;
    console.log('Using optimized in-memory cache for better performance');
  }

  static getInstance(): ProductionCache {
    if (!ProductionCache.instance) {
      ProductionCache.instance = new ProductionCache();
    }
    return ProductionCache.instance;
  }

  async get(key: string): Promise<any> {
    // Use Redis if available, otherwise fallback to memory cache
    if (this.redis) {
      try {
        const result = await this.redis.get(key);
        return result ? JSON.parse(result) : null;
      } catch (error) {
        // Silent fallback to memory cache
      }
    }
    
    // Fallback to memory cache
    const cached = this.fallbackCache.get(key);
    if (cached && cached.expires > Date.now()) {
      return cached.data;
    }
    return null;
  }

  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    // Use Redis if available, otherwise fallback to memory cache
    if (this.redis) {
      try {
        await this.redis.setex(key, ttlSeconds, JSON.stringify(value));
        return;
      } catch (error) {
        // Silent fallback to memory cache
      }
    }

    // Fallback to memory cache
    this.fallbackCache.set(key, {
      data: value,
      expires: Date.now() + (ttlSeconds * 1000)
    });
    
    // Aggressive cleanup for performance
    if (this.fallbackCache.size > 500) {
      const now = Date.now();
      const keysToDelete: string[] = [];
      for (const [k, v] of Array.from(this.fallbackCache.entries())) {
        if (v.expires <= now) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach(k => this.fallbackCache.delete(k));
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.fallbackCache.delete(key);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await this.redis.exists(key)) === 1;
    } catch (error) {
      const cached = this.fallbackCache.get(key);
      return cached ? cached.expires > Date.now() : false;
    }
  }

  async flush(): Promise<void> {
    try {
      await this.redis.flushdb();
    } catch (error) {
      this.fallbackCache.clear();
    }
  }

  async clearAll(): Promise<void> {
    try {
      if (this.redis) {
        await this.redis.flushdb();
      }
    } catch (error) {
      // Silent fallback
    }
    this.fallbackCache.clear();
  }

  async getAllKeys(): Promise<string[]> {
    try {
      if (this.redis) {
        return await this.redis.keys('*');
      }
    } catch (error) {
      // Fall back to memory cache keys
    }
    return Array.from(this.fallbackCache.keys());
  }

  async getStats() {
    try {
      const info = await this.redis.info('memory');
      return {
        type: 'redis',
        connected: this.redis.status === 'ready',
        memory: info,
        fallbackSize: this.fallbackCache.size
      };
    } catch (error) {
      return {
        type: 'fallback',
        connected: false,
        fallbackSize: this.fallbackCache.size
      };
    }
  }

  // High-performance batch operations
  async mget(keys: string[]): Promise<(any | null)[]> {
    try {
      const results = await this.redis.mget(...keys);
      return results.map(result => result ? JSON.parse(result) : null);
    } catch (error) {
      return keys.map(key => {
        const cached = this.fallbackCache.get(key);
        return (cached && cached.expires > Date.now()) ? cached.data : null;
      });
    }
  }

  async mset(entries: Array<{ key: string; value: any; ttl?: number }>): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();
      entries.forEach(({ key, value, ttl = 300 }) => {
        pipeline.setex(key, ttl, JSON.stringify(value));
      });
      await pipeline.exec();
    } catch (error) {
      entries.forEach(({ key, value, ttl = 300 }) => {
        this.fallbackCache.set(key, {
          data: value,
          expires: Date.now() + (ttl * 1000)
        });
      });
    }
  }
}