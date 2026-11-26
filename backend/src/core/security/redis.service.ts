import { type OnModuleDestroy, type OnModuleInit, Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';

export function createBullMqRedisOptions(rawUrl: string) {
  return {
    url: rawUrl,
    family: 4,
    keepAlive: 15000,
    enableOfflineQueue: true,
    maxRetriesPerRequest: null,
    retryStrategy: (times: number) => Math.min(times * 300, 5000),
    tls: rawUrl.startsWith('rediss://') ? { rejectUnauthorized: false } : undefined,
  };
}

/**
 * Throttles repetitive connection error logs so continuous reconnect attempts
 * (e.g. during offline periods or DNS blips) do not flood stdout.
 */
export function createThrottledLogger(context: string, minIntervalMs = 30000) {
  let lastLogTime = 0;
  let lastErrorMessage = '';

  return (err: unknown, prefix = 'Redis connection error') => {
    const now = Date.now();
    const msg = err instanceof Error ? err.message : String(err);

    // Only log if message changed or if minIntervalMs has elapsed since last log
    if (now - lastLogTime >= minIntervalMs || msg !== lastErrorMessage) {
      lastLogTime = now;
      lastErrorMessage = msg;
      appLogger.warn({ context, err: msg }, `${prefix} (reconnecting in background)`);
    }
  };
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis | null = null;
  private readonly logError = createThrottledLogger('Redis');

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  onModuleInit(): void {
    const rawUrl = this.config.get('redisUrl').unwrap();

    this.client = new Redis(rawUrl, {
      family: 4,
      keepAlive: 15000,
      enableOfflineQueue: true,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => {
        return Math.min(times * 300, 5000);
      },
      tls: rawUrl.startsWith('rediss://') ? { rejectUnauthorized: false } : undefined,
    });

    this.client.on('error', (err) => {
      this.logError(err, 'Redis connection error');
    });

    this.client.on('connect', () => {
      appLogger.info({ context: 'Redis' }, 'Connected to Redis');
    });

    // Attempt initial connect asynchronously
    this.client.connect().catch((err: unknown) => {
      this.logError(err, 'Redis initial connection pending');
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      try {
        this.client.disconnect(false);
      } catch {
        // Ignore disconnect error on teardown
      }
      this.client = null;
    }
  }

  getClient(): Redis | null {
    return this.client;
  }

  async isHealthy(): Promise<boolean> {
    if (!this.client) {
      return false;
    }
    try {
      const res = await this.client.ping();
      return res === 'PONG';
    } catch {
      return false;
    }
  }
}
