import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FeePermissionGuard } from '../guards/fee-permission.guard.js';
import { FeeCalculationService } from '../services/fee-calculation.service.js';
import { FeeStructureService } from '../services/fee-structure.service.js';

describe('Fee Structure Service & Multi-Tenant Security (backend/src/modules/fee-structure)', () => {
  let feeService: FeeStructureService;
  let calcService: FeeCalculationService;
  let guard: FeePermissionGuard;

  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const TENANT_B = '22222222-2222-4222-8222-222222222222';
  const ACTOR_ADMIN = 'admin-user-id';
  const ACTOR_ACCOUNTANT = 'accountant-user-id';
  const ACTOR_TEACHER = 'teacher-user-id';

  // In-memory data store for multi-tenant isolation testing
  const db = {
    academicYears: [] as any[],
    feeHeads: [] as any[],
    studentCategories: [] as any[],
    feePlans: [] as any[],
    feePlanItems: [] as any[],
    installmentSchedules: [] as any[],
    discountRules: [] as any[],
    lateFineRules: [] as any[],
    userRoles: [] as any[],
    auditLogs: [] as any[],
  };

  const createMockTx = (activeTenantId: string) => {
    return {
      academicYear: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.academicYears.find((y) => {
              if (y.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && y.deletedAt !== null) return false;
              if (where.id && y.id !== where.id) return false;
              return true;
            }) || null
          );
        }),
      },
      feeHead: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.feeHeads.find((h) => {
              if (h.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && h.deletedAt !== null) return false;
              if (where.id && h.id !== where.id) return false;
              if (where.code && h.code !== where.code) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.feeHeads.filter((h) => {
            if (h.tenantId !== activeTenantId) return false;
            if (where?.deletedAt === null && h.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `head-${db.feeHeads.length + 1}`, deletedAt: null };
          db.feeHeads.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.feeHeads.findIndex((h) => h.id === where.id);
          if (idx === -1) throw new Error('Not found');
          db.feeHeads[idx] = { ...db.feeHeads[idx], ...data };
          return db.feeHeads[idx];
        }),
      },
      studentCategory: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.studentCategories.find((c) => {
              if (c.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && c.deletedAt !== null) return false;
              if (where.id && c.id !== where.id) return false;
              if (where.code && c.code !== where.code) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.studentCategories.filter((c) => {
            if (c.tenantId !== activeTenantId) return false;
            if (where?.deletedAt === null && c.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `cat-${db.studentCategories.length + 1}`, deletedAt: null };
          db.studentCategories.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.studentCategories.findIndex((c) => c.id === where.id);
          if (idx === -1) throw new Error('Not found');
          db.studentCategories[idx] = { ...db.studentCategories[idx], ...data };
          return db.studentCategories[idx];
        }),
      },
      feePlan: {
        findFirst: vi.fn(async ({ where, include }: any) => {
          const plan = db.feePlans.find((p) => {
            if (p.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && p.deletedAt !== null) return false;
            if (where.id && p.id !== where.id) return false;
            if (where.code && p.code !== where.code) return false;
            if (where.version && p.version !== where.version) return false;
            return true;
          });
          if (!plan) return null;
          if (!include) return plan;

          return {
            ...plan,
            academicYear: db.academicYears.find((y) => y.id === plan.academicYearId),
            items: db.feePlanItems
              .filter((i) => i.feePlanId === plan.id)
              .map((i) => ({
                ...i,
                feeHead: db.feeHeads.find((h) => h.id === i.feeHeadId),
              })),
            installments: db.installmentSchedules.filter((inst) => inst.feePlanId === plan.id),
            discountRules: db.discountRules.filter(
              (r) => r.feePlanId === plan.id && r.deletedAt === null,
            ),
            lateFineRules: db.lateFineRules.filter(
              (f) => f.feePlanId === plan.id && f.deletedAt === null,
            ),
          };
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.feePlans.filter((p) => {
            if (p.tenantId !== activeTenantId) return false;
            if (where?.deletedAt === null && p.deletedAt !== null) return false;
            if (where?.academicYearId && p.academicYearId !== where.academicYearId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `plan-${db.feePlans.length + 1}`, deletedAt: null };
          db.feePlans.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const targetId = where.id ?? where.tenantId_id?.id;
          const idx = db.feePlans.findIndex((p) => p.id === targetId);
          if (idx === -1) throw new Error('Not found');
          db.feePlans[idx] = { ...db.feePlans[idx], ...data };
          return db.feePlans[idx];
        }),
      },
      feePlanItem: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.feePlanItems.find((i) => {
              if (i.tenantId !== activeTenantId) return false;
              if (where.id && i.id !== where.id) return false;
              if (where.feePlanId && i.feePlanId !== where.feePlanId) return false;
              return true;
            }) || null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = {
            ...data,
            id: `item-${db.feePlanItems.length + 1}`,
            feeHead: db.feeHeads.find((h) => h.id === data.feeHeadId),
          };
          db.feePlanItems.push(item);
          return item;
        }),
        delete: vi.fn(async ({ where }: any) => {
          const targetId = where.id ?? where.tenantId_id?.id;
          const idx = db.feePlanItems.findIndex((i) => i.id === targetId);
          if (idx !== -1) {
            db.feePlanItems.splice(idx, 1);
          }
          return { success: true };
        }),
      },
      installmentSchedule: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.installmentSchedules.find((inst) => {
              if (inst.tenantId !== activeTenantId) return false;
              if (where.id && inst.id !== where.id) return false;
              if (where.feePlanId && inst.feePlanId !== where.feePlanId) return false;
              return true;
            }) || null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `inst-${db.installmentSchedules.length + 1}` };
          db.installmentSchedules.push(item);
          return item;
        }),
        delete: vi.fn(async ({ where }: any) => {
          const targetId = where.id ?? where.tenantId_id?.id;
          const idx = db.installmentSchedules.findIndex((inst) => inst.id === targetId);
          if (idx !== -1) {
            db.installmentSchedules.splice(idx, 1);
          }
          return { success: true };
        }),
      },
      discountRule: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.discountRules.find((r) => {
              if (r.tenantId !== activeTenantId) return false;
              if (where.id && r.id !== where.id) return false;
              if (where.feePlanId && r.feePlanId !== where.feePlanId) return false;
              if (where.deletedAt === null && r.deletedAt !== null) return false;
              return true;
            }) || null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `disc-${db.discountRules.length + 1}`, deletedAt: null };
          db.discountRules.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const targetId = where.id ?? where.tenantId_id?.id;
          const idx = db.discountRules.findIndex((r) => r.id === targetId);
          if (idx === -1) throw new Error('Not found');
          db.discountRules[idx] = { ...db.discountRules[idx], ...data };
          return db.discountRules[idx];
        }),
      },
      lateFineRule: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.lateFineRules.find((f) => {
              if (f.tenantId !== activeTenantId) return false;
              if (where.id && f.id !== where.id) return false;
              if (where.feePlanId && f.feePlanId !== where.feePlanId) return false;
              if (where.deletedAt === null && f.deletedAt !== null) return false;
              return true;
            }) || null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `fine-${db.lateFineRules.length + 1}`, deletedAt: null };
          db.lateFineRules.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const targetId = where.id ?? where.tenantId_id?.id;
          const idx = db.lateFineRules.findIndex((f) => f.id === targetId);
          if (idx === -1) throw new Error('Not found');
          db.lateFineRules[idx] = { ...db.lateFineRules[idx], ...data };
          return db.lateFineRules[idx];
        }),
      },
      userRole: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.userRoles.find((ur) => {
              if (ur.tenantId !== activeTenantId) return false;
              if (where.userId && ur.userId !== where.userId) return false;
              return true;
            }) || null
          );
        }),
      },
    };
  };

  const mockTenantDb = {
    run: vi.fn(async (tenantId: string, callback: (tx: any) => Promise<any>) => {
      const tx = createMockTx(tenantId);
      return callback(tx);
    }),
  } as unknown as TenantDbService;

  const mockAuditService = {
    record: vi.fn(async (_tx: any, event: any) => {
      db.auditLogs.push(event);
      return { id: `audit-${db.auditLogs.length}` };
    }),
  } as unknown as AuditService;

  beforeEach(() => {
    // Reset in-memory database
    db.academicYears.length = 0;
    db.feeHeads.length = 0;
    db.studentCategories.length = 0;
    db.feePlans.length = 0;
    db.feePlanItems.length = 0;
    db.installmentSchedules.length = 0;
    db.discountRules.length = 0;
    db.lateFineRules.length = 0;
    db.userRoles.length = 0;
    db.auditLogs.length = 0;

    // Seed baseline academic years
    db.academicYears.push(
      { id: 'year-2026-A', tenantId: TENANT_A, name: '2026 Academic Year', deletedAt: null },
      { id: 'year-2026-B', tenantId: TENANT_B, name: '2026 Academic Year', deletedAt: null },
    );

    feeService = new FeeStructureService(mockTenantDb, mockAuditService);
    calcService = new FeeCalculationService(mockTenantDb);
    guard = new FeePermissionGuard({ getAllAndOverride: vi.fn() } as any, mockTenantDb);
  });

  // ============================================================================
  // 1. Cross-Tenant Isolation
  // ============================================================================
  describe('1. Cross-Tenant Isolation', () => {
    it('prevents Tenant B from viewing or accessing Tenant A fee plans', async () => {
      // Tenant A creates fee head and fee plan
      const headA = await feeService.createFeeHead(
        TENANT_A,
        {
          name: 'Tuition Fee',
          code: 'TUITION',
          type: 'TUITION',
          frequency: 'MONTHLY',
          isRefundable: false,
        },
        ACTOR_ADMIN,
      );

      const planA = await feeService.createFeePlan(
        TENANT_A,
        {
          academicYearId: 'year-2026-A',
          name: 'Class 5 Standard Plan',
          code: 'PLAN_C5_2026',
          isDefault: true,
        },
        ACTOR_ADMIN,
      );

      // Tenant A can see it
      const fetchedByA = await feeService.getFeePlanById(TENANT_A, planA.id);
      expect(fetchedByA.id).toBe(planA.id);

      // Tenant B querying Tenant A's plan gets NotFoundException (404)
      await expect(feeService.getFeePlanById(TENANT_B, planA.id)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B querying Tenant A's fee head gets NotFoundException (404)
      await expect(feeService.getFeeHeadById(TENANT_B, headA.id)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B listing plans gets empty array
      const listB = await feeService.listFeePlans(TENANT_B);
      expect(listB.length).toBe(0);
    });
  });

  // ============================================================================
  // 2. Fee Plan Versioning & Immutability
  // ============================================================================
  describe('2. Plan Immutability & Versioning', () => {
    it('blocks modifications to locked plans and enforces createNewVersion', async () => {
      const head = await feeService.createFeeHead(
        TENANT_A,
        {
          name: 'Tuition Fee',
          code: 'TUITION',
          type: 'TUITION',
          frequency: 'MONTHLY',
          isRefundable: false,
        },
        ACTOR_ADMIN,
      );

      const plan = await feeService.createFeePlan(
        TENANT_A,
        {
          academicYearId: 'year-2026-A',
          name: 'Annual Plan 2026',
          code: 'ANNUAL_2026',
          isDefault: true,
        },
        ACTOR_ADMIN,
      );

      // Add item while unlocked
      await feeService.addFeePlanItem(
        TENANT_A,
        plan.id,
        {
          feeHeadId: head.id,
          amount: 250000n, // 2,500.00 BDT
        },
        ACTOR_ADMIN,
      );

      // Lock plan (e.g., invoices issued)
      await feeService.lockFeePlan(TENANT_A, plan.id, ACTOR_ADMIN);

      // Attempting to add an item to the locked plan throws ConflictException (409)
      await expect(
        feeService.addFeePlanItem(
          TENANT_A,
          plan.id,
          {
            feeHeadId: head.id,
            amount: 50000n,
          },
          ACTOR_ADMIN,
        ),
      ).rejects.toThrow(ConflictException);

      // Attempting to update locked plan throws ConflictException (409)
      await expect(
        feeService.updateFeePlan(TENANT_A, plan.id, { name: 'Mutated Name' }, ACTOR_ADMIN),
      ).rejects.toThrow(ConflictException);

      // Create new version
      const v2 = await feeService.createNewVersion(TENANT_A, plan.id, ACTOR_ADMIN);
      expect(v2.version).toBe(2);
      expect(v2.isLocked).toBe(false);
      expect(v2.items.length).toBe(1); // Cloned items from v1

      // Version 2 can be modified without errors
      const newItemV2 = await feeService.addFeePlanItem(
        TENANT_A,
        v2.id,
        {
          feeHeadId: head.id,
          amount: 300000n,
        },
        ACTOR_ADMIN,
      );
      expect(newItemV2).toBeDefined();

      // Version 1 remains intact and locked
      const originalV1 = await feeService.getFeePlanById(TENANT_A, plan.id);
      expect(originalV1.version).toBe(1);
      expect(originalV1.isLocked).toBe(true);
      expect(originalV1.items.length).toBe(1);
    });
  });

  // ============================================================================
  // 3. RBAC & Fee Permissions
  // ============================================================================
  describe('3. RBAC & Fee Configuration Permissions', () => {
    it('grants access to ADMIN and ACCOUNTANT for manage operations', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('manage'),
      };
      const rbacGuard = new FeePermissionGuard(mockReflector as any, mockTenantDb);

      const adminContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_ADMIN, role: 'ADMIN' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      expect(await rbacGuard.canActivate(adminContext)).toBe(true);

      const accountantContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_ACCOUNTANT, role: 'ACCOUNTANT' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      expect(await rbacGuard.canActivate(accountantContext)).toBe(true);
    });

    it('blocks TEACHER from managing fee structures with 403 Forbidden', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('manage'),
      };
      const rbacGuard = new FeePermissionGuard(mockReflector as any, mockTenantDb);

      const teacherContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_TEACHER, role: 'TEACHER' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      await expect(rbacGuard.canActivate(teacherContext)).rejects.toThrow(ForbiddenException);
    });

    it('allows TEACHER to read fee structures', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('read'),
      };
      const rbacGuard = new FeePermissionGuard(mockReflector as any, mockTenantDb);

      const teacherContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_TEACHER, role: 'TEACHER' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      expect(await rbacGuard.canActivate(teacherContext)).toBe(true);
    });
  });

  // ============================================================================
  // 4. Audit Trail Verification
  // ============================================================================
  describe('4. Audit Trail Verification', () => {
    it('creates structured audit log records for all mutations', async () => {
      const head = await feeService.createFeeHead(
        TENANT_A,
        {
          name: 'Exam Fee',
          code: 'EXAM',
          type: 'EXAM',
          frequency: 'TERM',
          isRefundable: false,
        },
        ACTOR_ADMIN,
      );

      const plan = await feeService.createFeePlan(
        TENANT_A,
        {
          academicYearId: 'year-2026-A',
          name: 'Exam Plan',
          code: 'EXAM_PLAN',
          isDefault: false,
        },
        ACTOR_ADMIN,
      );

      await feeService.lockFeePlan(TENANT_A, plan.id, ACTOR_ADMIN);

      expect(db.auditLogs.length).toBeGreaterThanOrEqual(3);
      expect(db.auditLogs.some((l) => l.action === 'FEE_HEAD_CREATED')).toBe(true);
      expect(db.auditLogs.some((l) => l.action === 'FEE_PLAN_CREATED')).toBe(true);
      expect(db.auditLogs.some((l) => l.action === 'FEE_PLAN_LOCKED')).toBe(true);
    });
  });
});
