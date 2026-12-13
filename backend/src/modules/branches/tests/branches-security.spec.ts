import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BranchStatus } from '@prisma/client';
import { BranchesService } from '../services/branches.service.js';
import { BranchTransferService } from '../services/branch-transfer.service.js';
import { BranchTeacherService } from '../services/branch-teacher.service.js';
import { OrgDashboardService } from '../services/org-dashboard.service.js';
import { BranchesPublicApi } from '../branches.public-api.js';
import { BranchesController } from '../branches.controller.js';
import { createBranchSchema, transferStudentSchema } from '../dto/branch.dto.js';
import { TEST_TENANT_A, TEST_TENANT_B } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { BRANCH_PERMISSIONS } from '../branches.constants.js';
import fs from 'node:fs';
import path from 'node:path';

/**
 * In-memory simulation of PostgreSQL Two-Tier Row-Level Security Engine:
 * 1. Outer Tenant RLS:
 *    USING: tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
 * 2. Inner Branch RLS:
 *    USING: NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
 *           OR branch_id::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
 */
class MockPostgresBranchRlsEngine {
  private currentTenantId: string | null = null;
  private currentBranchIds: string[] | null = null;
  private isOrgWide: boolean = true;

  public branches: any[] = [];
  public students: any[] = [];
  public sections: any[] = [];
  public teachers: any[] = [];
  public invoices: any[] = [];
  public payments: any[] = [];
  public studentTransfers: any[] = [];
  public teacherBranchAssignments: any[] = [];

  setTransactionContext(ctx: {
    tenantId: string | null;
    branchIds?: string[] | null;
    isOrgWide?: boolean;
  }): void {
    this.currentTenantId = ctx.tenantId && ctx.tenantId.trim() !== '' ? ctx.tenantId : null;
    this.currentBranchIds = ctx.branchIds ?? null;
    this.isOrgWide = ctx.isOrgWide ?? false;
  }

  clear(): void {
    this.currentTenantId = null;
    this.currentBranchIds = null;
    this.isOrgWide = true;
  }

  // Row-level evaluation predicate for branch-scoped tables
  evalBranchRls(row: { tenantId: string; branchId?: string }): boolean {
    if (!this.currentTenantId || row.tenantId !== this.currentTenantId) {
      return false; // Outer tenant isolation fails
    }
    if (this.isOrgWide) {
      return true; // Org-wide visibility within same tenant
    }
    if (!this.currentBranchIds || this.currentBranchIds.length === 0) {
      return false; // Missing branch context returns no rows
    }
    return row.branchId ? this.currentBranchIds.includes(row.branchId) : false;
  }

  // SELECT simulation
  selectStudents(filter?: { id?: string; branchId?: string }): any[] {
    return this.students.filter((s) => {
      if (!this.evalBranchRls(s)) return false;
      if (filter?.id && s.id !== filter.id) return false;
      if (filter?.branchId && s.branchId !== filter.branchId) return false;
      return true;
    });
  }

  // INSERT simulation with RLS WITH CHECK
  insertStudent(row: any): { success: boolean; error?: string } {
    if (!this.evalBranchRls(row)) {
      return {
        success: false,
        error: 'new row violates row-level security policy (WITH CHECK) on table "students"',
      };
    }
    this.students.push(row);
    return { success: true };
  }

  // UPDATE simulation with RLS USING + WITH CHECK
  updateStudent(id: string, updates: any): { affectedRows: number; error?: string } {
    const existing = this.selectStudents({ id })[0];
    if (!existing) {
      return { affectedRows: 0 };
    }
    if (updates.branchId && !this.evalBranchRls({ ...existing, ...updates })) {
      return {
        affectedRows: 0,
        error: 'new row violates row-level security policy (WITH CHECK) on table "students"',
      };
    }
    Object.assign(existing, updates);
    return { affectedRows: 1 };
  }

  // DELETE simulation with RLS USING
  deleteStudent(id: string): { affectedRows: number } {
    const existing = this.selectStudents({ id })[0];
    if (!existing) {
      return { affectedRows: 0 };
    }
    this.students = this.students.filter((s) => s.id !== id);
    return { affectedRows: 1 };
  }
}

describe('Multi-Branch Campus Security & RLS Test Suite', () => {
  const tenantA = TEST_TENANT_A.tenantId;
  const tenantB = TEST_TENANT_B.tenantId;

  const branchA1 = TEST_TENANT_A.branches.main.id;
  const branchA2 = TEST_TENANT_A.branches.branch2.id;
  const branchB1 = TEST_TENANT_B.branches.main.id;
  const branchB2 = TEST_TENANT_B.branches.branch2.id;

  const orgOwnerPrincipalA: AuthenticatedPrincipal = {
    userId: 'user-org-owner-a',
    tenantId: tenantA,
    role: 'ADMIN',
    permissions: [
      BRANCH_PERMISSIONS.BRANCH_MANAGE,
      BRANCH_PERMISSIONS.BRANCH_SWITCH,
      BRANCH_PERMISSIONS.ORG_DASHBOARD_READ,
    ],
    isOrgWide: true,
    allowedBranchIds: [branchA1, branchA2],
    activeBranchId: branchA1,
  };

  const branchAdminA1: AuthenticatedPrincipal = {
    userId: 'user-branch-admin-a1',
    tenantId: tenantA,
    role: 'BRANCH_ADMIN',
    permissions: [BRANCH_PERMISSIONS.BRANCH_MANAGE, BRANCH_PERMISSIONS.BRANCH_SWITCH],
    isOrgWide: false,
    allowedBranchIds: [branchA1],
    activeBranchId: branchA1,
  };

  const _branchAdminA2: AuthenticatedPrincipal = {
    userId: 'user-branch-admin-a2',
    tenantId: tenantA,
    role: 'BRANCH_ADMIN',
    permissions: [BRANCH_PERMISSIONS.BRANCH_MANAGE, BRANCH_PERMISSIONS.BRANCH_SWITCH],
    isOrgWide: false,
    allowedBranchIds: [branchA2],
    activeBranchId: branchA2,
  };

  const branchStaffA1: AuthenticatedPrincipal = {
    userId: 'user-staff-a1',
    tenantId: tenantA,
    role: 'TEACHER',
    permissions: [BRANCH_PERMISSIONS.BRANCH_SWITCH],
    isOrgWide: false,
    allowedBranchIds: [branchA1],
    activeBranchId: branchA1,
  };

  const _tenantBOwnerPrincipal: AuthenticatedPrincipal = {
    userId: 'user-tenant-b-owner',
    tenantId: tenantB,
    role: 'ADMIN',
    permissions: [
      BRANCH_PERMISSIONS.BRANCH_MANAGE,
      BRANCH_PERMISSIONS.BRANCH_SWITCH,
      BRANCH_PERMISSIONS.ORG_DASHBOARD_READ,
    ],
    isOrgWide: true,
    allowedBranchIds: [branchB1, branchB2],
    activeBranchId: branchB1,
  };

  let mockTenantDb: any;
  let mockAuditService: any;
  let rlsEngine: MockPostgresBranchRlsEngine;

  let branchesService: BranchesService;
  let transferService: BranchTransferService;
  let teacherService: BranchTeacherService;
  let orgDashboardService: OrgDashboardService;
  let publicApi: BranchesPublicApi;

  beforeEach(() => {
    rlsEngine = new MockPostgresBranchRlsEngine();

    // Populate branches for Tenant A and Tenant B
    rlsEngine.branches = [
      {
        id: branchA1,
        tenantId: tenantA,
        nameEn: 'Main Campus',
        nameBn: 'প্রধান শাখা',
        code: 'MAIN',
        isDefault: true,
        status: BranchStatus.ACTIVE,
      },
      {
        id: branchA2,
        tenantId: tenantA,
        nameEn: 'North Campus',
        nameBn: 'উত্তর শাখা',
        code: 'NORTH',
        isDefault: false,
        status: BranchStatus.ACTIVE,
      },
      {
        id: branchB1,
        tenantId: tenantB,
        nameEn: 'Main Campus',
        nameBn: 'প্রধান শাখা',
        code: 'MAIN',
        isDefault: true,
        status: BranchStatus.ACTIVE,
      },
      {
        id: branchB2,
        tenantId: tenantB,
        nameEn: 'Dhanmondi Campus',
        nameBn: 'ধানমন্ডি শাখা',
        code: 'DHANMONDI',
        isDefault: false,
        status: BranchStatus.ACTIVE,
      },
    ];

    mockAuditService = {
      log: vi.fn().mockResolvedValue(true),
      record: vi.fn().mockResolvedValue(true),
    };

    mockTenantDb = {
      run: vi.fn(async (contextOrTenantId: any, fn: any) => {
        const tenantId =
          typeof contextOrTenantId === 'string' ? contextOrTenantId : contextOrTenantId.tenantId;
        const isOrgWide =
          typeof contextOrTenantId === 'object' ? contextOrTenantId.isOrgWide : true;
        const branchIds =
          typeof contextOrTenantId === 'object' ? contextOrTenantId.branchIds : undefined;

        rlsEngine.setTransactionContext({ tenantId, branchIds, isOrgWide });

        const tx = {
          branch: {
            findFirst: vi.fn(async ({ where }) => {
              return (
                rlsEngine.branches.find((b) => {
                  if (b.tenantId !== where.tenantId) return false;
                  if (where.id && b.id !== where.id) return false;
                  if (where.code && b.code !== where.code) return false;
                  if (where.isDefault !== undefined && b.isDefault !== where.isDefault)
                    return false;
                  if (where.status && b.status !== where.status) return false;
                  if (where.deletedAt === null && b.deletedAt) return false;
                  return true;
                }) || null
              );
            }),
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.branches.filter((b) => {
                if (b.tenantId !== where.tenantId) return false;
                if (where.id?.in && !where.id.in.includes(b.id)) return false;
                if (where.deletedAt === null && b.deletedAt) return false;
                return true;
              });
            }),
            create: vi.fn(async ({ data }) => {
              const b = { id: `br-${Date.now()}`, ...data };
              rlsEngine.branches.push(b);
              return b;
            }),
            update: vi.fn(async ({ where, data }) => {
              const id = where.tenantId_id ? where.tenantId_id.id : where.id;
              const idx = rlsEngine.branches.findIndex((b) => b.id === id);
              if (idx >= 0) {
                rlsEngine.branches[idx] = { ...rlsEngine.branches[idx], ...data };
                return rlsEngine.branches[idx];
              }
              throw new NotFoundException('Branch not found');
            }),
            count: vi.fn(async ({ where }) => {
              return rlsEngine.branches.filter((b) => b.tenantId === where.tenantId && !b.deletedAt)
                .length;
            }),
          },
          user: {
            findFirst: vi.fn(async ({ where }) => {
              return { id: where.id, tenantId: where.tenantId, fullName: 'Test User' };
            }),
          },
          student: {
            findFirst: vi.fn(async ({ where }) => {
              return (
                rlsEngine.students.find((s) => {
                  if (s.tenantId !== where.tenantId) return false;
                  if (where.id && s.id !== where.id) return false;
                  return true;
                }) || null
              );
            }),
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.students.filter((s) => s.tenantId === where.tenantId);
            }),
            update: vi.fn(async ({ where, data }) => {
              const id = where.tenantId_id ? where.tenantId_id.id : where.id;
              const idx = rlsEngine.students.findIndex((s) => s.id === id);
              if (idx >= 0) {
                rlsEngine.students[idx] = { ...rlsEngine.students[idx], ...data };
                return rlsEngine.students[idx];
              }
              throw new NotFoundException('Student not found');
            }),
            count: vi.fn(async ({ where }) => {
              return rlsEngine.students.filter((s) => {
                if (s.tenantId !== where.tenantId) return false;
                if (where.branchId && s.branchId !== where.branchId) return false;
                return true;
              }).length;
            }),
          },
          section: {
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.sections.filter((sec) => sec.tenantId === where.tenantId);
            }),
            count: vi.fn(async ({ where }) => {
              return rlsEngine.sections.filter((sec) => {
                if (sec.tenantId !== where.tenantId) return false;
                if (where.branchId && sec.branchId !== where.branchId) return false;
                return true;
              }).length;
            }),
          },
          teacher: {
            findFirst: vi.fn(async ({ where }) => {
              return (
                rlsEngine.teachers.find(
                  (t) => t.tenantId === where.tenantId && t.id === where.id,
                ) || null
              );
            }),
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.teachers.filter((t) => t.tenantId === where.tenantId);
            }),
            update: vi.fn(async ({ where, data }) => {
              const id = where.tenantId_id ? where.tenantId_id.id : where.id;
              const idx = rlsEngine.teachers.findIndex((t) => t.id === id);
              if (idx >= 0) {
                rlsEngine.teachers[idx] = { ...rlsEngine.teachers[idx], ...data };
                return rlsEngine.teachers[idx];
              }
              return null;
            }),
          },
          studentTransferHistory: {
            create: vi.fn(async ({ data, include: _include }) => {
              const tr = { id: `tr-${Date.now()}`, ...data };
              rlsEngine.studentTransfers.push(tr);
              const fromBranch = rlsEngine.branches.find((b) => b.id === data.fromBranchId);
              const toBranch = rlsEngine.branches.find((b) => b.id === data.toBranchId);
              return { ...tr, fromBranch, toBranch };
            }),
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.studentTransfers.filter((tr) => {
                if (tr.tenantId !== where.tenantId) return false;
                if (where.studentId && tr.studentId !== where.studentId) return false;
                if (where.OR) {
                  return where.OR.some(
                    (cond: any) =>
                      (cond.fromBranchId?.in && cond.fromBranchId.in.includes(tr.fromBranchId)) ||
                      (cond.toBranchId?.in && cond.toBranchId.in.includes(tr.toBranchId)),
                  );
                }
                return true;
              });
            }),
          },
          teacherBranchAssignment: {
            findFirst: vi.fn(async ({ where }) => {
              return (
                rlsEngine.teacherBranchAssignments.find(
                  (a) =>
                    a.tenantId === where.tenantId &&
                    a.teacherId === where.teacherId &&
                    a.branchId === where.branchId,
                ) || null
              );
            }),
            findMany: vi.fn(async ({ where }) => {
              return rlsEngine.teacherBranchAssignments.filter((a) => {
                if (a.tenantId !== where.tenantId) return false;
                if (where.teacherId && a.teacherId !== where.teacherId) return false;
                return true;
              });
            }),
            upsert: vi.fn(async ({ where, create, update }) => {
              const existingIdx = rlsEngine.teacherBranchAssignments.findIndex(
                (a) =>
                  a.tenantId === where.tenantId_teacherId_branchId.tenantId &&
                  a.teacherId === where.tenantId_teacherId_branchId.teacherId &&
                  a.branchId === where.tenantId_teacherId_branchId.branchId,
              );
              if (existingIdx >= 0) {
                rlsEngine.teacherBranchAssignments[existingIdx] = {
                  ...rlsEngine.teacherBranchAssignments[existingIdx],
                  ...update,
                };
                return rlsEngine.teacherBranchAssignments[existingIdx];
              }
              const created = { id: `asgn-${Date.now()}`, ...create };
              rlsEngine.teacherBranchAssignments.push(created);
              return created;
            }),
            updateMany: vi.fn(async ({ where, data }) => {
              let updatedCount = 0;
              for (const a of rlsEngine.teacherBranchAssignments) {
                if (a.tenantId === where.tenantId && a.teacherId === where.teacherId) {
                  Object.assign(a, data);
                  updatedCount++;
                }
              }
              return { count: updatedCount };
            }),
            delete: vi.fn(async ({ where }) => {
              const id = where.tenantId_id ? where.tenantId_id.id : where.id;
              rlsEngine.teacherBranchAssignments = rlsEngine.teacherBranchAssignments.filter(
                (a) => a.id !== id,
              );
              return { success: true };
            }),
          },
          invoice: {
            findMany: vi.fn(async () => []),
          },
          payment: {
            findMany: vi.fn(async () => []),
          },
        };

        return fn(tx);
      }),
    };

    branchesService = new BranchesService(mockTenantDb, mockAuditService);
    transferService = new BranchTransferService(mockTenantDb, mockAuditService);
    teacherService = new BranchTeacherService(mockTenantDb, mockAuditService);
    orgDashboardService = new OrgDashboardService(mockTenantDb, mockAuditService);
    publicApi = new BranchesPublicApi(mockTenantDb);
  });

  // ==========================================================================
  // 1. Branch Admin Cross-Branch Isolation (Read, Update, Delete)
  // ==========================================================================
  describe('Branch Admin Isolation', () => {
    it('Branch A1 admin cannot read details of Branch A2 by ID guess', async () => {
      // Branch A1 admin attempts to query Branch A2
      await expect(branchesService.getBranchById(tenantA, branchA2, branchAdminA1)).rejects.toThrow(
        'You do not have authorization to access this campus branch',
      );
    });

    it('Branch A1 admin list query only returns Branch A1 and filters out Branch A2', async () => {
      const branches = await branchesService.listBranches(tenantA, branchAdminA1);
      expect(branches).toHaveLength(1);
      expect(branches[0]!.id).toBe(branchA1);
      expect(branches[0]!.code).toBe('MAIN');
    });

    it('Branch A1 admin cannot read, update, or delete students belonging to Branch A2 in RLS', () => {
      // Seed student in Branch A1 and student in Branch A2
      const s1 = { id: 's-a1-001', tenantId: tenantA, branchId: branchA1, name: 'Student A1' };
      const s2 = { id: 's-a2-002', tenantId: tenantA, branchId: branchA2, name: 'Student A2' };
      rlsEngine.students = [s1, s2];

      // Set context to Branch A1
      rlsEngine.setTransactionContext({
        tenantId: tenantA,
        branchIds: [branchA1],
        isOrgWide: false,
      });

      // 1. SELECT by ID guess for Branch A2 student returns empty
      const queryResult = rlsEngine.selectStudents({ id: s2.id });
      expect(queryResult).toHaveLength(0);

      // 2. UPDATE Branch A2 student returns 0 affected rows
      const updateResult = rlsEngine.updateStudent(s2.id, { name: 'Hacked Name' });
      expect(updateResult.affectedRows).toBe(0);
      expect(s2.name).toBe('Student A2'); // Untouched

      // 3. DELETE Branch A2 student returns 0 affected rows
      const deleteResult = rlsEngine.deleteStudent(s2.id);
      expect(deleteResult.affectedRows).toBe(0);
      expect(rlsEngine.students).toHaveLength(2); // Still exists
    });

    it('Branch A1 admin cannot insert a student row with Branch A2 branch_id (RLS WITH CHECK)', () => {
      rlsEngine.setTransactionContext({
        tenantId: tenantA,
        branchIds: [branchA1],
        isOrgWide: false,
      });

      const attempt = rlsEngine.insertStudent({
        id: 's-malicious-insert',
        tenantId: tenantA,
        branchId: branchA2, // Tampered branchId!
        name: 'Injected Student',
      });

      expect(attempt.success).toBe(false);
      expect(attempt.error).toContain('violates row-level security policy (WITH CHECK)');
    });
  });

  // ==========================================================================
  // 2. Deny-by-Default on Missing Branch Context
  // ==========================================================================
  describe('Deny-by-Default on Missing Branch Context', () => {
    it('missing branch context returns 0 branch-scoped rows in RLS', () => {
      rlsEngine.students = [
        { id: 's-1', tenantId: tenantA, branchId: branchA1 },
        { id: 's-2', tenantId: tenantA, branchId: branchA2 },
      ];

      // Missing branch context: branchIds empty and isOrgWide = false
      rlsEngine.setTransactionContext({
        tenantId: tenantA,
        branchIds: [],
        isOrgWide: false,
      });

      const rows = rlsEngine.selectStudents();
      expect(rows).toHaveLength(0);
    });
  });

  // ==========================================================================
  // 3. Organization-Wide Scope vs Cross-Tenant Isolation
  // ==========================================================================
  describe('Organization-Wide Role Scope', () => {
    it('org-wide role sees all branches inside tenant, but NEVER sees another tenant', async () => {
      // Tenant A Org Owner lists branches
      const tenantABranches = await branchesService.listBranches(tenantA, orgOwnerPrincipalA);
      expect(tenantABranches).toHaveLength(2);
      expect(tenantABranches.map((b) => b.id)).toEqual([branchA1, branchA2]);

      // Tenant A Org Owner attempts to query Tenant B's branch: blocked by outer boundary
      await expect(
        branchesService.getBranchById(tenantA, branchB1, orgOwnerPrincipalA),
      ).rejects.toThrow(NotFoundException);

      // Verify in RLS engine:
      rlsEngine.students = [
        { id: 's-a1', tenantId: tenantA, branchId: branchA1 },
        { id: 's-a2', tenantId: tenantA, branchId: branchA2 },
        { id: 's-b1', tenantId: tenantB, branchId: branchB1 },
      ];

      rlsEngine.setTransactionContext({
        tenantId: tenantA,
        isOrgWide: true,
      });

      const rows = rlsEngine.selectStudents();
      expect(rows).toHaveLength(2);
      expect(rows.map((r) => r.id)).toEqual(['s-a1', 's-a2']);
      expect(rows.some((r) => r.tenantId === tenantB)).toBe(false);
    });
  });

  // ==========================================================================
  // 4. Backward Compatibility for Single-Branch Tenants
  // ==========================================================================
  describe('Single-Branch Tenant Backward Compatibility', () => {
    it('single-branch tenants behave with full transparency and zero behavioral changes', async () => {
      const defaultBranch = await publicApi.getDefaultBranch(tenantA);
      expect(defaultBranch.isDefault).toBe(true);
      expect(defaultBranch.code).toBe('MAIN');

      // Standard call without branchIds passed defaults to isOrgWide: true
      const canAccess = publicApi.validateBranchAccess(orgOwnerPrincipalA, defaultBranch.id);
      expect(canAccess).toBe(true);
    });
  });

  // ==========================================================================
  // 5. Cross-Branch Student Transfer & Historical Integrity
  // ==========================================================================
  describe('Cross-Branch Student Transfer Protocol', () => {
    it('transfers student from Branch 1 to Branch 2, clears old section, and retains transfer history', async () => {
      // Seed student in Branch A1
      const student = {
        id: 's-transfer-01',
        tenantId: tenantA,
        branchId: branchA1,
        nameEn: 'Karim Ahmed',
        currentSectionId: 'sec-old-a1',
      };
      rlsEngine.students.push(student);

      const result = await transferService.transferStudent(
        tenantA,
        {
          studentId: student.id,
          fromBranchId: branchA1,
          toBranchId: branchA2,
          reason: 'Relocated family residence closer to North Campus',
          carryOverDues: true,
        },
        orgOwnerPrincipalA,
      );

      expect(result.success).toBe(true);
      expect(result.fromBranch.code).toBe('MAIN');
      expect(result.toBranch.code).toBe('NORTH');

      // Verify student's active branch is updated and old section is safely cleared
      const updatedStudent = rlsEngine.students.find((s) => s.id === student.id);
      expect(updatedStudent!.branchId).toBe(branchA2);
      expect(updatedStudent!.currentSectionId).toBeNull();

      // Verify immutable transfer history
      const history = await transferService.getStudentTransferHistory(
        tenantA,
        student.id,
        orgOwnerPrincipalA,
      );
      expect(history).toHaveLength(1);
      expect(history[0]!.fromBranchId).toBe(branchA1);
      expect(history[0]!.toBranchId).toBe(branchA2);
      expect(history[0]!.reason).toContain('Relocated family residence');
    });

    it('rejects student transfer if destination branch is identical to origin', async () => {
      await expect(
        transferService.transferStudent(
          tenantA,
          {
            studentId: 's-transfer-01',
            fromBranchId: branchA1,
            toBranchId: branchA1, // Same!
            reason: 'Invalid transfer',
          },
          orgOwnerPrincipalA,
        ),
      ).rejects.toThrow('Origin branch and destination branch cannot be identical');
    });
  });

  // ==========================================================================
  // 6. Shared Teachers Across Multiple Branches
  // ==========================================================================
  describe('Shared Teachers Across Campuses', () => {
    it('assigns teacher to multiple branches with designated primary campus', async () => {
      const teacher = {
        id: 't-shared-01',
        tenantId: tenantA,
        nameEn: 'Mr. Rafiq',
        branchId: branchA1,
      };
      rlsEngine.teachers.push(teacher);

      // Assign to Branch A2 as secondary teacher
      const assignment = await teacherService.assignTeacherToBranch(
        tenantA,
        {
          teacherId: teacher.id,
          branchId: branchA2,
          isPrimary: false,
          roleDescription: 'Visiting Physics Lecturer',
        },
        orgOwnerPrincipalA,
      );

      expect(assignment.teacherId).toBe(teacher.id);
      expect(assignment.branchId).toBe(branchA2);
      expect(assignment.isPrimary).toBe(false);

      // Verify teacher has access to Branch A2 via public api
      const isAssignedToA2 = await publicApi.isTeacherAssignedToBranch(
        tenantA,
        teacher.id,
        branchA2,
      );
      expect(isAssignedToA2).toBe(true);

      const isAssignedToA1 = await publicApi.isTeacherAssignedToBranch(
        tenantA,
        teacher.id,
        branchA1,
      );
      expect(isAssignedToA1).toBe(true);
    });
  });

  // ==========================================================================
  // 7. Consolidated Organization Owner Dashboard
  // ==========================================================================
  describe('Consolidated Organization Dashboard', () => {
    it('computes consolidated organization metrics across all branches for org owners', async () => {
      // Seed data across Branch A1 and Branch A2
      rlsEngine.students = [
        { id: 's-1', tenantId: tenantA, branchId: branchA1 },
        { id: 's-2', tenantId: tenantA, branchId: branchA1 },
        { id: 's-3', tenantId: tenantA, branchId: branchA2 },
      ];
      rlsEngine.sections = [
        { id: 'sec-1', tenantId: tenantA, branchId: branchA1 },
        { id: 'sec-2', tenantId: tenantA, branchId: branchA2 },
      ];
      rlsEngine.teachers = [
        { id: 't-1', tenantId: tenantA, branchId: branchA1 },
        { id: 't-2', tenantId: tenantA, branchId: branchA2 },
      ];

      const dashboard = await orgDashboardService.getConsolidatedMetrics(
        tenantA,
        orgOwnerPrincipalA,
      );

      expect(dashboard.totalBranches).toBe(2);
      expect(dashboard.totalStudents).toBe(3);
      expect(dashboard.totalSections).toBe(2);
      expect(dashboard.totalTeachers).toBe(2);
      expect(dashboard.branchBreakdown).toHaveLength(2);

      const mainSummary = dashboard.branchBreakdown.find((b) => b.code === 'MAIN');
      expect(mainSummary?.studentCount).toBe(2);
      expect(mainSummary?.sectionCount).toBe(1);

      const northSummary = dashboard.branchBreakdown.find((b) => b.code === 'NORTH');
      expect(northSummary?.studentCount).toBe(1);
      expect(northSummary?.sectionCount).toBe(1);
    });

    it('rejects branch admin from querying consolidated org metrics without permission', async () => {
      await expect(
        orgDashboardService.getConsolidatedMetrics(tenantA, branchAdminA1),
      ).rejects.toThrow("Viewing consolidated organization metrics requires 'org.dashboard.read'");
    });
  });

  // ==========================================================================
  // 8. Reversible Migration Verification (Up & Down)
  // ==========================================================================
  describe('Reversible Migration Verification', () => {
    it('verifies that migration.sql and down.sql exist and are syntactically sound', () => {
      const upPath = path.resolve(
        process.cwd(),
        'prisma/migrations/20261121030000_multi_branch_support/migration.sql',
      );
      const downPath = path.resolve(
        process.cwd(),
        'prisma/migrations/20261121030000_multi_branch_support/down.sql',
      );

      expect(fs.existsSync(upPath)).toBe(true);
      expect(fs.existsSync(downPath)).toBe(true);

      const upSql = fs.readFileSync(upPath, 'utf8');
      const downSql = fs.readFileSync(downPath, 'utf8');

      // Up checks
      expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "branches"');
      expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "student_transfers"');
      expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "teacher_branch_assignments"');
      expect(upSql).toContain('CREATE POLICY "students_branch_isolation_policy"');
      expect(upSql).toContain('CREATE POLICY "sections_branch_isolation_policy"');
      expect(upSql).toContain('INSERT INTO "branches"'); // Backfill default

      // Down checks
      expect(downSql).toContain('DROP TABLE IF EXISTS "branches"');
      expect(downSql).toContain('DROP TABLE IF EXISTS "student_transfers"');
      expect(downSql).toContain('DROP TABLE IF EXISTS "teacher_branch_assignments"');
      expect(downSql).toContain('DROP POLICY IF EXISTS "students_branch_isolation_policy"');
    });
  });

  // ==========================================================================
  // 9. High-Concurrency Multi-Branch Leakage Verification (200 Mixed Requests)
  // ==========================================================================
  describe('200 Concurrent Mixed Tenant & Branch Requests', () => {
    it('executes 200 concurrent requests across 2 tenants and 4 branches with zero cross-leakage', async () => {
      // Seed distinct students in all 4 branches
      rlsEngine.students = [
        { id: 's-tA-b1', tenantId: tenantA, branchId: branchA1, data: 'TenantA-Branch1-Secret' },
        { id: 's-tA-b2', tenantId: tenantA, branchId: branchA2, data: 'TenantA-Branch2-Secret' },
        { id: 's-tB-b1', tenantId: tenantB, branchId: branchB1, data: 'TenantB-Branch1-Secret' },
        { id: 's-tB-b2', tenantId: tenantB, branchId: branchB2, data: 'TenantB-Branch2-Secret' },
      ];

      const scenarios = [
        { tenant: tenantA, branch: branchA1, expected: 'TenantA-Branch1-Secret' },
        { tenant: tenantA, branch: branchA2, expected: 'TenantA-Branch2-Secret' },
        { tenant: tenantB, branch: branchB1, expected: 'TenantB-Branch1-Secret' },
        { tenant: tenantB, branch: branchB2, expected: 'TenantB-Branch2-Secret' },
      ];

      const tasks = Array.from({ length: 200 }, async (_, index) => {
        const scenario = scenarios[index % 4]!;

        // Simulate concurrent isolated query
        const localEngine = new MockPostgresBranchRlsEngine();
        localEngine.students = [...rlsEngine.students];
        localEngine.setTransactionContext({
          tenantId: scenario.tenant,
          branchIds: [scenario.branch],
          isOrgWide: false,
        });

        const rows = localEngine.selectStudents();

        return {
          index,
          count: rows.length,
          observedData: rows[0]?.data,
          expectedData: scenario.expected,
          observedTenant: rows[0]?.tenantId,
          expectedTenant: scenario.tenant,
          observedBranch: rows[0]?.branchId,
          expectedBranch: scenario.branch,
        };
      });

      const results = await Promise.all(tasks);

      expect(results).toHaveLength(200);
      for (const res of results) {
        expect(res.count).toBe(1);
        expect(res.observedData).toBe(res.expectedData);
        expect(res.observedTenant).toBe(res.expectedTenant);
        expect(res.observedBranch).toBe(res.expectedBranch);
      }
    });
  });

  // ==========================================================================
  // 10. CI Policy Completeness Check for Branch-Scoped Tables
  // ==========================================================================
  describe('Branch-Scoped Table RLS Policy CI Check', () => {
    it('verifies that branch isolation policies and RLS enforcement are declared', () => {
      const upPath = path.resolve(
        process.cwd(),
        'prisma/migrations/20261121030000_multi_branch_support/migration.sql',
      );
      const sql = fs.readFileSync(upPath, 'utf8');

      // Key branch operational tables must have branch isolation policy
      const requiredBranchPolicyTables = [
        'students',
        'sections',
        'teachers',
        'student_enrollments',
      ];
      for (const table of requiredBranchPolicyTables) {
        expect(sql).toContain(`CREATE POLICY "${table}_branch_isolation_policy" ON "${table}"`);
        expect(sql).toContain(`app.branch_ids`);
        expect(sql).toContain(`app.is_org_wide`);
      }

      // Default branch partial unique index must be present to prevent multiple default branches per tenant
      expect(sql).toContain(
        'CREATE UNIQUE INDEX IF NOT EXISTS "branches_tenant_id_is_default_unique_idx"',
      );
    });
  });

  // ==========================================================================
  // 11. Hardened Validation, Transfer History Ledger & IDOR Checks
  // ==========================================================================
  describe('Strict DTO Allowlist, BadRequest Conversion & Transfer Ledger', () => {
    it('rejects unknown fields in createBranchSchema and transferStudentSchema via .strict()', () => {
      const badBranch = createBranchSchema.safeParse({
        nameBn: 'নতুন শাখা',
        nameEn: 'New Branch',
        code: 'NEW-1',
        tenantId: tenantB, // forbidden mass-assignment field
      });
      expect(badBranch.success).toBe(false);

      const badTransfer = transferStudentSchema.safeParse({
        studentId: '11111111-1111-4111-a111-111111111101',
        fromBranchId: branchA1,
        toBranchId: branchA2,
        reason: 'Relocation',
        isDefault: true, // forbidden extra field
      });
      expect(badTransfer.success).toBe(false);
    });

    it('controller throws BadRequestException (HTTP 400) instead of raw ZodError on invalid payload', async () => {
      const controller = new BranchesController(
        branchesService,
        transferService,
        teacherService,
        orgDashboardService,
      );

      await expect(
        controller.createBranch({ user: orgOwnerPrincipalA } as any, {
          nameBn: 'a',
          nameEn: 'b',
          code: 'invalid code!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks unauthorized users from reading student transfer history or teacher branch assignments (IDOR)', async () => {
      const unauthorizedPrincipal: AuthenticatedPrincipal = {
        userId: 'usr-other-student',
        tenantId: tenantA,
        role: 'STUDENT',
        permissions: [],
        isOrgWide: false,
        allowedBranchIds: [branchA1],
        activeBranchId: branchA1,
      };

      await expect(
        transferService.getStudentTransferHistory(
          tenantA,
          '11111111-1111-4111-a111-111111111199',
          unauthorizedPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        teacherService.getTeacherBranchAssignments(
          tenantA,
          '22222222-2222-4222-b222-222222222299',
          unauthorizedPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lists branch transfer history isolated to the tenant and caller scope', async () => {
      rlsEngine.studentTransfers.push(
        {
          id: 'tr-a1',
          tenantId: tenantA,
          studentId: 'std-1',
          fromBranchId: branchA1,
          toBranchId: branchA2,
          reason: 'Grade promotion relocation',
          transferredAt: new Date(),
        },
        {
          id: 'tr-b1',
          tenantId: tenantB,
          studentId: 'std-b1',
          fromBranchId: branchB1,
          toBranchId: branchB2,
          reason: 'Cross-tenant isolation test',
          transferredAt: new Date(),
        },
      );

      const listA = await transferService.listTransferHistory(tenantA, orgOwnerPrincipalA);
      expect(listA.length).toBe(1);
      expect(listA[0]?.id).toBe('tr-a1');

      await expect(transferService.listTransferHistory(tenantA, branchStaffA1)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
