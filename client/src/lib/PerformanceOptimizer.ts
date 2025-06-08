import { queryClient } from "./queryClient";

export class PerformanceOptimizer {
  private static instance: PerformanceOptimizer;
  private requestCache = new Map<string, Promise<any>>();
  private batchQueue = new Map<string, { requests: any[]; timer: NodeJS.Timeout }>();

  static getInstance(): PerformanceOptimizer {
    if (!PerformanceOptimizer.instance) {
      PerformanceOptimizer.instance = new PerformanceOptimizer();
    }
    return PerformanceOptimizer.instance;
  }

  // Aggressive request deduplication
  async deduplicatedFetch<T>(url: string, options?: RequestInit): Promise<T> {
    const key = `${url}:${JSON.stringify(options)}`;
    
    if (this.requestCache.has(key)) {
      return this.requestCache.get(key);
    }

    const request = fetch(url, {
      ...options,
      headers: {
        'Cache-Control': 'max-age=300',
        'Accept-Encoding': 'gzip, deflate, br',
        ...options?.headers,
      }
    }).then(res => res.json());

    this.requestCache.set(key, request);
    
    // Auto-cleanup after 30 seconds
    setTimeout(() => this.requestCache.delete(key), 30000);
    
    return request;
  }

  // Batch similar requests for optimal performance
  batchRequest(endpoint: string, id: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const batchKey = endpoint.split('/').slice(0, -1).join('/');
      
      if (!this.batchQueue.has(batchKey)) {
        this.batchQueue.set(batchKey, {
          requests: [],
          timer: setTimeout(() => this.executeBatch(batchKey), 10)
        });
      }

      const batch = this.batchQueue.get(batchKey)!;
      batch.requests.push({ id, resolve, reject });
    });
  }

  private async executeBatch(batchKey: string) {
    const batch = this.batchQueue.get(batchKey);
    if (!batch) return;

    this.batchQueue.delete(batchKey);
    
    try {
      const ids = batch.requests.map(req => req.id);
      const response = await fetch(`${batchKey}/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });
      
      const results = await response.json();
      
      batch.requests.forEach((req, index) => {
        req.resolve(results[index]);
      });
    } catch (error) {
      batch.requests.forEach(req => req.reject(error));
    }
  }

  // Preload critical resources
  async preloadCriticalData() {
    const criticalQueries = [
      { queryKey: ['/api/marketplace'], staleTime: 120000 },
      { queryKey: ['/api/categories'], staleTime: 600000 },
      { queryKey: ['/api/card-sets'], staleTime: 600000 }
    ];

    await Promise.allSettled(
      criticalQueries.map(query =>
        queryClient.prefetchQuery({
          queryKey: query.queryKey,
          staleTime: query.staleTime
        })
      )
    );
  }

  // Intelligent cache warming based on user behavior
  warmCacheBasedOnRoute(route: string) {
    const warmingStrategies = {
      '/marketplace': () => this.preloadMarketplaceData(),
      '/product': () => this.preloadProductData(),
      '/collection': () => this.preloadCollectionData()
    };

    const strategy = Object.entries(warmingStrategies)
      .find(([path]) => route.startsWith(path))?.[1];
    
    if (strategy) {
      setTimeout(strategy, 100);
    }
  }

  private async preloadMarketplaceData() {
    await queryClient.prefetchQuery({
      queryKey: ['/api/marketplace'],
      staleTime: 120000
    });
  }

  private async preloadProductData() {
    // Preload related products and reviews
    const relatedQueries = [
      ['/api/recommendations'],
      ['/api/categories']
    ];

    await Promise.allSettled(
      relatedQueries.map(queryKey =>
        queryClient.prefetchQuery({ queryKey, staleTime: 300000 })
      )
    );
  }

  private async preloadCollectionData() {
    await queryClient.prefetchQuery({
      queryKey: ['/api/collections'],
      staleTime: 300000
    });
  }

  // Resource hints for faster loading
  addResourceHints() {
    if (typeof document === 'undefined') return;

    const hints = [
      { rel: 'dns-prefetch', href: '//api.search.brave.com' },
      { rel: 'dns-prefetch', href: '//generativelanguage.googleapis.com' },
      { rel: 'preconnect', href: window.location.origin }
    ];

    hints.forEach(hint => {
      const link = document.createElement('link');
      link.rel = hint.rel;
      link.href = hint.href;
      document.head.appendChild(link);
    });
  }

  // Memory optimization
  clearStaleCache() {
    const now = Date.now();
    for (const [key, request] of this.requestCache.entries()) {
      // Clear requests older than 5 minutes
      if (now - parseInt(key.split(':')[2] || '0') > 300000) {
        this.requestCache.delete(key);
      }
    }
  }
}