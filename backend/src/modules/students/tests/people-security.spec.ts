import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AccessService } from '../../../core/access/access.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { PiiRevealService } from '../../../core/security/field-encryption/pii-reveal.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { GuardianAccessPolicy } from '../../guardians/guardian.policy.js';
import { GuardiansService } from '../../guardians/guardians.service.js';
import { StudentAccessPolicy } from '../student.policy.js';
import { StudentsService } from '../students.service.js';
import { TeacherAccessPolicy } from '../../teachers/teacher.policy.js';
import { TeachersService } from '../../teachers/teachers.service.js';
import { createStudentSchema, updateStudentSchema } from '../dto/student.dto.js';
import { createTeacherSchema } from '../../teachers/dto/teacher.dto.js';
import { createGuardianSchema } from '../../guardians/dto/guardian.dto.js';

describe('People & Community Domain Security Suite (Teachers, Students, Guardians)', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const PRINCIPAL_ADMIN: AuthenticatedPrincipal = {
    userId: 'usr_admin',
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };

  const TEACHER_1: AuthenticatedPrincipal = {
    userId: 'usr_teacher_1',
    tenantId: TENANT_A,
    role: 'TEACHER',
  };

  const _CLASS_TEACHER_1: AuthenticatedPrincipal = {
    userId: 'usr_class_teacher_1',
    tenantId: TENANT_A,
    role: 'CLASS_TEACHER',
  };

  const GUARDIAN_A: AuthenticatedPrincipal = {
    userId: 'usr_guardian_a',
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const GUARDIAN_B: AuthenticatedPrincipal = {
    userId: 'usr_guardian_b',
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const STUDENT_1: AuthenticatedPrincipal = {
    userId: 'usr_student_1',
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  let fieldEncryption: FieldEncryptionService;
  let piiRevealService: PiiRevealService;
  let auditService: AuditService;
  let accessService: AccessService;
  let teachersService: TeachersService;
  let guardiansService: GuardiansService;
  let studentsService: StudentsService;

  // In-memory datastore simulating PostgreSQL tables with RLS and composite keys
  let dbTeachers: any[] = [];
  let dbStudents: any[] = [];
  let dbGuardians: any[] = [];
  let dbStudentGuardians: any[] = [];
  let dbStudentEnrollments: any[] = [];
  let dbSections: any[] = [];
  let dbSectionSubjectTeachers: any[] = [];
  let dbAuditLogs: any[] = [];

  function createMockTenantDb(): TenantDbService {
    const mockDb: any = {
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        const tx = {
          teacher: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbTeachers.find((t) => {
                  if (t.tenantId !== tenantId) return false;
                  if (where.id && t.id !== where.id) return false;
                  if (where.userId && t.userId !== where.userId) return false;
                  if (where.phoneBidx && t.phoneBidx !== where.phoneBidx) return false;
                  if (where.deletedAt === null && t.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbTeachers.filter((t) => {
                if (t.tenantId !== tenantId) return false;
                if (where?.deletedAt === null && t.deletedAt !== null) return false;
                if (where?.status && t.status !== where.status) return false;
                return true;
              });
            }),
            count: vi
              .fn()
              .mockImplementation(
                async () => dbTeachers.filter((t) => t.tenantId === tenantId).length,
              ),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: data.id || `tea_${dbTeachers.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbTeachers.push(record);
              return record;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const targetId = where.tenantId_id?.id ?? where.id;
              const idx = dbTeachers.findIndex((t) => t.id === targetId && t.tenantId === tenantId);
              if (idx === -1) throw new Error('Not found');
              dbTeachers[idx] = { ...dbTeachers[idx], ...data, updatedAt: new Date() };
              return dbTeachers[idx];
            }),
          },
          guardian: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbGuardians.find((g) => {
                  if (g.tenantId !== tenantId) return false;
                  if (where.id && g.id !== where.id) return false;
                  if (where.userId && g.userId !== where.userId) return false;
                  if (where.phoneBidx && g.phoneBidx !== where.phoneBidx) return false;
                  if (where.deletedAt === null && g.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbGuardians.filter((g) => {
                if (g.tenantId !== tenantId) return false;
                if (where?.deletedAt === null && g.deletedAt !== null) return false;
                if (where?.phoneBidx && g.phoneBidx !== where.phoneBidx) return false;
                return true;
              });
            }),
            count: vi
              .fn()
              .mockImplementation(
                async () => dbGuardians.filter((g) => g.tenantId === tenantId).length,
              ),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: data.id || `gua_${dbGuardians.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbGuardians.push(record);
              return record;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const targetId = where.tenantId_id?.id ?? where.id;
              const idx = dbGuardians.findIndex(
                (g) => g.id === targetId && g.tenantId === tenantId,
              );
              if (idx === -1) throw new Error('Not found');
              dbGuardians[idx] = { ...dbGuardians[idx], ...data, updatedAt: new Date() };
              return dbGuardians[idx];
            }),
          },
          student: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbStudents.find((s) => {
                  if (s.tenantId !== tenantId) return false;
                  if (where.id && s.id !== where.id) return false;
                  if (where.userId && s.userId !== where.userId) return false;
                  if (where.birthRegNoBidx && s.birthRegNoBidx !== where.birthRegNoBidx)
                    return false;
                  if (where.deletedAt === null && s.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              const targetId = where.tenantId_id?.id ?? where.id;
              const student = dbStudents.find((s) => s.id === targetId && s.tenantId === tenantId);
              if (!student) return null;
              const guardians = dbStudentGuardians
                .filter((sg) => sg.studentId === student.id && sg.deletedAt === null)
                .map((sg) => ({
                  ...sg,
                  guardian: dbGuardians.find((g) => g.id === sg.guardianId)!,
                }));
              return { ...student, guardians };
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbStudents
                .filter((s) => {
                  if (s.tenantId !== tenantId) return false;
                  if (where?.deletedAt === null && s.deletedAt !== null) return false;
                  if (where?.id?.in && !where.id.in.includes(s.id)) return false;
                  if (where?.userId && s.userId !== where.userId) return false;
                  if (where?.currentSectionId) {
                    if (
                      typeof where.currentSectionId === 'string' &&
                      s.currentSectionId !== where.currentSectionId
                    ) {
                      return false;
                    }
                    if (
                      where.currentSectionId.in &&
                      !where.currentSectionId.in.includes(s.currentSectionId)
                    ) {
                      return false;
                    }
                  }
                  if (where?.birthRegNoBidx && s.birthRegNoBidx !== where.birthRegNoBidx)
                    return false;
                  return true;
                })
                .map((s) => {
                  const guardians = dbStudentGuardians
                    .filter((sg) => sg.studentId === s.id && sg.deletedAt === null)
                    .map((sg) => ({
                      ...sg,
                      guardian: dbGuardians.find((g) => g.id === sg.guardianId)!,
                    }));
                  return { ...s, guardians };
                });
            }),
            count: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbStudents.filter((s) => {
                if (s.tenantId !== tenantId) return false;
                if (where?.deletedAt === null && s.deletedAt !== null) return false;
                if (where?.id?.in && !where.id.in.includes(s.id)) return false;
                if (where?.currentSectionId && s.currentSectionId !== where.currentSectionId)
                  return false;
                return true;
              }).length;
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: data.id || `stu_${dbStudents.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudents.push(record);
              return record;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const targetId = where.tenantId_id?.id ?? where.id;
              const idx = dbStudents.findIndex((s) => s.id === targetId && s.tenantId === tenantId);
              if (idx === -1) throw new Error('Not found');
              dbStudents[idx] = { ...dbStudents[idx], ...data, updatedAt: new Date() };
              return dbStudents[idx];
            }),
          },
          studentGuardian: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbStudentGuardians.find((sg) => {
                  if (sg.tenantId !== tenantId) return false;
                  if (where.studentId && sg.studentId !== where.studentId) return false;
                  if (where.guardianId && sg.guardianId !== where.guardianId) return false;
                  if (where.deletedAt === null && sg.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbStudentGuardians.filter((sg) => {
                if (sg.tenantId !== tenantId) return false;
                if (
                  where?.studentId &&
                  typeof where.studentId === 'string' &&
                  sg.studentId !== where.studentId
                )
                  return false;
                if (where?.studentId?.not && sg.studentId === where.studentId.not) return false;
                if (
                  where?.guardianId &&
                  typeof where.guardianId === 'string' &&
                  sg.guardianId !== where.guardianId
                )
                  return false;
                if (where?.guardianId?.in && !where.guardianId.in.includes(sg.guardianId))
                  return false;
                if (where?.deletedAt === null && sg.deletedAt !== null) return false;
                return true;
              });
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `sg_${dbStudentGuardians.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudentGuardians.push(record);
              return record;
            }),
            upsert: vi.fn().mockImplementation(async ({ where, create, update }: any) => {
              const key = where.tenantId_studentId_guardianId;
              const idx = dbStudentGuardians.findIndex(
                (sg) =>
                  sg.tenantId === key.tenantId &&
                  sg.studentId === key.studentId &&
                  sg.guardianId === key.guardianId,
              );
              if (idx >= 0) {
                dbStudentGuardians[idx] = {
                  ...dbStudentGuardians[idx],
                  ...update,
                  updatedAt: new Date(),
                };
                return dbStudentGuardians[idx];
              }
              const record = {
                id: `sg_${dbStudentGuardians.length + 1}`,
                ...create,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudentGuardians.push(record);
              return record;
            }),
            updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
              let updated = 0;
              for (const sg of dbStudentGuardians) {
                if (sg.tenantId === tenantId && sg.studentId === where.studentId) {
                  Object.assign(sg, data);
                  updated++;
                }
              }
              return { count: updated };
            }),
          },
          studentEnrollment: {
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbStudentEnrollments.filter((se) => {
                if (se.tenantId !== tenantId) return false;
                if (where.studentId && se.studentId !== where.studentId) return false;
                if (where.deletedAt === null && se.deletedAt !== null) return false;
                return true;
              });
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `se_${dbStudentEnrollments.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudentEnrollments.push(record);
              return record;
            }),
            updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
              let count = 0;
              for (const se of dbStudentEnrollments) {
                if (
                  se.tenantId === tenantId &&
                  se.studentId === where.studentId &&
                  se.status === where.status
                ) {
                  Object.assign(se, data);
                  count++;
                }
              }
              return { count };
            }),
            upsert: vi.fn().mockImplementation(async ({ create }: any) => {
              const record = {
                id: `se_${dbStudentEnrollments.length + 1}`,
                ...create,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudentEnrollments.push(record);
              return record;
            }),
          },
          section: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbSections.find((s) => {
                  if (s.tenantId !== tenantId) return false;
                  if (where.id && s.id !== where.id) return false;
                  if (where.classTeacherId && s.classTeacherId !== where.classTeacherId)
                    return false;
                  if (where.deletedAt === null && s.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbSections.filter((s) => {
                if (s.tenantId !== tenantId) return false;
                if (where.classTeacherId && s.classTeacherId !== where.classTeacherId) return false;
                return true;
              });
            }),
          },
          sectionSubjectTeacher: {
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbSectionSubjectTeachers.filter((st) => {
                if (st.tenantId !== tenantId) return false;
                if (where.teacherId && st.teacherId !== where.teacherId) return false;
                return true;
              });
            }),
          },
          academicYear: {
            findFirst: vi.fn().mockResolvedValue({ id: 'ay_2026', name: 'Academic Year 2026' }),
          },
          userRole: {
            count: vi.fn().mockImplementation(async ({ where }: any) => {
              if (where?.userId === 'usr_unauthorized_teacher') return 0;
              return 1;
            }),
          },
        };

        return callback(tx);
      }),
      runWithTenant: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        return mockDb.run(tenantId, callback);
      }),
    };
    return mockDb as unknown as TenantDbService;
  }

  beforeEach(() => {
    dbTeachers = [];
    dbStudents = [];
    dbGuardians = [];
    dbStudentGuardians = [];
    dbStudentEnrollments = [];
    dbSections = [];
    dbSectionSubjectTeachers = [];
    dbAuditLogs = [];

    const mockConfig = {
      get: (key: string) => {
        if (key === 'encryptionKey')
          return wrapSecret('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');
        if (key === 'encryptionCurrentVersion') return 'v2';
        if (key === 'encryptionKeys') {
          return wrapSecret({
            v1: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            v2: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
          });
        }
        if (key === 'blindIndexKey')
          return wrapSecret('a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90');
        return null;
      },
    } as unknown as ConfigService;

    fieldEncryption = new FieldEncryptionService(mockConfig);

    auditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        dbAuditLogs.push(entry);
        return { id: `audit_${dbAuditLogs.length}`, ...entry };
      }),
    } as unknown as AuditService;

    const mockTenantDb = createMockTenantDb();

    piiRevealService = new PiiRevealService(fieldEncryption, auditService, mockTenantDb);
    accessService = new AccessService();

    const teacherPolicy = new TeacherAccessPolicy();
    teachersService = new TeachersService(
      mockTenantDb,
      fieldEncryption,
      auditService,
      accessService,
      teacherPolicy,
    );
    teachersService.onModuleInit();

    const guardianPolicy = new GuardianAccessPolicy();
    guardiansService = new GuardiansService(
      mockTenantDb,
      fieldEncryption,
      auditService,
      accessService,
      guardianPolicy,
    );
    guardiansService.onModuleInit();

    const studentPolicy = new StudentAccessPolicy(teachersService, guardiansService);
    studentsService = new StudentsService(
      mockTenantDb,
      fieldEncryption,
      piiRevealService,
      auditService,
      accessService,
      studentPolicy,
      guardiansService,
    );
    studentsService.onModuleInit();

    // Populate mock sections
    dbSections = [
      {
        id: 'sec_10A',
        tenantId: TENANT_A,
        name: '10-A',
        classTeacherId: 'tea_ct1',
        deletedAt: null,
      },
      {
        id: 'sec_10B',
        tenantId: TENANT_A,
        name: '10-B',
        classTeacherId: 'tea_other',
        deletedAt: null,
      },
    ];
  });

  describe('1. Sensitive Field Encryption & Raw Database Inspection', () => {
    it('stores phone, NID, and birth registration number strictly encrypted in raw database', async () => {
      // 1. Create Teacher
      const teacher = await teachersService.createTeacher(
        TENANT_A,
        {
          nameBn: 'আব্দুল করিম',
          nameEn: 'Abdul Karim',
          designation: 'Senior Teacher',
          qualification: 'M.Sc in Physics',
          joiningDate: '2024-01-01',
          phone: '01712345678',
          subjects: ['PHYSICS'],
        },
        PRINCIPAL_ADMIN,
      );

      // 2. Create Guardian
      const guardian = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Mohammad Rahim',
          relationshipType: 'FATHER',
          phone: '01812345678',
          nid: '19851234567890123',
        },
        PRINCIPAL_ADMIN,
      );

      // 3. Create Student
      const student = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'রাকিব হাসান',
          nameEn: 'Rakib Hasan',
          dateOfBirth: '2010-05-15',
          gender: 'MALE',
          birthRegNo: '20101234567890123',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
          guardianId: guardian.id,
        },
        PRINCIPAL_ADMIN,
      );

      // INSPECT RAW DATABASE TABLES
      const rawTeacher = dbTeachers.find((t) => t.id === teacher.id)!;
      const rawGuardian = dbGuardians.find((g) => g.id === guardian.id)!;
      const rawStudent = dbStudents.find((s) => s.id === student.id)!;

      // Assert Teacher raw phone is encrypted bundle, NOT plaintext
      expect(rawTeacher.phone).toMatch(/^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(rawTeacher.phone).not.toContain('01712345678');
      expect(rawTeacher.phoneBidx).toHaveLength(64);

      // Assert Guardian raw phone and NID are encrypted
      expect(rawGuardian.phone).toMatch(/^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(rawGuardian.phone).not.toContain('01812345678');
      expect(rawGuardian.nid).toMatch(/^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(rawGuardian.nid).not.toContain('19851234567890123');

      // Assert Student raw birthRegNo is encrypted
      expect(rawStudent.birthRegNo).toMatch(/^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(rawStudent.birthRegNo).not.toContain('20101234567890123');
      expect(rawStudent.birthRegNoBidx).toHaveLength(64);
    });

    it('masks sensitive fields by default in returned API profiles', async () => {
      const student = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'রাকিব হাসান',
          nameEn: 'Rakib Hasan',
          dateOfBirth: '2010-05-15',
          gender: 'MALE',
          birthRegNo: '20101234567890123',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      // Returned profile must display masked birth registration number
      expect(student.birthRegNo).toBe('2010**********123');
    });
  });

  describe('2. PII Reveal Authorization & Auditing', () => {
    it('reveals plaintext only with pii.reveal permission and audits the reveal with zero plaintext', async () => {
      const student = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'রাকিব হাসান',
          nameEn: 'Rakib Hasan',
          dateOfBirth: '2010-05-15',
          gender: 'MALE',
          birthRegNo: '20101234567890123',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      // Authorized Principal reveals birthRegNo
      const revealResult = await studentsService.revealStudentPii(
        TENANT_A,
        student.id,
        'birthRegNo',
        PRINCIPAL_ADMIN,
        'Verifying birth certificate for board registration',
        '10.0.0.1',
      );

      expect(revealResult.value).toBe('20101234567890123');

      // Verify audit record
      const revealAudit = dbAuditLogs.find((a) => a.action === 'PII_REVEALED');
      expect(revealAudit).toBeDefined();
      expect(revealAudit.entityType).toBe('Student');
      expect(revealAudit.entityId).toBe(student.id);
      expect(revealAudit.userId).toBe(PRINCIPAL_ADMIN.userId);

      // Plaintext MUST NEVER appear in audit log payload
      expect(JSON.stringify(revealAudit)).not.toContain('20101234567890123');
    });

    it('rejects reveal without pii.reveal permission with 403 Forbidden', async () => {
      const student = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'রাকিব হাসান',
          nameEn: 'Rakib Hasan',
          dateOfBirth: '2010-05-15',
          gender: 'MALE',
          birthRegNo: '20101234567890123',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      const unauthorizedTeacher: AuthenticatedPrincipal = {
        userId: 'usr_unauthorized_teacher',
        tenantId: TENANT_A,
        role: 'TEACHER',
      };

      await expect(
        studentsService.revealStudentPii(
          TENANT_A,
          student.id,
          'birthRegNo',
          unauthorizedTeacher,
          'Curiosity',
        ),
      ).rejects.toThrowError(/explicit permission "pii.reveal" is required/i);
    });
  });

  describe('3. Object-Level Access Control & IDOR Leak Prevention', () => {
    it('guardian cannot read another family child (404 on ID guess, omitted from list)', async () => {
      // 1. Create Guardian A and Child A
      const guardianA = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Guardian Alpha',
          relationshipType: 'FATHER',
          phone: '01711111111',
          userId: GUARDIAN_A.userId,
        },
        PRINCIPAL_ADMIN,
      );

      const studentA = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'সন্তান এ',
          nameEn: 'Child Alpha',
          dateOfBirth: '2012-01-01',
          gender: 'MALE',
          birthRegNo: '20121111111111111',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '10',
          guardianId: guardianA.id,
        },
        PRINCIPAL_ADMIN,
      );

      // 2. Create Guardian B and Child B
      const guardianB = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Guardian Beta',
          relationshipType: 'MOTHER',
          phone: '01722222222',
          userId: GUARDIAN_B.userId,
        },
        PRINCIPAL_ADMIN,
      );

      const studentB = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'সন্তান বি',
          nameEn: 'Child Beta',
          dateOfBirth: '2012-02-02',
          gender: 'FEMALE',
          birthRegNo: '20122222222222222',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '11',
          guardianId: guardianB.id,
        },
        PRINCIPAL_ADMIN,
      );

      // Guardian A views Child A -> SUCCEEDS
      const childA = await studentsService.getStudent(TENANT_A, studentA.id, GUARDIAN_A);
      expect(childA.id).toBe(studentA.id);

      // IDOR TEST: Guardian A attempts to view Child B by ID -> 404 NOT FOUND (NEVER 403)
      await expect(
        studentsService.getStudent(TENANT_A, studentB.id, GUARDIAN_A),
      ).rejects.toThrowError(/Student not found/);

      // LIST TEST: Guardian A lists students -> Only Child A is returned
      const listA = await studentsService.listStudents(
        TENANT_A,
        { page: 1, limit: 20 },
        GUARDIAN_A,
      );
      expect(listA.data).toHaveLength(1);
      expect(listA.data[0]!.id).toBe(studentA.id);
    });

    it('teacher cannot read students in unassigned classes/sections', async () => {
      // Teacher 1 teaches in sec_10A
      dbTeachers.push({
        id: 'tea_1',
        tenantId: TENANT_A,
        userId: TEACHER_1.userId,
        nameEn: 'Subject Teacher',
        deletedAt: null,
      });

      dbSectionSubjectTeachers.push({
        id: 'st_1',
        tenantId: TENANT_A,
        teacherId: 'tea_1',
        sectionId: 'sec_10A',
        deletedAt: null,
      });

      const sec10A = dbSections.find((s) => s.id === 'sec_10A');
      if (sec10A) {
        sec10A.classTeacherId = 'tea_1';
      }

      // Student in sec_10A (Assigned)
      const student10A = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'ছাত্র ১০এ',
          nameEn: 'Student 10A',
          dateOfBirth: '2011-01-01',
          gender: 'MALE',
          birthRegNo: '20111111111111111',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      // Student in sec_10B (Unassigned)
      const student10B = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'ছাত্র ১০বি',
          nameEn: 'Student 10B',
          dateOfBirth: '2011-02-02',
          gender: 'FEMALE',
          birthRegNo: '20112222222222222',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10B',
          rollNumber: '2',
        },
        PRINCIPAL_ADMIN,
      );

      // Teacher 1 can read student in sec_10A
      const read10A = await studentsService.getStudent(TENANT_A, student10A.id, TEACHER_1);
      expect(read10A.id).toBe(student10A.id);

      // Teacher 1 cannot read student in sec_10B -> 404 NOT FOUND
      await expect(
        studentsService.getStudent(TENANT_A, student10B.id, TEACHER_1),
      ).rejects.toThrowError(/Student not found/);

      // List query filters only assigned sections
      const list = await studentsService.listStudents(TENANT_A, { page: 1, limit: 20 }, TEACHER_1);
      expect(list.data.every((s) => s.currentSectionId === 'sec_10A')).toBe(true);
      expect(list.data.some((s) => s.id === student10B.id)).toBe(false);
    });

    it('student can read only their own profile and cannot read classmates', async () => {
      // Student 1
      const student1 = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'নিজ শিক্ষার্থী',
          nameEn: 'Self Student',
          dateOfBirth: '2011-03-03',
          gender: 'MALE',
          birthRegNo: '20113333333333333',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '3',
          userId: STUDENT_1.userId,
        },
        PRINCIPAL_ADMIN,
      );

      // Classmate in same section
      const classmate = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'সহপাঠী শিক্ষার্থী',
          nameEn: 'Classmate Student',
          dateOfBirth: '2011-04-04',
          gender: 'FEMALE',
          birthRegNo: '20114444444444444',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '4',
        },
        PRINCIPAL_ADMIN,
      );

      // Student 1 can read self
      const self = await studentsService.getStudent(TENANT_A, student1.id, STUDENT_1);
      expect(self.id).toBe(student1.id);

      // Student 1 cannot read classmate -> 404 NOT FOUND
      await expect(
        studentsService.getStudent(TENANT_A, classmate.id, STUDENT_1),
      ).rejects.toThrowError(/Student not found/);

      // Student 1 list query returns only self
      const list = await studentsService.listStudents(TENANT_A, { page: 1, limit: 20 }, STUDENT_1);
      expect(list.data).toHaveLength(1);
      expect(list.data[0]!.id).toBe(student1.id);
    });
  });

  describe('4. Cross-Tenant Isolation', () => {
    it('blocks access to students across tenants', async () => {
      // Student in Tenant A
      const studentA = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'টেন্যান্ট এ ছাত্র',
          nameEn: 'Tenant A Student',
          dateOfBirth: '2012-05-05',
          gender: 'MALE',
          birthRegNo: '20125555555555555',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '5',
        },
        PRINCIPAL_ADMIN,
      );

      const principalTenantB: AuthenticatedPrincipal = {
        userId: 'usr_admin_b',
        tenantId: TENANT_B,
        role: 'PRINCIPAL',
      };

      // Tenant B principal attempting to access Tenant A student
      await expect(
        studentsService.getStudent(TENANT_B, studentA.id, principalTenantB),
      ).rejects.toThrowError(/Student not found/);
    });
  });

  describe('5. Duplicate Detection Engine', () => {
    it('detects duplicate student by matching birth registration number and blocks creation', async () => {
      // Register first student
      await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'প্রথম ছাত্র',
          nameEn: 'First Student',
          dateOfBirth: '2013-01-01',
          gender: 'MALE',
          birthRegNo: '20130000000000001',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      // Attempt duplicate admission with same birthRegNo (with dashes and Bangla numerals)
      await expect(
        studentsService.createStudent(
          TENANT_A,
          {
            nameBn: 'নকল ছাত্র',
            nameEn: 'Duplicate Student',
            dateOfBirth: '2013-01-01',
            gender: 'MALE',
            birthRegNo: '২০১৩০০০০০০০০০০০০১', // Same number in Bangla digits (17 chars)
            academicYearId: '11111111-1111-1111-1111-111111111111',
            levelId: '22222222-2222-2222-2222-222222222222',
            sectionId: 'sec_10A',
            rollNumber: '2',
          },
          PRINCIPAL_ADMIN,
        ),
      ).rejects.toThrowError(/Potential duplicate student detected/);
    });

    it('allows duplicate bypass only when allowDuplicate flag is explicitly enabled', async () => {
      await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'প্রথম ছাত্র ২',
          nameEn: 'First Student 2',
          dateOfBirth: '2013-02-02',
          gender: 'MALE',
          birthRegNo: '20130000000000002',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
        },
        PRINCIPAL_ADMIN,
      );

      // With allowDuplicate = true
      const twinStudent = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'দ্বিতীয় ছাত্র ২',
          nameEn: 'Second Student 2',
          dateOfBirth: '2013-02-02',
          gender: 'MALE',
          birthRegNo: '20130000000000002',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '2',
          allowDuplicate: true,
        },
        PRINCIPAL_ADMIN,
      );

      expect(twinStudent).toBeDefined();
    });
  });

  describe('6. Sibling Derivation Algorithm', () => {
    it('correctly identifies siblings who share one or more active guardians', async () => {
      // 1. Create a parent guardian
      const father = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Abul Hossain',
          relationshipType: 'FATHER',
          phone: '01799999999',
        },
        PRINCIPAL_ADMIN,
      );

      // 2. Create Sibling 1
      const student1 = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'ভাই ১',
          nameEn: 'Sibling One',
          dateOfBirth: '2010-01-01',
          gender: 'MALE',
          birthRegNo: '20109999999999991',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '1',
          guardianId: father.id,
        },
        PRINCIPAL_ADMIN,
      );

      // 3. Create Sibling 2 linked to same guardian
      const student2 = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'ভাই ২',
          nameEn: 'Sibling Two',
          dateOfBirth: '2012-02-02',
          gender: 'FEMALE',
          birthRegNo: '20129999999999992',
          academicYearId: '11111111-1111-1111-1111-111111111111',
          levelId: '22222222-2222-2222-2222-222222222222',
          sectionId: 'sec_10A',
          rollNumber: '2',
          guardianId: father.id,
        },
        PRINCIPAL_ADMIN,
      );

      // Query siblings for Student 1
      const siblingsOf1 = await guardiansService.getStudentSiblings(TENANT_A, student1.id);
      expect(siblingsOf1).toHaveLength(1);
      expect(siblingsOf1[0]!.studentId).toBe(student2.id);
      expect(siblingsOf1[0]!.sharedGuardianIds).toContain(father.id);

      // Query siblings for Student 2
      const siblingsOf2 = await guardiansService.getStudentSiblings(TENANT_A, student2.id);
      expect(siblingsOf2).toHaveLength(1);
      expect(siblingsOf2[0]!.studentId).toBe(student1.id);
    });
  });

  describe('7. Annual Enrollment History Immutability', () => {
    it('appends annual enrollments without overwriting historical records', async () => {
      const student = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'উত্তীর্ণ ছাত্র',
          nameEn: 'Promoted Student',
          dateOfBirth: '2011-01-01',
          gender: 'MALE',
          birthRegNo: '20118888888888881',
          academicYearId: 'ay_2025',
          levelId: 'lvl_class_9',
          sectionId: 'sec_10A',
          rollNumber: '5',
        },
        PRINCIPAL_ADMIN,
      );

      // Year 1 enrollment exists
      expect(dbStudentEnrollments.filter((e) => e.studentId === student.id)).toHaveLength(1);

      // Promote to Class 10 in Academic Year 2026
      await studentsService.enrollStudent(
        TENANT_A,
        student.id,
        {
          academicYearId: 'ay_2026',
          levelId: 'lvl_class_10',
          sectionId: 'sec_10A',
          rollNumber: '2',
          status: 'ACTIVE',
        },
        PRINCIPAL_ADMIN,
      );

      // Both historical enrollment records MUST exist in the database!
      const allEnrollments = dbStudentEnrollments.filter((e) => e.studentId === student.id);
      expect(allEnrollments).toHaveLength(2);

      // Year 2025 record status updated to COMPLETED
      const year2025 = allEnrollments.find((e) => e.academicYearId === 'ay_2025');
      expect(year2025?.status).toBe('COMPLETED');
      expect(year2025?.rollNumber).toBe('5');

      // Year 2026 record created as ACTIVE
      const year2026 = allEnrollments.find((e) => e.academicYearId === 'ay_2026');
      expect(year2026?.status).toBe('ACTIVE');
      expect(year2026?.rollNumber).toBe('2');

      // Active cached pointers on student model updated
      const rawStudent = dbStudents.find((s) => s.id === student.id);
      expect(rawStudent.currentAcademicYearId).toBe('ay_2026');
      expect(rawStudent.currentRollNumber).toBe('2');
    });
  });

  describe('8. Mass Assignment Rejection (.strict() schemas)', () => {
    it('rejects unknown or privileged fields like tenantId or status in input schemas', () => {
      // 1. Student Creation: rejecting tenantId
      const maliciousStudent = {
        nameBn: 'ছাত্র',
        nameEn: 'Student',
        dateOfBirth: '2012-01-01',
        gender: 'MALE',
        birthRegNo: '20121234567890123',
        academicYearId: '11111111-1111-1111-1111-111111111111',
        levelId: '22222222-2222-2222-2222-222222222222',
        sectionId: 'sec_10A',
        rollNumber: '1',
        tenantId: 'evil_tenant', // Mass assignment attack
      };
      expect(() => createStudentSchema.parse(maliciousStudent)).toThrow();

      // 2. Student Update: rejecting status escalation
      const maliciousUpdate = {
        nameEn: 'Hacked Name',
        tenantId: 'hacked_tenant',
        role: 'SUPER_ADMIN',
      };
      expect(() => updateStudentSchema.parse(maliciousUpdate)).toThrow();

      // 3. Teacher Creation: rejecting status escalation
      const maliciousTeacher = {
        nameBn: 'শিক্ষক',
        nameEn: 'Teacher',
        designation: 'Assistant Teacher',
        qualification: 'B.Sc',
        joiningDate: '2024-01-01',
        phone: '01712345678',
        status: 'SUPER_ADMIN',
      };
      expect(() => createTeacherSchema.parse(maliciousTeacher)).toThrow();

      // 4. Guardian Creation: rejecting injected fields
      const maliciousGuardian = {
        nameEn: 'Guardian',
        relationshipType: 'FATHER',
        phone: '01712345678',
        isAdmin: true,
      };
      expect(() => createGuardianSchema.parse(maliciousGuardian)).toThrow();
    });

    it('returns accurate linkedStudentsCount in listGuardians for multi-child guardians', async () => {
      const g1 = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Father Multi',
          nameBn: 'পিতা',
          relationshipType: 'FATHER',
          phone: '01711223344',
        },
        PRINCIPAL_ADMIN,
      );
      const g2 = await guardiansService.createGuardian(
        TENANT_A,
        {
          nameEn: 'Mother Zero',
          nameBn: 'মাতা',
          relationshipType: 'MOTHER',
          phone: '01799887766',
        },
        PRINCIPAL_ADMIN,
      );

      dbStudentGuardians.push(
        { id: 'sg-c1', tenantId: TENANT_A, guardianId: g1.id, studentId: 's-c1', deletedAt: null },
        { id: 'sg-c2', tenantId: TENANT_A, guardianId: g1.id, studentId: 's-c2', deletedAt: null },
        {
          id: 'sg-del',
          tenantId: TENANT_A,
          guardianId: g2.id,
          studentId: 's-del',
          deletedAt: new Date(),
        },
      );

      const list = await guardiansService.listGuardians(
        TENANT_A,
        { page: 1, limit: 20 },
        PRINCIPAL_ADMIN,
      );
      const row1 = list.data.find((g) => g.id === g1.id);
      const row2 = list.data.find((g) => g.id === g2.id);
      expect(row1?.linkedStudentsCount).toBe(2);
      expect(row2?.linkedStudentsCount).toBe(0);
    });
  });
});
