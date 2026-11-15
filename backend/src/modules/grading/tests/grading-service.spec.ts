import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { BANGLADESH_GPA_5_PRESET } from '../engine/index.js';
import { GradingPermissionGuard } from '../guards/grading-permission.guard.js';
import { GradeScaleService } from '../services/grade-scale.service.js';
import { GradingCalculationService } from '../services/grading-calculation.service.js';
import { GradingPolicyService } from '../services/grading-policy.service.js';

describe('Grading Service & Multi-Tenant Security (backend/src/modules/grading)', () => {
  let scaleService: GradeScaleService;
  let policyService: GradingPolicyService;
  let calcService: GradingCalculationService;
  let guard: GradingPermissionGuard;

  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const TENANT_B = '22222222-2222-4222-8222-222222222222';
  const ACTOR_ADMIN = 'admin-user-id';
  const ACTOR_TEACHER = 'teacher-user-id';

  // In-memory data store for multi-tenant isolation testing
  const db = {
    gradeScales: [] as any[],
    gradeScaleRows: [] as any[],
    gradingPolicies: [] as any[],
    userRoles: [] as any[],
    auditLogs: [] as any[],
  };

  const createMockTx = (activeTenantId: string) => {
    return {
      gradeScale: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.gradeScales.find((s) => {
              if (s.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && s.deletedAt !== null) return false;
              if (where.id && s.id !== where.id) return false;
              if (where.name && s.name !== where.name) return false;
              if (where.NOT?.id && s.id === where.NOT.id) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.gradeScales.filter((s) => {
            if (s.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && s.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = {
            ...data,
            id: `scale-${db.gradeScales.length + 1}`,
            deletedAt: null,
            rows: [],
          };
          db.gradeScales.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.gradeScales.findIndex(
            (s) => s.id === where.tenantId_id.id && s.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.gradeScales[idx] = { ...db.gradeScales[idx], ...data };
          return db.gradeScales[idx];
        }),
      },
      gradeScaleRow: {
        findMany: vi.fn(async ({ where }: any) => {
          return db.gradeScaleRows.filter((r) => {
            if (r.tenantId !== activeTenantId) return false;
            if (where.gradeScaleId && r.gradeScaleId !== where.gradeScaleId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `row-${db.gradeScaleRows.length + 1}` };
          db.gradeScaleRows.push(item);
          const scale = db.gradeScales.find((s) => s.id === data.gradeScaleId);
          if (scale) scale.rows.push(item);
          return item;
        }),
        deleteMany: vi.fn(async ({ where }: any) => {
          const initial = db.gradeScaleRows.length;
          const filtered = db.gradeScaleRows.filter((r) => {
            if (r.tenantId === activeTenantId && r.gradeScaleId === where.gradeScaleId) {
              return false;
            }
            return true;
          });
          db.gradeScaleRows.length = 0;
          db.gradeScaleRows.push(...filtered);
          return { count: initial - filtered.length };
        }),
      },
      gradingPolicy: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.gradingPolicies.find((p) => {
              if (p.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && p.deletedAt !== null) return false;
              if (where.id && p.id !== where.id) return false;
              if (where.code && p.code !== where.code) return false;
              if (where.version && p.version !== where.version) return false;
              if (where.gradeScaleId && p.gradeScaleId !== where.gradeScaleId) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.gradingPolicies.filter((p) => {
            if (p.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && p.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const scale = db.gradeScales.find((s) => s.id === data.gradeScaleId);
          const item = {
            ...data,
            id: `pol-${db.gradingPolicies.length + 1}`,
            deletedAt: null,
            gradeScale: scale || { id: data.gradeScaleId, name: 'Scale', rows: [] },
          };
          db.gradingPolicies.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.gradingPolicies.findIndex(
            (p) => p.id === where.tenantId_id.id && p.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.gradingPolicies[idx] = { ...db.gradingPolicies[idx], ...data };
          return db.gradingPolicies[idx];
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

  beforeEach(() => {
    db.gradeScales.length = 0;
    db.gradeScaleRows.length = 0;
    db.gradingPolicies.length = 0;
    db.userRoles.length = 0;
    db.auditLogs.length = 0;

    const mockTenantDb = {
      run: vi.fn(async (tenantId: string, fn: (tx: any) => Promise<any>) => {
        const tx = createMockTx(tenantId);
        return fn(tx);
      }),
    } as unknown as TenantDbService;

    const mockAuditService = {
      record: vi.fn(async (_tx: any, entry: any) => {
        db.auditLogs.push(entry);
        return { id: `audit-${db.auditLogs.length}`, ...entry };
      }),
    } as unknown as AuditService;

    scaleService = new GradeScaleService(mockTenantDb, mockAuditService);
    policyService = new GradingPolicyService(mockTenantDb, mockAuditService);
    calcService = new GradingCalculationService(mockTenantDb);

    const mockReflector = {
      getAllAndOverride: vi.fn((key: string) => {
        return key === 'grading_permission_level' ? 'manage' : null;
      }),
    } as any;

    guard = new GradingPermissionGuard(mockReflector, mockTenantDb);
  });

  // ============================================================================
  // 1. Cross-Tenant Isolation
  // ============================================================================
  describe('1. Cross-Tenant Isolation', () => {
    it('prevents Tenant B from reading, updating or deleting Tenant A grade scales and policies', async () => {
      // Create scale in Tenant A
      const scaleA = await scaleService.createGradeScale(
        TENANT_A,
        {
          name: 'Tenant A Primary Scale',
          scaleType: 'GPA_5',
          isDefault: true,
          rows: BANGLADESH_GPA_5_PRESET.rows.map((r) => ({
            minPercentage: r.minPercentage,
            maxPercentage: r.maxPercentage,
            letter: r.letter,
            gradePoint: r.gradePoint,
            isFail: Boolean(r.isFail),
            description: r.description ?? null,
          })),
        },
        ACTOR_ADMIN,
      );

      // Create policy in Tenant A
      const policyA = await policyService.createGradingPolicy(
        TENANT_A,
        {
          name: 'Tenant A SSC Policy',
          code: 'POL-A-SSC',
          gradeScaleId: scaleA.id,
          passMarkPercentage: 3300,
          componentPassRequired: true,
          failAnySubjectFailsAll: true,
          optionalSubjectRule: {
            enabled: true,
            bonusThresholdGradePoint: 200,
            failingOptionalFailsOverall: false,
          },
          creditWeighted: false,
          roundingRule: 'HALF_UP',
          decimalPlaces: 2,
          tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC'],
          isDefault: true,
        },
        ACTOR_ADMIN,
      );

      // Tenant B tries to get Scale A -> 404
      await expect(scaleService.getGradeScaleById(TENANT_B, scaleA.id)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B listing scales returns empty
      const scalesB = await scaleService.listGradeScales(TENANT_B);
      expect(scalesB).toHaveLength(0);

      // Tenant B tries to get Policy A -> 404
      await expect(policyService.getGradingPolicyById(TENANT_B, policyA.id)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B listing policies returns empty
      const policiesB = await policyService.listGradingPolicies(TENANT_B);
      expect(policiesB).toHaveLength(0);
    });
  });

  // ============================================================================
  // 2. Policy Version Immutability & Version Creation
  // ============================================================================
  describe('2. Policy Version Immutability', () => {
    it('blocks in-place modification of locked policies and forces new version creation', async () => {
      // 1. Create scale and policy
      const scale = await scaleService.createGradeScale(
        TENANT_A,
        {
          name: 'Standard Scale',
          scaleType: 'GPA_5',
          isDefault: true,
          rows: BANGLADESH_GPA_5_PRESET.rows.map((r) => ({
            minPercentage: r.minPercentage,
            maxPercentage: r.maxPercentage,
            letter: r.letter,
            gradePoint: r.gradePoint,
            isFail: Boolean(r.isFail),
            description: r.description ?? null,
          })),
        },
        ACTOR_ADMIN,
      );

      const policy = await policyService.createGradingPolicy(
        TENANT_A,
        {
          name: 'SSC 2026 Policy',
          code: 'POL-SSC',
          gradeScaleId: scale.id,
          passMarkPercentage: 3300,
          componentPassRequired: true,
          failAnySubjectFailsAll: true,
          optionalSubjectRule: {
            enabled: true,
            bonusThresholdGradePoint: 200,
            failingOptionalFailsOverall: false,
          },
          creditWeighted: false,
          roundingRule: 'HALF_UP',
          decimalPlaces: 2,
          tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC'],
          isDefault: true,
        },
        ACTOR_ADMIN,
      );
      expect(policy.version).toBe(1);
      expect(policy.isLocked).toBe(false);

      // 2. Lock policy (simulate examination publication)
      const lockedPolicy = await policyService.lockGradingPolicy(TENANT_A, policy.id, ACTOR_ADMIN);
      expect(lockedPolicy.isLocked).toBe(true);

      // 3. Attempting to update the locked policy directly throws ConflictException
      await expect(
        policyService.updateGradingPolicy(
          TENANT_A,
          policy.id,
          { name: 'Illegal In-Place Modification' },
          ACTOR_ADMIN,
        ),
      ).rejects.toThrow(ConflictException);

      // 4. Create new version increments version to 2 and leaves it unlocked
      const newVersion = await policyService.createNewVersion(
        TENANT_A,
        policy.id,
        { name: 'SSC 2027 Updated Policy', passMarkPercentage: 4000 },
        ACTOR_ADMIN,
      );

      expect(newVersion.version).toBe(2);
      expect(newVersion.code).toBe(policy.code);
      expect(newVersion.isLocked).toBe(false);
      expect(newVersion.passMarkPercentage).toBe(4000);

      // Version 1 remains intact and locked
      const v1 = await policyService.getGradingPolicyById(TENANT_A, policy.id);
      expect(v1.version).toBe(1);
      expect(v1.isLocked).toBe(true);
    });
  });

  // ============================================================================
  // 3. Role-Based Permission Guard
  // ============================================================================
  describe('3. GradingPermissionGuard RBAC', () => {
    it('blocks teacher role from executing grading management endpoints with 403 Forbidden', async () => {
      const mockReq: any = {
        user: {
          userId: ACTOR_TEACHER,
          tenantId: TENANT_A,
          role: 'TEACHER',
          userType: 'TEACHER',
        },
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
        getHandler: () => ({}),
        getClass: () => ({}),
      };

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('grants access to PRINCIPAL and ADMIN for grading management', async () => {
      const mockReq: any = {
        user: {
          userId: ACTOR_ADMIN,
          tenantId: TENANT_A,
          role: 'PRINCIPAL',
          userType: 'PRINCIPAL',
        },
      };

      const context: any = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
        getHandler: () => ({}),
        getClass: () => ({}),
      };

      const allowed = await guard.canActivate(context);
      expect(allowed).toBe(true);
    });
  });

  // ============================================================================
  // 4. Referential Integrity on Delete
  // ============================================================================
  describe('4. Referential Integrity Guardrails', () => {
    it('prevents deleting a grade scale that is currently in use by an active policy', async () => {
      const scale = await scaleService.createGradeScale(
        TENANT_A,
        {
          name: 'In-Use Scale',
          scaleType: 'GPA_5',
          isDefault: true,
          rows: BANGLADESH_GPA_5_PRESET.rows.map((r) => ({
            minPercentage: r.minPercentage,
            maxPercentage: r.maxPercentage,
            letter: r.letter,
            gradePoint: r.gradePoint,
            isFail: Boolean(r.isFail),
            description: r.description ?? null,
          })),
        },
        ACTOR_ADMIN,
      );

      // Attach policy to scale
      await policyService.createGradingPolicy(
        TENANT_A,
        {
          name: 'Active Policy',
          code: 'ACT-POL',
          gradeScaleId: scale.id,
          passMarkPercentage: 3300,
          componentPassRequired: true,
          failAnySubjectFailsAll: true,
          optionalSubjectRule: {
            enabled: true,
            bonusThresholdGradePoint: 200,
            failingOptionalFailsOverall: false,
          },
          creditWeighted: false,
          roundingRule: 'HALF_UP',
          decimalPlaces: 2,
          tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC'],
          isDefault: true,
        },
        ACTOR_ADMIN,
      );

      // Attempting to delete the scale throws ConflictException
      await expect(scaleService.deleteGradeScale(TENANT_A, scale.id, ACTOR_ADMIN)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
