import { beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { PromotionService } from '../services/promotion.service.js';
import { CertificateCounterService } from '../../certificates/services/certificate-counter.service.js';
import { CertificatePdfService } from '../../certificates/services/certificate-pdf.service.js';
import { CertificatesService } from '../../certificates/services/certificates.service.js';
import { Reflector } from '@nestjs/core';
import { IdCardTokenService } from '../../id-cards/services/id-card-token.service.js';
import { IdCardPdfService } from '../../id-cards/services/id-card-pdf.service.js';
import { IdCardsService } from '../../id-cards/services/id-cards.service.js';
import { IdCardPermissionGuard } from '../../id-cards/guards/id-card-permission.guard.js';

describe('Lifecycle Modules (Promotion, Certificates, ID Cards) Security & Workflow Test Suite', () => {
  const TENANT_A = '11111111-1111-4111-a111-111111111111';
  const TENANT_B = '22222222-2222-4222-a222-222222222222';

  const PRINCIPAL_ADMIN_A: AuthenticatedPrincipal = {
    userId: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
    tenantId: TENANT_A,
    role: 'ADMIN',
  };

  const PRINCIPAL_CHECKER_A: AuthenticatedPrincipal = {
    userId: 'cccccccc-cccc-4ccc-cccc-cccccccccccc',
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };

  const PRINCIPAL_GUARDIAN_1: AuthenticatedPrincipal = {
    userId: 'gggggggg-1111-4ggg-gggg-gggggggggggg',
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const PRINCIPAL_ADMIN_B: AuthenticatedPrincipal = {
    userId: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
    tenantId: TENANT_B,
    role: 'ADMIN',
  };

  const YEAR_2025 = '20250000-0000-4000-a000-000000000000';
  const YEAR_2026 = '20260000-0000-4000-a000-000000000000';
  const LEVEL_CLASS_6 = '06000000-0000-4000-a000-000000000000';
  const LEVEL_CLASS_7 = '07000000-0000-4000-a000-000000000000';
  const SECTION_6A = '6a000000-0000-4000-a000-000000000000';
  const SECTION_7A = '7a000000-0000-4000-a000-000000000000';

  const STUDENT_1 = 's1000000-0000-4000-a000-000000000000';
  const STUDENT_2 = 's2000000-0000-4000-a000-000000000000';

  // In-memory mock database tables
  let dbTenants: any[] = [];
  let dbUsers: any[] = [];
  let dbStudents: any[] = [];
  let dbEnrollments: any[] = [];
  let dbPromotionRules: any[] = [];
  let dbPromotionBatches: any[] = [];
  let dbPromotionActions: any[] = [];
  let dbCertificateCounters: any[] = [];
  let dbCertificateTemplates: any[] = [];
  let dbCertificateRecords: any[] = [];
  let dbIdCardRecords: any[] = [];
  let dbAuditLogs: any[] = [];
  let dbGuardianStudentLinks: any[] = [];

  // Services
  let mockTenantDb: TenantDbService;
  let mockAuditService: AuditService;
  let mockConfigService: ConfigService;
  let mockStudentsPublicService: any;
  let mockFinancePublicApi: any;
  let _mockAcademicStructureApi: any;
  let mockAttendanceApi: any;
  let mockExamsApi: any;

  let promotionService: PromotionService;
  let certificateCounterService: CertificateCounterService;
  let certificatePdfService: CertificatePdfService;
  let certificatesService: CertificatesService;
  let idCardTokenService: IdCardTokenService;
  let idCardPdfService: IdCardPdfService;
  let idCardsService: IdCardsService;

  beforeEach(() => {
    dbTenants = [
      {
        id: TENANT_A,
        name: 'Dhaka Ideal Academy',
        nameBn: 'ঢাকা আইডিয়াল একাডেমি',
        nameEn: 'Dhaka Ideal Academy',
        subdomain: 'ideal',
      },
      {
        id: TENANT_B,
        name: 'Chittagong High School',
        nameBn: 'চট্টগ্রাম হাই স্কুল',
        nameEn: 'Chittagong High School',
        subdomain: 'ctg',
      },
    ];
    dbUsers = [
      {
        id: PRINCIPAL_ADMIN_A.userId,
        tenantId: TENANT_A,
        fullName: 'Admin User',
        role: 'ADMIN',
        email: 'admin@ideal.bd',
      },
      {
        id: PRINCIPAL_CHECKER_A.userId,
        tenantId: TENANT_A,
        fullName: 'Principal Checker',
        role: 'PRINCIPAL',
        email: 'principal@ideal.bd',
      },
      {
        id: PRINCIPAL_GUARDIAN_1.userId,
        tenantId: TENANT_A,
        fullName: 'Guardian One',
        role: 'GUARDIAN',
        email: 'guardian1@test.com',
      },
      {
        id: PRINCIPAL_ADMIN_B.userId,
        tenantId: TENANT_B,
        fullName: 'Admin B',
        role: 'ADMIN',
        email: 'admin@ctg.bd',
      },
    ];
    dbStudents = [
      {
        id: STUDENT_1,
        tenantId: TENANT_A,
        studentCode: 'STU-2025-001',
        nameEn: 'Rahim Ahmed',
        nameBn: 'রহিম আহমেদ',
        rollNumber: '01',
        status: 'ACTIVE',
        emergencyContactPhone: '01711000000',
        bloodGroup: 'B+',
      },
      {
        id: STUDENT_2,
        tenantId: TENANT_A,
        studentCode: 'STU-2025-002',
        nameEn: 'Karim Ullah',
        nameBn: 'করিম উল্লাহ',
        rollNumber: '02',
        status: 'ACTIVE',
        emergencyContactPhone: '01712000000',
        bloodGroup: 'O+',
      },
    ];
    dbEnrollments = [
      {
        id: 'enr-2025-s1',
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        academicYearId: YEAR_2025,
        levelId: LEVEL_CLASS_6,
        sectionId: SECTION_6A,
        rollNumber: '01',
        createdAt: new Date('2025-01-01'),
      },
      {
        id: 'enr-2025-s2',
        tenantId: TENANT_A,
        studentId: STUDENT_2,
        academicYearId: YEAR_2025,
        levelId: LEVEL_CLASS_6,
        sectionId: SECTION_6A,
        rollNumber: '02',
        createdAt: new Date('2025-01-01'),
      },
    ];
    dbPromotionRules = [
      {
        id: 'rule-1',
        tenantId: TENANT_A,
        fromLevelId: LEVEL_CLASS_6,
        toLevelId: LEVEL_CLASS_7,
        minAttendancePercentage: 80,
        requirePassingResult: true,
        unpaidDuesAction: 'ALLOW_WITH_WARNING',
        sectionAssignmentRule: 'KEEP_SECTION',
        rollbackWindowDays: 7,
        isActive: true,
      },
    ];
    dbPromotionBatches = [];
    dbPromotionActions = [];
    dbCertificateCounters = [];
    dbCertificateTemplates = [];
    dbCertificateRecords = [];
    dbIdCardRecords = [];
    dbAuditLogs = [];
    // Student 1 is linked to Guardian 1, Student 2 is NOT
    dbGuardianStudentLinks = [
      { tenantId: TENANT_A, guardianId: PRINCIPAL_GUARDIAN_1.userId, studentId: STUDENT_1 },
    ];

    mockConfigService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'jwtAccessSecret') {
          return { unwrap: () => 'lifecycle-test-secret-key-at-least-32-chars!' };
        }
        return null;
      }),
    } as unknown as ConfigService;

    mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        dbAuditLogs.push(entry);
      }),
    } as unknown as AuditService;

    mockStudentsPublicService = {
      getStudentById: vi.fn().mockImplementation(async (tId, sId) => {
        return dbStudents.find((s) => s.tenantId === tId && s.id === sId) ?? null;
      }),
      getLinkedGuardianIdsForStudent: vi.fn().mockImplementation(async (tId, sId) => {
        return dbGuardianStudentLinks
          .filter((l) => l.tenantId === tId && l.studentId === sId)
          .map((l) => l.guardianId);
      }),
      listStudentsBySection: vi
        .fn()
        .mockImplementation(async (tId, _yearId, _levelId, _sectionId) => {
          return dbStudents.filter((s) => s.tenantId === tId);
        }),
      createEnrollment: vi.fn().mockImplementation(async (tId, data, _principal) => {
        const id = `enr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const record = { id, tenantId: tId, ...data, createdAt: new Date() };
        dbEnrollments.push(record);
        return id;
      }),
      updateStudentPlacement: vi.fn().mockImplementation(async (tId, sId, data, _principal) => {
        const student = dbStudents.find((s) => s.tenantId === tId && s.id === sId);
        if (student) {
          Object.assign(student, data);
        }
      }),
      deleteEnrollment: vi.fn().mockImplementation(async (tId, sId, yId) => {
        const idx = dbEnrollments.findIndex(
          (e) => e.tenantId === tId && e.studentId === sId && e.academicYearId === yId,
        );
        if (idx >= 0) dbEnrollments.splice(idx, 1);
      }),
      hasDependentDataInYear: vi.fn().mockResolvedValue(false),
    };

    mockFinancePublicApi = {
      getStudentBalance: vi.fn().mockResolvedValue({
        currentBalancePoisha: 0n, // Zero dues
      }),
    };

    _mockAcademicStructureApi = {
      getSectionById: vi.fn().mockResolvedValue({
        id: SECTION_6A,
        tenantId: TENANT_A,
        name: 'Section A',
        levelId: LEVEL_CLASS_6,
      }),
      getLevelById: vi.fn().mockImplementation(async (tId: string, lId: string) => {
        if (lId === LEVEL_CLASS_6)
          return { id: LEVEL_CLASS_6, name: 'Class 6', nameEn: 'Class 6', rankOrder: 6 };
        if (lId === LEVEL_CLASS_7)
          return { id: LEVEL_CLASS_7, name: 'Class 7', nameEn: 'Class 7', rankOrder: 7 };
        return null;
      }),
      getNextLevel: vi.fn().mockResolvedValue({
        id: LEVEL_CLASS_7,
        name: 'Class 7',
        nameEn: 'Class 7',
        rankOrder: 7,
      }),
    };

    mockAttendanceApi = {
      getStudentAttendancePercentage: vi.fn().mockResolvedValue({
        attendancePercentage: 85.0, // 85% attendance
      }),
    };

    mockExamsApi = {
      getPublishedYearResults: vi.fn().mockResolvedValue([
        { studentId: STUDENT_1, passed: true, gpa: 4.5, totalMarks: 850 },
        { studentId: STUDENT_2, passed: true, gpa: 4.0, totalMarks: 800 },
      ]),
    };

    // Construct mock database transaction client supporting RLS-like filtering
    const buildTx = (activeTenantId: string) => ({
      tenant: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbTenants.find((t) => t.id === (where.id || activeTenantId)) ?? null;
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbUsers.find((u) => u.id === where.id) ?? null;
        }),
      },
      student: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const sId = where.id || where.tenantId_id?.id;
          return dbStudents.find((s) => s.tenantId === activeTenantId && s.id === sId) ?? null;
        }),
        findMany: vi
          .fn()
          .mockImplementation(async () => dbStudents.filter((s) => s.tenantId === activeTenantId)),
      },
      studentGuardian: {
        findMany: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbGuardianStudentLinks.filter(
            (g) =>
              g.tenantId === activeTenantId &&
              (!where.guardianId || g.guardianId === where.guardianId),
          );
        }),
      },
      section: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const id = where.id || where.tenantId_id?.id;
          if (id === SECTION_6A)
            return { id: SECTION_6A, tenantId: activeTenantId, levelId: LEVEL_CLASS_6, name: 'A' };
          if (id === SECTION_7A)
            return { id: SECTION_7A, tenantId: activeTenantId, levelId: LEVEL_CLASS_7, name: 'A' };
          return null;
        }),
      },
      studentEnrollment: {
        findMany: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbEnrollments.filter(
            (e) =>
              e.tenantId === activeTenantId &&
              (!where.studentId || e.studentId === where.studentId) &&
              (!where.academicYearId || e.academicYearId === where.academicYearId) &&
              (!where.sectionId || e.sectionId === where.sectionId),
          );
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
          return (
            dbEnrollments.find(
              (e) =>
                e.tenantId === activeTenantId &&
                (!where.studentId || e.studentId === where.studentId) &&
                (!where.academicYearId || e.academicYearId === where.academicYearId),
            ) ?? null
          );
        }),
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const rec = {
            id: `enr-${Date.now()}-${Math.random()}`,
            tenantId: activeTenantId,
            ...data,
            createdAt: new Date(),
          };
          dbEnrollments.push(rec);
          return rec;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: any) => {
          const id = where.id || where.tenantId_id?.id;
          const idx = dbEnrollments.findIndex((e) => e.tenantId === activeTenantId && e.id === id);
          if (idx >= 0) dbEnrollments.splice(idx, 1);
        }),
      },
      promotionRule: {
        upsert: vi.fn().mockImplementation(async ({ create, update }: any) => {
          const existingIdx = dbPromotionRules.findIndex(
            (r) => r.tenantId === activeTenantId && r.levelId === create.levelId,
          );
          if (existingIdx >= 0) {
            dbPromotionRules[existingIdx] = { ...dbPromotionRules[existingIdx], ...update };
            return dbPromotionRules[existingIdx];
          }
          const rule = {
            id: `rule-${dbPromotionRules.length + 1}`,
            tenantId: activeTenantId,
            ...create,
          };
          dbPromotionRules.push(rule);
          return rule;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const lId = where.tenantId_levelId?.levelId;
          return (
            dbPromotionRules.find((r) => r.tenantId === activeTenantId && r.levelId === lId) ?? null
          );
        }),
      },
      promotionBatch: {
        count: vi.fn().mockImplementation(async () => dbPromotionBatches.length),
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const batch = {
            id: crypto.randomUUID(),
            tenantId: activeTenantId,
            ...data,
            createdAt: new Date(),
          };
          dbPromotionBatches.push(batch);
          return batch;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const b = dbPromotionBatches.find(
            (batch) => batch.tenantId === activeTenantId && batch.id === id,
          );
          if (!b) return null;
          const studentActions = dbPromotionActions.filter((a) => a.batchId === b.id);
          return {
            ...b,
            studentActions,
            actions: studentActions,
          };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const batch = dbPromotionBatches.find(
            (b) => b.tenantId === activeTenantId && b.id === id,
          );
          if (batch) Object.assign(batch, data);
          return batch;
        }),
      },
      promotionStudentAction: {
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const act = { id: crypto.randomUUID(), tenantId: activeTenantId, ...data };
          dbPromotionActions.push(act);
          return act;
        }),
        createMany: vi.fn().mockImplementation(async ({ data }: any) => {
          for (const item of data) {
            dbPromotionActions.push({ id: crypto.randomUUID(), tenantId: activeTenantId, ...item });
          }
        }),
        findMany: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbPromotionActions.filter(
            (a) => a.tenantId === activeTenantId && a.batchId === where.batchId,
          );
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const act = dbPromotionActions.find((a) => a.id === id);
          if (act) Object.assign(act, data);
          return act;
        }),
      },
      certificateCounter: {
        upsert: vi.fn().mockImplementation(async ({ where, create, update }: any) => {
          const typeCode = where.tenantId_typeCode?.typeCode;
          let c = dbCertificateCounters.find(
            (cnt) => cnt.tenantId === activeTenantId && cnt.typeCode === typeCode,
          );
          if (!c) {
            c = {
              id: `cnt-${dbCertificateCounters.length + 1}`,
              tenantId: activeTenantId,
              lastNumber: 0n,
              ...create,
            };
            dbCertificateCounters.push(c);
          }
          if (update?.lastNumber?.increment) {
            c.lastNumber += BigInt(update.lastNumber.increment);
          }
          return { ...c };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const typeCode = where.tenantId_typeCode?.typeCode;
          const c = dbCertificateCounters.find(
            (cnt) =>
              cnt.tenantId === activeTenantId &&
              (cnt.id === id || (typeCode && cnt.typeCode === typeCode)),
          );
          if (!c) throw new Error('Counter not found');
          if (data.lastNumber?.increment) {
            c.lastNumber += BigInt(data.lastNumber.increment);
          }
          return { ...c };
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const typeCode = where.tenantId_typeCode?.typeCode;
          return (
            dbCertificateCounters.find(
              (cnt) => cnt.tenantId === activeTenantId && cnt.typeCode === typeCode,
            ) ?? null
          );
        }),
      },
      certificateTemplate: {
        upsert: vi.fn().mockImplementation(async ({ where, create, update }: any) => {
          let t = dbCertificateTemplates.find(
            (tpl) =>
              tpl.tenantId === activeTenantId && tpl.typeCode === where.tenantId_typeCode.typeCode,
          );
          if (!t) {
            t = {
              id: `tpl-${dbCertificateTemplates.length + 1}`,
              tenantId: activeTenantId,
              ...create,
            };
            dbCertificateTemplates.push(t);
          } else {
            Object.assign(t, update);
          }
          return t;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          return (
            dbCertificateTemplates.find(
              (tpl) =>
                tpl.tenantId === activeTenantId &&
                tpl.typeCode === where.tenantId_typeCode.typeCode,
            ) ?? null
          );
        }),
      },
      certificateRecord: {
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const student = dbStudents.find((s) => s.id === data.studentId);
          const tenant = dbTenants.find((t) => t.id === activeTenantId);
          const cert = {
            id: `cert-${dbCertificateRecords.length + 1}`,
            tenantId: activeTenantId,
            duplicateCount: 0,
            isDuplicate: false,
            ...data,
            student,
            tenant,
            createdAt: new Date(),
          };
          dbCertificateRecords.push(cert);
          return cert;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const cert = dbCertificateRecords.find(
            (c) => c.tenantId === activeTenantId && c.id === id,
          );
          if (!cert) return null;
          const student = dbStudents.find((s) => s.id === cert.studentId);
          const tenant = dbTenants.find((t) => t.id === activeTenantId);
          return { ...cert, student, tenant };
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
          const cert = dbCertificateRecords.find(
            (c) =>
              c.tenantId === activeTenantId &&
              (!where.verificationCode || c.verificationCode === where.verificationCode),
          );
          if (!cert) return null;
          const student = dbStudents.find((s) => s.id === cert.studentId);
          const tenant = dbTenants.find((t) => t.id === activeTenantId);
          return { ...cert, student, tenant };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const cert = dbCertificateRecords.find(
            (c) => c.tenantId === activeTenantId && c.id === id,
          );
          if (cert) Object.assign(cert, data);
          return cert;
        }),
      },
      idCardRecord: {
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const card = {
            id: data.id || `idc-${dbIdCardRecords.length + 1}`,
            tenantId: activeTenantId,
            createdAt: new Date(),
            ...data,
          };
          dbIdCardRecords.push(card);
          return card;
        }),
        count: vi.fn().mockImplementation(async ({ where }: any) => {
          return dbIdCardRecords.filter(
            (c) =>
              c.tenantId === activeTenantId &&
              (!where?.status || c.status === where.status) &&
              (!where?.sectionId || c.sectionId === where.sectionId),
          ).length;
        }),
        findMany: vi.fn().mockImplementation(async ({ where, include }: any) => {
          const rows = dbIdCardRecords.filter(
            (c) =>
              c.tenantId === activeTenantId &&
              (!where?.status || c.status === where.status) &&
              (!where?.sectionId || c.sectionId === where.sectionId),
          );
          return rows.map((card) => {
            const student = dbStudents.find((s) => s.id === card.studentId);
            const rawUser = dbUsers.find((u) => u.id === card.userId);
            let projectedUser: any = rawUser ?? null;
            if (rawUser && include?.user?.select) {
              projectedUser = Object.fromEntries(
                Object.keys(include.user.select)
                  .filter((k) => include.user.select[k])
                  .map((k) => [k, rawUser[k]]),
              );
            }
            const tenant = dbTenants.find((t) => t.id === activeTenantId);
            const section = card.sectionId
              ? {
                  id: card.sectionId,
                  name: 'A',
                  level: { nameEn: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি' },
                }
              : null;
            return { ...card, student, user: projectedUser, tenant, section };
          });
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const card = dbIdCardRecords.find((c) => c.tenantId === activeTenantId && c.id === id);
          if (!card) return null;
          const student = dbStudents.find((s) => s.id === card.studentId);
          const user = dbUsers.find((u) => u.id === card.userId);
          const tenant = dbTenants.find((t) => t.id === activeTenantId);
          const section = card.sectionId
            ? {
                id: card.sectionId,
                name: 'A',
                level: { nameEn: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি' },
              }
            : null;
          return { ...card, student, user, tenant, section };
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
          const card = dbIdCardRecords.find(
            (c) =>
              c.tenantId === activeTenantId &&
              (!where.studentId || c.studentId === where.studentId) &&
              (!where.userId || c.userId === where.userId) &&
              (!where.status || c.status === where.status) &&
              (!where.opaqueSignedToken || c.opaqueSignedToken === where.opaqueSignedToken),
          );
          if (!card) return null;
          const student = dbStudents.find((s) => s.id === card.studentId);
          const user = dbUsers.find((u) => u.id === card.userId);
          const tenant = dbTenants.find((t) => t.id === activeTenantId);
          return { ...card, student, user, tenant };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const card = dbIdCardRecords.find((c) => c.tenantId === activeTenantId && c.id === id);
          if (card) Object.assign(card, data);
          return card;
        }),
      },
      $executeRaw: vi.fn().mockResolvedValue(1),
    });

    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId: string, operation: any) => {
        const tx = buildTx(tenantId);
        return operation(tx);
      }),
    } as unknown as TenantDbService;

    // Instantiate services under test
    promotionService = new PromotionService(
      mockTenantDb,
      mockAuditService,
      mockStudentsPublicService,
      mockAttendanceApi,
      mockExamsApi,
      mockFinancePublicApi,
    );

    certificateCounterService = new CertificateCounterService();
    certificatePdfService = new CertificatePdfService();
    certificatesService = new CertificatesService(
      mockTenantDb,
      mockAuditService,
      certificateCounterService,
      certificatePdfService,
      mockStudentsPublicService,
      mockFinancePublicApi,
    );

    idCardTokenService = new IdCardTokenService(mockConfigService);
    idCardPdfService = new IdCardPdfService();
    idCardsService = new IdCardsService(
      mockTenantDb,
      mockAuditService,
      idCardTokenService,
      idCardPdfService,
      mockStudentsPublicService,
    );
  });

  // =========================================================================
  // TEST 1: Promotion preview matches commit
  // =========================================================================
  it('1. Promotion preview matches commit proposed actions', async () => {
    // 1. Configure promotion rule (80% attendance, exams required)
    await promotionService.saveRule(
      TENANT_A,
      {
        fromLevelId: LEVEL_CLASS_6,
        toLevelId: LEVEL_CLASS_7,
        minAttendancePercentage: 80,
        requirePassingResult: true,
        unpaidDuesAction: 'ALLOW_WITH_WARNING',
        sectionAssignmentRule: 'KEEP_SECTION',
        rollbackWindowDays: 7,
        isActive: true,
      },
      PRINCIPAL_ADMIN_A,
    );

    // 2. Generate preview
    const preview = await promotionService.previewPromotion(TENANT_A, {
      fromAcademicYearId: YEAR_2025,
      fromLevelId: LEVEL_CLASS_6,
      fromSectionId: SECTION_6A,
      toAcademicYearId: YEAR_2026,
    });

    expect(preview.proposals).toHaveLength(2);
    expect(preview.proposals[0]!.proposedAction).toBe('PROMOTE');
    expect(preview.proposals[1]!.proposedAction).toBe('PROMOTE');

    // 3. Commit the batch
    const commitResult = await promotionService.commitPromotion(
      TENANT_A,
      {
        batchId: preview.batchId,
      },
      PRINCIPAL_ADMIN_A,
    );

    expect(commitResult.batchId).toBe(preview.batchId);
    expect(commitResult.status).toBe('COMMITTED');

    // Verify created enrollments in target academic year match preview
    const newEnrollments = dbEnrollments.filter((e) => e.academicYearId === YEAR_2026);
    expect(newEnrollments).toHaveLength(2);
    expect(newEnrollments.map((e) => e.studentId)).toContain(STUDENT_1);
    expect(newEnrollments.map((e) => e.studentId)).toContain(STUDENT_2);
  });

  // =========================================================================
  // TEST 2: Double commit creates no duplicates (Idempotent)
  // =========================================================================
  it('2. Double commit creates no duplicate enrollments and rejects duplicate batch execution', async () => {
    const preview = await promotionService.previewPromotion(TENANT_A, {
      fromAcademicYearId: YEAR_2025,
      fromLevelId: LEVEL_CLASS_6,
      fromSectionId: SECTION_6A,
      toAcademicYearId: YEAR_2026,
    });

    // First commit
    const firstCommit = await promotionService.commitPromotion(
      TENANT_A,
      { batchId: preview.batchId },
      PRINCIPAL_ADMIN_A,
    );
    expect(firstCommit.isAlreadyCommitted).toBe(false);

    const initialEnrollmentsCount = dbEnrollments.filter(
      (e) => e.academicYearId === YEAR_2026,
    ).length;
    expect(initialEnrollmentsCount).toBe(2);

    // Second commit attempt for same batch is idempotent and does not duplicate
    const secondCommit = await promotionService.commitPromotion(
      TENANT_A,
      { batchId: preview.batchId },
      PRINCIPAL_ADMIN_A,
    );
    expect(secondCommit.isAlreadyCommitted).toBe(true);

    // Count remains exactly 2 (zero duplicates)
    const finalEnrollmentsCount = dbEnrollments.filter(
      (e) => e.academicYearId === YEAR_2026,
    ).length;
    expect(finalEnrollmentsCount).toBe(2);
  });

  // =========================================================================
  // TEST 3: Enrollment history is preserved
  // =========================================================================
  it('3. Enrollment history is preserved: 2025 enrollment rows remain intact after 2026 promotion', async () => {
    const preview = await promotionService.previewPromotion(TENANT_A, {
      fromAcademicYearId: YEAR_2025,
      fromLevelId: LEVEL_CLASS_6,
      fromSectionId: SECTION_6A,
      toAcademicYearId: YEAR_2026,
    });

    await promotionService.commitPromotion(
      TENANT_A,
      { batchId: preview.batchId },
      PRINCIPAL_ADMIN_A,
    );

    // Old enrollment rows must still exist in 2025
    const oldEnrollments = dbEnrollments.filter((e) => e.academicYearId === YEAR_2025);
    expect(oldEnrollments).toHaveLength(2);
    expect(oldEnrollments.find((e) => e.studentId === STUDENT_1)).toBeDefined();
    expect(oldEnrollments.find((e) => e.studentId === STUDENT_2)).toBeDefined();

    // New enrollment rows exist in 2026
    const newEnrollments = dbEnrollments.filter((e) => e.academicYearId === YEAR_2026);
    expect(newEnrollments).toHaveLength(2);
  });

  // =========================================================================
  // TEST 4: Rollback blocked once dependent data exists
  // =========================================================================
  it('4. Rollback succeeds initially but is strictly blocked once dependent data exists in target year', async () => {
    const preview = await promotionService.previewPromotion(TENANT_A, {
      fromAcademicYearId: YEAR_2025,
      fromLevelId: LEVEL_CLASS_6,
      fromSectionId: SECTION_6A,
      toAcademicYearId: YEAR_2026,
    });

    const commit = await promotionService.commitPromotion(
      TENANT_A,
      { batchId: preview.batchId },
      PRINCIPAL_ADMIN_A,
    );

    // Simulate dependent data added (e.g. attendance recorded or invoice issued in 2026)
    mockStudentsPublicService.hasDependentDataInYear.mockResolvedValueOnce(true);

    await expect(
      promotionService.rollbackPromotion(
        TENANT_A,
        {
          batchId: commit.batchId,
          reason: 'Mistake in section allocation',
        },
        PRINCIPAL_ADMIN_A,
      ),
    ).rejects.toThrow(/Rollback blocked: dependent data/);

    // Now test successful rollback when no dependent data exists
    mockStudentsPublicService.hasDependentDataInYear.mockResolvedValueOnce(false);
    const rollbackRes = await promotionService.rollbackPromotion(
      TENANT_A,
      {
        batchId: commit.batchId,
        reason: 'Valid rollback within window',
      },
      PRINCIPAL_ADMIN_A,
    );

    expect(rollbackRes.status).toBe('ROLLED_BACK');
    // Batch status is updated to ROLLED_BACK
    const batch = dbPromotionBatches.find((b) => b.id === commit.batchId);
    expect(batch.status).toBe('ROLLED_BACK');
  });

  // =========================================================================
  // TEST 5: Certificate numbers gap-free under 50 concurrent issues
  // =========================================================================
  it('5. Certificate numbers are sequential and gap-free under 50 concurrent issue operations', async () => {
    // Setup template
    await certificatesService.saveTemplate(
      TENANT_A,
      {
        typeCode: 'BONAFIDE',
        titleBn: 'প্রত্যয়ন পত্র',
        titleEn: 'Bonafide Certificate',
        bodyTemplateBn: 'শিক্ষার্থী নিয়মিত অধ্যয়নরত আছেন।',
        bodyTemplateEn: 'Student is studying regularly.',
        requireDuesCleared: false,
        isDefault: true,
      },
      PRINCIPAL_ADMIN_A,
    );

    // Concurrently issue 50 certificates using certificate counter service
    const totalConcurrent = 50;
    const generatedNumbers = await Promise.all(
      Array.from({ length: totalConcurrent }).map(async () => {
        return mockTenantDb.run(TENANT_A, async (tx) => {
          return certificateCounterService.generateNextCertificateNumber(tx, TENANT_A, 'BONAFIDE');
        });
      }),
    );

    expect(generatedNumbers).toHaveLength(totalConcurrent);

    // Verify all 50 numbers are unique
    const uniqueNumbers = new Set(generatedNumbers);
    expect(uniqueNumbers.size).toBe(totalConcurrent);

    // Verify sequential format and gap-free sequence from 1 to 50
    const currentYear = new Date().getFullYear();
    const expectedSequence = Array.from({ length: totalConcurrent }, (_, i) => {
      const seq = String(i + 1).padStart(5, '0');
      return `BON-${currentYear}-${seq}`;
    });

    // Sort to verify gap-free series
    const sorted = [...generatedNumbers].sort();
    expect(sorted).toEqual(expectedSequence.sort());
  });

  // =========================================================================
  // TEST 6: Requester cannot approve own request (Maker-Checker)
  // =========================================================================
  it('6. Requester CANNOT approve their own request (maker-checker policy enforced)', async () => {
    // User A requests a certificate
    const cert = await certificatesService.requestCertificate(
      TENANT_A,
      {
        studentId: STUDENT_1,
        typeCode: 'CHARACTER_CERTIFICATE',
        reason: 'Higher studies application',
      },
      PRINCIPAL_ADMIN_A,
    );

    expect(cert.status).toBe('REQUESTED');
    expect(cert.requestedById).toBe(PRINCIPAL_ADMIN_A.userId);

    // User A attempts to approve their OWN request -> FORBIDDEN!
    await expect(
      certificatesService.approveCertificate(
        TENANT_A,
        cert.id,
        { notes: 'Self approval attempt' },
        PRINCIPAL_ADMIN_A,
      ),
    ).rejects.toThrow(ForbiddenException);

    // User B (Principal Checker) approves -> SUCCESS!
    const approved = await certificatesService.approveCertificate(
      TENANT_A,
      cert.id,
      { notes: 'Approved by independent checker' },
      PRINCIPAL_CHECKER_A,
    );

    expect(approved.status).toBe('APPROVED');
    expect(approved.approvedById).toBe(PRINCIPAL_CHECKER_A.userId);
  });

  // =========================================================================
  // TEST 7: Revoked certificate shows invalid on verification
  // =========================================================================
  it('7. Revoked certificate shows invalid on verification and presents revocation reason', async () => {
    // 1. Request, approve and issue certificate
    const cert = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_1, typeCode: 'BONAFIDE' },
      PRINCIPAL_ADMIN_A,
    );
    await certificatesService.approveCertificate(TENANT_A, cert.id, {}, PRINCIPAL_CHECKER_A);
    const issued = await certificatesService.issueCertificate(
      TENANT_A,
      cert.id,
      { isDuplicate: false },
      PRINCIPAL_ADMIN_A,
    );

    // 2. Public verification while VALID
    const validVerify = await certificatesService.verifyCertificatePublic(
      TENANT_A,
      issued.verificationCode,
    );
    expect(validVerify.isValid).toBe(true);
    expect(validVerify.status).toBe('VALID');
    expect(validVerify.certificateNumber).toBeDefined();

    // 3. Revoke certificate
    await certificatesService.revokeCertificate(
      TENANT_A,
      issued.id,
      { reason: 'Expelled due to misconduct' },
      PRINCIPAL_ADMIN_A,
    );

    // 4. Public verification after REVOCATION
    const revokedVerify = await certificatesService.verifyCertificatePublic(
      TENANT_A,
      issued.verificationCode,
    );
    expect(revokedVerify.isValid).toBe(false);
    expect(revokedVerify.status).toBe('REVOKED');
    expect(revokedVerify.revocationReason).toBe('Expelled due to misconduct');
  });

  // =========================================================================
  // TEST 8: Verification endpoint cannot be enumerated and leaks minimal data
  // =========================================================================
  it('8. Verification endpoint cannot be enumerated and strictly avoids leaking sensitive PII', async () => {
    // 1. Unknown or random verification code
    const notFound = await certificatesService.verifyCertificatePublic(
      TENANT_A,
      'non-existent-code-12345',
    );
    expect(notFound.isValid).toBe(false);
    expect(notFound.status).toBe('NOT_FOUND');

    // 2. Valid certificate verification returns minimal non-PII
    const cert = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_1, typeCode: 'TESTIMONIAL' },
      PRINCIPAL_ADMIN_A,
    );
    await certificatesService.approveCertificate(TENANT_A, cert.id, {}, PRINCIPAL_CHECKER_A);
    const issued = await certificatesService.issueCertificate(
      TENANT_A,
      cert.id,
      { isDuplicate: false },
      PRINCIPAL_ADMIN_A,
    );

    const verified = await certificatesService.verifyCertificatePublic(
      TENANT_A,
      issued.verificationCode,
    );
    expect(verified.isValid).toBe(true);
    expect(verified.studentName).toBe('র*** আ****');
    expect(verified.institutionName).toBe('ঢাকা আইডিয়াল একাডেমি');

    // Zero sensitive PII present in public response
    expect((verified as any).nid).toBeUndefined();
    expect((verified as any).birthRegistrationNumber).toBeUndefined();
    expect((verified as any).phone).toBeUndefined();
    expect((verified as any).guardianPhone).toBeUndefined();
    expect((verified as any).dateOfBirth).toBeUndefined();
  });

  // =========================================================================
  // TEST 9: Deactivated ID token rejected
  // =========================================================================
  it('9. Deactivated ID card token is immediately rejected upon scan', async () => {
    // 1. Generate active ID card
    const card = await idCardsService.generateSingleCard(
      TENANT_A,
      {
        holderType: 'STUDENT',
        studentId: STUDENT_1,
        validityMonths: 12,
      },
      PRINCIPAL_ADMIN_A,
    );

    // Active token verifies successfully
    const activeCheck = await idCardsService.verifyOpaqueTokenPublic(
      TENANT_A,
      card.opaqueSignedToken,
    );
    expect(activeCheck.isValid).toBe(true);
    expect(activeCheck.status).toBe('ACTIVE');
    expect(activeCheck.cardNumber).toBe(card.cardNumber);

    // 2. Card reported lost -> Deactivate
    await idCardsService.deactivateCard(
      TENANT_A,
      card.id,
      { reason: 'Lost card reported by student guardian' },
      PRINCIPAL_ADMIN_A,
    );

    // 3. Scan same token -> REJECTED!
    const deactCheck = await idCardsService.verifyOpaqueTokenPublic(
      TENANT_A,
      card.opaqueSignedToken,
    );
    expect(deactCheck.isValid).toBe(false);
    expect(deactCheck.status).toBe('DEACTIVATED');
    expect(deactCheck.deactivationReason).toBe('Lost card reported by student guardian');

    // 4. Forged token -> REJECTED!
    const forged = await idCardsService.verifyOpaqueTokenPublic(TENANT_A, 'forged.fake.token');
    expect(forged.isValid).toBe(false);
    expect(forged.status).toBe('INVALID_TOKEN');
  });

  // =========================================================================
  // TEST 10: Guardian cannot request or view another child's certificate
  // =========================================================================
  it("10. Guardian cannot request or view another child's certificate (IDOR check)", async () => {
    // Guardian 1 is linked to STUDENT 1, but NOT STUDENT 2

    // Requesting for linked child -> SUCCESS
    const certOwn = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_1, typeCode: 'BONAFIDE' },
      PRINCIPAL_GUARDIAN_1,
    );
    expect(certOwn).toBeDefined();

    // Requesting for unlinked child (STUDENT 2) -> FORBIDDEN!
    await expect(
      certificatesService.requestCertificate(
        TENANT_A,
        { studentId: STUDENT_2, typeCode: 'BONAFIDE' },
        PRINCIPAL_GUARDIAN_1,
      ),
    ).rejects.toThrow(ForbiddenException);

    // Viewing unlinked child's certificate PDF -> FORBIDDEN!
    // Setup certificate for Student 2
    const certOther = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_2, typeCode: 'BONAFIDE' },
      PRINCIPAL_ADMIN_A,
    );

    await expect(
      certificatesService.getCertificatePdf(TENANT_A, certOther.id, PRINCIPAL_GUARDIAN_1),
    ).rejects.toThrow(ForbiddenException);
  });

  // =========================================================================
  // TEST 11: Cross-tenant isolation
  // =========================================================================
  it('11. Cross-tenant isolation: Tenant B cannot access or modify Tenant A records', async () => {
    // Create card and certificate in Tenant A
    const certA = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_1, typeCode: 'BONAFIDE' },
      PRINCIPAL_ADMIN_A,
    );

    const cardA = await idCardsService.generateSingleCard(
      TENANT_A,
      { holderType: 'STUDENT', studentId: STUDENT_1, validityMonths: 12 },
      PRINCIPAL_ADMIN_A,
    );

    // Tenant B attempts to approve Tenant A's certificate -> NotFoundException (due to RLS/tenant filtering)
    await expect(
      certificatesService.approveCertificate(
        TENANT_B,
        certA.id,
        { notes: 'Cross-tenant attack' },
        PRINCIPAL_ADMIN_B,
      ),
    ).rejects.toThrow(NotFoundException);

    // Tenant B attempts to deactivate Tenant A's ID card -> NotFoundException
    await expect(
      idCardsService.deactivateCard(
        TENANT_B,
        cardA.id,
        { reason: 'Cross-tenant deactivation attack' },
        PRINCIPAL_ADMIN_B,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  // =========================================================================
  // TEST 12: Unissued / Revoked certificate PDF access denied & Student IDOR
  // =========================================================================
  it('12. Denies PDF download for unissued or revoked certificates and enforces Student IDOR', async () => {
    const reqCert = await certificatesService.requestCertificate(
      TENANT_A,
      { studentId: STUDENT_1, typeCode: 'BONAFIDE' },
      PRINCIPAL_ADMIN_A,
    );

    // Requested (not yet approved/issued) -> BadRequestException
    await expect(
      certificatesService.getCertificatePdf(TENANT_A, reqCert.id, PRINCIPAL_ADMIN_A),
    ).rejects.toThrow(BadRequestException);

    // Other student trying to access Student 1's certificate PDF -> ForbiddenException
    const OTHER_STUDENT: AuthenticatedPrincipal = {
      userId: 'stu-other-user-id',
      tenantId: TENANT_A,
      role: 'STUDENT',
    };
    await expect(
      certificatesService.getCertificatePdf(TENANT_A, reqCert.id, OTHER_STUDENT),
    ).rejects.toThrow(ForbiddenException);

    // Approve, issue, verify PDF works, then revoke and verify PDF blocked again
    await certificatesService.approveCertificate(TENANT_A, reqCert.id, {}, PRINCIPAL_CHECKER_A);
    await certificatesService.issueCertificate(
      TENANT_A,
      reqCert.id,
      { isDuplicate: false },
      PRINCIPAL_CHECKER_A,
    );
    const pdfBuf = await certificatesService.getCertificatePdf(
      TENANT_A,
      reqCert.id,
      PRINCIPAL_CHECKER_A,
    );
    expect(pdfBuf.byteLength).toBeGreaterThan(100);

    await certificatesService.revokeCertificate(
      TENANT_A,
      reqCert.id,
      { reason: 'Testing PDF block after revocation' },
      PRINCIPAL_CHECKER_A,
    );
    await expect(
      certificatesService.getCertificatePdf(TENANT_A, reqCert.id, PRINCIPAL_CHECKER_A),
    ).rejects.toThrow(BadRequestException);
  });

  // =========================================================================
  // TEST 13: ID Cards fail-closed secret & RBAC guard enforcement
  // =========================================================================
  it('13. Requires configured secret for ID card tokens and enforces RBAC on ID card endpoints', () => {
    const emptyConfig = { get: vi.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    expect(() => new IdCardTokenService(emptyConfig)).toThrow(
      'JWT_ACCESS_SECRET must be configured for ID card token signing',
    );

    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('idcard.generate'),
    } as unknown as Reflector;
    const guard = new IdCardPermissionGuard(reflector);

    const makeContext = (role: string) =>
      ({
        getHandler: () => () => undefined,
        getClass: () => class DummyController {},
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'u-1', tenantId: TENANT_A, role },
          }),
        }),
      }) as any;

    expect(guard.canActivate(makeContext('STAFF'))).toBe(true);
    expect(guard.canActivate(makeContext('PRINCIPAL'))).toBe(true);
    expect(() => guard.canActivate(makeContext('STUDENT'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeContext('GUARDIAN'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeContext('TEACHER'))).toThrow(ForbiddenException);
  });

  // =========================================================================
  // TEST 14: ID Cards list omits user email PII & blocks PDF for deactivated card
  // =========================================================================
  it('14. Excludes staff email PII from ID card list, generates CR80 PDF for Bangla/Unicode text, and blocks PDF after deactivation', async () => {
    const issued = await idCardsService.generateSingleCard(
      TENANT_A,
      {
        holderType: 'STAFF',
        userId: PRINCIPAL_ADMIN_A.userId,
        academicYearId: YEAR_2025,
        validityMonths: 12,
      },
      PRINCIPAL_ADMIN_A,
    );

    const listRes = await idCardsService.listCards(TENANT_A, { status: 'ACTIVE' });
    expect(listRes.data.length).toBe(1);
    expect((listRes.data[0]?.user as Record<string, unknown> | null)?.email).toBeUndefined();

    const studentCard = await idCardsService.generateSingleCard(
      TENANT_A,
      {
        holderType: 'STUDENT',
        studentId: STUDENT_1,
        sectionId: SECTION_6A,
        academicYearId: YEAR_2025,
        validityMonths: 12,
      },
      PRINCIPAL_ADMIN_A,
    );

    const pdfBuffer = await idCardsService.getIdCardPdf(TENANT_A, studentCard.id);
    expect(pdfBuffer.byteLength).toBeGreaterThan(100);

    await idCardsService.deactivateCard(
      TENANT_A,
      issued.id,
      { reason: 'Lost near campus' },
      PRINCIPAL_ADMIN_A,
    );

    await expect(idCardsService.getIdCardPdf(TENANT_A, issued.id)).rejects.toThrow(
      BadRequestException,
    );
  });
});
