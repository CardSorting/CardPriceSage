import { Pool } from '@neondatabase/serverless';
import { EventEmitter } from 'events';

export class ConnectionPoolManager extends EventEmitter {
  private static instance: ConnectionPoolManager;
  private pools: Map<string, Pool> = new Map();
  private metrics = {
    activeConnections: 0,
    totalQueries: 0,
    avgQueryTime: 0,
    peakConnections: 0,
    poolUtilization: 0
  };

  static getInstance(): ConnectionPoolManager {
    if (!ConnectionPoolManager.instance) {
      ConnectionPoolManager.instance = new ConnectionPoolManager();
    }
    return ConnectionPoolManager.instance;
  }

  createOptimizedPool(connectionString: string, poolId: string = 'default'): Pool {
    if (this.pools.has(poolId)) {
      return this.pools.get(poolId)!;
    }

    const pool = new Pool({
      connectionString,
      max: 30, // Increased for maximum concurrency
      min: 15, // Higher minimum for instant availability
      idleTimeoutMillis: 45000, // 45 seconds
      connectionTimeoutMillis: 1500, // Ultra-fast connection timeout
      acquireTimeoutMillis: 2000, // Fast acquisition timeout
    });

    // Connection monitoring
    pool.on('connect', () => {
      this.metrics.activeConnections++;
      this.metrics.peakConnections = Math.max(this.metrics.peakConnections, this.metrics.activeConnections);
      this.emit('connectionCreated', { poolId, total: this.metrics.activeConnections });
    });

    pool.on('remove', () => {
      this.metrics.activeConnections--;
      this.emit('connectionRemoved', { poolId, total: this.metrics.activeConnections });
    });

    pool.on('error', (err) => {
      console.error(`Pool ${poolId} error:`, err);
      this.emit('poolError', { poolId, error: err });
    });

    this.pools.set(poolId, pool);
    return pool;
  }

  async executeWithMetrics<T>(pool: Pool, query: string, params?: any[]): Promise<T> {
    const startTime = Date.now();
    
    try {
      const result = await pool.query(query, params);
      const executionTime = Date.now() - startTime;
      
      this.updateMetrics(executionTime);
      
      if (executionTime > 500) {
        console.warn(`Slow query detected: ${executionTime}ms for query: ${query.substring(0, 100)}...`);
      }
      
      return result as T;
    } catch (error) {
      const executionTime = Date.now() - startTime;
      this.updateMetrics(executionTime);
      console.error(`Query failed after ${executionTime}ms:`, error);
      throw error;
    }
  }

  private updateMetrics(executionTime: number) {
    this.metrics.totalQueries++;
    this.metrics.avgQueryTime = (this.metrics.avgQueryTime * (this.metrics.totalQueries - 1) + executionTime) / this.metrics.totalQueries;
  }

  async warmUpConnections(poolId: string = 'default') {
    const pool = this.pools.get(poolId);
    if (!pool) return;

    const warmupQueries = [
      'SELECT 1',
      'SELECT COUNT(*) FROM user_cards WHERE for_sale = true',
      'SELECT pg_backend_pid()',
    ];

    await Promise.allSettled(
      warmupQueries.map(query => 
        this.executeWithMetrics(pool, query).catch(() => {})
      )
    );
  }

  getMetrics() {
    return {
      ...this.metrics,
      poolUtilization: this.metrics.activeConnections / 30 * 100,
      queriesPerSecond: this.metrics.totalQueries / (Date.now() / 1000),
    };
  }

  async closeAll() {
    for (const [id, pool] of this.pools.entries()) {
      try {
        await pool.end();
        console.log(`Pool ${id} closed successfully`);
      } catch (error) {
        console.error(`Error closing pool ${id}:`, error);
      }
    }
    this.pools.clear();
  }
}