import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessService } from '../../../core/access/access.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { PiiRevealService } from '../../../core/security/field-encryption/pii-reveal.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import { AuthService } from '../../auth/auth.service.js';
import { loginSchema } from '../../auth/dto/auth.dto.js';
import { AuthMailService } from '../../auth/auth-mail.service.js';
import { LockoutService } from '../../auth/lockout.service.js';
import { PasswordService } from '../../auth/password.service.js';
import { TokenService } from '../../auth/token.service.js';
import type { TwoFactorService } from '../../auth/two-factor.service.js';
import { GuardianAccessPolicy } from '../../guardians/guardian.policy.js';
import { GuardiansService } from '../../guardians/guardians.service.js';
import { StudentAccessPolicy } from '../student.policy.js';
import { StudentsService } from '../students.service.js';
import { TeacherAccessPolicy } from '../../teachers/teacher.policy.js';
import { TeachersService } from '../../teachers/teachers.service.js';

describe('Guardian Auto-Provisioning & Email/Phone Login Security Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const ACADEMIC_YEAR_ID = '33333333-3333-3333-3333-333333333333';
  const LEVEL_ID = '44444444-4444-4444-4444-444444444444';
  const SECTION_A = '55555555-5555-5555-5555-555555555555';
  const SECTION_B = '66666666-6666-6666-6666-666666666666';

  const PRINCIPAL_A: AuthenticatedPrincipal = {
    userId: 'usr_principal_a',
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };
  const PRINCIPAL_B: AuthenticatedPrincipal = {
    userId: 'usr_principal_b',
    tenantId: TENANT_B,
    role: 'PRINCIPAL',
  };

  let fieldEncryption: FieldEncryptionService;
  let passwordService: PasswordService;
  let authService: AuthService;
  let studentsService: StudentsService;

  let dbUsers: any[];
  let dbRoles: any[];
  let dbUserRoles: any[];
  let dbRefreshTokens: any[];
  let dbLockouts: any[];
  let dbStudents: any[];
  let dbGuardians: any[];
  let dbStudentGuardians: any[];
  let dbStudentEnrollments: any[];
  let dbSections: any[];
  let dbAuditLogs: any[];

  function createMockTenantDb(): TenantDbService {
    const tenants: Record<string, { id: string; status: string }> = {
      schoola: { id: TENANT_A, status: 'ACTIVE' },
      schoolb: { id: TENANT_B, status: 'ACTIVE' },
    };

    const mockDb: any = {
      runPlatform: vi.fn().mockImplementation(async (_meta: any, callback: any) => {
        const tx = {
          tenant: {
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              return tenants[where.slug] ?? null;
            }),
          },
          superAdmin: {
            findUnique: vi.fn().mockResolvedValue(null),
          },
        };
        return callback(tx);
      }),
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        const tx = {
          role: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbRoles.find((r) => {
                  if (r.tenantId !== tenantId) return false;
                  if (where?.name && r.name !== where.name) return false;
                  if (where?.deletedAt === null && r.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `role_${dbRoles.length + 1}`,
                ...data,
                deletedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              dbRoles.push(rec);
              return rec;
            }),
          },
          user: {
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              if (where.tenantId_email) {
                return (
                  dbUsers.find(
                    (u) =>
                      u.tenantId === where.tenantId_email.tenantId &&
                      u.email === where.tenantId_email.email,
                  ) ?? null
                );
              }
              return null;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbUsers.find((u) => {
                  if (u.tenantId !== tenantId) return false;
                  if (where.id && u.id !== where.id) return false;
                  if (where.phoneBidx && u.phoneBidx !== where.phoneBidx) return false;
                  if (where.email && u.email !== where.email) return false;
                  if (where.deletedAt === null && u.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `usr_${dbUsers.length + 1}`,
                twoFactorEnabled: false,
                twoFactorSecret: null,
                deletedAt: null,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              dbUsers.push(rec);
              return rec;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const id = where.tenantId_id?.id ?? where.id;
              const rec = dbUsers.find((u) => u.tenantId === tenantId && u.id === id);
              if (!rec) throw new Error('User not found');
              Object.assign(rec, data, { updatedAt: new Date() });
              return rec;
            }),
          },
          userRole: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbUserRoles.find(
                  (ur) =>
                    ur.tenantId === tenantId &&
                    ur.userId === where.userId &&
                    ur.roleId === where.roleId,
                ) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbUserRoles
                .filter((ur) => ur.tenantId === tenantId && ur.userId === where.userId)
                .map((ur) => ({
                  ...ur,
                  role: {
                    ...dbRoles.find((r) => r.id === ur.roleId),
                    rolePermissions: [],
                  },
                }));
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = { id: `ur_${dbUserRoles.length + 1}`, ...data };
              dbUserRoles.push(rec);
              return rec;
            }),
          },
          branch: {
            findMany: vi.fn().mockResolvedValue([]),
          },
          refreshToken: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `rt_${dbRefreshTokens.length + 1}`,
                isRevoked: false,
                ...data,
                createdAt: new Date(),
              };
              dbRefreshTokens.push(rec);
              return rec;
            }),
          },
          loginAttempt: {
            findFirst: vi.fn().mockResolvedValue(null),
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              const key = where?.tenantId_email_ipAddress;
              return (
                dbLockouts.find(
                  (l) =>
                    l.tenantId === (key?.tenantId ?? tenantId) &&
                    l.email === key?.email &&
                    l.ipAddress === key?.ipAddress,
                ) ?? null
              );
            }),
            upsert: vi.fn().mockImplementation(async ({ create, update }: any) => {
              const rec = { ...create, ...update };
              dbLockouts.push(rec);
              return rec;
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbLockouts.filter((l) => l.tenantId === tenantId && l.email === where?.email);
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              dbLockouts.push(data);
              return data;
            }),
            deleteMany: vi.fn().mockImplementation(async ({ where }: any) => {
              dbLockouts = dbLockouts.filter(
                (l) => !(l.tenantId === tenantId && l.email === where?.email),
              );
              return { count: 1 };
            }),
          },
          section: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbSections.find((s) => s.tenantId === tenantId && s.id === where.id) ?? null;
            }),
          },
          student: {
            count: vi.fn().mockImplementation(async () => {
              return dbStudents.filter((s) => s.tenantId === tenantId).length;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbStudents.find((s) => {
                  if (s.tenantId !== tenantId) return false;
                  if (where.birthRegNoBidx && s.birthRegNoBidx !== where.birthRegNoBidx)
                    return false;
                  if (where.deletedAt === null && s.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockResolvedValue([]),
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              const id = where.tenantId_id?.id ?? where.id;
              const student = dbStudents.find((s) => s.tenantId === tenantId && s.id === id);
              if (!student) return null;
              const guardians = dbStudentGuardians
                .filter((sg) => sg.tenantId === tenantId && sg.studentId === id && !sg.deletedAt)
                .map((sg) => ({
                  ...sg,
                  guardian: dbGuardians.find((g) => g.id === sg.guardianId) ?? null,
                }));
              return { ...student, guardians };
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `stu_${dbStudents.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbStudents.push(rec);
              return rec;
            }),
          },
          studentEnrollment: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = { id: `enr_${dbStudentEnrollments.length + 1}`, ...data };
              dbStudentEnrollments.push(rec);
              return rec;
            }),
          },
          guardian: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbGuardians.find((g) => {
                  if (g.tenantId !== tenantId) return false;
                  if (where.phoneBidx && g.phoneBidx !== where.phoneBidx) return false;
                  if (where.userId && g.userId !== where.userId) return false;
                  if (where.deletedAt === null && g.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbGuardians.filter((g) => {
                if (g.tenantId !== tenantId) return false;
                if (where?.phoneBidx && g.phoneBidx !== where.phoneBidx) return false;
                if (where?.deletedAt === null && g.deletedAt !== null) return false;
                return true;
              });
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `grd_${dbGuardians.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbGuardians.push(rec);
              return rec;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const id = where.tenantId_id?.id ?? where.id;
              const rec = dbGuardians.find((g) => g.tenantId === tenantId && g.id === id);
              if (!rec) throw new Error('Guardian not found');
              Object.assign(rec, data, { updatedAt: new Date() });
              return rec;
            }),
          },
          studentGuardian: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const rec = {
                id: `sg_${dbStudentGuardians.length + 1}`,
                ...data,
                deletedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              dbStudentGuardians.push(rec);
              return rec;
            }),
          },
          auditLog: {
            findFirst: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              dbAuditLogs.push(data);
              return data;
            }),
          },
        };
        return callback(tx);
      }),
    };
    return mockDb as unknown as TenantDbService;
  }

  beforeEach(() => {
    dbUsers = [];
    dbRoles = [];
    dbUserRoles = [];
    dbRefreshTokens = [];
    dbLockouts = [];
    dbStudents = [];
    dbGuardians = [];
    dbStudentGuardians = [];
    dbStudentEnrollments = [];
    dbSections = [
      { id: SECTION_A, tenantId: TENANT_A, name: 'A', deletedAt: null },
      { id: SECTION_B, tenantId: TENANT_B, name: 'A', deletedAt: null },
    ];
    dbAuditLogs = [];

    const mockConfig = {
      get: (key: string) => {
        if (key === 'encryptionCurrentVersion') return 'v1';
        if (key === 'encryptionKeys') {
          return wrapSecret({
            v1: '1111111111111111111111111111111111111111111111111111111111111111',
          });
        }
        if (key === 'blindIndexKey') {
          return wrapSecret('2222222222222222222222222222222222222222222222222222222222222222');
        }
        if (key === 'isProduction') return false;
        if (key === 'jwtAccessSecret' || key === 'jwtSecret') {
          return wrapSecret('test-jwt-secret-key-at-least-32-chars-long');
        }
        if (key === 'appBaseDomain' || key === 'baseHost') return 'localhost:3000';
        return undefined;
      },
    } as unknown as ConfigService;

    fieldEncryption = new FieldEncryptionService(mockConfig);
    const tenantDb = createMockTenantDb();
    const auditService = new AuditService(tenantDb);
    const accessService = new AccessService();
    const piiRevealService = {} as unknown as PiiRevealService;
    passwordService = new PasswordService();
    const tokenService = new TokenService(mockConfig);
    const lockoutService = new LockoutService();
    const twoFactorService = {} as unknown as TwoFactorService;
    const authMailService = new AuthMailService();
    const tenantResolver = {
      resolveSlugFromHost: (host?: string) => {
        if (!host) return null;
        const clean = host.split(':')[0] ?? '';
        if (clean === 'localhost') return null;
        return clean.split('.')[0] ?? null;
      },
    } as unknown as TenantResolverService;

    authService = new AuthService(
      tenantDb,
      tenantResolver,
      passwordService,
      tokenService,
      twoFactorService,
      lockoutService,
      auditService,
      authMailService,
      fieldEncryption,
    );

    const teacherPolicy = new TeacherAccessPolicy();
    const teachersService = new TeachersService(
      tenantDb,
      fieldEncryption,
      auditService,
      accessService,
      teacherPolicy,
    );
    const guardianPolicy = new GuardianAccessPolicy();
    const guardiansService = new GuardiansService(
      tenantDb,
      fieldEncryption,
      auditService,
      accessService,
      guardianPolicy,
    );
    const studentPolicy = new StudentAccessPolicy(teachersService, guardiansService);

    studentsService = new StudentsService(
      tenantDb,
      fieldEncryption,
      piiRevealService,
      auditService,
      accessService,
      studentPolicy,
      guardiansService,
      authService,
    );
  });

  describe('1. loginSchema validation (Email + Bangladeshi Mobile)', () => {
    it('accepts valid email addresses', () => {
      const parsed = loginSchema.parse({
        identifier: 'Parent@School.edu.bd',
        password: 'Password123!',
      });
      expect(parsed.identifierType).toBe('email');
      expect(parsed.email).toBe('parent@school.edu.bd');
      expect(parsed.phone).toBeUndefined();
    });

    it('accepts Bangladeshi mobile numbers in 01..., +8801..., and Bangla digits', () => {
      const p1 = loginSchema.parse({ identifier: '01711000000', password: 'Password123!' });
      expect(p1.identifierType).toBe('phone');
      expect(p1.phone).toBe('01711000000');

      const p2 = loginSchema.parse({ identifier: '+880 1711-000000', password: 'Password123!' });
      expect(p2.identifierType).toBe('phone');
      expect(p2.phone).toBe('01711000000');

      const p3 = loginSchema.parse({ identifier: '০১৭১১০০০০০০', password: 'Password123!' });
      expect(p3.identifierType).toBe('phone');
      expect(p3.phone).toBe('01711000000');
    });

    it('rejects invalid phone numbers and unknown fields (.strict())', () => {
      expect(loginSchema.safeParse({ identifier: '01211000000', password: 'x' }).success).toBe(
        false,
      );
      expect(loginSchema.safeParse({ identifier: '12345', password: 'x' }).success).toBe(false);
      expect(
        loginSchema.safeParse({
          identifier: '01711000000',
          password: 'x',
          tenantId: TENANT_B,
        }).success,
      ).toBe(false);
    });
  });

  describe('2. Student Admission Auto-Provisions Guardian + GUARDIAN User Account', () => {
    it('creates Guardian, GUARDIAN User, and StudentGuardian atomically and allows login by phone OR optional email', async () => {
      const created = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'আব্দুর রহমান',
          nameEn: 'Abdur Rahman',
          dateOfBirth: '2016-01-01',
          gender: 'MALE',
          birthRegNo: '20161234567890123',
          academicYearId: ACADEMIC_YEAR_ID,
          levelId: LEVEL_ID,
          sectionId: SECTION_A,
          rollNumber: '1',
          guardianPhone: '+8801711000000',
          guardianEmail: 'parent.abdur@gmail.com',
          allowDuplicate: false,
        },
        PRINCIPAL_A,
      );

      expect(created.guardianAccount).toBeDefined();
      expect(created.guardianAccount?.isNewAccount).toBe(true);
      expect(created.guardianAccount?.loginIdentifier).toBe('01711000000');
      expect(created.guardianAccount?.email).toBe('parent.abdur@gmail.com');
      const tempPassword = created.guardianAccount!.temporaryPassword!;
      expect(tempPassword).toBeTruthy();
      expect(tempPassword.length).toBeGreaterThanOrEqual(12);

      // Verify raw phone & temporary password are NEVER stored in audit logs
      const serializedAudits = JSON.stringify(dbAuditLogs, (_k, v) =>
        typeof v === 'bigint' ? v.toString() : v,
      );
      expect(serializedAudits).not.toContain('01711000000');
      expect(serializedAudits).not.toContain(tempPassword);

      // Guardian can log in with Bangladeshi mobile number (even in Bangla digits)
      const phoneDto = loginSchema.parse({
        identifier: '০১৭১১০০০০০০',
        password: tempPassword,
      });
      const phoneLogin = await authService.login('schoola.localhost:3000', phoneDto, '127.0.0.1');
      expect(phoneLogin.user.role).toBe('GUARDIAN');
      expect(phoneLogin.tokens?.accessToken).toBeTruthy();

      // Guardian can ALSO log in with optional email
      const emailDto = loginSchema.parse({
        identifier: 'parent.abdur@gmail.com',
        password: tempPassword,
      });
      const emailLogin = await authService.login('schoola.localhost:3000', emailDto, '127.0.0.1');
      expect(emailLogin.user.id).toBe(phoneLogin.user.id);
      expect(emailLogin.user.role).toBe('GUARDIAN');
    });

    it('reuses existing Guardian and User account when admitting a sibling with the same phone', async () => {
      const first = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'আব্দুর রহমান',
          nameEn: 'Abdur Rahman',
          dateOfBirth: '2016-01-01',
          gender: 'MALE',
          birthRegNo: '20161234567890111',
          academicYearId: ACADEMIC_YEAR_ID,
          levelId: LEVEL_ID,
          sectionId: SECTION_A,
          rollNumber: '1',
          guardianPhone: '01811223344',
          allowDuplicate: false,
        },
        PRINCIPAL_A,
      );

      const second = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'ফাতিমা আক্তার',
          nameEn: 'Fatima Akter',
          dateOfBirth: '2018-05-10',
          gender: 'FEMALE',
          birthRegNo: '20181234567890222',
          academicYearId: ACADEMIC_YEAR_ID,
          levelId: LEVEL_ID,
          sectionId: SECTION_A,
          rollNumber: '2',
          guardianPhone: '+8801811223344',
          guardianEmail: 'family@example.com',
          allowDuplicate: false,
        },
        PRINCIPAL_A,
      );

      expect(first.guardianAccount?.isNewAccount).toBe(true);
      expect(second.guardianAccount?.isNewAccount).toBe(false);
      expect(second.guardianAccount?.temporaryPassword).toBeUndefined();
      expect(second.guardianAccount?.guardianId).toBe(first.guardianAccount?.guardianId);
      expect(second.guardianAccount?.userId).toBe(first.guardianAccount?.userId);
      expect(second.guardianAccount?.email).toBe('family@example.com');
      expect(dbGuardians.filter((g) => g.tenantId === TENANT_A)).toHaveLength(1);
      expect(dbUsers.filter((u) => u.tenantId === TENANT_A)).toHaveLength(1);
    });

    it('enforces strict cross-tenant isolation on phone login and guardian auto-provisioning', async () => {
      const tenantAStudent = await studentsService.createStudent(
        TENANT_A,
        {
          nameBn: 'রহিম',
          nameEn: 'Rahim',
          dateOfBirth: '2016-02-02',
          gender: 'MALE',
          birthRegNo: '20169999999999991',
          academicYearId: ACADEMIC_YEAR_ID,
          levelId: LEVEL_ID,
          sectionId: SECTION_A,
          rollNumber: '5',
          guardianPhone: '01911223344',
          allowDuplicate: false,
        },
        PRINCIPAL_A,
      );

      const tempPasswordA = tenantAStudent.guardianAccount!.temporaryPassword!;

      // Negative test: Tenant A guardian CANNOT log in under Tenant B host
      const crossTenantDto = loginSchema.parse({
        identifier: '01911223344',
        password: tempPasswordA,
      });
      await expect(
        authService.login('schoolb.localhost:3000', crossTenantDto, '127.0.0.1'),
      ).rejects.toThrow(UnauthorizedException);

      // Negative test: Phone login is rejected on apex Platform Super Admin host
      await expect(
        authService.login('localhost:3000', crossTenantDto, '127.0.0.1'),
      ).rejects.toThrow(UnauthorizedException);

      // Tenant B admitting a student with the same phone gets its own isolated Guardian & User
      const tenantBStudent = await studentsService.createStudent(
        TENANT_B,
        {
          nameBn: 'করিম',
          nameEn: 'Karim',
          dateOfBirth: '2016-03-03',
          gender: 'MALE',
          birthRegNo: '20169999999999992',
          academicYearId: ACADEMIC_YEAR_ID,
          levelId: LEVEL_ID,
          sectionId: SECTION_B,
          rollNumber: '6',
          guardianPhone: '01911223344',
          allowDuplicate: false,
        },
        PRINCIPAL_B,
      );

      expect(tenantBStudent.guardianAccount?.isNewAccount).toBe(true);
      expect(tenantBStudent.guardianAccount?.guardianId).not.toBe(
        tenantAStudent.guardianAccount?.guardianId,
      );
      expect(tenantBStudent.guardianAccount?.userId).not.toBe(
        tenantAStudent.guardianAccount?.userId,
      );
    });
  });
});
