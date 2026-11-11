import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SaasService } from './saas.service.js';
import { SuperAdminGuard } from './guards/super-admin.guard.js';
import { PrismaService } from '../database/prisma.service.js';

describe('SaaS Core & Super Admin Unit Tests', () => {
  describe('SuperAdminGuard', () => {
    let guard: SuperAdminGuard;

    beforeEach(() => {
      guard = new SuperAdminGuard();
    });

    it('should throw UnauthorizedException when no user in context', () => {
      const mockCtx: any = {
        switchToHttp: () => ({
          getRequest: () => ({}),
        }),
      };
      expect(() => guard.canActivate(mockCtx)).toThrow(UnauthorizedException);
    });

    it('should throw ForbiddenException when user is not super admin', () => {
      const mockCtx: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-1', isSuperAdmin: false },
          }),
        }),
      };
      expect(() => guard.canActivate(mockCtx)).toThrow(ForbiddenException);
    });

    it('should allow access when user is super admin', () => {
      const mockCtx: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'super-1', isSuperAdmin: true },
          }),
        }),
      };
      expect(guard.canActivate(mockCtx)).toBe(true);
    });
  });

  describe('SaasService', () => {
    let service: SaasService;
    let prismaMock: any;
    let configServiceMock: any;

    beforeEach(() => {
      prismaMock = {
        raw: {
          school: {
            count: vi.fn().mockResolvedValue(10),
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
          },
          user: {
            count: vi.fn().mockResolvedValue(500),
            findFirst: vi.fn(),
            create: vi.fn(),
          },
          subscription: {
            groupBy: vi.fn().mockResolvedValue([
              { status: 'ACTIVE', _count: { _all: 8 } },
              { status: 'TRIALING', _count: { _all: 2 } },
            ]),
            findMany: vi.fn().mockResolvedValue([]),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
          },
          saasInvoice: {
            aggregate: vi.fn().mockResolvedValue({ _sum: { totalAmount: 49990 } }),
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn(),
          },
          smsWallet: {
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
          },
          smsTransaction: {
            create: vi.fn(),
          },
          systemSetting: {
            findMany: vi.fn(),
            upsert: vi.fn(),
          },
          systemAuditLog: {
            create: vi.fn(),
            findMany: vi.fn(),
            count: vi.fn(),
          },
          plan: {
            findUnique: vi.fn(),
          },
          $transaction: vi.fn(async (cb) => {
            return cb({
              school: prismaMock.raw.school,
              branch: { create: vi.fn().mockResolvedValue({ id: 'b-1' }) },
              role: { create: vi.fn().mockResolvedValue({ id: 'r-1', slug: 'school_admin' }) },
              permission: { findMany: vi.fn().mockResolvedValue([]) },
              rolePermission: { createMany: vi.fn() },
              subscription: prismaMock.raw.subscription,
              smsWallet: prismaMock.raw.smsWallet,
              smsTransaction: prismaMock.raw.smsTransaction,
              user: prismaMock.raw.user,
              userRole: { create: vi.fn() },
              saasInvoice: prismaMock.raw.saasInvoice,
            });
          }),
        },
      };

      configServiceMock = {
        get: vi.fn((key: string) => {
          if (key === 'JWT_SECRET') return 'test-secret-key-32-chars-long-12345';
          return null;
        }),
      };

      service = new SaasService(
        prismaMock as unknown as PrismaService,
        configServiceMock as unknown as ConfigService,
      );
    });

    it('should calculate dashboard stats correctly', async () => {
      const stats = await service.getDashboardStats();
      expect(stats.overview.totalSchools).toBe(10);
      expect(stats.overview.totalRevenue).toBe(49990);
      expect(stats.subscriptions.ACTIVE).toBe(8);
      expect(stats.subscriptions.TRIALING).toBe(2);
    });

    it('should generate impersonation token for school admin', async () => {
      prismaMock.raw.school.findUnique.mockResolvedValue({
        id: 's-target',
        name: 'Target School',
        slug: 'target',
        subscriptions: [{ plan: { features: [{ featureKey: 'CORE_ACADEMIC' }] } }],
      });

      prismaMock.raw.user.findFirst.mockResolvedValue({
        id: 'admin-target',
        schoolId: 's-target',
        branchId: 'b-1',
        email: 'admin@target.school',
        firstName: 'Target',
        lastName: 'Admin',
      });

      const res = await service.impersonateSchool('s-target', {
        userId: 'super-1',
        email: 'superadmin@saas.com',
        isSuperAdmin: true,
        schoolId: '',
      });

      expect(res.accessToken).toBeDefined();
      expect(res.isImpersonated).toBe(true);
      expect(res.school.id).toBe('s-target');
      expect(res.user.role).toBe('school_admin');
    });

    it('should throw NotFoundException if school to impersonate does not exist', async () => {
      prismaMock.raw.school.findUnique.mockResolvedValue(null);

      await expect(
        service.impersonateSchool('s-none', {
          userId: 'super-1',
          email: 'superadmin@saas.com',
          isSuperAdmin: true,
          schoolId: '',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should recharge SMS credits and record transaction', async () => {
      prismaMock.raw.school.findUnique.mockResolvedValue({ id: 's-1' });
      prismaMock.raw.smsWallet.findUnique.mockResolvedValue({ id: 'w-1', balance: 50 });
      prismaMock.raw.smsWallet.update.mockResolvedValue({ id: 'w-1', balance: 150 });
      prismaMock.raw.smsTransaction.create.mockResolvedValue({ id: 'tx-1' });

      const res = await service.rechargeSmsWallet(
        's-1',
        { credits: 100, amountPaid: 250 },
        'super-1',
      );

      expect(res.wallet.balance).toBe(150);
      expect(prismaMock.raw.smsTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            schoolId: 's-1',
            type: 'CREDIT',
            amount: 100,
            balanceBefore: 50,
            balanceAfter: 150,
          }),
        }),
      );
    });

    it('should return public tenant info by slug', async () => {
      prismaMock.raw.school.findFirst.mockResolvedValue({
        id: 's-1',
        name: 'Demo School',
        slug: 'demo',
        subdomain: 'demo',
        logo: 'https://logo.png',
      });

      const info = await service.getPublicTenantInfo({ slug: 'demo' });
      expect(info.name).toBe('Demo School');
      expect(info.slug).toBe('demo');
    });
  });
});
