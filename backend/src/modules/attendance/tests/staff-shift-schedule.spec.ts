import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { updateAttendanceSettingSchema, upsertStaffScheduleSchema } from '../dto/attendance.dto.js';
import type { AttendanceCalendarService } from '../services/attendance-calendar.service.js';
import type { AttendanceLockService } from '../services/attendance-lock.service.js';
import { StaffAttendanceService } from '../services/staff-attendance.service.js';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TEACHER_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TEACHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('Staff Shift Schedules & Flexible Weekly Off Days', () => {
  it('accepts single-day (only FRIDAY) and zero weekly off days in updateAttendanceSettingSchema', () => {
    const onlyFriday = updateAttendanceSettingSchema.parse({
      weeklyOffDays: ['FRIDAY'],
      defaultShiftStart: '09:00',
      defaultShiftEnd: '16:00',
    });
    expect(onlyFriday.weeklyOffDays).toEqual(['FRIDAY']);

    const noOffDays = updateAttendanceSettingSchema.parse({
      weeklyOffDays: [],
    });
    expect(noOffDays.weeklyOffDays).toEqual([]);
  });

  it('validates custom per-staff shift times (10:00-13:00) and rejects invalid time formats', () => {
    const valid = upsertStaffScheduleSchema.parse({
      userId: TEACHER_USER_ID,
      shiftName: 'Morning 10-1',
      startTime: '10:00',
      endTime: '13:00',
      weeklyOffDays: ['FRIDAY'],
      useInstitutionOffDays: false,
    });
    expect(valid.startTime).toBe('10:00');
    expect(valid.endTime).toBe('13:00');
    expect(valid.weeklyOffDays).toEqual(['FRIDAY']);

    expect(() =>
      upsertStaffScheduleSchema.parse({
        userId: TEACHER_USER_ID,
        shiftName: 'Bad Shift',
        startTime: '25:99',
        endTime: '13:00',
        weeklyOffDays: ['FRIDAY'],
        useInstitutionOffDays: false,
      }),
    ).toThrow();
  });

  it('blocks non-Principal users from updating staff shift schedules (escalation defense)', async () => {
    const tenantDb = { run: vi.fn() } as unknown as TenantDbService;
    const service = new StaffAttendanceService(
      tenantDb,
      { record: vi.fn() } as unknown as AuditService,
      {} as AttendanceCalendarService,
      {} as AttendanceLockService,
    );

    await expect(
      service.upsertStaffSchedule(
        TENANT_A,
        {
          userId: TEACHER_USER_ID,
          shiftName: 'Short Shift',
          startTime: '10:00',
          endTime: '13:00',
          weeklyOffDays: ['FRIDAY'],
          useInstitutionOffDays: false,
        },
        {
          tenantId: TENANT_A,
          userId: TEACHER_USER_ID,
          role: 'TEACHER',
          permissions: [],
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(tenantDb.run).not.toHaveBeenCalled();
  });

  it('allows Principal to assign custom shift & per-staff offday and reflects it on staff calendar', async () => {
    const savedSchedule = {
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      tenantId: TENANT_A,
      teacherId: TEACHER_ID,
      userId: TEACHER_USER_ID,
      shiftName: '10 AM – 1 PM Shift',
      startTime: '10:00',
      endTime: '13:00',
      weeklyOffDays: ['FRIDAY'],
      useInstitutionOffDays: false,
    };

    const auditRecord = vi.fn().mockResolvedValue(undefined);
    const scheduleFindFirst = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(savedSchedule);
    const scheduleCreate = vi.fn().mockResolvedValue(savedSchedule);

    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          user: {
            findFirst: vi.fn().mockResolvedValue({
              id: TEACHER_USER_ID,
              fullName: 'Teacher A',
              email: 'a@test.local',
              userRoles: [{ role: { name: 'TEACHER' } }],
              teacherProfile: {
                id: TEACHER_ID,
                nameEn: 'Teacher A',
                nameBn: 'শিক্ষক এ',
                designation: 'Assistant Teacher',
                deletedAt: null,
              },
            }),
          },
          teacher: {
            findFirst: vi.fn().mockResolvedValue({
              id: TEACHER_ID,
              userId: TEACHER_USER_ID,
              nameEn: 'Teacher A',
              nameBn: 'শিক্ষক এ',
              designation: 'Assistant Teacher',
              email: 'a@test.local',
            }),
          },
          staffAttendanceSchedule: {
            findFirst: scheduleFindFirst,
            create: scheduleCreate,
          },
          staffAttendanceRecord: {
            findMany: vi.fn().mockResolvedValue([]),
          },
          attendanceSetting: {
            findUnique: vi.fn().mockResolvedValue({
              weeklyOffDays: ['FRIDAY', 'SATURDAY'],
              defaultShiftStart: '09:00',
              defaultShiftEnd: '16:00',
            }),
          },
          attendanceHoliday: {
            findMany: vi.fn().mockResolvedValue([]),
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new StaffAttendanceService(
      tenantDb,
      { record: auditRecord } as unknown as AuditService,
      {} as AttendanceCalendarService,
      {} as AttendanceLockService,
    );

    const principal = {
      tenantId: TENANT_A,
      userId: PRINCIPAL_ID,
      role: 'PRINCIPAL',
      permissions: ['staff.attendance.manage'],
    };

    const created = await service.upsertStaffSchedule(
      TENANT_A,
      {
        userId: TEACHER_USER_ID,
        shiftName: '10 AM – 1 PM Shift',
        startTime: '10:00',
        endTime: '13:00',
        weeklyOffDays: ['FRIDAY'],
        useInstitutionOffDays: false,
      },
      principal,
    );

    expect(created.startTime).toBe('10:00');
    expect(created.endTime).toBe('13:00');
    expect(auditRecord).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'STAFF_SHIFT_SCHEDULE_UPDATED',
        entityType: 'StaffAttendanceSchedule',
      }),
    );

    // Verify self-service My Attendance returns the custom FRIDAY-only offday (not institution Fri+Sat)
    const selfCalendar = await service.getMyStaffAttendance(
      TENANT_A,
      {
        tenantId: TENANT_A,
        userId: TEACHER_USER_ID,
        role: 'TEACHER',
        permissions: [],
      },
      { month: '2026-12' },
    );

    expect(selfCalendar.weeklyOffDays).toEqual(['FRIDAY']);
    expect(selfCalendar.shift).toEqual({
      shiftName: '10 AM – 1 PM Shift',
      startTime: '10:00',
      endTime: '13:00',
      weeklyOffDays: ['FRIDAY'],
      useInstitutionOffDays: false,
      isCustom: true,
    });
  });
});
