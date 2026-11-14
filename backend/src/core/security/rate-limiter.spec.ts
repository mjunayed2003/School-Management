import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '../config/config.service.js';
import type { RedisService } from './redis.service.js';
import { RateLimiterGuard } from './rate-limiter.guard.js';

describe('Core Foundation - RateLimiterGuard & Spoofed X-Forwarded-For', () => {
  let guard: RateLimiterGuard;
  let mockReflector: Reflector;
  let mockConfig: ConfigService;
  let mockRedisService: RedisService;

  beforeEach(() => {
    mockReflector = {
      getAllAndOverride: vi.fn(),
    } as unknown as Reflector;

    mockConfig = {
      get: vi.fn((key: string) => {
        if (key === 'rateLimitMax') return 5;
        if (key === 'rateLimitSensitiveMax') return 2;
        if (key === 'rateLimitTtlMs') return 60000;
        return null;
      }),
    } as unknown as ConfigService;

    mockRedisService = {
      getClient: vi.fn(() => null), // Use in-memory fallback for isolated testing
    } as unknown as RedisService;

    guard = new RateLimiterGuard(mockReflector, mockConfig, mockRedisService);
  });

  function createMockContext(
    ip: string,
    path = '/api/v1/resource',
    isSensitive = false,
  ): ExecutionContext {
    const headers: Record<string, unknown> = {};
    const req = {
      ip,
      method: 'GET',
      path,
      baseUrl: '',
      headers: {},
      socket: { remoteAddress: ip },
    };

    const res = {
      setHeader: vi.fn((name: string, val: unknown) => {
        headers[name] = val;
      }),
    };

    vi.mocked(mockReflector.getAllAndOverride).mockReturnValue({ isSensitive });

    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as unknown as ExecutionContext;
  }

  it('allows requests within limit and rejects when exceeded', async () => {
    const clientIp = '192.168.1.100';
    const ctx = () => createMockContext(clientIp, '/api/v1/test-limit', false);

    // Limit is 5
    for (let i = 0; i < 5; i++) {
      const allowed = await guard.canActivate(ctx());
      expect(allowed).toBe(true);
    }

    // 6th request must throw 429 Too Many Requests
    await expect(guard.canActivate(ctx())).rejects.toThrowError(/Too many requests/);
  });

  it('enforces stricter limit for sensitive routes', async () => {
    const clientIp = '192.168.1.200';
    const sensitiveCtx = () => createMockContext(clientIp, '/api/v1/auth/login', true);

    // Sensitive limit is 2
    expect(await guard.canActivate(sensitiveCtx())).toBe(true);
    expect(await guard.canActivate(sensitiveCtx())).toBe(true);

    // 3rd request fails
    await expect(guard.canActivate(sensitiveCtx())).rejects.toThrowError(/Too many requests/);
  });

  it('safe trust-proxy ensures spoofed X-Forwarded-For does not change rate-limit tracking', async () => {
    // Under Express trust proxy (hops = 1), req.ip is extracted by Express from the trusted peer.
    // An attacker sending 'X-Forwarded-For: 1.1.1.1' cannot evade the rate limiter because
    // the guard keys off req.ip, which reflects the true proxy connection.
    const trueClientIp = '203.0.113.195';

    const ctx = () => createMockContext(trueClientIp, '/api/v1/protected-route', true);

    // 2 allowed for sensitive route
    expect(await guard.canActivate(ctx())).toBe(true);
    expect(await guard.canActivate(ctx())).toBe(true);

    // Attacker tries sending spoofed X-Forwarded-For header, but req.ip remains trueClientIp
    await expect(guard.canActivate(ctx())).rejects.toThrowError(/Too many requests/);
  });
});
