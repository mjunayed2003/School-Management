import { describe, expect, it, vi } from 'vitest';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AttendanceCalendarService } from '../services/attendance-calendar.service.js';
import { AttendanceReportService } from '../services/attendance-report.service.js';

const TENANT_A = '11111111-1111-4111-8111-111111111111';

describe('AttendanceReportService.getInstitutionAttendanceOverview', () => {
  it('computes accurate counts and percentages for Teachers/Staff and Students (Present, Absent, Late, Leave, Half Day)', async () => {
    const staffFindMany = vi
      .fn()
      .mockResolvedValue([
        { status: 'PRESENT' },
        { status: 'PRESENT' },
        { status: 'LATE' },
        { status: 'HALF_DAY' },
        { status: 'ON_LEAVE' },
        { status: 'ABSENT' },
        { status: 'HOLIDAY' },
      ]);

    const studentFindMany = vi
      .fn()
      .mockResolvedValue([
        { status: 'PRESENT' },
        { status: 'PRESENT' },
        { status: 'PRESENT' },
        { status: 'ABSENT' },
        { status: 'LATE' },
        { status: 'LEAVE' },
        { status: 'HALF_DAY' },
        { status: 'ABSENT' },
      ]);

    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          staffAttendanceRecord: { findMany: staffFindMany },
          studentAttendanceRecord: { findMany: studentFindMany },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new AttendanceReportService(tenantDb, {} as AttendanceCalendarService);

    const overview = await service.getInstitutionAttendanceOverview(TENANT_A, {
      scope: 'month',
      month: '2026-12',
    });

    // Strict tenant scoping verified in both Prisma queries
    expect(staffFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: TENANT_A }),
      }),
    );
    expect(studentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: TENANT_A, period: 'DAILY' }),
      }),
    );

    // Teachers: 6 eligible (7 total - 1 holiday): 2 present, 1 late, 1 half_day, 1 on_leave, 1 absent
    // Attendance = (2 + 1 + 0.5) / 6 = 58.3%
    expect(overview.teachers).toEqual({
      totalMarked: 7,
      eligibleCount: 6,
      presentCount: 2,
      absentCount: 1,
      lateCount: 1,
      leaveCount: 1,
      halfDayCount: 1,
      holidayCount: 1,
      attendancePercentage: 58.3,
      presentPercentage: 33.3,
      absentPercentage: 16.7,
      latePercentage: 16.7,
      leavePercentage: 16.7,
      halfDayPercentage: 16.7,
    });

    // Students: 8 eligible: 3 present, 2 absent, 1 late, 1 leave, 1 half_day
    // Attendance = (3 + 1 + 0.5) / 8 = 56.3%
    expect(overview.students).toEqual({
      totalMarked: 8,
      eligibleCount: 8,
      presentCount: 3,
      absentCount: 2,
      lateCount: 1,
      leaveCount: 1,
      halfDayCount: 1,
      holidayCount: 0,
      attendancePercentage: 56.3,
      presentPercentage: 37.5,
      absentPercentage: 25,
      latePercentage: 12.5,
      leavePercentage: 12.5,
      halfDayPercentage: 12.5,
    });
  });

  it('returns clean 0% values without NaN when no records exist', async () => {
    const tenantDb = {
      run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          staffAttendanceRecord: { findMany: vi.fn().mockResolvedValue([]) },
          studentAttendanceRecord: { findMany: vi.fn().mockResolvedValue([]) },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new AttendanceReportService(tenantDb, {} as AttendanceCalendarService);
    const overview = await service.getInstitutionAttendanceOverview(TENANT_A, {
      scope: 'today',
      date: '2026-12-09',
    });

    expect(overview.teachers.attendancePercentage).toBe(0);
    expect(overview.teachers.absentPercentage).toBe(0);
    expect(overview.students.attendancePercentage).toBe(0);
    expect(overview.students.leavePercentage).toBe(0);
    expect(overview.students.halfDayPercentage).toBe(0);
  });
});
