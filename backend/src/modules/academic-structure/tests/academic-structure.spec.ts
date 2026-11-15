import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { ACADEMIC_AUDIT_ACTIONS } from '../academic.constants.js';
import { AcademicPermissionGuard } from '../guards/academic-permission.guard.js';
import { AcademicStructureService } from '../services/academic-structure.service.js';
import { AcademicTemplateService } from '../services/template.service.js';

describe('Academic Structure Module (backend/src/modules/academic-structure)', () => {
  let academicService: AcademicStructureService;
  let templateService: AcademicTemplateService;
  let guard: AcademicPermissionGuard;
  let mockAuditService: AuditService;

  // In-memory data store to simulate multi-tenant DB with RLS and composite keys
  const db = {
    academicYears: [] as any[],
    terms: [] as any[],
    levels: [] as any[],
    shifts: [] as any[],
    departments: [] as any[],
    subjectGroups: [] as any[],
    subjects: [] as any[],
    sections: [] as any[],
    levelSubjects: [] as any[],
    sectionSubjectTeachers: [] as any[],
    userRoles: [] as any[],
    auditLogs: [] as any[],
  };

  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const TENANT_B = '22222222-2222-4222-8222-222222222222';
  const ACTOR_ADMIN = 'admin-user-uuid';
  const ACTOR_TEACHER = 'teacher-user-uuid';

  const createMockTx = (activeTenantId: string) => {
    return {
      academicYear: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.academicYears.find((y) => {
              if (y.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && y.deletedAt !== null) return false;
              if (where.id && y.id !== where.id) return false;
              if (where.name && y.name !== where.name) return false;
              if (where.status && y.status !== where.status) return false;
              if (where.NOT?.id && y.id === where.NOT.id) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.academicYears.filter((y) => {
            if (y.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && y.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `year-${db.academicYears.length + 1}`, deletedAt: null };
          db.academicYears.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.academicYears.findIndex(
            (y) => y.id === where.tenantId_id.id && y.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.academicYears[idx] = { ...db.academicYears[idx], ...data };
          return db.academicYears[idx];
        }),
      },
      term: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.terms.find((t) => {
              if (t.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && t.deletedAt !== null) return false;
              if (where.academicYearId && t.academicYearId !== where.academicYearId) return false;
              if (where.name && t.name !== where.name) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.terms.filter((t) => {
            if (t.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && t.deletedAt !== null) return false;
            if (where.academicYearId && t.academicYearId !== where.academicYearId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `term-${db.terms.length + 1}`, deletedAt: null };
          db.terms.push(item);
          return item;
        }),
      },
      level: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.levels.find((l) => {
              if (l.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && l.deletedAt !== null) return false;
              if (where.id && l.id !== where.id) return false;
              if (where.code && l.code !== where.code) return false;
              if (where.NOT?.id && l.id === where.NOT.id) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.levels.filter((l) => {
            if (l.tenantId !== activeTenantId) return false;
            if (where?.deletedAt === null && l.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `level-${db.levels.length + 1}`, deletedAt: null };
          db.levels.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.levels.findIndex(
            (l) => l.id === where.tenantId_id.id && l.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.levels[idx] = { ...db.levels[idx], ...data };
          return db.levels[idx];
        }),
      },
      shift: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.shifts.find((s) => {
              if (s.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && s.deletedAt !== null) return false;
              if (where.id && s.id !== where.id) return false;
              if (where.name && s.name !== where.name) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.shifts.filter((s) => {
            if (s.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && s.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `shift-${db.shifts.length + 1}`, deletedAt: null };
          db.shifts.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.shifts.findIndex(
            (s) => s.id === where.tenantId_id.id && s.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.shifts[idx] = { ...db.shifts[idx], ...data };
          return db.shifts[idx];
        }),
      },
      department: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.departments.find((d) => {
              if (d.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && d.deletedAt !== null) return false;
              if (where.id && d.id !== where.id) return false;
              if (where.code && d.code !== where.code) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.departments.filter((d) => {
            if (d.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && d.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `dept-${db.departments.length + 1}`, deletedAt: null };
          db.departments.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.departments.findIndex(
            (d) => d.id === where.tenantId_id.id && d.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.departments[idx] = { ...db.departments[idx], ...data };
          return db.departments[idx];
        }),
      },
      subjectGroup: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.subjectGroups.find((g) => {
              if (g.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && g.deletedAt !== null) return false;
              if (where.id && g.id !== where.id) return false;
              if (where.code && g.code !== where.code) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.subjectGroups.filter((g) => {
            if (g.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && g.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `grp-${db.subjectGroups.length + 1}`, deletedAt: null };
          db.subjectGroups.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.subjectGroups.findIndex(
            (g) => g.id === where.tenantId_id.id && g.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.subjectGroups[idx] = { ...db.subjectGroups[idx], ...data };
          return db.subjectGroups[idx];
        }),
      },
      subject: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.subjects.find((s) => {
              if (s.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && s.deletedAt !== null) return false;
              if (where.id && s.id !== where.id) return false;
              if (where.code && s.code !== where.code) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.subjects.filter((s) => {
            if (s.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && s.deletedAt !== null) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `sub-${db.subjects.length + 1}`, deletedAt: null };
          db.subjects.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.subjects.findIndex(
            (s) => s.id === where.tenantId_id.id && s.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.subjects[idx] = { ...db.subjects[idx], ...data };
          return db.subjects[idx];
        }),
      },
      section: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.sections.find((sec) => {
              if (sec.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && sec.deletedAt !== null) return false;
              if (where.id && sec.id !== where.id) return false;
              if (where.levelId && sec.levelId !== where.levelId) return false;
              if (where.name && sec.name !== where.name) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.sections.filter((sec) => {
            if (sec.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && sec.deletedAt !== null) return false;
            if (where.levelId && sec.levelId !== where.levelId) return false;
            if (where.academicYearId && sec.academicYearId !== where.academicYearId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `sec-${db.sections.length + 1}`, deletedAt: null };
          db.sections.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = db.sections.findIndex(
            (sec) => sec.id === where.tenantId_id.id && sec.tenantId === where.tenantId_id.tenantId,
          );
          if (idx === -1) throw new Error('Not found');
          db.sections[idx] = { ...db.sections[idx], ...data };
          return db.sections[idx];
        }),
      },
      levelSubject: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.levelSubjects.find((ls) => {
              if (ls.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && ls.deletedAt !== null) return false;
              if (where.levelId && ls.levelId !== where.levelId) return false;
              if (where.subjectId && ls.subjectId !== where.subjectId) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.levelSubjects.filter((ls) => {
            if (ls.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && ls.deletedAt !== null) return false;
            if (where.levelId && ls.levelId !== where.levelId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = { ...data, id: `ls-${db.levelSubjects.length + 1}`, deletedAt: null };
          db.levelSubjects.push(item);
          return item;
        }),
      },
      sectionSubjectTeacher: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            db.sectionSubjectTeachers.find((st) => {
              if (st.tenantId !== activeTenantId) return false;
              if (where.deletedAt === null && st.deletedAt !== null) return false;
              if (where.sectionId && st.sectionId !== where.sectionId) return false;
              if (where.subjectId && st.subjectId !== where.subjectId) return false;
              if (where.teacherId && st.teacherId !== where.teacherId) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return db.sectionSubjectTeachers.filter((st) => {
            if (st.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && st.deletedAt !== null) return false;
            if (where.sectionId && st.sectionId !== where.sectionId) return false;
            return true;
          });
        }),
        create: vi.fn(async ({ data }: any) => {
          const item = {
            ...data,
            id: `st-${db.sectionSubjectTeachers.length + 1}`,
            deletedAt: null,
          };
          db.sectionSubjectTeachers.push(item);
          return item;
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
    // Reset mock db
    db.academicYears.length = 0;
    db.terms.length = 0;
    db.levels.length = 0;
    db.shifts.length = 0;
    db.departments.length = 0;
    db.subjectGroups.length = 0;
    db.subjects.length = 0;
    db.sections.length = 0;
    db.levelSubjects.length = 0;
    db.sectionSubjectTeachers.length = 0;
    db.userRoles.length = 0;
    db.auditLogs.length = 0;

    const mockTenantDb = {
      run: vi.fn(async (tenantId: string, fn: (tx: any) => Promise<any>) => {
        const tx = createMockTx(tenantId);
        return fn(tx);
      }),
    } as unknown as TenantDbService;

    mockAuditService = {
      record: vi.fn(async (_tx: any, entry: any) => {
        db.auditLogs.push(entry);
        return { id: `audit-${db.auditLogs.length}`, ...entry };
      }),
    } as unknown as AuditService;

    academicService = new AcademicStructureService(mockTenantDb, mockAuditService);
    templateService = new AcademicTemplateService(mockTenantDb, mockAuditService);

    const mockReflector = {
      getAllAndOverride: vi.fn((key: string, _targets: any[]) => {
        return key === 'academic_permission_level' ? 'manage' : null;
      }),
    } as any;

    guard = new AcademicPermissionGuard(mockReflector, mockTenantDb);
  });

  // ============================================================================
  // 1. Cross-Tenant Isolation
  // ============================================================================
  describe('1. Cross-Tenant Isolation', () => {
    it('prevents Tenant B from viewing or mutating Tenant A academic structure', async () => {
      // Create Academic Year in Tenant A
      const yearA = await academicService.createAcademicYear(
        TENANT_A,
        {
          name: 'Academic Year 2026',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          status: 'PLANNED',
        },
        ACTOR_ADMIN,
      );

      // Create Level in Tenant A
      const levelA = await academicService.createLevel(
        TENANT_A,
        {
          name: 'Class 10',
          code: 'CLS-10',
          orderIndex: 10,
        },
        ACTOR_ADMIN,
      );

      // Tenant B tries to fetch Year A -> returns 404 NotFoundException
      await expect(academicService.getAcademicYearById(TENANT_B, yearA.id)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B listing years returns empty list
      const yearsB = await academicService.listAcademicYears(TENANT_B);
      expect(yearsB).toHaveLength(0);

      // Tenant B tries to mutate Year A -> 404 NotFoundException
      await expect(
        academicService.updateAcademicYear(
          TENANT_B,
          yearA.id,
          { name: 'Hacked Name' },
          ACTOR_ADMIN,
          true,
        ),
      ).rejects.toThrow(NotFoundException);

      // Tenant B listing levels returns empty
      const levelsB = await academicService.listLevels(TENANT_B);
      expect(levelsB).toHaveLength(0);

      // Tenant B tries to delete Level A -> 404 NotFoundException
      await expect(academicService.deleteLevel(TENANT_B, levelA.id, ACTOR_ADMIN)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ============================================================================
  // 2. Strictly Only One Active Academic Year Per Tenant
  // ============================================================================
  describe('2. Single Active Academic Year Enforcement', () => {
    it('allows only ONE active academic year per tenant at a time', async () => {
      // 1. Create first active academic year in Tenant A
      const activeYear = await academicService.createAcademicYear(
        TENANT_A,
        {
          name: 'Academic Session 2026',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          status: 'ACTIVE',
        },
        ACTOR_ADMIN,
      );
      expect(activeYear.status).toBe('ACTIVE');

      // 2. Attempting to create a second ACTIVE year in Tenant A throws ConflictException
      await expect(
        academicService.createAcademicYear(
          TENANT_A,
          {
            name: 'Academic Session 2027',
            startDate: '2027-01-01',
            endDate: '2027-12-31',
            status: 'ACTIVE',
          },
          ACTOR_ADMIN,
        ),
      ).rejects.toThrow(ConflictException);

      // 3. Creating a PLANNED year succeeds
      const plannedYear = await academicService.createAcademicYear(
        TENANT_A,
        {
          name: 'Academic Session 2027',
          startDate: '2027-01-01',
          endDate: '2027-12-31',
          status: 'PLANNED',
        },
        ACTOR_ADMIN,
      );
      expect(plannedYear.status).toBe('PLANNED');

      // 4. Attempting to update the PLANNED year to ACTIVE while 2026 is still ACTIVE throws ConflictException
      await expect(
        academicService.updateAcademicYear(
          TENANT_A,
          plannedYear.id,
          { status: 'ACTIVE' },
          ACTOR_ADMIN,
          true,
        ),
      ).rejects.toThrow(ConflictException);

      // 5. Tenant B can have an active year independently without conflict
      const tenantBActive = await academicService.createAcademicYear(
        TENANT_B,
        {
          name: 'Tenant B Session 2026',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          status: 'ACTIVE',
        },
        ACTOR_ADMIN,
      );
      expect(tenantBActive.status).toBe('ACTIVE');
    });
  });

  // ============================================================================
  // 3. Template Apply is Idempotent
  // ============================================================================
  describe('3. Institution Templates & Idempotent Application', () => {
    it('applies institution template idempotently without duplicating records', async () => {
      // 1. Preview template does not write to DB
      const preview = templateService.previewTemplate('SCHOOL');
      expect(preview.levels.length).toBeGreaterThan(0);
      expect(preview.subjects.length).toBeGreaterThan(0);
      expect(db.levels).toHaveLength(0);

      // 2. Apply template for the first time
      const result1 = await templateService.applyTemplate(TENANT_A, 'SCHOOL', ACTOR_ADMIN);
      expect(result1.success).toBe(true);
      expect(result1.createdLevels).toBe(10); // Class 1 to 10
      const initialLevelsCount = db.levels.length;
      const initialSubjectsCount = db.subjects.length;
      expect(initialLevelsCount).toBe(10);
      expect(initialSubjectsCount).toBeGreaterThan(0);

      // 3. Re-apply the same template to the same tenant
      const result2 = await templateService.applyTemplate(TENANT_A, 'SCHOOL', ACTOR_ADMIN);
      expect(result2.success).toBe(true);
      expect(result2.createdLevels).toBe(0); // 0 new levels created on duplicate apply
      expect(result2.createdSubjects).toBe(0); // 0 new subjects created

      // Total count remains exactly identical
      expect(db.levels.length).toBe(initialLevelsCount);
      expect(db.subjects.length).toBe(initialSubjectsCount);

      // 4. Verifies audit entry was logged
      const templateAudits = db.auditLogs.filter(
        (a) => a.action === ACADEMIC_AUDIT_ACTIONS.TEMPLATE_APPLIED,
      );
      expect(templateAudits).toHaveLength(2);
    });
  });

  // ============================================================================
  // 4. Closed-Year Changes Blocked Without Permission
  // ============================================================================
  describe('4. Closed Academic Year Mutation Lock', () => {
    it('locks closed academic years: mutations without academic.manage are blocked with 403 and authorized changes are audited', async () => {
      // Create and close an academic year
      const year = await academicService.createAcademicYear(
        TENANT_A,
        {
          name: 'Academic Year 2025',
          startDate: '2025-01-01',
          endDate: '2025-12-31',
          status: 'ACTIVE',
        },
        ACTOR_ADMIN,
      );

      // Close the year
      await academicService.updateAcademicYear(
        TENANT_A,
        year.id,
        { status: 'CLOSED' },
        ACTOR_ADMIN,
        true,
      );

      // 1. Mutation attempt by user WITHOUT academic.manage permission fails with 403 Forbidden
      await expect(
        academicService.updateAcademicYear(
          TENANT_A,
          year.id,
          { name: 'Tampered Closed Year' },
          ACTOR_TEACHER,
          false, // canManage = false
        ),
      ).rejects.toThrow(ForbiddenException);

      // 2. Creating terms under a closed year without permission throws 403
      await expect(
        academicService.createTerm(
          TENANT_A,
          {
            academicYearId: year.id,
            name: 'Final Term',
            startDate: '2025-07-01',
            endDate: '2025-12-31',
          },
          ACTOR_TEACHER,
          false,
        ),
      ).rejects.toThrow(ForbiddenException);

      // 3. Mutation by authorized admin WITH academic.manage succeeds and records audit log
      const updated = await academicService.updateAcademicYear(
        TENANT_A,
        year.id,
        { name: 'Audited Correction 2025', reason: 'Corrected typo per board resolution' },
        ACTOR_ADMIN,
        true, // canManage = true
      );
      expect(updated.name).toBe('Audited Correction 2025');

      const auditEvent = db.auditLogs.find(
        (a) => a.action === ACADEMIC_AUDIT_ACTIONS.CLOSED_YEAR_MODIFIED,
      );
      expect(auditEvent).toBeDefined();
      expect(auditEvent?.metadata?.reason).toBe('Corrected typo per board resolution');
    });
  });

  // ============================================================================
  // 5. Duplicate Codes Rejected
  // ============================================================================
  describe('5. Unique Constraints within Tenant', () => {
    it('rejects duplicate level codes and subject codes within the same tenant', async () => {
      // 1. Create Level
      await academicService.createLevel(
        TENANT_A,
        { name: 'Class 9', code: 'CLS-09', orderIndex: 9 },
        ACTOR_ADMIN,
      );

      // Duplicate level code in same tenant throws ConflictException
      await expect(
        academicService.createLevel(
          TENANT_A,
          { name: 'Class Nine Duplicate', code: 'CLS-09', orderIndex: 9 },
          ACTOR_ADMIN,
        ),
      ).rejects.toThrow(ConflictException);

      // 2. Create Subject
      await academicService.createSubject(
        TENANT_A,
        {
          name: 'Physics',
          code: 'PHY-101',
          type: 'THEORY',
          isOptional: false,
        },
        ACTOR_ADMIN,
      );

      // Duplicate subject code in same tenant throws ConflictException
      await expect(
        academicService.createSubject(
          TENANT_A,
          {
            name: 'Physics 2nd',
            code: 'PHY-101',
            type: 'THEORY',
            isOptional: false,
          },
          ACTOR_ADMIN,
        ),
      ).rejects.toThrow(ConflictException);

      // 3. Same code in different tenant is allowed
      const levelTenantB = await academicService.createLevel(
        TENANT_B,
        { name: 'Class 9', code: 'CLS-09', orderIndex: 9 },
        ACTOR_ADMIN,
      );
      expect(levelTenantB.code).toBe('CLS-09');
    });
  });

  // ============================================================================
  // 6. Bangla and Arabic Names Stored and Returned Intact
  // ============================================================================
  describe('6. Bangla & Arabic Text Support with Unicode Normalization', () => {
    it('stores and retrieves Bangla and Arabic Unicode text intact', async () => {
      // Subject with Bangla and Arabic text
      const subject = await academicService.createSubject(
        TENANT_A,
        {
          name: 'Quran Majeed & Tajweed',
          nameBn: 'কুরআন মাজিদ ও তাজবিদ',
          nameEn: 'Quran Majeed and Tajweed',
          nameAr: 'القرآن المجيد والتجويد',
          code: 'QRN-01',
          type: 'THEORY',
          isOptional: false,
        },
        ACTOR_ADMIN,
      );

      expect(subject.nameBn).toBe('কুরআন মাজিদ ও তাজবিদ');
      expect(subject.nameAr).toBe('القرآن المجيد والتجويد');

      // Level with Bangla text
      const level = await academicService.createLevel(
        TENANT_A,
        {
          name: 'Class 1',
          nameBn: '১ম শ্রেণি',
          code: 'CLS-01',
          orderIndex: 1,
        },
        ACTOR_ADMIN,
      );

      expect(level.nameBn).toBe('১ম শ্রেণি');
    });
  });

  // ============================================================================
  // 7. Teacher Without academic.manage Gets 403
  // ============================================================================
  describe('7. Role-Based Permission Guard', () => {
    it('blocks teacher from executing management routes with 403 Forbidden', async () => {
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

      // Guard is configured to check 'manage' permission
      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('grants access to PRINCIPAL and ADMIN for academic.manage', async () => {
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

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  // ============================================================================
  // 8. Referential Integrity on Soft Deletes
  // ============================================================================
  describe('8. Referential Integrity Guardrails', () => {
    it('prevents soft-deleting a level that contains active sections', async () => {
      const year = await academicService.createAcademicYear(
        TENANT_A,
        { name: 'Year 2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'ACTIVE' },
        ACTOR_ADMIN,
      );
      const level = await academicService.createLevel(
        TENANT_A,
        { name: 'Class 10', code: 'CLS-10', orderIndex: 10 },
        ACTOR_ADMIN,
      );
      const shift = await academicService.createShift(TENANT_A, {
        name: 'Morning Shift',
        startTime: '08:00',
        endTime: '12:00',
      });

      // Create section under this level
      await academicService.createSection(
        TENANT_A,
        {
          academicYearId: year.id,
          levelId: level.id,
          shiftId: shift.id,
          name: 'Section A',
          capacity: 40,
        },
        ACTOR_ADMIN,
      );

      // Attempting to delete the level should throw ConflictException
      await expect(academicService.deleteLevel(TENANT_A, level.id, ACTOR_ADMIN)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
