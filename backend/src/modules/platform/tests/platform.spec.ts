import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { TokenService } from '../../auth/token.service.js';
import { SuperAdminGuard } from '../guards/super-admin.guard.js';
import { PlatformService } from '../services/platform.service.js';

describe('Super Admin Platform Layer (backend/src/modules/platform)', () => {
  let tokenService: TokenService;
  let configService: ConfigService;
  let superAdminGuard: SuperAdminGuard;
  let tenantAuthGuard: TenantAuthGuard;
  let tenantDb: TenantDbService;
  let platformService: PlatformService;

  const validSuperAdminPayload = {
    userId: '11111111-1111-4111-8111-111111111111',
    tenantId: '00000000-0000-0000-0000-000000000000',
    userType: 'super_admin',
    sessionId: 'session-super-admin-1',
    mfaVerified: true,
  };

  const tenantAdminPayload = {
    userId: '22222222-2222-4222-8222-222222222222',
    tenantId: '33333333-3333-4333-8333-333333333333',
    userType: 'ADMIN',
    sessionId: 'session-tenant-1',
    mfaVerified: true,
  };

  beforeEach(() => {
    configService = {
      get: vi.fn((key: string) => {
        if (key === 'jwtAccessSecret')
          return { unwrap: () => 'test_access_secret_32_characters_long_min!' };
        if (key === 'platformAllowedIps') return ['192.168.1.100', '127.0.0.1'];
        if (key === 'platformFrontendOrigin') return 'http://localhost:3000';
        if (key === 'corsOrigins') return ['http://localhost:3000'];
        return null;
      }),
    } as any;

    tokenService = new TokenService(configService);
    superAdminGuard = new SuperAdminGuard(tokenService, configService);
    tenantAuthGuard = new TenantAuthGuard();
  });

  describe('1. SuperAdminGuard Security & Deny-by-Default', () => {
    it('grants access when super admin presents token with verified 2FA from authorized IP', () => {
      const token = tokenService.generateAccessToken(validSuperAdminPayload);
      const req: any = {
        cookies: {},
        headers: { authorization: `Bearer ${token}` },
        ip: '127.0.0.1',
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      const result = superAdminGuard.canActivate(context);
      expect(result).toBe(true);
      expect(req.user).toBeDefined();
      expect(req.user.userType).toBe('super_admin');
      expect(req.user.mfaVerified).toBe(true);
    });

    it('blocks tenant principal with 403 Forbidden on all /platform routes (tenant token cannot call /platform)', () => {
      const tenantToken = tokenService.generateAccessToken(tenantAdminPayload);
      const req: any = {
        cookies: {},
        headers: { authorization: `Bearer ${tenantToken}` },
        ip: '127.0.0.1',
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(() => superAdminGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => superAdminGuard.canActivate(context)).toThrow(
        /Only super admin operators may access the platform layer/,
      );
    });

    it('blocks super admin without 2FA verified in current session with 403 Forbidden', () => {
      const unverifiedToken = tokenService.generateAccessToken({
        ...validSuperAdminPayload,
        mfaVerified: false,
      });

      const req: any = {
        cookies: {},
        headers: { authorization: `Bearer ${unverifiedToken}` },
        ip: '127.0.0.1',
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(() => superAdminGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => superAdminGuard.canActivate(context)).toThrow(/2FA verification is mandatory/);
    });

    it('blocks requests originating from an IP outside PLATFORM_ALLOWED_IPS with 403 Forbidden', () => {
      const token = tokenService.generateAccessToken(validSuperAdminPayload);
      const req: any = {
        cookies: {},
        headers: { authorization: `Bearer ${token}` },
        ip: '203.0.113.42', // Unauthorized external IP
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(() => superAdminGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => superAdminGuard.canActivate(context)).toThrow(
        /not authorized for platform operations/,
      );
    });

    it('blocks request missing access token with 401 Unauthorized', () => {
      const req: any = {
        cookies: {},
        headers: {},
        ip: '127.0.0.1',
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(() => superAdminGuard.canActivate(context)).toThrow(UnauthorizedException);
    });
  });

  describe('2. Cross-Boundary Isolation: Super Admin Token Calling Tenant Routes', () => {
    it('refuses super admin token on tenant routes without active impersonation session', () => {
      // Direct super admin principal attempting to invoke a tenant route
      const req: any = {
        user: {
          userId: '11111111-1111-4111-8111-111111111111',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'SUPER_ADMIN',
          userType: 'super_admin',
          isImpersonating: false, // Not impersonating
        },
        headers: {},
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(() => tenantAuthGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => tenantAuthGuard.canActivate(context)).toThrow(
        /Super admin tokens cannot access tenant routes directly without active impersonation/,
      );
    });

    it('allows access to tenant route when super admin carries an active impersonation token', () => {
      const req: any = {
        user: {
          userId: '22222222-2222-4222-8222-222222222222',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'TEACHER',
          userType: 'TEACHER',
          isImpersonating: true, // Active impersonation
          impersonatedBy: '11111111-1111-4111-8111-111111111111',
          impersonationReason: 'Investigating gradebook syncing error',
        },
        headers: {},
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      expect(tenantAuthGuard.canActivate(context)).toBe(true);
    });
  });

  describe('3. Impersonation Lifecycle, Expiry, Auditing & Auth Restrictions', () => {
    let mockTx: any;
    let mockAuditService: any;

    beforeEach(() => {
      mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: '11111111-1111-1111-1111-111111111111',
            name: 'Ideal School',
            status: 'ACTIVE',
          }),
        },
        user: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'target-user-uuid-1',
            email: 'teacher@ideal.edu.bd',
            fullName: 'Kabir Hossain',
            tenantId: '11111111-1111-1111-1111-111111111111',
            userRoles: [{ role: { name: 'TEACHER' } }],
          }),
        },
        impersonationSession: {
          create: vi.fn().mockResolvedValue({
            id: 'imp-session-123',
            superAdminId: 'super-admin-uuid-1',
            tenantId: '11111111-1111-1111-1111-111111111111',
            targetUserId: 'target-user-uuid-1',
            reason: 'Investigating fee payment timeout issue',
            isReadOnly: true,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          }),
          findUnique: vi.fn().mockResolvedValue({
            id: 'imp-session-123',
            tenantId: '11111111-1111-1111-1111-111111111111',
            targetUserId: 'target-user-uuid-1',
            isRevoked: false,
          }),
          update: vi.fn().mockResolvedValue({
            id: 'imp-session-123',
            isRevoked: true,
            revokedAt: new Date(),
          }),
          findMany: vi.fn().mockResolvedValue([]),
        },
      };

      tenantDb = {
        runPlatform: vi.fn().mockImplementation(async (context, fn) => {
          expect(context.reason).toBeDefined();
          expect(context.actorId).toBeDefined();
          return fn(mockTx);
        }),
      } as any;

      mockAuditService = {
        record: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      };

      platformService = new PlatformService(tenantDb, mockAuditService, tokenService);
    });

    it('requires a written reason and limits duration to at most 30 minutes', async () => {
      const result = await platformService.impersonateUser('super-admin-uuid-1', '127.0.0.1', {
        tenantId: '11111111-1111-1111-1111-111111111111',
        userId: 'target-user-uuid-1',
        reason: 'Investigating fee payment timeout issue',
        durationMinutes: 45, // Exceeds max 30 min -> must be clamped to 30 min
        isReadOnly: true,
      });

      expect(result.durationMinutes).toBe(30);
      expect(result.token).toBeDefined();

      // Verify the generated token carries impersonation flags
      const decoded = tokenService.verifyAccessToken(result.token);
      expect(decoded.isImpersonating).toBe(true);
      expect(decoded.impersonatedBy).toBe('super-admin-uuid-1');
      expect(decoded.impersonationReason).toBe('Investigating fee payment timeout issue');
      expect(decoded.isReadOnly).toBe(true);

      // Verify audit record was created in the tenant chain
      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          action: 'PLATFORM_IMPERSONATION_STARTED',
          tenantId: '11111111-1111-1111-1111-111111111111',
          userId: 'target-user-uuid-1',
          actorRole: 'SUPER_ADMIN',
          metadata: expect.objectContaining({
            isImpersonating: true,
            impersonatedBy: 'super-admin-uuid-1',
          }),
        }),
      );
    });

    it('allows immediate revocation of an impersonation session and audits the event', async () => {
      const result = await platformService.revokeImpersonation(
        'super-admin-uuid-1',
        '127.0.0.1',
        'imp-session-123',
      );

      expect(result.success).toBe(true);
      expect(mockTx.impersonationSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'imp-session-123' },
          data: expect.objectContaining({ isRevoked: true }),
        }),
      );

      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          action: 'PLATFORM_IMPERSONATION_REVOKED',
          entityType: 'ImpersonationSession',
          entityId: 'imp-session-123',
        }),
      );
    });

    it('allows the impersonated user to view a record of all platform accesses on their account', async () => {
      mockTx.impersonationSession.findMany.mockResolvedValueOnce([
        {
          id: 'imp-1',
          reason: 'Routine billing reconciliation',
          isReadOnly: true,
          isRevoked: false,
          createdAt: new Date(),
          expiresAt: new Date(),
          revokedAt: null,
        },
      ]);

      const history = await platformService.getUserImpersonationHistory(
        '11111111-1111-1111-1111-111111111111',
        'target-user-uuid-1',
      );

      expect(history).toHaveLength(1);
      expect(history[0]?.reason).toBe('Routine billing reconciliation');
    });
  });

  describe('4. Suspended Tenant Access Blocking', () => {
    it('refuses impersonation of users in a suspended tenant', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'suspended-tenant-uuid',
            name: 'Suspended College',
            status: 'SUSPENDED',
          }),
        },
      };

      const tenantDbMock = {
        runPlatform: vi.fn().mockImplementation(async (_ctx, fn) => fn(mockTx)),
      } as any;

      const pService = new PlatformService(tenantDbMock, {} as any, tokenService);

      await expect(
        pService.impersonateUser('super-admin-uuid', '127.0.0.1', {
          tenantId: 'suspended-tenant-uuid',
          userId: 'user-uuid',
          reason: 'Attempting inspection on suspended institution',
          durationMinutes: 15,
          isReadOnly: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks login for users in a suspended tenant with generic UnauthorizedException', async () => {
      const mockPlatformDb = {
        runPlatform: vi.fn().mockResolvedValue({
          id: 'suspended-tenant-uuid',
          status: 'SUSPENDED', // Tenant is suspended!
        }),
      };

      const passwordServiceMock = {
        dummyVerifyPassword: vi.fn().mockResolvedValue(false),
      };

      const tenantResolverMock = {
        resolveSlugFromHost: vi.fn().mockReturnValue('suspended-school'),
      };

      const authService = new (await import('../../auth/auth.service.js')).AuthService(
        mockPlatformDb as any,
        tenantResolverMock as any,
        passwordServiceMock as any,
        tokenService,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      await expect(
        authService.login(
          'suspended-school.smartcampus.edu.bd',
          { email: 'teacher@suspended.edu.bd', password: 'ValidPassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(UnauthorizedException);

      expect(passwordServiceMock.dummyVerifyPassword).toHaveBeenCalled();
    });
  });

  describe('5. Impersonated Session Cannot Change Passwords or 2FA', () => {
    it('blocks impersonated session from calling change-password with 403 Forbidden', async () => {
      const authController = new (await import('../../auth/auth.controller.js')).AuthController(
        { changePassword: vi.fn() } as any,
        {} as any,
      );

      const impersonatedReq: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'TEACHER',
          isImpersonating: true, // Under active impersonation
        },
      };

      await expect(
        authController.changePassword(
          impersonatedReq,
          { currentPassword: 'OldPassword123!', newPassword: 'NewSecurePassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        authController.changePassword(
          impersonatedReq,
          { currentPassword: 'OldPassword123!', newPassword: 'NewSecurePassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(/Impersonated sessions cannot modify passwords, 2FA, or security settings/);
    }, 15000);

    it('blocks impersonated session from disabling 2FA with 403 Forbidden', async () => {
      const authController = new (await import('../../auth/auth.controller.js')).AuthController(
        {} as any,
        { disableTwoFactor: vi.fn() } as any,
      );

      const impersonatedReq: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'ADMIN',
          isImpersonating: true,
        },
      };

      await expect(
        authController.disableTwoFactor(impersonatedReq, 'UserAgent/1.0', '127.0.0.1', {
          currentPassword: 'Password123!',
          code: '123456',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks impersonated session from starting 2FA enrollment with 403 Forbidden', async () => {
      const authController = new (await import('../../auth/auth.controller.js')).AuthController(
        {} as any,
        { startEnrollment: vi.fn() } as any,
      );

      const impersonatedReq: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'ADMIN',
          isImpersonating: true,
        },
      };

      await expect(
        authController.startTwoFactorEnrollment(impersonatedReq, '127.0.0.1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks impersonated session from revoking sessions with 403 Forbidden', async () => {
      const authController = new (await import('../../auth/auth.controller.js')).AuthController(
        { revokeSession: vi.fn() } as any,
        {} as any,
      );

      const impersonatedReq: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '33333333-3333-4333-8333-333333333333',
          role: 'ADMIN',
          isImpersonating: true,
        },
      };

      await expect(
        authController.revokeSession(impersonatedReq, 'session-to-kill', '127.0.0.1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('6. Platform CORS Guard', () => {
    it('allows requests without Origin header (CLI, server-to-server, curl)', async () => {
      const corsGuard = new (await import('../guards/platform-cors.guard.js')).PlatformCorsGuard(
        configService,
      );
      const req: any = { headers: {} };
      const context: any = { switchToHttp: () => ({ getRequest: () => req }) };

      expect(corsGuard.canActivate(context)).toBe(true);
    });

    it('allows requests with matching platformFrontendOrigin', async () => {
      const corsGuard = new (await import('../guards/platform-cors.guard.js')).PlatformCorsGuard(
        configService,
      );
      const req: any = { headers: { origin: 'http://localhost:3000' } };
      const context: any = { switchToHttp: () => ({ getRequest: () => req }) };

      expect(corsGuard.canActivate(context)).toBe(true);
    });

    it('rejects requests with unlisted origin with 403 Forbidden', async () => {
      const corsGuard = new (await import('../guards/platform-cors.guard.js')).PlatformCorsGuard(
        configService,
      );
      const req: any = { headers: { origin: 'http://evil-attacker.com' } };
      const context: any = { switchToHttp: () => ({ getRequest: () => req }) };

      expect(() => corsGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => corsGuard.canActivate(context)).toThrow(/not permitted for platform access/);
    });

    it('allows HTTPS origin matching platformDomain when platformFrontendOrigin is unset, while rejecting tenant subdomains', async () => {
      const mockConfig = {
        get: (key: string) => {
          if (key === 'platformFrontendOrigin') return '';
          if (key === 'platformDomain') return 'education.softdhara.com';
          if (key === 'corsOrigins') return ['http://localhost:3000'];
          return undefined;
        },
      } as unknown as ConfigService;

      const corsGuard = new (await import('../guards/platform-cors.guard.js')).PlatformCorsGuard(
        mockConfig,
      );

      const allowedReq: any = { headers: { origin: 'https://education.softdhara.com' } };
      expect(
        corsGuard.canActivate({ switchToHttp: () => ({ getRequest: () => allowedReq }) } as any),
      ).toBe(true);

      const tenantSubdomainReq: any = { headers: { origin: 'https://school1.softdhara.com' } };
      expect(() =>
        corsGuard.canActivate({
          switchToHttp: () => ({ getRequest: () => tenantSubdomainReq }),
        } as any),
      ).toThrow(ForbiddenException);
    });
  });

  describe('7. Platform Management Operations (CRUD, Flags, Stats)', () => {
    let mockTx: any;
    let mockAuditService: any;
    let pService: PlatformService;

    beforeEach(() => {
      mockTx = {
        tenant: {
          findFirst: vi.fn().mockResolvedValue(null),
          findUnique: vi.fn().mockResolvedValue({
            id: 'tenant-1',
            name: 'Demo School',
            status: 'ACTIVE',
            plan: 'STANDARD',
            institutionType: 'SCHOOL',
          }),
          create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'tenant-new-1', ...data })),
          update: vi.fn().mockImplementation(async ({ data }) => ({ id: 'tenant-1', ...data })),
          count: vi.fn().mockResolvedValue(10),
          findMany: vi.fn().mockResolvedValue([]),
          groupBy: vi.fn().mockResolvedValue([]),
        },
        role: {
          create: vi.fn().mockResolvedValue({ id: 'role-admin' }),
        },
        user: {
          count: vi.fn().mockResolvedValue(150),
        },
        featureFlag: {
          upsert: vi.fn().mockImplementation(async ({ create }) => create),
          findMany: vi.fn().mockResolvedValue([]),
        },
        impersonationSession: {
          count: vi.fn().mockResolvedValue(2),
        },
      };

      const tDb = {
        runPlatform: vi.fn().mockImplementation(async (_ctx, fn) => fn(mockTx)),
      } as any;

      mockAuditService = {
        record: vi.fn().mockResolvedValue({ id: 'audit-id' }),
      };

      pService = new PlatformService(tDb, mockAuditService, tokenService);
    });

    it('creates a new tenant and provisions initial system admin role and audit log', async () => {
      const result = await pService.createTenant('super-admin-1', '127.0.0.1', {
        name: 'New School',
        subdomain: 'new-school',
        institutionType: 'SCHOOL',
        plan: 'PREMIUM',
      });

      expect(result.subdomain).toBe('new-school');
      expect(mockTx.tenant.create).toHaveBeenCalled();
      expect(mockTx.role.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: 'ADMIN', isSystem: true }),
        }),
      );
      expect(mockAuditService.record).toHaveBeenCalled();
    });

    it('rejects creation when subdomain is a reserved platform keyword', async () => {
      await expect(
        pService.createTenant('super-admin-1', '127.0.0.1', {
          name: 'Admin School',
          subdomain: 'admin', // Reserved word!
          institutionType: 'SCHOOL',
          plan: 'STANDARD',
        }),
      ).rejects.toThrow();
    });

    it('rejects duplicate subdomain (including case-insensitive variant) so no two tenants can claim the same subdomain', async () => {
      mockTx.tenant.findFirst.mockResolvedValueOnce({ id: 'existing-tenant-id' });

      await expect(
        pService.createTenant('super-admin-1', '127.0.0.1', {
          name: 'Duplicate School',
          subdomain: 'Junayed',
          institutionType: 'SCHOOL',
          plan: 'STANDARD',
        }),
      ).rejects.toThrow("Subdomain 'junayed' is already taken");

      expect(mockTx.tenant.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { subdomain: { equals: 'junayed', mode: 'insensitive' } },
              { slug: { equals: 'junayed', mode: 'insensitive' } },
            ],
          },
        }),
      );
      expect(mockTx.tenant.create).not.toHaveBeenCalled();
    });

    it('handles concurrent DB unique-constraint violation (P2002) cleanly when creating a subdomain', async () => {
      mockTx.tenant.findFirst.mockResolvedValueOnce(null);
      mockTx.tenant.create.mockRejectedValueOnce({ code: 'P2002' });

      await expect(
        pService.createTenant('super-admin-1', '127.0.0.1', {
          name: 'Race Condition School',
          subdomain: 'race-school',
          institutionType: 'SCHOOL',
          plan: 'STANDARD',
        }),
      ).rejects.toThrow("Subdomain 'race-school' is already taken");
    });

    it('suspends and reactivates a tenant with written reason and audit records', async () => {
      await pService.suspendTenant(
        'super-admin-1',
        '127.0.0.1',
        'tenant-1',
        'Overdue subscription payment',
      );
      expect(mockTx.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'SUSPENDED' }),
        }),
      );

      mockTx.tenant.findUnique.mockResolvedValueOnce({
        id: 'tenant-1',
        name: 'Demo School',
        status: 'SUSPENDED',
      });

      await pService.reactivateTenant('super-admin-1', '127.0.0.1', 'tenant-1', 'Payment settled');
      expect(mockTx.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'ACTIVE' }),
        }),
      );
    });

    it('updates tenant plan and institution type with audit records', async () => {
      await pService.updatePlanAndType('super-admin-1', '127.0.0.1', 'tenant-1', {
        plan: 'PREMIUM',
        institutionType: 'MADRASA',
      });

      expect(mockTx.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ plan: 'PREMIUM', institutionType: 'MADRASA' }),
        }),
      );
    });

    it('updates per-tenant feature flags', async () => {
      await pService.updateTenantFeatureFlags('super-admin-1', '127.0.0.1', 'tenant-1', {
        flags: [
          { featureKey: 'sms_notifications', isEnabled: true, quotaLimits: { monthlySms: 5000 } },
        ],
      });

      expect(mockTx.featureFlag.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId_featureKey: { tenantId: 'tenant-1', featureKey: 'sms_notifications' } },
        }),
      );
    });

    it('aggregates platform statistics across all tenants, users, and security sessions', async () => {
      const stats = await pService.getPlatformStats('super-admin-1', '127.0.0.1');

      expect(stats.tenants.total).toBe(10);
      expect(stats.users.total).toBe(150);
      expect(stats.security.activeImpersonationSessions).toBe(2);
    });
  });
});
