import { LRUCache } from 'lru-cache';

export class ImageCache {
  private static instance: ImageCache;
  private cache: LRUCache<string, Buffer>;

  private constructor() {
    this.cache = new LRUCache({
      max: 100, // Store up to 100 images
      ttl: 1800000, // 30 minutes TTL
      maxSize: 50 * 1024 * 1024, // 50MB max cache size
      sizeCalculation: (value: Buffer) => value.length,
      allowStale: true,
      updateAgeOnGet: true
    });
  }

  static getInstance(): ImageCache {
    if (!ImageCache.instance) {
      ImageCache.instance = new ImageCache();
    }
    return ImageCache.instance;
  }

  get(cardId: number): Buffer | undefined {
    return this.cache.get(`card_${cardId}`);
  }

  set(cardId: number, imageBuffer: Buffer): void {
    this.cache.set(`card_${cardId}`, imageBuffer);
  }

  has(cardId: number): boolean {
    return this.cache.has(`card_${cardId}`);
  }

  delete(cardId: number): boolean {
    return this.cache.delete(`card_${cardId}`);
  }

  clear(): void {
    this.cache.clear();
  }

  getStats() {
    return {
      size: this.cache.size,
      calculatedSize: this.cache.calculatedSize,
      max: this.cache.max,
      maxSize: this.cache.maxSize,
      remainingTTL: this.cache.getRemainingTTL(`card_1`) // Sample TTL
    };
  }
}