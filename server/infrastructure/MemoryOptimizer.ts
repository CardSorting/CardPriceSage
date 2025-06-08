import { performance } from 'perf_hooks';

export class MemoryOptimizer {
  private static instance: MemoryOptimizer;
  private memoryThreshold = 512 * 1024 * 1024; // 512MB threshold
  private gcTimer: NodeJS.Timeout | null = null;

  static getInstance(): MemoryOptimizer {
    if (!MemoryOptimizer.instance) {
      MemoryOptimizer.instance = new MemoryOptimizer();
    }
    return MemoryOptimizer.instance;
  }

  startMemoryMonitoring() {
    // Aggressive garbage collection every 30 seconds
    this.gcTimer = setInterval(() => {
      const usage = process.memoryUsage();
      
      if (usage.heapUsed > this.memoryThreshold) {
        console.log(`Memory threshold exceeded: ${Math.round(usage.heapUsed / 1024 / 1024)}MB`);
        
        // Force garbage collection if available
        if (global.gc) {
          const before = process.memoryUsage().heapUsed;
          global.gc();
          const after = process.memoryUsage().heapUsed;
          console.log(`GC freed ${Math.round((before - after) / 1024 / 1024)}MB`);
        }
      }
    }, 30000);
  }

  stopMemoryMonitoring() {
    if (this.gcTimer) {
      clearInterval(this.gcTimer);
      this.gcTimer = null;
    }
  }

  getMemoryStats() {
    const usage = process.memoryUsage();
    return {
      heapUsed: Math.round(usage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(usage.heapTotal / 1024 / 1024),
      external: Math.round(usage.external / 1024 / 1024),
      rss: Math.round(usage.rss / 1024 / 1024),
      thresholdMB: Math.round(this.memoryThreshold / 1024 / 1024)
    };
  }

  // Optimized string pooling for repeated database fields
  private stringPool = new Map<string, string>();

  poolString(str: string): string {
    if (!str || typeof str !== 'string') return str;
    
    const pooled = this.stringPool.get(str);
    if (pooled) return pooled;
    
    this.stringPool.set(str, str);
    
    // Limit pool size to prevent memory leaks
    if (this.stringPool.size > 1000) {
      const keys = Array.from(this.stringPool.keys());
      for (let i = 0; i < 100; i++) {
        this.stringPool.delete(keys[i]);
      }
    }
    
    return str;
  }

  clearStringPool() {
    this.stringPool.clear();
  }
}