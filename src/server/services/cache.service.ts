interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRatePct: number;
  cachedKeys: number;
  invalidations: number;
  ttlMs: number;
}

/**
 * In-memory LRU + TTL cache for hot Storefront queries (search, predictive search, recommendations).
 * Automatically invalidated whenever Admin rules, filters, synonyms, or Shopify inventory webhooks mutate state.
 */
export class QueryCacheService {
  private store = new Map<string, CacheEntry<unknown>>();
  private hits = 0;
  private misses = 0;
  private invalidations = 0;

  constructor(
    private readonly maxEntries = 300,
    private readonly defaultTtlMs = 30_000
  ) {}

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses++;
      return undefined;
    }

    // Refresh LRU position on hit
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed++;
      }
    }
    if (removed > 0) this.invalidations++;
    return removed;
  }

  invalidateAll(): void {
    this.store.clear();
    this.invalidations++;
  }

  getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      hitRatePct: total > 0 ? Number(((this.hits / total) * 100).toFixed(1)) : 0,
      cachedKeys: this.store.size,
      invalidations: this.invalidations,
      ttlMs: this.defaultTtlMs,
    };
  }
}

export const queryCache = new QueryCacheService();
