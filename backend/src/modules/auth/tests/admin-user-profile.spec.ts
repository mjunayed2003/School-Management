import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import { AuthService } from '../auth.service.js';
import {
  adminSetTwoFactorSchema,
  changePasswordSchema,
  confirmTwoFactorSchema,
  createCustomRoleSchema,
  disableTwoFactorSchema,
} from '../dto/auth.dto.js';
import type { AuthMailService } from '../auth-mail.service.js';
import type { LockoutService } from '../lockout.service.js';
import type { PasswordService } from '../password.service.js';
import type { TokenService } from '../token.service.js';
import type { TwoFactorService } from '../two-factor.service.js';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TARGET_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('AuthService.getTenantUserFullProfile', () => {
  it('returns full user profile, masks NID, omits secrets, and records an audit log', async () => {
    const auditRecord = vi.fn().mockResolvedValue(undefined);
    const decryptField = vi.fn((val: string) => {
      if (val === 'enc:phone') return '+8801711000001';
      if (val === 'enc:nid') return '19951234567890123';
      return val;
    });

    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          user: {
            findFirst: vi.fn().mockResolvedValue({
              id: TARGET_USER_ID,
              fullName: 'Teacher Rahman',
              email: 'rahman@school.edu.bd',
              phone: 'enc:phone',
              nid: 'enc:nid',
              birthRegNo: null,
              status: 'ACTIVE',
              twoFactorEnabled: true,
              createdAt: new Date('2026-01-10T00:00:00Z'),
              updatedAt: new Date('2026-12-01T00:00:00Z'),
              userRoles: [
                {
                  role: {
                    id: 'role-1',
                    name: 'TEACHER',
                    description: 'Faculty Teacher',
                    rolePermissions: [
                      { permission: { code: 'attendance.mark' } },
                      { permission: { code: 'student.read' } },
                    ],
                  },
                },
              ],
              teacherProfile: {
                id: 'teacher-1',
                nameEn: 'Teacher Rahman',
                nameBn: 'শিক্ষক রহমান',
                designation: 'Senior Teacher',
                qualification: 'M.Sc in Math',
                subjects: ['Mathematics'],
                joiningDate: new Date('2024-02-01T00:00:00Z'),
                phone: 'enc:phone',
                email: 'rahman@school.edu.bd',
                status: 'ACTIVE',
                deletedAt: null,
                sectionsAsClassTeacher: [
                  { id: 'sec-1', name: 'A', level: { name: 'Class 10', nameBn: 'দশম' } },
                ],
                subjectAssignments: [],
              },
              studentProfile: null,
              guardianProfile: null,
              staffAttendanceSchedule: {
                shiftName: 'Morning 10-1',
                startTime: '10:00',
                endTime: '13:00',
                weeklyOffDays: ['FRIDAY'],
                useInstitutionOffDays: false,
              },
            }),
          },
          staffAttendanceRecord: {
            findMany: vi
              .fn()
              .mockResolvedValue([{ status: 'PRESENT' }, { status: 'LATE' }, { status: 'ABSENT' }]),
          },
          refreshToken: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: 'sess-1',
                deviceInfo: 'Chrome Linux',
                ipAddress: '127.0.0.1',
                lastUsedAt: new Date('2026-12-09T10:00:00Z'),
                createdAt: new Date('2026-12-09T09:00:00Z'),
                expiresAt: new Date('2026-12-16T09:00:00Z'),
              },
            ]),
          },
          auditLog: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: 'aud-1',
                action: 'USER_LOGIN',
                entityType: 'User',
                ipAddress: '127.0.0.1',
                createdAt: new Date('2026-12-09T09:00:00Z'),
              },
            ]),
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new AuthService(
      tenantDb,
      {} as TenantResolverService,
      {} as PasswordService,
      {} as TokenService,
      {} as TwoFactorService,
      {} as LockoutService,
      { record: auditRecord } as unknown as AuditService,
      {} as AuthMailService,
      { decryptField } as unknown as FieldEncryptionService,
    );

    const profile = await service.getTenantUserFullProfile(TENANT_A, TARGET_USER_ID, {
      userId: ADMIN_ID,
      role: 'PRINCIPAL',
      ipAddress: '127.0.0.1',
    });

    expect(profile.account.fullName).toBe('Teacher Rahman');
    expect(profile.account.phone).toBe('+8801711000001');
    expect(profile.account.maskedNid).toMatch(/^19\*+123$/);
    expect('passwordHash' in profile.account).toBe(false);
    expect('twoFactorSecret' in profile.account).toBe(false);
    expect(profile.permissions).toEqual(['attendance.mark', 'student.read']);
    expect(profile.shift?.startTime).toBe('10:00');
    expect(profile.monthlyAttendance.presentDays).toBe(1);
    expect(profile.monthlyAttendance.lateDays).toBe(1);
    expect(profile.monthlyAttendance.absentDays).toBe(1);
    expect(auditRecord).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: TENANT_A,
        userId: ADMIN_ID,
        action: 'USER_PROFILE_VIEWED',
        entityId: TARGET_USER_ID,
      }),
    );
  });

  it('throws NotFoundException when target user does not exist in caller tenant (cross-tenant isolation)', async () => {
    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          user: { findFirst: vi.fn().mockResolvedValue(null) },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new AuthService(
      tenantDb,
      {} as TenantResolverService,
      {} as PasswordService,
      {} as TokenService,
      {} as TwoFactorService,
      {} as LockoutService,
      { record: vi.fn() } as unknown as AuditService,
      {} as AuthMailService,
    );

    await expect(
      service.getTenantUserFullProfile(TENANT_A, TARGET_USER_ID, {
        userId: ADMIN_ID,
        role: 'PRINCIPAL',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('Admin Users, Roles & 2FA Strict Schema Validation', () => {
  it('rejects unknown fields and short role names in createCustomRoleSchema', () => {
    expect(() =>
      createCustomRoleSchema.parse({
        name: 'Exam Coord',
        permissionCodes: ['results.read'],
        tenantId: TENANT_A,
      }),
    ).toThrow();
    expect(() => createCustomRoleSchema.parse({ name: 'A', permissionCodes: [] })).toThrow();
    expect(
      createCustomRoleSchema.parse({
        name: '  Exam Coordinator  ',
        description: 'Manages exams',
        permissionCodes: ['results.read'],
      }),
    ).toEqual({
      name: 'Exam Coordinator',
      description: 'Manages exams',
      permissionCodes: ['results.read'],
    });
  });

  it('rejects non-boolean enabled strings and unknown fields in adminSetTwoFactorSchema', () => {
    expect(() => adminSetTwoFactorSchema.parse({ enabled: 'false' })).toThrow();
    expect(() =>
      adminSetTwoFactorSchema.parse({ enabled: true, targetUserId: TARGET_USER_ID }),
    ).toThrow();
    expect(adminSetTwoFactorSchema.parse({ enabled: false })).toEqual({ enabled: false });
  });

  it('rejects unknown fields (.strict()) in changePassword, confirmTwoFactor, and disableTwoFactor schemas', () => {
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: 'OldPassword1!',
        newPassword: 'NewStrongPassword1!',
        userId: TARGET_USER_ID,
      }),
    ).toThrow();
    expect(() => confirmTwoFactorSchema.parse({ code: '123456', bypass: true })).toThrow();
    expect(() =>
      disableTwoFactorSchema.parse({
        currentPassword: 'OldPassword1!',
        code: '123456',
        tenantId: TENANT_A,
      }),
    ).toThrow();
  });
});
