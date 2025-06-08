import Redis from 'ioredis';

export class ProductionCache {
  private static instance: ProductionCache;
  private redis: Redis;
  private fallbackCache: Map<string, { data: any; expires: number }>;

  private constructor() {
    // Initialize Redis with robust configuration
    // Use Redis URL if available, otherwise fallback to individual params
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      this.redis = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        commandTimeout: 5000,
      });
    } else {
      // Basic configuration for local/fallback
      this.redis = new Redis(
        parseInt(process.env.REDIS_PORT || '6379'),
        process.env.REDIS_HOST || 'localhost'
      );
    }

    // Fallback in-memory cache for when Redis is unavailable
    this.fallbackCache = new Map();

    // Error handling
    this.redis.on('error', (err) => {
      console.warn('Redis connection error, falling back to memory cache:', err.message);
    });

    this.redis.on('connect', () => {
      console.log('Redis cache connected successfully');
    });
  }

  static getInstance(): ProductionCache {
    if (!ProductionCache.instance) {
      ProductionCache.instance = new ProductionCache();
    }
    return ProductionCache.instance;
  }

  async get(key: string): Promise<any> {
    try {
      const result = await this.redis.get(key);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      // Fallback to memory cache
      const cached = this.fallbackCache.get(key);
      if (cached && cached.expires > Date.now()) {
        return cached.data;
      }
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    try {
      await this.redis.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      // Fallback to memory cache
      this.fallbackCache.set(key, {
        data: value,
        expires: Date.now() + (ttlSeconds * 1000)
      });
      
      // Cleanup old entries
      if (this.fallbackCache.size > 1000) {
        const now = Date.now();
        for (const [k, v] of this.fallbackCache.entries()) {
          if (v.expires <= now) {
            this.fallbackCache.delete(k);
          }
        }
      }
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