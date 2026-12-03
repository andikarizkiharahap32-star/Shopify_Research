import { performance } from 'node:perf_hooks';

export interface QueueStats {
  processed: number;
  failed: number;
  retried: number;
  deduplicated: number;
  pending: number;
  avgProcessingMs: number;
  deadLetters: Array<{ id: string; jobName: string; error: string; failedAt: string }>;
}

/**
 * Lightweight async job queue mirroring BullMQ/Redis semantics:
 * - Idempotency deduplication for duplicate Shopify webhook deliveries
 * - Exponential backoff retries (up to maxAttempts)
 * - Dead-letter tracking & latency observability
 */
export class IndexingJobQueue {
  private processed = 0;
  private failed = 0;
  private retried = 0;
  private deduplicated = 0;
  private pending = 0;
  private totalDurationMs = 0;
  private seenKeys = new Map<string, number>();
  private deadLetters: QueueStats['deadLetters'] = [];

  private pruneExpiredKeys(): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.seenKeys.entries()) {
      if (now > expiresAt) this.seenKeys.delete(key);
    }
  }

  async enqueue<T>(options: {
    jobName: string;
    idempotencyKey?: string;
    maxAttempts?: number;
    handler: () => Promise<T>;
  }): Promise<{ deduplicated: boolean; result?: T }> {
    const { jobName, idempotencyKey, maxAttempts = 3, handler } = options;

    this.pruneExpiredKeys();
    if (idempotencyKey && this.seenKeys.has(idempotencyKey)) {
      this.deduplicated++;
      return { deduplicated: true };
    }

    if (idempotencyKey) {
      // Keep idempotency key for 5 minutes to absorb Shopify webhook retries
      this.seenKeys.set(idempotencyKey, Date.now() + 5 * 60_000);
    }

    this.pending++;
    const start = performance.now();
    let lastError: unknown = null;

    try {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const result = await handler();
          this.processed++;
          this.totalDurationMs += performance.now() - start;
          return { deduplicated: false, result };
        } catch (err) {
          lastError = err;
          if (attempt < maxAttempts) {
            this.retried++;
            await new Promise((r) => setTimeout(r, 40 * attempt));
          }
        }
      }

      this.failed++;
      const message = lastError instanceof Error ? lastError.message : 'Unknown job error';
      this.deadLetters.unshift({
        id: idempotencyKey || `${jobName}-${Date.now()}`,
        jobName,
        error: message,
        failedAt: new Date().toISOString(),
      });
      if (this.deadLetters.length > 20) this.deadLetters.pop();
      throw lastError;
    } finally {
      this.pending--;
    }
  }

  getStats(): QueueStats {
    return {
      processed: this.processed,
      failed: this.failed,
      retried: this.retried,
      deduplicated: this.deduplicated,
      pending: this.pending,
      avgProcessingMs:
        this.processed > 0 ? Number((this.totalDurationMs / this.processed).toFixed(2)) : 0,
      deadLetters: this.deadLetters.slice(0, 5),
    };
  }
}

export const indexingQueue = new IndexingJobQueue();
