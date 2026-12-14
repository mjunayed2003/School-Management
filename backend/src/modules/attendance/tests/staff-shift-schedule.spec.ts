import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  updateAttendanceSettingSchema,
  upsertSectionShiftSchema,
  upsertStaffScheduleSchema,
} from '../dto/attendance.dto.js';
import type { AttendanceCalendarService } from '../services/attendance-calendar.service.js';
import type { AttendanceLockService } from '../services/attendance-lock.service.js';
import { StaffAttendanceService } from '../services/staff-attendance.service.js';
import { StudentAttendanceService } from '../services/student-attendance.service.js';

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

  it('defaults unconfigured staff offdays to FRIDAY-only even when student offdays are Fri+Sat', async () => {
    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          teacher: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: TEACHER_ID,
                userId: TEACHER_USER_ID,
                nameEn: 'Teacher B',
                nameBn: null,
                email: 'b@test.local',
                designation: 'Teacher',
              },
            ]),
          },
          user: {
            findMany: vi.fn().mockResolvedValue([]),
          },
          attendanceSetting: {
            findUnique: vi.fn().mockResolvedValue({
              weeklyOffDays: ['FRIDAY', 'SATURDAY'],
              defaultShiftStart: '09:00',
              defaultShiftEnd: '16:00',
            }),
          },
          staffAttendanceSchedule: {
            findMany: vi.fn().mockResolvedValue([]),
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new StaffAttendanceService(
      tenantDb,
      { record: vi.fn() } as unknown as AuditService,
      {} as AttendanceCalendarService,
      {} as AttendanceLockService,
    );

    const res = await service.listStaffSchedules(TENANT_A, {
      tenantId: TENANT_A,
      userId: PRINCIPAL_ID,
      role: 'PRINCIPAL',
      permissions: ['staff.attendance.manage'],
    });

    expect(res.schedules[0]?.weeklyOffDays).toEqual(['FRIDAY']);
    expect(res.schedules[0]?.useInstitutionOffDays).toBe(false);
  });

  it('validates section shift timing DTO and blocks non-Principal updates', async () => {
    const sectionId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const valid = upsertSectionShiftSchema.parse({
      sectionId,
      shiftName: 'Morning Shift',
      startTime: '08:00',
      endTime: '12:00',
    });
    expect(valid.startTime).toBe('08:00');
    expect(valid.endTime).toBe('12:00');

    expect(() =>
      upsertSectionShiftSchema.parse({
        sectionId,
        shiftName: 'Invalid Shift',
        startTime: '14:00',
        endTime: '12:00',
      }),
    ).toThrow();

    const tenantDb = { run: vi.fn() } as unknown as TenantDbService;
    const studentService = new StudentAttendanceService(
      tenantDb,
      { record: vi.fn() } as unknown as AuditService,
      {} as never,
      {} as AttendanceCalendarService,
      {} as AttendanceLockService,
      {} as never,
    );

    await expect(
      studentService.upsertSectionShiftSchedule(TENANT_A, valid, {
        tenantId: TENANT_A,
        userId: TEACHER_USER_ID,
        role: 'TEACHER',
        permissions: [],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(tenantDb.run).not.toHaveBeenCalled();
  });

  it('updates a section shift without mutating another section sharing the previous shift', async () => {
    const sectionId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const sharedShiftId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const newShiftId = '12121212-1212-4121-8121-121212121212';

    const shiftCreate = vi.fn().mockResolvedValue({
      id: newShiftId,
      name: 'Morning Shift (Class 6 Section A)',
      startTime: '08:00',
      endTime: '12:00',
    });
    const shiftUpdate = vi.fn();
    const sectionUpdate = vi.fn().mockResolvedValue({ id: sectionId, shiftId: newShiftId });
    const auditRecord = vi.fn().mockResolvedValue(undefined);

    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          section: {
            findFirst: vi.fn().mockResolvedValue({
              id: sectionId,
              name: 'Section A',
              shiftId: sharedShiftId,
              level: { name: 'Class 6' },
              shift: {
                id: sharedShiftId,
                name: 'Morning Shift',
                startTime: '09:00',
                endTime: '15:00',
              },
            }),
            count: vi.fn().mockResolvedValue(2),
            update: sectionUpdate,
          },
          shift: {
            findFirst: vi
              .fn()
              .mockResolvedValueOnce(null) // exact match
              .mockResolvedValueOnce({ id: sharedShiftId, name: 'Morning Shift' }) // name conflict
              .mockResolvedValueOnce(null), // unique name check
            create: shiftCreate,
            update: shiftUpdate,
          },
        }),
      ),
    } as unknown as TenantDbService;

    const studentService = new StudentAttendanceService(
      tenantDb,
      { record: auditRecord } as unknown as AuditService,
      {} as never,
      {} as AttendanceCalendarService,
      {} as AttendanceLockService,
      {} as never,
    );

    const updated = await studentService.upsertSectionShiftSchedule(
      TENANT_A,
      {
        sectionId,
        shiftName: 'Morning Shift',
        startTime: '08:00',
        endTime: '12:00',
      },
      {
        tenantId: TENANT_A,
        userId: PRINCIPAL_ID,
        role: 'PRINCIPAL',
        permissions: ['attendance.mark'],
      },
    );

    expect(shiftUpdate).not.toHaveBeenCalled();
    expect(shiftCreate).toHaveBeenCalledTimes(1);
    expect(sectionUpdate).toHaveBeenCalledWith({
      where: { tenantId_id: { tenantId: TENANT_A, id: sectionId } },
      data: { shiftId: newShiftId },
    });
    expect(updated.startTime).toBe('08:00');
    expect(updated.endTime).toBe('12:00');
    expect(auditRecord).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'SECTION_SHIFT_SCHEDULE_UPDATED',
        entityType: 'Section',
        entityId: sectionId,
      }),
    );
  });
});
