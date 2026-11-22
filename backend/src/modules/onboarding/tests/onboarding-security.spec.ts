import crypto from 'node:crypto';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoTenantService } from '../services/demo-tenant.service.js';
import { TenantOffboardingService } from '../services/tenant-offboarding.service.js';
import { LegacyMigrationService } from '../services/legacy-migration.service.js';
import { OnboardingPermissionGuard } from '../guards/onboarding-permission.guard.js';
import { PlatformProvisionGuard } from '../guards/platform-provision.guard.js';
import { ONBOARDING_PERMISSIONS } from '../onboarding.constants.js';

describe('Onboarding, Demo Sandbox & Offboarding Security Tests', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const SUPER_ADMIN_USER_ID = '99999999-9999-9999-9999-999999999999';
  const TENANT_A_USER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const APP_SECRET = 'super-secret-key-for-test-32-chars!!';

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockConfigService: any;
  let mockEventBus: any;
  let mockStudentLedgerService: any;
  let mockFieldEncryptionService: any;

  let demoService: DemoTenantService;
  let offboardingService: TenantOffboardingService;
  let migrationService: LegacyMigrationService;

  beforeEach(() => {
    mockTenantDb = {
      run: vi.fn(),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    mockConfigService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'encryptionKey') {
          return { unwrap: () => APP_SECRET };
        }
        return { unwrap: () => APP_SECRET };
      }),
    };
    mockEventBus = {
      emitDemoReset: vi.fn(),
      emitOffboardingInitiated: vi.fn(),
      emitTenantDeleted: vi.fn(),
      emitMigrationCommitted: vi.fn(),
      emitMigrationRolledBack: vi.fn(),
    };
    mockStudentLedgerService = {
      recordEntry: vi.fn().mockResolvedValue({ id: 'ledger-uuid' }),
    };
    mockFieldEncryptionService = {
      encrypt: vi.fn().mockReturnValue('encrypted'),
      computeBlindIndex: vi.fn().mockReturnValue('bidx'),
    };

    demoService = new DemoTenantService(mockTenantDb, mockAuditService, mockEventBus as any);

    offboardingService = new TenantOffboardingService(
      mockTenantDb,
      mockAuditService,
      mockConfigService,
      mockEventBus as any,
    );

    migrationService = new LegacyMigrationService(
      mockTenantDb,
      mockAuditService,
      mockStudentLedgerService,
      mockFieldEncryptionService,
      mockEventBus as any,
    );
  });

  describe('1. Demo Sandbox Isolation & Safety Guards', () => {
    it('blocks real outbound SMS dispatch on demo sandboxes', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({ id: TENANT_A, isDemo: true }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await expect(
        demoService.assertSmsDispatchAllowed(TENANT_A, true),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks real payment gateway charges on demo sandboxes', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({ id: TENANT_A, isDemo: true }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await expect(
        demoService.assertPaymentChargeAllowed(TENANT_A, true),
      ).rejects.toThrow(ForbiddenException);
    });

    it('refuses to reset non-demo/production tenant (403 Forbidden)', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({ id: TENANT_A, isDemo: false }), // Real production tenant!
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await expect(
        demoService.resetDemoTenant(TENANT_A, SUPER_ADMIN_USER_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('successfully resets and re-seeds clean dummy dataset for demo sandbox', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({ id: TENANT_A, isDemo: true }),
        },
        studentLedgerEntry: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        invoiceLine: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        invoice: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        studentAttendanceRecord: { deleteMany: vi.fn().mockResolvedValue({ count: 10 }) },
        staffAttendanceRecord: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        studentEnrollment: {
          deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-enrollment-id' }),
        },
        student: {
          deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-student-id' }),
        },
        guardian: { deleteMany: vi.fn().mockResolvedValue({ count: 3 }) },
        sectionSubjectTeacher: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
        teacher: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
        section: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-section-id' }),
        },
        subject: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        level: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-level-id' }),
        },
        shift: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-shift-id' }),
        },
        academicYear: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          create: vi.fn().mockResolvedValue({ id: 'demo-academic-year-id' }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const res = await demoService.resetDemoTenant(TENANT_A, SUPER_ADMIN_USER_ID);

      expect(res.success).toBe(true);
      expect(res.isDemo).toBe(true);
      expect(mockTx.student.create).toHaveBeenCalled();
      expect(mockAuditService.record).toHaveBeenCalled();
      expect(mockEventBus.emitDemoReset).toHaveBeenCalled();
    });
  });

  describe('2. Data Export Cross-Tenant Protection & Deletion Verification', () => {
    it('export includes strictly target tenant data and excludes planted foreign markers', async () => {
      const FOREIGN_MARKER_STUDENT_ID = 'planted-foreign-tenant-b-student-999';

      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: TENANT_A,
            name: 'Tenant A Academy',
            subdomain: 'tenant-a',
          }),
        },
        user: { findMany: vi.fn().mockResolvedValue([{ id: 'u1', tenantId: TENANT_A }]) },
        branch: { findMany: vi.fn().mockResolvedValue([{ id: 'b1', tenantId: TENANT_A }]) },
        academicYear: { findMany: vi.fn().mockResolvedValue([]) },
        level: { findMany: vi.fn().mockResolvedValue([]) },
        section: { findMany: vi.fn().mockResolvedValue([]) },
        student: {
          // Strictly returns Tenant A rows. Planted foreign student from Tenant B is absent!
          findMany: vi.fn().mockResolvedValue([
            { id: 's1', tenantId: TENANT_A, nameEn: 'Tenant A Student' },
          ]),
        },
        teacher: { findMany: vi.fn().mockResolvedValue([]) },
        guardian: { findMany: vi.fn().mockResolvedValue([]) },
        studentEnrollment: { findMany: vi.fn().mockResolvedValue([]) },
        studentAttendanceRecord: { findMany: vi.fn().mockResolvedValue([]) },
        staffAttendanceRecord: { findMany: vi.fn().mockResolvedValue([]) },
        invoice: { findMany: vi.fn().mockResolvedValue([]) },
        studentLedgerEntry: { findMany: vi.fn().mockResolvedValue([]) },
        supportTicket: { findMany: vi.fn().mockResolvedValue([]) },
        tenantOnboardingChecklist: { findMany: vi.fn().mockResolvedValue([]) },
        legacyMigrationBatch: { findMany: vi.fn().mockResolvedValue([]) },
        tenantOffboardingRecord: {
          create: vi.fn().mockResolvedValue({ id: 'export-record-uuid-1' }),
        },
      };

      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => fn(mockTx));

      const summary = await offboardingService.exportTenantData(SUPER_ADMIN_USER_ID, {
        tenantId: TENANT_A,
      });

      expect(summary.exportId).toBe('export-record-uuid-1');
      expect(summary.tenantId).toBe(TENANT_A);
      expect(summary.tableRowCounts.students).toBe(1);

      // Verify that database query enforced where: { tenantId: TENANT_A }
      expect(mockTx.student.findMany).toHaveBeenCalledWith({ where: { tenantId: TENANT_A } });
      expect(mockTx.user.findMany).toHaveBeenCalledWith({ where: { tenantId: TENANT_A } });
    });

    it('verified deletion removes all tenant rows and generates signed cryptographic certificate', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: TENANT_A,
            name: 'Tenant A Academy',
            subdomain: 'tenant-a',
          }),
          delete: vi.fn().mockResolvedValue({ id: TENANT_A }),
        },
        user: {
          count: vi.fn().mockResolvedValueOnce(5).mockResolvedValueOnce(0), // Pre: 5, Post: 0
          deleteMany: vi.fn().mockResolvedValue({ count: 5 }),
        },
        branch: {
          count: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        student: {
          count: vi.fn().mockResolvedValueOnce(20).mockResolvedValueOnce(0),
          deleteMany: vi.fn().mockResolvedValue({ count: 20 }),
        },
        teacher: {
          count: vi.fn().mockResolvedValue(2),
          deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
        },
        guardian: {
          count: vi.fn().mockResolvedValue(18),
          deleteMany: vi.fn().mockResolvedValue({ count: 18 }),
        },
        invoice: {
          count: vi.fn().mockResolvedValue(50),
          deleteMany: vi.fn().mockResolvedValue({ count: 50 }),
        },
        invoiceLine: { deleteMany: vi.fn().mockResolvedValue({ count: 50 }) },
        studentLedgerEntry: {
          count: vi.fn().mockResolvedValue(100),
          deleteMany: vi.fn().mockResolvedValue({ count: 100 }),
        },
        tenantOnboardingChecklist: {
          count: vi.fn().mockResolvedValue(1),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        legacyMigrationBatch: {
          count: vi.fn().mockResolvedValue(1),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        apiKey: {
          count: vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(0),
          deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
        },
        webhookEndpoint: {
          count: vi.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(0),
          deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
        },
        studentAttendanceRecord: { deleteMany: vi.fn().mockResolvedValue({ count: 200 }) },
        staffAttendanceRecord: { deleteMany: vi.fn().mockResolvedValue({ count: 20 }) },
        studentEnrollment: { deleteMany: vi.fn().mockResolvedValue({ count: 20 }) },
        sectionSubjectTeacher: { deleteMany: vi.fn().mockResolvedValue({ count: 10 }) },
        section: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
        subject: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        level: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
        shift: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
        academicYear: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
        supportTicketMessage: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        supportTicket: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
        userRole: { deleteMany: vi.fn().mockResolvedValue({ count: 5 }) },
        tenantSubscription: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
        tenantOffboardingRecord: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };

      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => fn(mockTx));

      const cert = await offboardingService.executeVerifiedDeletion(SUPER_ADMIN_USER_ID, {
        tenantId: TENANT_A,
        confirmationSlug: 'tenant-a',
        reason: 'Institution contract expired and formal offboarding requested',
      });

      expect(cert.status).toBe('VERIFIED_PERMANENT_DELETION');
      expect(cert.targetTenantId).toBe(TENANT_A);
      expect(cert.tenantSlug).toBe('tenant-a');
      expect(cert.tablesWiped.students).toBe(20);
      expect(cert.tablesWiped.users).toBe(5);
      expect(cert.totalRowsDeleted).toBeGreaterThan(0);
      expect(cert.auditSignatureSha256).toBeDefined();

      // Verify certificate signature authenticity
      const expectedPayload = `${cert.certificateId}:${TENANT_A}:tenant-a:${cert.deletedAt.toISOString()}:${cert.totalRowsDeleted}:${SUPER_ADMIN_USER_ID}`;
      const calculatedSig = crypto
        .createHmac('sha256', APP_SECRET)
        .update(expectedPayload)
        .digest('hex');
      expect(cert.auditSignatureSha256).toBe(calculatedSig);

      // Verify tenant record deletion and offboarding record update
      expect(mockTx.tenant.delete).toHaveBeenCalledWith({ where: { id: TENANT_A } });
      expect(mockTx.tenantOffboardingRecord.updateMany).toHaveBeenCalled();
      expect(mockEventBus.emitTenantDeleted).toHaveBeenCalled();
    });

    it('rejects verified deletion when confirmation slug does not match tenant subdomain', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: TENANT_A,
            subdomain: 'actual-subdomain',
          }),
        },
      };
      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => fn(mockTx));

      await expect(
        offboardingService.executeVerifiedDeletion(SUPER_ADMIN_USER_ID, {
          tenantId: TENANT_A,
          confirmationSlug: 'wrong-subdomain',
          reason: 'Typo in confirmation',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('3. Permission Guards & Cross-Tenant Boundary', () => {
    let onboardingGuard: OnboardingPermissionGuard;
    let platformGuard: PlatformProvisionGuard;
    let reflectorMock: any;

    beforeEach(() => {
      reflectorMock = {
        getAllAndOverride: vi.fn(),
      };
      onboardingGuard = new OnboardingPermissionGuard(reflectorMock);
      platformGuard = new PlatformProvisionGuard(reflectorMock);
    });

    it('OnboardingPermissionGuard explicitly rejects students and guardians (403 Forbidden)', () => {
      const studentContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-1', tenantId: TENANT_A, role: 'STUDENT', permissions: [] },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      const guardianContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-2', tenantId: TENANT_A, role: 'GUARDIAN', permissions: [] },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      expect(() => onboardingGuard.canActivate(studentContext)).toThrow(ForbiddenException);
      expect(() => onboardingGuard.canActivate(guardianContext)).toThrow(ForbiddenException);
    });

    it('OnboardingPermissionGuard allows principals and users with onboarding.manage permission', () => {
      const principalContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-p', tenantId: TENANT_A, role: 'PRINCIPAL', permissions: [] },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      const staffWithPermContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'u-s',
              tenantId: TENANT_A,
              role: 'STAFF',
              permissions: [ONBOARDING_PERMISSIONS.MANAGE],
            },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      expect(onboardingGuard.canActivate(principalContext)).toBe(true);
      expect(onboardingGuard.canActivate(staffWithPermContext)).toBe(true);
    });

    it('PlatformProvisionGuard allows SUPER_ADMIN and blocks unprivileged tenant users', () => {
      const superAdminContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-sa', role: 'SUPER_ADMIN', permissions: [] },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      const tenantPrincipalContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-tp', role: 'PRINCIPAL', permissions: [] },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      expect(platformGuard.canActivate(superAdminContext)).toBe(true);
      expect(() => platformGuard.canActivate(tenantPrincipalContext)).toThrow(ForbiddenException);
    });

    it('LegacyMigrationService rejects cross-tenant batch commitment (NotFoundException)', async () => {
      const mockTx = {
        legacyMigrationBatch: {
          // Batch belongs to TENANT_A
          findUnique: vi.fn().mockResolvedValue({
            id: 'batch-a',
            tenantId: TENANT_A,
            status: 'DRY_RUN_PASSED',
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      // TENANT_B attempts to commit Tenant A's batch
      await expect(
        migrationService.commitBatch(TENANT_B, 'user-b', { batchId: 'batch-a' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
