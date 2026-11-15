import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ConfigService } from '../config/config.service.js';
import { RedisService } from './redis.service.js';

export interface RateLimitOptions {
  max?: number;
  ttlMs?: number;
  isSensitive?: boolean;
}

export const RATE_LIMIT_KEY = 'RATE_LIMIT_OPTIONS';
export const RateLimit = (options: RateLimitOptions = {}) => SetMetadata(RATE_LIMIT_KEY, options);

// In-memory fallback map for environments where Redis is reconnecting or unavailable
const inMemoryFallbackStore = new Map<string, { count: number; resetAt: number }>();

@Injectable()
export class RateLimiterGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(RedisService) private readonly redisService: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    const classRef = context.getClass();
    const options =
      this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [handler, classRef]) ?? {};

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const isSensitive = options.isSensitive ?? false;
    const ttlMs = options.ttlMs ?? this.config.get('rateLimitTtlMs');
    const max =
      options.max ??
      (isSensitive ? this.config.get('rateLimitSensitiveMax') : this.config.get('rateLimitMax'));

    // Safe client IP from trusted proxy setup
    const clientIp = req.ip ?? req.socket.remoteAddress ?? '127.0.0.1';
    const targetPath = (req.originalUrl || req.url || req.path).split('?')[0];
    const routeKey = `${req.method}:${targetPath}`;
    const key = `rl:${isSensitive ? 'sens:' : 'std:'}${routeKey}:${clientIp}`;

    const redis = this.redisService.getClient();

    let current = 0;
    let ttlRemaining = ttlMs;

    if (redis && redis.status === 'ready') {
      try {
        // Atomic evaluation via Lua script: INCR + PEXPIRE on key creation + PTTL
        // Completely eliminates race condition where process failure leaves keys without TTL
        const LUA_ATOMIC_RATE_LIMIT = `
          local current = redis.call('INCR', KEYS[1])
          if current == 1 then
            redis.call('PEXPIRE', KEYS[1], ARGV[1])
          end
          local ttl = redis.call('PTTL', KEYS[1])
          return {current, ttl}
        `;

        const result = (await redis.eval(LUA_ATOMIC_RATE_LIMIT, 1, key, ttlMs)) as
          [number, number] | null;

        if (Array.isArray(result) && result.length >= 2) {
          current = Number(result[0]);
          const pttl = Number(result[1]);
          ttlRemaining = pttl > 0 ? pttl : ttlMs;
        } else {
          current = this.handleInMemoryFallback(key, ttlMs);
        }
      } catch {
        current = this.handleInMemoryFallback(key, ttlMs);
      }
    } else {
      current = this.handleInMemoryFallback(key, ttlMs);
    }

    const remaining = Math.max(0, max - current);
    const resetTimeSeconds = Math.ceil(ttlRemaining / 1000);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', resetTimeSeconds);

    if (current > max) {
      res.setHeader('Retry-After', resetTimeSeconds);
      throw new HttpException(
        'Too many requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private handleInMemoryFallback(key: string, ttlMs: number): number {
    const now = Date.now();
    const entry = inMemoryFallbackStore.get(key);

    if (!entry || now > entry.resetAt) {
      inMemoryFallbackStore.set(key, { count: 1, resetAt: now + ttlMs });
      return 1;
    }

    entry.count += 1;
    return entry.count;
  }
}
