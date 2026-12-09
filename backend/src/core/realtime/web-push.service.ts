import { BadRequestException, Inject, Injectable, Optional } from '@nestjs/common';
import * as webpush from 'web-push';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { RedisService } from '../security/redis.service.js';

export interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string | undefined;
  createdAt: string;
}

export interface WebPushPayload {
  id: string;
  title: string;
  titleBn?: string | undefined;
  body: string;
  bodyBn?: string | undefined;
  category: string;
  href?: string | undefined;
  createdAt: string;
}

const PUSH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

@Injectable()
export class WebPushService {
  private readonly vapidPublicKey: string | null;
  private readonly enabled: boolean;
  private readonly memoryStore = new Map<string, StoredPushSubscription[]>();

  constructor(
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Optional()
    @Inject(RedisService)
    private readonly redisService?: RedisService,
  ) {
    const pub = this.configService.get('vapidPublicKey');
    const priv = this.configService.get('vapidPrivateKey')?.unwrap();
    const subject = this.configService.get('vapidSubject') ?? 'mailto:admin@smartcampus.edu.bd';

    if (pub && priv) {
      webpush.setVapidDetails(subject, pub, priv);
      this.vapidPublicKey = pub;
      this.enabled = true;
      appLogger.info({ context: 'WebPush' }, 'VAPID Web Push delivery enabled');
    } else {
      this.vapidPublicKey = null;
      this.enabled = false;
    }
  }

  isConfigured(): boolean {
    return this.enabled;
  }

  getPublicKey(): string | null {
    return this.vapidPublicKey;
  }

  private userSubKey(tenantId: string, userId: string): string {
    return `push:sub:${tenantId}:${userId}`;
  }

  private tenantUsersSetKey(tenantId: string): string {
    return `push:tenant_users:${tenantId}`;
  }

  async saveSubscription(
    tenantId: string,
    userId: string,
    sub: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string },
  ): Promise<{ subscribed: boolean; totalDevices: number }> {
    if (!sub.endpoint.startsWith('https://')) {
      throw new BadRequestException('Push subscription endpoint must use HTTPS');
    }

    const existing = await this.getUserSubscriptions(tenantId, userId);
    const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
    const next: StoredPushSubscription[] = [
      ...filtered.slice(-4), // cap at 5 devices per user
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        userAgent: sub.userAgent,
        createdAt: new Date().toISOString(),
      },
    ];

    const key = this.userSubKey(tenantId, userId);
    const redis = this.redisService?.getClient();
    if (redis && redis.status === 'ready') {
      await redis.set(key, JSON.stringify(next), 'EX', PUSH_TTL_SECONDS);
      await redis.sadd(this.tenantUsersSetKey(tenantId), userId);
    } else {
      this.memoryStore.set(key, next);
    }

    return { subscribed: true, totalDevices: next.length };
  }

  async removeSubscription(
    tenantId: string,
    userId: string,
    endpoint?: string,
  ): Promise<{ unsubscribed: boolean }> {
    const key = this.userSubKey(tenantId, userId);
    const existing = await this.getUserSubscriptions(tenantId, userId);
    const next = endpoint ? existing.filter((s) => s.endpoint !== endpoint) : [];

    const redis = this.redisService?.getClient();
    if (redis && redis.status === 'ready') {
      if (next.length === 0) {
        await redis.del(key);
        await redis.srem(this.tenantUsersSetKey(tenantId), userId);
      } else {
        await redis.set(key, JSON.stringify(next), 'EX', PUSH_TTL_SECONDS);
      }
    } else if (next.length === 0) {
      this.memoryStore.delete(key);
    } else {
      this.memoryStore.set(key, next);
    }

    return { unsubscribed: true };
  }

  async getUserSubscriptions(tenantId: string, userId: string): Promise<StoredPushSubscription[]> {
    const key = this.userSubKey(tenantId, userId);
    const redis = this.redisService?.getClient();
    if (redis && redis.status === 'ready') {
      const raw = await redis.get(key);
      if (!raw) return [];
      try {
        return JSON.parse(raw) as StoredPushSubscription[];
      } catch {
        return [];
      }
    }
    return this.memoryStore.get(key) ?? [];
  }

  async sendToUser(tenantId: string, userId: string, payload: WebPushPayload): Promise<number> {
    if (!this.enabled) return 0;
    const subs = await this.getUserSubscriptions(tenantId, userId);
    if (subs.length === 0) return 0;

    let sent = 0;
    const body = JSON.stringify(payload);

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          body,
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number } | null)?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await this.removeSubscription(tenantId, userId, sub.endpoint);
        }
      }
    }
    return sent;
  }
}
