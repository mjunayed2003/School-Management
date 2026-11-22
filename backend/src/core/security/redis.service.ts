import { type OnModuleDestroy, type OnModuleInit, Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis | null = null;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  onModuleInit(): void {
    const rawUrl = this.config.get('redisUrl').unwrap();

    this.client = new Redis(rawUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 5) {
          appLogger.warn('Redis reconnection limit reached in retry strategy');
          return null;
        }
        return Math.min(times * 100, 2000);
      },
    });

    this.client.on('error', (err) => {
      appLogger.error({ err: err.message }, 'Redis connection error');
    });

    this.client.on('connect', () => {
      appLogger.info('Connected to Redis');
    });

    // Attempt initial connect asynchronously
    this.client.connect().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      appLogger.warn({ err: message }, 'Redis initial connection pending');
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
