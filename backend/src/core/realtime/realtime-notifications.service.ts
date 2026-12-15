import * as crypto from 'node:crypto';
import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { RedisService } from '../security/redis.service.js';
import { type CorsOriginPolicy, isAllowedCorsOrigin } from '../security/security.config.js';
import { WebPushService } from './web-push.service.js';

export type RealtimeNotificationCategory =
  'ATTENDANCE' | 'LEAVE' | 'SWAP' | 'NOTICE' | 'FINANCE' | 'EXAM' | 'SYSTEM';

export interface RealtimeNotificationItem {
  id: string;
  tenantId: string;
  title: string;
  titleBn?: string | undefined;
  message: string;
  messageBn?: string | undefined;
  category: RealtimeNotificationCategory;
  href?: string | undefined;
  read: boolean;
  createdAt: string;
}

export interface EmitNotificationInput {
  title: string;
  titleBn?: string | undefined;
  message: string;
  messageBn?: string | undefined;
  category: RealtimeNotificationCategory;
  href?: string | undefined;
}

interface VerifiedSocketPrincipal {
  userId: string;
  tenantId: string;
  role: string;
}

const FEED_MAX_ITEMS = 30;
const FEED_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

@Injectable()
export class RealtimeNotificationsService implements OnApplicationBootstrap, OnModuleDestroy {
  private io: SocketIOServer | null = null;
  private readonly memoryFeeds = new Map<string, RealtimeNotificationItem[]>();
  private readonly memoryTenantFeeds = new Map<string, RealtimeNotificationItem[]>();

  constructor(
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(WebPushService)
    private readonly webPushService: WebPushService,
    @Optional()
    @Inject(HttpAdapterHost)
    private readonly httpAdapterHost?: HttpAdapterHost,
    @Optional()
    @Inject(RedisService)
    private readonly redisService?: RedisService,
  ) {}

  isAllowedSocketOrigin(origin: string | undefined): boolean {
    if (!origin) {
      return true;
    }

    const platformDomain = this.configService.get('platformDomain');
    const tenantBaseDomain = this.configService.get('tenantBaseDomain');
    const corsPolicy: CorsOriginPolicy = {
      corsOrigins: this.configService.get('corsOrigins') ?? ['http://localhost:3000'],
      isDev: Boolean(this.configService.get('isDevelopment')),
      ...(platformDomain ? { platformDomain } : {}),
      ...(tenantBaseDomain ? { tenantBaseDomain } : {}),
    };

    return isAllowedCorsOrigin(origin, corsPolicy);
  }

  onApplicationBootstrap(): void {
    if (this.configService.get('isTest') || process.env.VERCEL) {
      return;
    }

    const httpServer = this.httpAdapterHost?.httpAdapter?.getHttpServer?.();
    if (!httpServer) {
      return;
    }

    this.io = new SocketIOServer(httpServer, {
      path: '/api/v1/socket.io',
      cors: {
        origin: (origin, cb) => {
          if (this.isAllowedSocketOrigin(origin)) {
            return cb(null, true);
          }
          return cb(new Error('Origin not allowed by Socket.IO CORS'), false);
        },
        credentials: true,
      },
      transports: ['websocket', 'polling'],
    });

    // Strict JWT & Tenant handshake authentication middleware
    this.io.use((socket, next) => {
      try {
        const principal = this.verifySocketHandshake(socket);
        socket.data.principal = principal;
        next();
      } catch (err) {
        next(new Error(err instanceof Error ? err.message : 'Unauthorized socket connection'));
      }
    });

    this.io.on('connection', (socket) => {
      const principal = socket.data.principal as VerifiedSocketPrincipal | undefined;
      if (!principal) {
        socket.disconnect(true);
        return;
      }

      // Join ONLY server-derived tenant & user rooms (never client-supplied rooms)
      const tenantRoom = this.tenantRoom(principal.tenantId);
      const userRoom = this.userRoom(principal.tenantId, principal.userId);
      const roleRoom = this.roleRoom(principal.tenantId, principal.role);

      void socket.join([tenantRoom, userRoom, roleRoom]);

      socket.emit('notifications:connected', {
        connected: true,
        tenantId: principal.tenantId,
        userId: principal.userId,
        role: principal.role,
      });
    });

    appLogger.info(
      { context: 'SocketIO', path: '/api/v1/socket.io' },
      'Socket.IO Real-Time Notifications Gateway attached',
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.io) {
      await this.io.close();
      this.io = null;
    }
  }

  /**
   * Verifies JWT from httpOnly cookie or auth handshake payload.
   * Rejects missing, expired, invalid, or partial-2FA tokens.
   */
  verifySocketHandshake(socket: Pick<Socket, 'handshake'>): VerifiedSocketPrincipal {
    const cookies = parseCookies(socket.handshake.headers?.cookie);
    const authObj = socket.handshake.auth as Record<string, unknown> | undefined;
    const authHeader = socket.handshake.headers?.authorization;

    let token =
      cookies['access_token'] ||
      cookies['accessToken'] ||
      (typeof authObj?.['token'] === 'string' ? authObj['token'] : undefined);

    if (!token && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      throw new Error('Authentication required for real-time notifications');
    }

    const secret = this.configService.get('jwtAccessSecret').unwrap();
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as Record<string, unknown>;

    if (payload['twoFactorPending'] || payload['twoFactorSetupRequired']) {
      throw new Error('Two-factor authentication required');
    }

    const userId = String(payload['userId'] ?? payload['sub'] ?? '');
    const tenantId = String(payload['tenantId'] ?? '');
    const role = String(payload['userType'] ?? payload['role'] ?? 'USER').toUpperCase();

    if (!userId || !tenantId) {
      throw new Error('Invalid token principal for socket connection');
    }

    return { userId, tenantId, role };
  }

  tenantRoom(tenantId: string): string {
    return `tenant:${tenantId}`;
  }

  userRoom(tenantId: string, userId: string): string {
    return `tenant:${tenantId}:user:${userId}`;
  }

  roleRoom(tenantId: string, role: string): string {
    return `tenant:${tenantId}:role:${role.toUpperCase()}`;
  }

  private userFeedKey(tenantId: string, userId: string): string {
    return `notif:feed:${tenantId}:${userId}`;
  }

  private tenantFeedKey(tenantId: string): string {
    return `notif:tenant_feed:${tenantId}`;
  }

  private async appendFeedItem(key: string, item: RealtimeNotificationItem, isTenant = false) {
    const redis = this.redisService?.getClient();
    if (redis && redis.status === 'ready') {
      const raw = await redis.get(key);
      const list: RealtimeNotificationItem[] = raw
        ? (JSON.parse(raw) as RealtimeNotificationItem[])
        : [];
      const next = [item, ...list].slice(0, FEED_MAX_ITEMS);
      await redis.set(key, JSON.stringify(next), 'EX', FEED_TTL_SECONDS);
      return;
    }
    const store = isTenant ? this.memoryTenantFeeds : this.memoryFeeds;
    const existing = store.get(key) ?? [];
    store.set(key, [item, ...existing].slice(0, FEED_MAX_ITEMS));
  }

  /**
   * Emits a real-time notification strictly to a single user within a tenant,
   * persists it in their in-app notification feed, and triggers Web Push if subscribed.
   */
  async emitToUser(
    tenantId: string,
    userId: string,
    input: EmitNotificationInput,
  ): Promise<RealtimeNotificationItem> {
    const item: RealtimeNotificationItem = {
      id: crypto.randomUUID(),
      tenantId,
      title: input.title,
      titleBn: input.titleBn,
      message: input.message,
      messageBn: input.messageBn,
      category: input.category,
      href: input.href,
      read: false,
      createdAt: new Date().toISOString(),
    };

    await this.appendFeedItem(this.userFeedKey(tenantId, userId), item, false);

    if (this.io) {
      this.io.to(this.userRoom(tenantId, userId)).emit('notification:new', item);
    }

    // Fire-and-forget Web Push delivery
    void this.webPushService
      .sendToUser(tenantId, userId, {
        id: item.id,
        title: item.title,
        titleBn: item.titleBn,
        body: item.message,
        bodyBn: item.messageBn,
        category: item.category,
        href: item.href,
        createdAt: item.createdAt,
      })
      .catch(() => {});

    return item;
  }

  /**
   * Broadcasts a tenant-scoped notification to all connected users of that school.
   */
  async emitToTenant(
    tenantId: string,
    input: EmitNotificationInput,
  ): Promise<RealtimeNotificationItem> {
    const item: RealtimeNotificationItem = {
      id: crypto.randomUUID(),
      tenantId,
      title: input.title,
      titleBn: input.titleBn,
      message: input.message,
      messageBn: input.messageBn,
      category: input.category,
      href: input.href,
      read: false,
      createdAt: new Date().toISOString(),
    };

    await this.appendFeedItem(this.tenantFeedKey(tenantId), item, true);

    if (this.io) {
      this.io.to(this.tenantRoom(tenantId)).emit('notification:new', item);
    }

    return item;
  }

  async getUserFeed(
    tenantId: string,
    userId: string,
  ): Promise<{
    unreadCount: number;
    items: RealtimeNotificationItem[];
    vapidPublicKey: string | null;
    pushConfigured: boolean;
  }> {
    const readFeed = async (
      key: string,
      isTenant: boolean,
    ): Promise<RealtimeNotificationItem[]> => {
      const redis = this.redisService?.getClient();
      if (redis && redis.status === 'ready') {
        const raw = await redis.get(key);
        if (!raw) return [];
        try {
          return JSON.parse(raw) as RealtimeNotificationItem[];
        } catch {
          return [];
        }
      }
      return (isTenant ? this.memoryTenantFeeds : this.memoryFeeds).get(key) ?? [];
    };

    const [userItems, tenantItems] = await Promise.all([
      readFeed(this.userFeedKey(tenantId, userId), false),
      readFeed(this.tenantFeedKey(tenantId), true),
    ]);

    const seen = new Set<string>();
    const merged = [...userItems, ...tenantItems]
      .filter((item) => {
        if (item.tenantId !== tenantId) return false;
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, FEED_MAX_ITEMS);

    return {
      unreadCount: merged.filter((i) => !i.read).length,
      items: merged,
      vapidPublicKey: this.webPushService.getPublicKey(),
      pushConfigured: this.webPushService.isConfigured(),
    };
  }

  async markRead(
    tenantId: string,
    userId: string,
    notificationId?: string,
  ): Promise<{ marked: number }> {
    const key = this.userFeedKey(tenantId, userId);
    const redis = this.redisService?.getClient();
    let items: RealtimeNotificationItem[] = [];

    if (redis && redis.status === 'ready') {
      const raw = await redis.get(key);
      if (raw) {
        items = JSON.parse(raw) as RealtimeNotificationItem[];
      }
    } else {
      items = this.memoryFeeds.get(key) ?? [];
    }

    let marked = 0;
    const updated = items.map((item) => {
      if (!item.read && (!notificationId || item.id === notificationId)) {
        marked += 1;
        return { ...item, read: true };
      }
      return item;
    });

    if (redis && redis.status === 'ready') {
      await redis.set(key, JSON.stringify(updated), 'EX', FEED_TTL_SECONDS);
    } else {
      this.memoryFeeds.set(key, updated);
    }

    return { marked };
  }
}
