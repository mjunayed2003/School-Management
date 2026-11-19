import { Injectable, Logger } from '@nestjs/common';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

@Injectable()
export class CmsCacheService {
  private readonly logger = new Logger(CmsCacheService.name);
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly defaultTtlMs = 5 * 60 * 1000; // 5 minutes default

  private makeKey(tenantId: string, endpointKey: string): string {
    return `${tenantId}:${endpointKey}`;
  }

  get<T>(tenantId: string, endpointKey: string): T | null {
    const key = this.makeKey(tenantId, endpointKey);
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  set<T>(tenantId: string, endpointKey: string, data: T, ttlSeconds = 300): void {
    const key = this.makeKey(tenantId, endpointKey);
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  /**
   * Invalidates all cached pages and entries for a specific tenant.
   * Triggered on publish, unpublish, edit, or archive.
   */
  invalidate(tenantId: string): void {
    const prefix = `${tenantId}:`;
    let count = 0;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
        count++;
      }
    }
    this.logger.log(`Invalidated ${count} CMS cache entries for tenant ${tenantId}`);
  }

  clearAll(): void {
    this.cache.clear();
  }
}
