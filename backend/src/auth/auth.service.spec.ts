import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('AuthService Unit Tests', () => {
  let service: AuthService;
  let prismaMock: any;
  let configServiceMock: any;

  beforeEach(() => {
    prismaMock = {
      raw: {
        school: {
          findFirst: vi.fn(),
          findUnique: vi.fn(),
        },
        plan: {
          findFirst: vi.fn(),
          findUnique: vi.fn(),
        },
        user: {
          findMany: vi.fn(),
          findFirst: vi.fn(),
          update: vi.fn(),
        },
        userSession: {
          create: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
        },
        subscription: {
          findFirst: vi.fn(),
        },
        $transaction: vi.fn(),
      },
    };

    configServiceMock = {
      get: vi.fn((key: string) => {
        if (key === 'JWT_SECRET') return 'test-access-secret-32-chars-long-12345';
        if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret-32-chars-long-12345';
        if (key === 'JWT_EXPIRATION') return '15m';
        return null;
      }),
    };

    service = new AuthService(
      prismaMock as unknown as PrismaService,
      configServiceMock as unknown as ConfigService,
    );
  });

  describe('registerSchool', () => {
    it('should throw ConflictException if slug already exists', async () => {
      prismaMock.raw.school.findFirst.mockResolvedValue({
        id: 's-1',
        slug: 'existing-slug',
        email: 'other@school.com',
      });

      await expect(
        service.registerSchool({
          schoolName: 'Existing School',
          schoolSlug: 'existing-slug',
          address: 'Test Address',
          phone: '+8801700000000',
          email: 'admin@school.com',
          adminFirstName: 'John',
          adminLastName: 'Doe',
          adminEmail: 'admin@school.com',
          adminPassword: 'Password123!',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException if school slug not found', async () => {
      prismaMock.raw.school.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'admin@school.com',
          password: 'password',
          schoolSlug: 'not-found',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if password does not match', async () => {
      const hash = await bcrypt.hash('correct-password', 10);
      prismaMock.raw.user.findMany.mockResolvedValue([
        {
          id: 'u-1',
          schoolId: 's-1',
          email: 'admin@school.com',
          passwordHash: hash,
          status: 'ACTIVE',
          school: { id: 's-1', name: 'Demo School', slug: 'demo', isActive: true },
          userRoles: [],
        },
      ]);

      await expect(
        service.login({
          email: 'admin@school.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should generate tokens and return user data on valid login', async () => {
      const password = 'SecretPassword123!';
      const hash = await bcrypt.hash(password, 10);

      prismaMock.raw.user.findMany.mockResolvedValue([
        {
          id: 'u-1',
          schoolId: 's-1',
          branchId: 'b-1',
          email: 'admin@school.com',
          passwordHash: hash,
          firstName: 'Admin',
          lastName: 'User',
          status: 'ACTIVE',
          school: { id: 's-1', name: 'Demo School', slug: 'demo', isActive: true },
          userRoles: [{ role: { slug: 'school_admin' } }],
        },
      ]);

      prismaMock.raw.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'ACTIVE',
        plan: {
          features: [{ featureKey: 'CORE_ACADEMIC' }, { featureKey: 'AI_GENERATOR' }],
        },
      });

      prismaMock.raw.userSession.create.mockResolvedValue({});
      prismaMock.raw.user.update.mockResolvedValue({});

      const result = await service.login({
        email: 'admin@school.com',
        password,
      });

      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(result.user.email).toBe('admin@school.com');
      expect(result.user.roles).toContain('school_admin');
      expect(result.features).toContain('AI_GENERATOR');
    });
  });

  describe('logout', () => {
    it('should revoke user session', async () => {
      prismaMock.raw.userSession.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.logout('u-1', 'test-token');
      expect(res.success).toBe(true);
      expect(prismaMock.raw.userSession.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u-1', token: 'test-token' },
        data: { isRevoked: true },
      });
    });
  });
});

