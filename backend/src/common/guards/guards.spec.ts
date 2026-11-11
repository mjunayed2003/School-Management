import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RbacGuard } from './rbac.guard.js';
import { SubscriptionFeatureGuard } from './subscription-feature.guard.js';
import { PrismaService } from '../../database/prisma.service.js';

describe('Guards Unit Tests', () => {
  const mockSecret = 'test-secret-key-min-32-chars-long-12345';

  const createMockContext = (headers: Record<string, any> = {}, user?: any): ExecutionContext => {
    const req: any = {
      headers,
      user,
    };
    return {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({}),
        getNext: () => ({}),
      }),
    } as unknown as ExecutionContext;
  };

  describe('JwtAuthGuard', () => {
    let guard: JwtAuthGuard;
    let reflector: Reflector;
    let configService: ConfigService;

    beforeEach(() => {
      reflector = new Reflector();
      configService = new ConfigService();
      vi.spyOn(configService, 'get').mockReturnValue(mockSecret);
      guard = new JwtAuthGuard(reflector, configService);
    });

    it('should allow access to public routes', () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      const ctx = createMockContext();
      expect(guard.canActivate(ctx)).toBe(true);
    });

    it('should throw UnauthorizedException when no auth header is provided', () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const ctx = createMockContext();
      expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    });

    it('should validate valid token and attach user to request', () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const payload = { userId: 'u-1', schoolId: 's-1', email: 'test@school.com' };
      const token = jwt.sign(payload, mockSecret);
      const ctx = createMockContext({ authorization: `Bearer ${token}` });

      const result = guard.canActivate(ctx);
      expect(result).toBe(true);
      const req: any = ctx.switchToHttp().getRequest();
      expect(req.user.userId).toBe('u-1');
      expect(req.user.schoolId).toBe('s-1');
    });
  });

  describe('RbacGuard', () => {
    let guard: RbacGuard;
    let reflector: Reflector;
    let prisma: any;

    beforeEach(() => {
      reflector = new Reflector();
      prisma = {
        raw: {
          userRole: {
            findFirst: vi.fn(),
          },
        },
      };
      guard = new RbacGuard(reflector, prisma as PrismaService);
    });

    it('should allow access if route has no required permission', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      const ctx = createMockContext({}, { userId: 'u-1' });
      expect(await guard.canActivate(ctx)).toBe(true);
    });

    it('should bypass check if user is super admin', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue({ module: 'students', action: 'create' });
      const ctx = createMockContext({}, { userId: 'u-1', isSuperAdmin: true });
      expect(await guard.canActivate(ctx)).toBe(true);
    });

    it('should allow if user has matching permission in school role', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue({ module: 'students', action: 'create' });
      prisma.raw.userRole.findFirst.mockResolvedValue({ id: 'ur-1' });
      const ctx = createMockContext({}, { userId: 'u-1', schoolId: 's-1' });

      expect(await guard.canActivate(ctx)).toBe(true);
    });

    it('should throw ForbiddenException if user lacks permission', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue({ module: 'students', action: 'delete' });
      prisma.raw.userRole.findFirst.mockResolvedValue(null);
      const ctx = createMockContext({}, { userId: 'u-1', schoolId: 's-1' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('SubscriptionFeatureGuard', () => {
    let guard: SubscriptionFeatureGuard;
    let reflector: Reflector;
    let prisma: any;

    beforeEach(() => {
      reflector = new Reflector();
      prisma = {
        raw: {
          subscription: {
            findFirst: vi.fn(),
          },
        },
      };
      guard = new SubscriptionFeatureGuard(reflector, prisma as PrismaService);
    });

    it('should allow if route requires no feature', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      const ctx = createMockContext({}, { schoolId: 's-1' });
      expect(await guard.canActivate(ctx)).toBe(true);
    });

    it('should allow if active subscription includes feature', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue('AI_GENERATOR');
      prisma.raw.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        plan: {
          features: [{ featureKey: 'AI_GENERATOR' }],
        },
      });
      const ctx = createMockContext({}, { schoolId: 's-1' });

      expect(await guard.canActivate(ctx)).toBe(true);
    });

    it('should reject with ForbiddenException if plan lacks feature', async () => {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue('AI_GENERATOR');
      prisma.raw.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        plan: {
          features: [{ featureKey: 'CORE_ACADEMIC' }],
        },
      });
      const ctx = createMockContext({}, { schoolId: 's-1' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });
});

