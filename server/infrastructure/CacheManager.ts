import { LRUCache } from 'lru-cache';

interface CacheConfig {
  max: number;
  ttl: number;
  allowStale: boolean;
  updateAgeOnGet: boolean;
}

export class CacheManager {
  private static instance: CacheManager;
  private queryCache: LRUCache<string, any>;
  private resultCache: LRUCache<string, any>;
  private userCache: LRUCache<string, any>;

  constructor() {
    // High-performance query result cache
    this.queryCache = new LRUCache<string, any>({
      max: 1000,
      ttl: 1000 * 60 * 5, // 5 minutes
      allowStale: true,
      updateAgeOnGet: true,
    });

    // API response cache for frequently accessed data
    this.resultCache = new LRUCache<string, any>({
      max: 500,
      ttl: 1000 * 60 * 10, // 10 minutes
      allowStale: true,
      updateAgeOnGet: true,
    });

    // User-specific data cache
    this.userCache = new LRUCache<string, any>({
      max: 200,
      ttl: 1000 * 60 * 15, // 15 minutes
      allowStale: false,
      updateAgeOnGet: true,
    });
  }

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  // Query-level caching with automatic key generation
  async getOrSet<T>(
    cache: 'query' | 'result' | 'user',
    key: string,
    fetcher: () => Promise<T>,
    customTtl?: number
  ): Promise<T> {
    const targetCache = this.getCache(cache);
    
    let cached = targetCache.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const data = await fetcher();
    
    if (customTtl) {
      targetCache.set(key, data, { ttl: customTtl });
    } else {
      targetCache.set(key, data);
    }
    
    return data;
  }

  private getCache(type: 'query' | 'result' | 'user'): LRUCache<string, any> {
    switch (type) {
      case 'query': return this.queryCache;
      case 'result': return this.resultCache;
      case 'user': return this.userCache;
    }
  }

  // Smart cache invalidation
  invalidate(pattern: string, cacheType?: 'query' | 'result' | 'user') {
    const caches = cacheType ? [this.getCache(cacheType)] : [this.queryCache, this.resultCache, this.userCache];
    
    caches.forEach(cache => {
      const keysToDelete: string[] = [];
      cache.forEach((_, key) => {
        if (key.includes(pattern)) {
          keysToDelete.push(key);
        }
      });
      keysToDelete.forEach(key => cache.delete(key));
    });
  }

  // Batch cache operations
  setBatch(cache: 'query' | 'result' | 'user', entries: Array<[string, any]>) {
    const targetCache = this.getCache(cache);
    entries.forEach(([key, value]) => targetCache.set(key, value));
  }

  // Cache statistics for monitoring
  getStats() {
    return {
      query: {
        size: this.queryCache.size,
        calculatedSize: this.queryCache.calculatedSize,
      },
      result: {
        size: this.resultCache.size,
        calculatedSize: this.resultCache.calculatedSize,
      },
      user: {
        size: this.userCache.size,
        calculatedSize: this.userCache.calculatedSize,
      }
    };
  }

  // Preemptive cache warming
  async warmCache(warmupData: Array<{ key: string; fetcher: () => Promise<any>; cache: 'query' | 'result' | 'user' }>) {
    await Promise.allSettled(
      warmupData.map(async ({ key, fetcher, cache }) => {
        try {
          const data = await fetcher();
          this.getCache(cache).set(key, data);
        } catch (error) {
          console.warn(`Cache warming failed for key ${key}:`, error);
        }
      })
    );
  }

  // Memory management
  clear(cacheType?: 'query' | 'result' | 'user') {
    if (cacheType) {
      this.getCache(cacheType).clear();
    } else {
      this.queryCache.clear();
      this.resultCache.clear();
      this.userCache.clear();
    }
  }
}