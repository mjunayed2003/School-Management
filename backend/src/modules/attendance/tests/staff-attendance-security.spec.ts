import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AttendancePublicServiceImpl } from '../attendance.public-api.js';
import {
  bulkStaffAttendanceSchema,
  grantStaffLeaveSchema,
  myStaffAttendanceQuerySchema,
  staffAttendanceSchema,
  swapStaffDaySchema,
} from '../dto/attendance.dto.js';
import {
  ATTENDANCE_PERMISSION_KEY,
  AttendancePermissionGuard,
  type RequiredAttendancePermission,
} from '../guards/attendance-permission.guard.js';
import type { AttendanceCalendarService } from '../services/attendance-calendar.service.js';
import type { AttendanceLockService } from '../services/attendance-lock.service.js';
import type { AttendanceReportService } from '../services/attendance-report.service.js';
import { StaffAttendanceService } from '../services/staff-attendance.service.js';

const TENANT_A = '11111111-1111-4111-a111-111111111111';
const PRINCIPAL_USER_ID = '22222222-2222-4222-a222-222222222222';
const TEACHER_ID = '33333333-3333-4333-a333-333333333333';
const TEACHER_USER_ID = '44444444-4444-4444-a444-444444444444';
const ACCOUNTANT_USER_ID = '55555555-5555-4555-a555-555555555555';
const LIBRARIAN_USER_ID = '66666666-6666-4666-a666-666666666666';

function createGuardContext(
  principal: AuthenticatedPrincipal,
  required: RequiredAttendancePermission,
): { guard: AttendancePermissionGuard; context: ExecutionContext } {
  const reflector = {
    getAllAndOverride: vi.fn((key: string) =>
      key === ATTENDANCE_PERMISSION_KEY ? required : undefined,
    ),
  } as unknown as Reflector;

  const tenantDb = {
    run: vi.fn(),
  } as unknown as TenantDbService;

  const guard = new AttendancePermissionGuard(reflector, tenantDb);
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: principal }),
    }),
  } as unknown as ExecutionContext;

  return { guard, context };
}

describe('Principal-Only Manual Staff Attendance Security & Functional Tests', () => {
  describe('1. Strict Principal-Only RBAC (Privilege Escalation Blocked)', () => {
    const blockedRoles = [
      'TEACHER',
      'CLASS_TEACHER',
      'ACCOUNTANT',
      'LIBRARIAN',
      'STUDENT',
      'GUARDIAN',
    ];

    for (const role of blockedRoles) {
      it(`denies ${role} from staff.mark and staff.read`, async () => {
        const principal: AuthenticatedPrincipal = {
          userId: TEACHER_USER_ID,
          tenantId: TENANT_A,
          role,
          permissions: ['attendance.mark', 'attendance.read'],
        };

        const markAttempt = createGuardContext(principal, 'staff.mark');
        await expect(markAttempt.guard.canActivate(markAttempt.context)).rejects.toThrow(
          ForbiddenException,
        );

        const readAttempt = createGuardContext(principal, 'staff.read');
        await expect(readAttempt.guard.canActivate(readAttempt.context)).rejects.toThrow(
          ForbiddenException,
        );
      });
    }

    it('allows PRINCIPAL and HEADMASTER for staff.mark and staff.read', async () => {
      for (const role of ['PRINCIPAL', 'HEADMASTER', 'ADMIN']) {
        const principal: AuthenticatedPrincipal = {
          userId: PRINCIPAL_USER_ID,
          tenantId: TENANT_A,
          role,
        };
        const markAttempt = createGuardContext(principal, 'staff.mark');
        await expect(markAttempt.guard.canActivate(markAttempt.context)).resolves.toBe(true);

        const readAttempt = createGuardContext(principal, 'staff.read');
        await expect(readAttempt.guard.canActivate(readAttempt.context)).resolves.toBe(true);
      }
    });

    it('allows TEACHER, ACCOUNTANT, and LIBRARIAN for staff.self.read but denies STUDENT and GUARDIAN', async () => {
      for (const role of ['TEACHER', 'CLASS_TEACHER', 'ACCOUNTANT', 'LIBRARIAN']) {
        const attempt = createGuardContext(
          { userId: ACCOUNTANT_USER_ID, tenantId: TENANT_A, role },
          'staff.self.read',
        );
        await expect(attempt.guard.canActivate(attempt.context)).resolves.toBe(true);
      }

      for (const role of ['STUDENT', 'GUARDIAN']) {
        const attempt = createGuardContext(
          { userId: ACCOUNTANT_USER_ID, tenantId: TENANT_A, role },
          'staff.self.read',
        );
        await expect(attempt.guard.canActivate(attempt.context)).rejects.toThrow(
          ForbiddenException,
        );
      }
    });
  });

  describe('2. Strict Allowlist Schema Validation & IDOR Rejection', () => {
    it('rejects userId/teacherId injection on myStaffAttendanceQuerySchema', () => {
      expect(() =>
        myStaffAttendanceQuerySchema.parse({
          month: '2026-12',
          userId: ACCOUNTANT_USER_ID,
        }),
      ).toThrow();

      expect(() =>
        myStaffAttendanceQuerySchema.parse({
          month: '2026-12',
          teacherId: TEACHER_ID,
        }),
      ).toThrow();
    });

    it('requires at least one of teacherId or userId on staffAttendanceSchema and rejects unknown markMethod', () => {
      expect(() =>
        staffAttendanceSchema.parse({
          date: '2026-12-08',
          status: 'PRESENT',
        }),
      ).toThrow();

      expect(() =>
        staffAttendanceSchema.parse({
          userId: LIBRARIAN_USER_ID,
          date: '2026-12-08',
          status: 'PRESENT',
          markMethod: 'DEVICE',
        }),
      ).toThrow();
    });
  });

  describe('3. Principal Bulk Manual Marking, Summary Counts, and Self-Service Read', () => {
    it('allows Principal to manually bulk-mark Teacher, Accountant, and Librarian with audit logs', async () => {
      const createdRecords: Array<Record<string, unknown>> = [];
      const auditEntries: Array<Record<string, unknown>> = [];

      const mockTx = {
        teacher: {
          findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
            if (where.id === TEACHER_ID) {
              return { id: TEACHER_ID, userId: TEACHER_USER_ID };
            }
            return null;
          }),
        },
        user: {
          findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
            if (where.id === TEACHER_USER_ID) {
              return {
                id: TEACHER_USER_ID,
                userRoles: [{ role: { name: 'TEACHER' } }],
                teacherProfile: { id: TEACHER_ID, deletedAt: null },
              };
            }
            if (where.id === ACCOUNTANT_USER_ID) {
              return {
                id: ACCOUNTANT_USER_ID,
                userRoles: [{ role: { name: 'ACCOUNTANT' } }],
                teacherProfile: null,
              };
            }
            if (where.id === LIBRARIAN_USER_ID) {
              return {
                id: LIBRARIAN_USER_ID,
                userRoles: [{ role: { name: 'LIBRARIAN' } }],
                teacherProfile: null,
              };
            }
            return null;
          }),
        },
        staffAttendanceRecord: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            const rec = {
              id: `rec-${createdRecords.length + 1}`,
              ...data,
              updatedAt: new Date(),
            };
            createdRecords.push(rec);
            return rec;
          }),
        },
      };

      const tenantDb = {
        run: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      } as unknown as TenantDbService;

      const auditService = {
        record: vi.fn(async (_tx: unknown, payload: Record<string, unknown>) => {
          auditEntries.push(payload);
        }),
      } as unknown as AuditService;

      const lockService = {
        assertCanModifyRecord: vi.fn(async () => undefined),
      } as unknown as AttendanceLockService;

      const service = new StaffAttendanceService(
        tenantDb,
        auditService,
        {} as AttendanceCalendarService,
        lockService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: PRINCIPAL_USER_ID,
        tenantId: TENANT_A,
        role: 'PRINCIPAL',
      };

      const dto = bulkStaffAttendanceSchema.parse({
        date: '2026-12-08',
        records: [
          { teacherId: TEACHER_ID, userId: TEACHER_USER_ID, status: 'PRESENT' },
          { userId: ACCOUNTANT_USER_ID, status: 'LATE', remarks: 'Traffic delay' },
          { userId: LIBRARIAN_USER_ID, status: 'ON_LEAVE', remarks: 'Casual leave' },
        ],
      });

      const res = await service.bulkMarkStaffAttendance(TENANT_A, dto, principal);
      expect(res.savedCount).toBe(3);
      expect(createdRecords).toHaveLength(3);
      expect(createdRecords.every((r) => r['markMethod'] === 'MANUAL')).toBe(true);
      expect(createdRecords.every((r) => r['markedById'] === PRINCIPAL_USER_ID)).toBe(true);
      expect(createdRecords[1]?.['teacherId']).toBeNull();
      expect(createdRecords[1]?.['userId']).toBe(ACCOUNTANT_USER_ID);
      expect(createdRecords[2]?.['teacherId']).toBeNull();
      expect(createdRecords[2]?.['userId']).toBe(LIBRARIAN_USER_ID);
      expect(auditEntries).toHaveLength(3);
    });

    it('computes accurate per-staff attendance day counts in getStaffAttendanceSummary', async () => {
      const mockTx = {
        teacher: {
          findMany: vi.fn(async () => [
            {
              id: TEACHER_ID,
              userId: TEACHER_USER_ID,
              nameEn: 'Md. Karim',
              nameBn: 'মোঃ করিম',
              email: 'karim@school.edu.bd',
              designation: 'Senior Teacher',
              user: {
                id: TEACHER_USER_ID,
                fullName: 'Md. Karim',
                email: 'karim@school.edu.bd',
                userRoles: [{ role: { name: 'TEACHER' } }],
              },
            },
          ]),
        },
        user: {
          findMany: vi.fn(async () => [
            {
              id: ACCOUNTANT_USER_ID,
              fullName: 'Rahim Uddin',
              email: 'rahim@school.edu.bd',
              userRoles: [{ role: { name: 'ACCOUNTANT' } }],
              teacherProfile: null,
            },
          ]),
        },
        staffAttendanceRecord: {
          findMany: vi.fn(async () => [
            {
              teacherId: TEACHER_ID,
              userId: TEACHER_USER_ID,
              status: 'PRESENT',
              date: new Date('2026-12-01'),
            },
            {
              teacherId: TEACHER_ID,
              userId: TEACHER_USER_ID,
              status: 'PRESENT',
              date: new Date('2026-12-02'),
            },
            {
              teacherId: TEACHER_ID,
              userId: TEACHER_USER_ID,
              status: 'LATE',
              date: new Date('2026-12-03'),
            },
            {
              teacherId: TEACHER_ID,
              userId: TEACHER_USER_ID,
              status: 'ON_LEAVE',
              date: new Date('2026-12-04'),
            },
            {
              teacherId: null,
              userId: ACCOUNTANT_USER_ID,
              status: 'PRESENT',
              date: new Date('2026-12-01'),
            },
            {
              teacherId: null,
              userId: ACCOUNTANT_USER_ID,
              status: 'ABSENT',
              date: new Date('2026-12-02'),
            },
          ]),
        },
      };

      const tenantDb = {
        run: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      } as unknown as TenantDbService;

      const service = new StaffAttendanceService(
        tenantDb,
        {} as AuditService,
        {} as AttendanceCalendarService,
        {} as AttendanceLockService,
      );

      const summary = await service.getStaffAttendanceSummary(
        TENANT_A,
        { month: '2026-12', role: 'ALL' },
        { userId: PRINCIPAL_USER_ID, tenantId: TENANT_A, role: 'PRINCIPAL' },
      );

      expect(summary.totalStaff).toBe(2);
      const teacherSummary = summary.staff.find((s) => s.userId === TEACHER_USER_ID);
      expect(teacherSummary?.summary.presentDays).toBe(2);
      expect(teacherSummary?.summary.lateDays).toBe(1);
      expect(teacherSummary?.summary.onLeaveDays).toBe(1);
      expect(teacherSummary?.summary.totalMarkedDays).toBe(4);
      expect(teacherSummary?.summary.attendancePercentage).toBe(75);

      const accountantSummary = summary.staff.find((s) => s.userId === ACCOUNTANT_USER_ID);
      expect(accountantSummary?.summary.presentDays).toBe(1);
      expect(accountantSummary?.summary.absentDays).toBe(1);
      expect(accountantSummary?.summary.attendancePercentage).toBe(50);
    });

    it('returns only the authenticated staff member records in getMyStaffAttendance', async () => {
      const findManySpy = vi.fn(async () => [
        {
          id: 'rec-lib-1',
          date: new Date('2026-12-08T00:00:00.000Z'),
          status: 'LATE',
          checkInTime: null,
          checkOutTime: null,
          remarks: 'Arrived at 9:20 AM',
          markMethod: 'MANUAL',
          updatedAt: new Date('2026-12-08T04:00:00.000Z'),
        },
        {
          id: 'rec-lib-2',
          date: new Date('2026-12-07T00:00:00.000Z'),
          status: 'ON_LEAVE',
          checkInTime: null,
          checkOutTime: null,
          remarks: 'Medical leave',
          markMethod: 'MANUAL',
          updatedAt: new Date('2026-12-07T04:00:00.000Z'),
        },
      ]);

      const mockTx = {
        user: {
          findFirst: vi.fn(async () => ({
            id: LIBRARIAN_USER_ID,
            fullName: 'Salma Khatun',
            email: 'salma@school.edu.bd',
            userRoles: [{ role: { name: 'LIBRARIAN' } }],
            teacherProfile: null,
          })),
        },
        staffAttendanceRecord: {
          findMany: findManySpy,
        },
      };

      const tenantDb = {
        run: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      } as unknown as TenantDbService;

      const service = new StaffAttendanceService(
        tenantDb,
        {} as AuditService,
        {} as AttendanceCalendarService,
        {} as AttendanceLockService,
      );

      const result = await service.getMyStaffAttendance(
        TENANT_A,
        { userId: LIBRARIAN_USER_ID, tenantId: TENANT_A, role: 'LIBRARIAN' },
        { month: '2026-12' },
      );

      expect(result.staff.userId).toBe(LIBRARIAN_USER_ID);
      expect(result.summary.lateDays).toBe(1);
      expect(result.summary.onLeaveDays).toBe(1);
      expect(result.records).toHaveLength(2);
      expect(findManySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: TENANT_A,
            OR: [{ userId: LIBRARIAN_USER_ID }],
          }),
        }),
      );
    });
  });

  describe('4. Device / Biometric Events Blocked for Staff Attendance', () => {
    it('ignores device events for staff with IGNORED_MANUAL_ONLY', async () => {
      const calendarService = {
        checkDateWorkingDay: vi.fn(async () => ({ isWorkingDay: true })),
      } as unknown as AttendanceCalendarService;

      const tenantDb = {
        run: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn({})),
      } as unknown as TenantDbService;

      const lockService = {
        isDateLocked: vi.fn(async () => false),
      } as unknown as AttendanceLockService;

      const publicApi = new AttendancePublicServiceImpl(
        {} as AttendanceReportService,
        calendarService,
        lockService,
        tenantDb,
      );

      const res = await publicApi.recordDeviceAttendance(TENANT_A, {
        personType: 'TEACHER',
        personId: TEACHER_ID,
        eventTime: new Date('2026-12-08T03:00:00.000Z'),
        direction: 'IN',
        deviceId: 'BIO-01',
      });

      expect(res.success).toBe(false);
      expect(res.action).toBe('IGNORED_MANUAL_ONLY');
    });
  });

  describe('5. Grant Leave Range, Leave/Offday Swap & Student Calendar Guard', () => {
    it('allows Principal to grant multi-day leave and swap offdays atomically with audit logs', async () => {
      const savedRecords: Array<Record<string, unknown>> = [];
      const auditLogs: Array<Record<string, unknown>> = [];

      const mockTx = {
        teacher: { findFirst: vi.fn(async () => null) },
        user: {
          findFirst: vi.fn(async () => ({
            id: ACCOUNTANT_USER_ID,
            userRoles: [{ role: { name: 'ACCOUNTANT' } }],
            teacherProfile: null,
          })),
        },
        staffAttendanceRecord: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            const rec = { id: `rec-${savedRecords.length + 1}`, ...data, updatedAt: new Date() };
            savedRecords.push(rec);
            return rec;
          }),
        },
      };

      const tenantDb = {
        run: vi.fn(async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      } as unknown as TenantDbService;
      const auditService = {
        record: vi.fn(async (_tx: unknown, payload: Record<string, unknown>) => {
          auditLogs.push(payload);
        }),
      } as unknown as AuditService;
      const lockService = {
        assertCanModifyRecord: vi.fn(async () => undefined),
      } as unknown as AttendanceLockService;

      const service = new StaffAttendanceService(
        tenantDb,
        auditService,
        {} as AttendanceCalendarService,
        lockService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: PRINCIPAL_USER_ID,
        tenantId: TENANT_A,
        role: 'PRINCIPAL',
      };

      // 1. Grant 3-day leave
      const grantDto = grantStaffLeaveSchema.parse({
        userId: ACCOUNTANT_USER_ID,
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        status: 'ON_LEAVE',
        reason: 'Family event',
      });
      const grantRes = await service.grantStaffLeaveRange(TENANT_A, grantDto, principal);
      expect(grantRes.daysGranted).toBe(3);
      expect(auditLogs.some((a) => a['action'] === 'STAFF_LEAVE_GRANTED')).toBe(true);

      // 2. Swap Friday Offday -> PRESENT and Sunday -> HOLIDAY
      const swapDto = swapStaffDaySchema.parse({
        userId: ACCOUNTANT_USER_ID,
        sourceDate: '2026-12-18',
        targetDate: '2026-12-20',
        sourceNewStatus: 'PRESENT',
        targetNewStatus: 'HOLIDAY',
        reason: 'Compensatory offday swap',
      });
      const swapRes = await service.swapStaffDay(TENANT_A, swapDto, principal);
      expect(swapRes.swapped).toBe(true);
      expect(swapRes.source.status).toBe('PRESENT');
      expect(swapRes.target.status).toBe('HOLIDAY');
      expect(auditLogs.some((a) => a['action'] === 'STAFF_ATTENDANCE_DAY_SWAPPED')).toBe(true);

      // 3. Reject non-Principal attempting swap
      await expect(
        service.swapStaffDay(TENANT_A, swapDto, {
          userId: ACCOUNTANT_USER_ID,
          tenantId: TENANT_A,
          role: 'ACCOUNTANT',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects same-date swap and enforces student.calendar.read role boundaries', async () => {
      expect(() =>
        swapStaffDaySchema.parse({
          userId: LIBRARIAN_USER_ID,
          sourceDate: '2026-12-18',
          targetDate: '2026-12-18',
          sourceNewStatus: 'PRESENT',
          targetNewStatus: 'HOLIDAY',
        }),
      ).toThrow();

      for (const allowed of ['STUDENT', 'GUARDIAN', 'TEACHER', 'PRINCIPAL']) {
        const ctx = createGuardContext(
          { userId: TEACHER_USER_ID, tenantId: TENANT_A, role: allowed },
          'student.calendar.read',
        );
        await expect(ctx.guard.canActivate(ctx.context)).resolves.toBe(true);
      }

      for (const denied of ['ACCOUNTANT', 'LIBRARIAN']) {
        const ctx = createGuardContext(
          { userId: ACCOUNTANT_USER_ID, tenantId: TENANT_A, role: denied },
          'student.calendar.read',
        );
        await expect(ctx.guard.canActivate(ctx.context)).rejects.toThrow(ForbiddenException);
      }
    });
  });
});
