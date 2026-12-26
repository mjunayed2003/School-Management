import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { TEST_TENANT_A, TEST_TENANT_B } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DashboardOverviewQuerySchema } from '../dto/dashboard-overview.dto.js';
import { DashboardAggregateService } from '../services/dashboard-aggregate.service.js';

describe('DashboardAggregateService.getDashboardOverview — Performance & Security', () => {
  const TENANT_A = TEST_TENANT_A.tenantId;
  const TENANT_B = TEST_TENANT_B.tenantId;

  const principalAdmin: AuthenticatedPrincipal = {
    userId: '11111111-1111-4111-8111-111111111111',
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
    permissions: ['*'],
    isOrgWide: true,
  };

  const principalTeacher: AuthenticatedPrincipal = {
    userId: '22222222-2222-4222-8222-222222222222',
    tenantId: TENANT_A,
    role: 'TEACHER',
    permissions: ['attendance.read', 'notice.read'],
  };

  const principalStudent: AuthenticatedPrincipal = {
    userId: '33333333-3333-4333-8333-333333333333',
    tenantId: TENANT_A,
    role: 'STUDENT',
    permissions: ['notice.read'],
  };

  const principalGuardian: AuthenticatedPrincipal = {
    userId: '44444444-4444-4444-8444-444444444444',
    tenantId: TENANT_B,
    role: 'GUARDIAN',
    permissions: ['notice.read'],
  };

  function createService(rawPayload: Record<string, unknown>, feedItems: unknown[] = []) {
    const queryRawCalls: Array<{ sql: string; values: unknown[] }> = [];
    const tenantContexts: unknown[] = [];

    const mockTx = {
      $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
        queryRawCalls.push({ sql: strings.join('?'), values });
        return [{ payload: rawPayload }];
      }),
    };

    const mockTenantDb = {
      run: vi.fn(async (ctx: unknown, fn: (tx: typeof mockTx) => Promise<unknown>) => {
        tenantContexts.push(ctx);
        return fn(mockTx);
      }),
    };

    const mockRedis = { getClient: vi.fn(() => null) };
    const mockRealtime = {
      getUserFeed: vi.fn(async () => ({ items: feedItems, unreadCount: feedItems.length })),
    };

    const service = new DashboardAggregateService(
      mockTenantDb as never,
      mockRedis as never,
      mockRealtime as never,
    );

    return { service, mockTx, mockTenantDb, mockRealtime, queryRawCalls, tenantContexts };
  }

  it('returns full aggregated admin overview in ONE single tenant transaction and ONE SQL roundtrip', async () => {
    const { service, mockTx, mockTenantDb, mockRealtime, tenantContexts } = createService(
      {
        totalStudents: 520,
        teachersCount: 32,
        hrStaffCount: 45,
        openAdmissionsCount: 2,
        totalAdmissionsCount: 3,
        totalExams: 4,
        activeYearName: '2026',
        branches: [
          {
            id: 'br-1',
            nameEn: 'Main Campus',
            nameBn: 'মূল ক্যাম্পাস',
            code: 'MAIN',
            isDefault: true,
            status: 'ACTIVE',
          },
          {
            id: 'br-2',
            nameEn: 'Uttara Branch',
            nameBn: 'উত্তরা শাখা',
            code: 'UTR',
            isDefault: false,
            status: 'ACTIVE',
          },
        ],
        sections: [
          {
            id: 'sec-1',
            name: 'Section A',
            levelId: 'lvl-1',
            level: { id: 'lvl-1', name: 'Class 10', nameBn: 'দশম শ্রেণি' },
            classTeacher: { nameEn: 'Mr. Rahman', nameBn: 'জনাব রহমান' },
          },
        ],
        recentNotices: [
          {
            id: 'n-1',
            title: 'Annual Sports Day',
            publishedAt: '2026-12-20T04:00:00.000Z',
            createdAt: '2026-12-20T03:00:00.000Z',
          },
        ],
        staffAttendance: [
          { status: 'PRESENT', count: 36 },
          { status: 'LATE', count: 2 },
          { status: 'ABSENT', count: 2 },
          { status: 'HOLIDAY', count: 5 },
        ],
        studentAttendance: [
          { status: 'PRESENT', count: 450 },
          { status: 'HALF_DAY', count: 10 },
          { status: 'ABSENT', count: 40 },
        ],
      },
      [
        {
          id: 'notif-1',
          tenantId: TENANT_A,
          title: 'New Notice',
          message: 'Hi',
          category: 'NOTICE',
          read: false,
          createdAt: '2026-12-26T00:00:00.000Z',
        },
      ],
    );

    const res = await service.getDashboardOverview(TENANT_A, principalAdmin, {
      scope: 'month',
      month: '2026-12',
    });

    expect(mockTenantDb.run).toHaveBeenCalledTimes(1);
    expect(mockTx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mockRealtime.getUserFeed).toHaveBeenCalledWith(TENANT_A, principalAdmin.userId);
    expect((tenantContexts[0] as { tenantId: string }).tenantId).toBe(TENANT_A);

    expect(res.kpis).toEqual({
      totalStudents: 520,
      teachersCount: 32,
      hrStaffCount: 45,
      totalStaff: 45,
      activeAdmissions: 2,
      totalExams: 4,
      branchesCount: 2,
      activeYearName: '2026',
    });
    expect(res.branches).toHaveLength(2);
    expect(res.sections).toHaveLength(1);
    expect(res.recentNotices).toHaveLength(1);
    expect(res.notificationsFeed.unreadCount).toBe(1);

    // Attendance percentages: staff eligible = 45 - 5 = 40; (36 + 2) / 40 = 95%
    expect(res.attendanceOverview?.teachers.eligibleCount).toBe(40);
    expect(res.attendanceOverview?.teachers.attendancePercentage).toBe(95);
    // Students eligible = 500; (450 + 10*0.5) / 500 = 91%
    expect(res.attendanceOverview?.students.eligibleCount).toBe(500);
    expect(res.attendanceOverview?.students.attendancePercentage).toBe(91);
  });

  it('NEGATIVE RBAC: TEACHER never receives admin-only HR, admission, or branch data', async () => {
    const { service, queryRawCalls } = createService({
      totalStudents: 120,
      teachersCount: 99, // even if returned unexpectedly, service strips it for teacher
      hrStaffCount: 88,
      openAdmissionsCount: 5,
      branches: [
        {
          id: 'br-1',
          nameEn: 'Secret',
          nameBn: null,
          code: 'S',
          isDefault: true,
          status: 'ACTIVE',
        },
      ],
      totalExams: 2,
      activeYearName: '2026',
      sections: [
        {
          id: 'sec-1',
          name: 'A',
          levelId: 'lvl-1',
          level: { id: 'lvl-1', name: 'Class 8', nameBn: null },
          classTeacher: null,
        },
      ],
      recentNotices: [],
      staffAttendance: [],
      studentAttendance: [],
    });

    const res = await service.getDashboardOverview(TENANT_A, principalTeacher, {
      scope: 'today',
      date: '2026-12-26',
    });

    // SQL must NOT query hr_staff_profiles, admission_cycles, or branches for teachers
    expect(queryRawCalls[0]?.sql).not.toContain('hr_staff_profiles');
    expect(queryRawCalls[0]?.sql).not.toContain('admission_cycles');
    expect(queryRawCalls[0]?.sql).not.toContain('FROM branches');
    expect(queryRawCalls[0]?.sql).toContain('assigned_section_ids');

    // Response strips admin-only KPIs
    expect(res.kpis.teachersCount).toBe(0);
    expect(res.kpis.hrStaffCount).toBe(0);
    expect(res.kpis.totalStaff).toBe(0);
    expect(res.kpis.activeAdmissions).toBe(0);
    expect(res.branches).toEqual([]);
    expect(res.sections).toHaveLength(1);
    expect(res.attendanceOverview?.scope).toBe('today');
  });

  it('NEGATIVE RBAC: STUDENT and GUARDIAN receive ONLY published notices + own feed, zero KPIs', async () => {
    const { service: stuSvc, queryRawCalls: stuSql } = createService({
      totalStudents: 500,
      totalExams: 10,
      activeYearName: '2026',
      recentNotices: [
        {
          id: 'n-pub',
          title: 'Exam Routine',
          publishedAt: '2026-12-20T00:00:00.000Z',
          createdAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    });

    const studentRes = await stuSvc.getDashboardOverview(TENANT_A, principalStudent, {});
    expect(stuSql[0]?.sql).toContain("status = 'PUBLISHED'");
    expect(stuSql[0]?.sql).not.toContain('FROM students');
    expect(stuSql[0]?.sql).not.toContain('staff_attendance_records');
    expect(studentRes.kpis.totalStudents).toBe(0);
    expect(studentRes.kpis.totalStaff).toBe(0);
    expect(studentRes.kpis.totalExams).toBe(0);
    expect(studentRes.kpis.activeYearName).toBeNull();
    expect(studentRes.sections).toEqual([]);
    expect(studentRes.branches).toEqual([]);
    expect(studentRes.attendanceOverview).toBeNull();
    expect(studentRes.recentNotices).toHaveLength(1);

    const { service: gSvc, tenantContexts: gCtx } = createService({ recentNotices: [] });
    const guardianRes = await gSvc.getDashboardOverview(TENANT_B, principalGuardian, {});
    expect((gCtx[0] as { tenantId: string }).tenantId).toBe(TENANT_B);
    expect(guardianRes.attendanceOverview).toBeNull();
    expect(guardianRes.kpis.totalStudents).toBe(0);
  });

  it('NEGATIVE INPUT: strict query schema rejects unknown fields and malformed dates', () => {
    // Rejects tenantId/role smuggling in query
    expect(() =>
      DashboardOverviewQuerySchema.parse({ scope: 'month', tenantId: TENANT_B }),
    ).toThrow(ZodError);
    expect(() =>
      DashboardOverviewQuerySchema.parse({ scope: 'today', role: 'SUPER_ADMIN' }),
    ).toThrow(ZodError);
    // Rejects malformed date/month/scope
    expect(() => DashboardOverviewQuerySchema.parse({ scope: 'yearly' })).toThrow(ZodError);
    expect(() => DashboardOverviewQuerySchema.parse({ date: '26-12-2026' })).toThrow(ZodError);
    expect(() => DashboardOverviewQuerySchema.parse({ month: '2026/12' })).toThrow(ZodError);

    // Accepts valid allowlisted parameters
    expect(DashboardOverviewQuerySchema.parse({ scope: 'today', date: '2026-12-26' })).toEqual({
      scope: 'today',
      date: '2026-12-26',
    });
  });
});
