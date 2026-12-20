import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlatformCorsGuard } from '../guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../guards/super-admin.guard.js';
import { PlatformController } from '../controllers/platform.controller.js';
import { PlatformSubscriptionsController } from '../../subscriptions/controllers/platform-subscriptions.controller.js';
import { PlatformSupportController } from '../../support-tickets/controllers/platform-support.controller.js';
import { PlatformOnboardingController } from '../../onboarding/controllers/platform-onboarding.controller.js';
import { PlatformSmsTopupController } from '../../notifications/controllers/platform-sms-topup.controller.js';
import { TenantApplicationsPlatformController } from '../../tenant-applications/controllers/tenant-applications-platform.controller.js';
import { AccessService } from '../../../core/access/access.service.js';
import { StudentAccessPolicy } from '../../../core/access/example/student-example.policy.js';
import { StudentExampleService } from '../../../core/access/example/student-example.service.js';
import type {
  StudentResource,
  StudentScopeProvider,
} from '../../../core/access/example/student-example.types.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { AuthController } from '../../auth/auth.controller.js';
import { AuthService } from '../../auth/auth.service.js';
import { TokenService } from '../../auth/token.service.js';
import { TenantsController } from '../../tenants/controllers/tenants.controller.js';

describe('RBAC, Access Policies & Platform Adversarial Security Review', () => {
  let tokenService: TokenService;
  let configService: ConfigService;

  beforeEach(() => {
    configService = {
      get: vi.fn((key: string) => {
        if (key === 'jwtAccessSecret')
          return { unwrap: () => 'adversarial_test_secret_32_characters_minimum!' };
        if (key === 'platformAllowedIps') return ['127.0.0.1'];
        if (key === 'platformFrontendOrigin') return 'http://localhost:3000';
        if (key === 'corsOrigins') return ['http://localhost:3000'];
        return null;
      }),
    } as any;

    tokenService = new TokenService(configService);
  });

  describe('Finding 1 Regression: Scope Filter Hijacking via Query Parameter Overwrite', () => {
    let accessService: AccessService;
    let mockScopeProvider: StudentScopeProvider;
    let studentPolicy: StudentAccessPolicy;
    let studentService: StudentExampleService;

    const studentClass10: StudentResource = {
      id: 'student-class-10-1',
      tenantId: '11111111-1111-4111-8111-111111111111',
      fullName: 'Tariq Islam',
      userId: 'student-user-10',
      guardianUserIds: ['guardian-10'],
      classId: 'class-10',
      sectionId: 'section-10A',
      status: 'ACTIVE',
    };

    const studentClass11: StudentResource = {
      id: 'student-class-11-1',
      tenantId: '11111111-1111-4111-8111-111111111111',
      fullName: 'Zubair Ahmed',
      userId: 'student-user-11',
      guardianUserIds: ['guardian-11'],
      classId: 'class-11',
      sectionId: 'section-11A',
      status: 'ACTIVE',
    };

    beforeEach(() => {
      accessService = new AccessService();
      mockScopeProvider = {
        getLinkedStudentIdsForGuardian: vi.fn().mockResolvedValue([]),
        getAssignedClassIdsForTeacher: vi
          .fn()
          .mockImplementation(async (_tenantId, teacherUserId) => {
            if (teacherUserId === 'teacher-assigned-to-class-10') return ['class-10'];
            return [];
          }),
        getAssignedSectionIdForClassTeacher: vi.fn().mockResolvedValue(null),
        getStudentIdForUser: vi.fn().mockResolvedValue(null),
      };

      studentPolicy = new StudentAccessPolicy(mockScopeProvider);
      accessService.registerPolicy(studentPolicy);

      studentService = new StudentExampleService(accessService);
      studentService.seedStudent(studentClass10);
      studentService.seedStudent(studentClass11);
    });

    it('prevents a teacher assigned to class-10 from querying class-11 via query parameters (filter hijacking)', async () => {
      const teacherPrincipal = {
        userId: 'teacher-assigned-to-class-10',
        tenantId: '11111111-1111-4111-8111-111111111111',
        role: 'TEACHER',
      };

      // 1. Normal query: Teacher sees class-10 students
      const class10Results = await studentService.listStudents(teacherPrincipal);
      expect(class10Results).toHaveLength(1);
      expect(class10Results[0]?.id).toBe('student-class-10-1');

      // 2. Exploit attempt: Teacher injects ?classId=class-11 to bypass policy
      const exploitResults = await studentService.listStudents(teacherPrincipal, {
        classId: 'class-11',
      });

      // MUST return 0 rows! Scope filter cannot be overwritten or widened by client input.
      expect(exploitResults).toHaveLength(0);
    });
  });

  describe('Finding 2 & 3 Regression: Privilege Escalation & Assigning SUPER_ADMIN', () => {
    let mockTx: any;
    let authService: AuthService;

    beforeEach(() => {
      mockTx = {
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        role: {
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            if (where.id === 'role-super-admin')
              return { id: 'role-super-admin', name: 'SUPER_ADMIN' };
            if (where.id === 'role-owner') return { id: 'role-owner', name: 'OWNER' };
            if (where.id === 'role-teacher') return { id: 'role-teacher', name: 'TEACHER' };
            return null;
          }),
        },
        invitation: { create: vi.fn().mockResolvedValue({ id: 'inv-1' }) },
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({}),
        },
      };

      const tenantDbMock = {
        run: vi.fn().mockImplementation(async (_tId, fn) => fn(mockTx)),
      } as any;

      const auditServiceMock = { record: vi.fn().mockResolvedValue({}) } as any;

      authService = new AuthService(
        tenantDbMock,
        {} as any,
        {} as any,
        tokenService,
        {} as any,
        {} as any,
        auditServiceMock,
        { sendMail: vi.fn().mockResolvedValue({}) } as any,
      );
    });

    it('blocks non-admin users (e.g. STUDENT, TEACHER) from creating invitations', async () => {
      await expect(
        authService.createInvitation(
          '11111111-1111-4111-8111-111111111111',
          'student-user-1',
          'STUDENT',
          { email: 'newadmin@dhaka.edu.bd', roleId: 'role-teacher' },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        authService.createInvitation(
          '11111111-1111-4111-8111-111111111111',
          'teacher-user-1',
          'TEACHER',
          { email: 'newadmin@dhaka.edu.bd', roleId: 'role-teacher' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('strictly forbids assigning or inviting the platform SUPER_ADMIN role', async () => {
      await expect(
        authService.createInvitation(
          '11111111-1111-4111-8111-111111111111',
          'admin-user-1',
          'ADMIN',
          { email: 'rogue@dhaka.edu.bd', roleId: 'role-super-admin' },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        authService.createInvitation(
          '11111111-1111-4111-8111-111111111111',
          'admin-user-1',
          'ADMIN',
          { email: 'rogue@dhaka.edu.bd', roleId: 'role-super-admin' },
        ),
      ).rejects.toThrow(/Cannot invite or assign the platform super_admin role/);
    });

    it('forbids non-owner roles from inviting an OWNER', async () => {
      await expect(
        authService.createInvitation(
          '11111111-1111-4111-8111-111111111111',
          'principal-user-1',
          'PRINCIPAL',
          { email: 'newowner@dhaka.edu.bd', roleId: 'role-owner' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Finding 4, 5 & 6 Regression: Impersonation Revocation, Read-Only & Session Protection', () => {
    it('blocks impersonated token immediately when impersonation session is revoked', async () => {
      const mockTenantDb = {
        runPlatform: vi.fn().mockImplementation(async (_ctx, fn) => {
          return fn({
            impersonationSession: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'revoked-session-uuid',
                isRevoked: true, // REVOKED!
                expiresAt: new Date(Date.now() + 10 * 60 * 1000),
              }),
            },
          });
        }),
      } as any;

      const tenantAuthGuard = new TenantAuthGuard(mockTenantDb);

      const req: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '11111111-1111-4111-8111-111111111111',
          role: 'ADMIN',
          isImpersonating: true,
          impersonationSessionId: 'revoked-session-uuid',
          isReadOnly: false,
        },
        headers: {},
        method: 'GET',
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => req }),
      };

      await expect(tenantAuthGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(tenantAuthGuard.canActivate(context)).rejects.toThrow(
        /Impersonation session has been revoked or expired/,
      );
    });

    it('enforces read-only protection: blocks mutating HTTP methods (POST, PUT, PATCH, DELETE) when isReadOnly is true', async () => {
      const mockTenantDb = {
        runPlatform: vi.fn().mockImplementation(async (_ctx, fn) => {
          return fn({
            impersonationSession: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'active-readonly-session',
                isRevoked: false,
                expiresAt: new Date(Date.now() + 10 * 60 * 1000),
              }),
            },
          });
        }),
      } as any;

      const tenantAuthGuard = new TenantAuthGuard(mockTenantDb);

      const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
      for (const method of mutatingMethods) {
        const req: any = {
          user: {
            userId: 'target-user-uuid',
            tenantId: '11111111-1111-4111-8111-111111111111',
            role: 'ADMIN',
            isImpersonating: true,
            impersonationSessionId: 'active-readonly-session',
            isReadOnly: true, // Read-only session
          },
          headers: {},
          method,
        };

        const context: any = {
          switchToHttp: () => ({ getRequest: () => req }),
        };

        expect(() => tenantAuthGuard.canActivate(context)).toThrow(ForbiddenException);
        expect(() => tenantAuthGuard.canActivate(context)).toThrow(
          /Impersonation session is in read-only mode/,
        );
      }
    });

    it('blocks impersonated session from terminating user sessions via logout or logoutAll', async () => {
      const authController = new AuthController(
        { logout: vi.fn(), logoutAll: vi.fn() } as any,
        {} as any,
      );

      const impersonatedReq: any = {
        user: {
          userId: 'target-user-uuid',
          tenantId: '11111111-1111-4111-8111-111111111111',
          role: 'ADMIN',
          isImpersonating: true,
        },
      };

      const res: any = { clearCookie: vi.fn() };

      await expect(authController.logout(impersonatedReq, '127.0.0.1', res)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(authController.logoutAll(impersonatedReq, '127.0.0.1', res)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Finding 7 & 8 Regression: TenantsController Access Guards & Cross-Tenant IDOR', () => {
    let tenantsServiceMock: any;
    let tenantsController: TenantsController;

    beforeEach(() => {
      tenantsServiceMock = {
        findById: vi.fn().mockImplementation(async (id: string) => ({
          id,
          name: `Tenant ${id}`,
          status: 'ACTIVE',
        })),
        findBySubdomain: vi.fn().mockImplementation(async (subdomain: string) => ({
          id: 'tenant-sub-1',
          name: 'Demo Subdomain School',
          subdomain,
          slug: subdomain,
          status: 'ACTIVE',
          sensitiveInternalAuditKey: 'SECRET_NEVER_LEAK',
        })),
      };

      tenantsController = new TenantsController(tenantsServiceMock);
    });

    it('strictly forbids a tenant user from reading another tenant details (returns 404 Not Found)', async () => {
      const req: any = {
        user: {
          userId: 'user-a-1',
          tenantId: '11111111-1111-4111-8111-111111111111', // Belongs to Tenant A
          userType: 'USER',
        },
      };

      // Attacking Tenant B ID
      await expect(
        tenantsController.getTenantById(req, '22222222-2222-4222-8222-222222222222'),
      ).rejects.toThrow(NotFoundException);
    });

    it('allows a tenant user to read their own tenant metadata', async () => {
      const req: any = {
        user: {
          userId: 'user-a-1',
          tenantId: '11111111-1111-4111-8111-111111111111',
          userType: 'USER',
        },
      };

      const result = await tenantsController.getTenantById(
        req,
        '11111111-1111-4111-8111-111111111111',
      );
      expect(result.id).toBe('11111111-1111-4111-8111-111111111111');
    });

    it('returns sanitized public branding without internal keys on by-subdomain endpoint', async () => {
      const branding = await tenantsController.getTenantBySubdomain('dhaka-ideal');
      expect(branding.subdomain).toBe('dhaka-ideal');
      expect((branding as any).sensitiveInternalAuditKey).toBeUndefined();
    });
  });

  describe('4. Super Admin Platform Controller Guard-Chain Enforcement', () => {
    it('enforces PlatformCorsGuard and SuperAdminGuard on every platform controller', () => {
      const platformControllers = [
        PlatformController,
        PlatformSubscriptionsController,
        PlatformSupportController,
        PlatformOnboardingController,
        PlatformSmsTopupController,
        TenantApplicationsPlatformController,
      ];

      for (const Ctrl of platformControllers) {
        const guards = (Reflect.getMetadata(GUARDS_METADATA, Ctrl) as unknown[]) ?? [];
        expect(guards, `${Ctrl.name} must enforce PlatformCorsGuard`).toContain(PlatformCorsGuard);
        expect(guards, `${Ctrl.name} must enforce SuperAdminGuard`).toContain(SuperAdminGuard);
      }
    });
  });
});
