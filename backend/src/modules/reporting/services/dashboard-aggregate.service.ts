import { ForbiddenException, Inject, Injectable, Optional } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import {
  RealtimeNotificationsService,
  type RealtimeNotificationItem,
} from '../../../core/realtime/realtime-notifications.service.js';
import { RedisService } from '../../../core/security/redis.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { DashboardOverviewQueryDto } from '../dto/dashboard-overview.dto.js';
import type { DashboardMetricSummary, DashboardRoleType } from '../reporting.types.js';

const CACHE_TTL_SECONDS = 300; // 5 minutes cache

const ADMIN_OVERVIEW_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
]);

const TEACHER_OVERVIEW_ROLES = new Set(['TEACHER', 'CLASS_TEACHER']);

const OTHER_STAFF_OVERVIEW_ROLES = new Set(['ACCOUNTANT', 'LIBRARIAN', 'STAFF']);

export interface AttendanceGroupOverviewStats {
  totalMarked: number;
  eligibleCount: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  halfDayCount: number;
  holidayCount: number;
  attendancePercentage: number;
  presentPercentage: number;
  absentPercentage: number;
  latePercentage: number;
  leavePercentage: number;
  halfDayPercentage: number;
}

export interface DashboardOverviewResponse {
  role: string;
  kpis: {
    totalStudents: number;
    teachersCount: number;
    hrStaffCount: number;
    totalStaff: number;
    activeAdmissions: number;
    totalExams: number;
    branchesCount: number;
    activeYearName: string | null;
  };
  branches: Array<{
    id: string;
    nameEn: string;
    nameBn: string | null;
    code: string;
    isDefault: boolean;
    status: string;
  }>;
  sections: Array<{
    id: string;
    name: string;
    levelId: string;
    level: { id: string; name: string; nameBn: string | null };
    classTeacher: { nameEn: string; nameBn: string | null } | null;
  }>;
  recentNotices: Array<{
    id: string;
    title: string;
    publishedAt: string | null;
    createdAt: string | null;
  }>;
  attendanceOverview: {
    scope: 'today' | 'month';
    label: string;
    date: string;
    month: string;
    teachers: AttendanceGroupOverviewStats;
    students: AttendanceGroupOverviewStats;
  } | null;
  notificationsFeed: {
    items: RealtimeNotificationItem[];
    unreadCount: number;
  };
}

interface StatusCountRow {
  status: string;
  count: number;
}

interface RawOverviewRow {
  payload: {
    totalStudents?: number;
    teachersCount?: number;
    hrStaffCount?: number;
    openAdmissionsCount?: number;
    totalAdmissionsCount?: number;
    totalExams?: number;
    activeYearName?: string | null;
    branches?: DashboardOverviewResponse['branches'];
    sections?: DashboardOverviewResponse['sections'];
    recentNotices?: DashboardOverviewResponse['recentNotices'];
    staffAttendance?: StatusCountRow[];
    studentAttendance?: StatusCountRow[];
  };
}

@Injectable()
export class DashboardAggregateService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(RedisService)
    private readonly redisService: RedisService,
    @Optional()
    @Inject(RealtimeNotificationsService)
    private readonly realtimeNotifications?: RealtimeNotificationsService,
  ) {}

  /**
   * Generates or fetches cached dashboard aggregates for a specific role,
   * strictly scoped by tenant and branch.
   */
  async getDashboardMetrics(
    tenantId: string,
    role: DashboardRoleType,
    principal: AuthenticatedPrincipal,
    targetBranchId?: string,
    bypassCache = false,
  ): Promise<DashboardMetricSummary> {
    // 1. Authorization checks for organization-wide OWNER metrics
    if (role === 'OWNER') {
      const isAuthorizedOwner =
        principal.role === 'SUPER_ADMIN' ||
        principal.role === 'ADMIN' ||
        principal.role === 'OWNER' ||
        principal.role === 'PRINCIPAL' ||
        principal.role === 'HEADMASTER' ||
        (principal.isOrgWide && principal.permissions?.includes('org.dashboard.read'));

      if (!isAuthorizedOwner) {
        throw new ForbiddenException(
          'Access denied: Viewing organization owner dashboard requires leadership or org.dashboard.read permission',
        );
      }
    }

    // 2. Validate branch scoping
    if (targetBranchId && !principal.isOrgWide) {
      const allowed =
        principal.allowedBranchIds ?? (principal.activeBranchId ? [principal.activeBranchId] : []);
      if (!allowed.includes(targetBranchId)) {
        throw new ForbiddenException(
          `Access denied: You do not have permissions for campus branch '${targetBranchId}'`,
        );
      }
    }

    // 3. Cache key with robust namespacing (prevents collision between 'org' branch ID and org_wide)
    const branchNamespace = targetBranchId
      ? `branch_${targetBranchId}`
      : principal.activeBranchId
        ? `branch_${principal.activeBranchId}`
        : 'org_wide';
    const cacheKey = `rpt:dash:${tenantId}:scope:${branchNamespace}:${role}`;

    // 4. Check Redis Cache
    const redis = this.redisService.getClient();
    if (redis && !bypassCache) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return JSON.parse(cached) as DashboardMetricSummary;
        }
      } catch (err: unknown) {
        appLogger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          '[DashboardAggregateService] Redis cache read failed, falling back to database',
        );
      }
    }

    // 5. Compute Aggregates from Database
    const metrics = await this.computeMetrics(tenantId, role, principal, targetBranchId);

    const summary: DashboardMetricSummary = {
      role,
      tenantId,
      branchId: targetBranchId || principal.activeBranchId || null,
      cachedAt: new Date().toISOString(),
      metrics,
    };

    // 6. Cache Result in Redis
    if (redis) {
      try {
        await redis.set(cacheKey, JSON.stringify(summary), 'EX', CACHE_TTL_SECONDS);
      } catch (err: unknown) {
        appLogger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          '[DashboardAggregateService] Redis cache write failed',
        );
      }
    }

    return summary;
  }

  /**
   * Invalidates dashboard cache safely per tenant and branch.
   */
  async invalidateDashboardCache(tenantId: string, branchId?: string): Promise<void> {
    const redis = this.redisService.getClient();
    if (!redis) return;

    try {
      const pattern = branchId
        ? `rpt:dash:${tenantId}:scope:branch_${branchId}:*`
        : `rpt:dash:${tenantId}:*`;
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err: unknown) {
      appLogger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        '[DashboardAggregateService] Cache invalidation failed',
      );
    }
  }

  private getDhakaTodayIso(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private getDhakaTodayDate(): Date {
    return new Date(`${this.getDhakaTodayIso()}T00:00:00.000Z`);
  }

  private buildAttendanceGroupStats(rows: StatusCountRow[] = []): AttendanceGroupOverviewStats {
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let leaveCount = 0;
    let halfDayCount = 0;
    let holidayCount = 0;
    let totalMarked = 0;

    for (const row of rows) {
      const count = Number(row.count ?? 0);
      totalMarked += count;
      switch (String(row.status ?? '').toUpperCase()) {
        case 'PRESENT':
          presentCount += count;
          break;
        case 'ABSENT':
          absentCount += count;
          break;
        case 'LATE':
          lateCount += count;
          break;
        case 'LEAVE':
        case 'ON_LEAVE':
          leaveCount += count;
          break;
        case 'HALF_DAY':
          halfDayCount += count;
          break;
        case 'HOLIDAY':
          holidayCount += count;
          break;
      }
    }

    const eligible = totalMarked - holidayCount;
    const pct = (n: number) => (eligible > 0 ? Math.round((n / eligible) * 1000) / 10 : 0);
    const attendancePercentage = pct(presentCount + lateCount + halfDayCount * 0.5);

    return {
      totalMarked,
      eligibleCount: eligible,
      presentCount,
      absentCount,
      lateCount,
      leaveCount,
      halfDayCount,
      holidayCount,
      attendancePercentage,
      presentPercentage: pct(presentCount),
      absentPercentage: pct(absentCount),
      latePercentage: pct(lateCount),
      leavePercentage: pct(leaveCount),
      halfDayPercentage: pct(halfDayCount),
    };
  }

  /**
   * Returns a single-roundtrip, strictly role-scoped and RLS-enforced dashboard
   * overview payload replacing ~11 separate client requests on dashboard load/refresh.
   */
  async getDashboardOverview(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    query: DashboardOverviewQueryDto = {},
  ): Promise<DashboardOverviewResponse> {
    const role = (principal.role ?? '').trim().toUpperCase();
    const isAdmin = ADMIN_OVERVIEW_ROLES.has(role);
    const isTeacher = !isAdmin && TEACHER_OVERVIEW_ROLES.has(role);
    const isOtherStaff = !isAdmin && !isTeacher && OTHER_STAFF_OVERVIEW_ROLES.has(role);

    const scope: 'today' | 'month' = query.scope ?? 'month';
    const todayStr = query.date ?? this.getDhakaTodayIso();
    const monthStr = query.month ?? todayStr.slice(0, 7);

    let startDateStr: string;
    let endDateStr: string;
    let label: string;

    if (scope === 'today') {
      startDateStr = todayStr;
      endDateStr = todayStr;
      label = todayStr;
    } else {
      const [yearStr, monStr] = monthStr.split('-');
      const year = Number(yearStr);
      const month = Number(monStr);
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      startDateStr = `${monthStr}-01`;
      endDateStr = `${monthStr}-${String(daysInMonth).padStart(2, '0')}`;
      label = monthStr;
    }

    const feedPromise =
      this.realtimeNotifications && principal.userId
        ? this.realtimeNotifications
            .getUserFeed(tenantId, principal.userId)
            .catch(() => ({ items: [] as RealtimeNotificationItem[], unreadCount: 0 }))
        : Promise.resolve({ items: [] as RealtimeNotificationItem[], unreadCount: 0 });

    const dbPromise = this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        if (isAdmin) {
          const rows = await tx.$queryRaw<RawOverviewRow[]>`
            SELECT json_build_object(
              'totalStudents', (
                SELECT COUNT(*)::int FROM students
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
              ),
              'teachersCount', (
                SELECT COUNT(*)::int FROM teachers
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
              ),
              'hrStaffCount', (
                SELECT COUNT(*)::int FROM hr_staff_profiles
                WHERE tenant_id = ${tenantId}::uuid
              ),
              'openAdmissionsCount', (
                SELECT COUNT(*)::int FROM admission_cycles
                WHERE tenant_id = ${tenantId}::uuid
                  AND deleted_at IS NULL
                  AND status::text IN ('OPEN', 'ACTIVE')
              ),
              'totalAdmissionsCount', (
                SELECT COUNT(*)::int FROM admission_cycles
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
              ),
              'totalExams', (
                SELECT COUNT(*)::int FROM exams
                WHERE tenant_id = ${tenantId}::uuid
              ),
              'activeYearName', (
                SELECT name FROM academic_years
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
                ORDER BY (CASE WHEN status::text = 'ACTIVE' THEN 0 ELSE 1 END), start_date DESC
                LIMIT 1
              ),
              'branches', COALESCE((
                SELECT json_agg(b ORDER BY b."isDefault" DESC, b."nameEn" ASC)
                FROM (
                  SELECT
                    id,
                    name_en AS "nameEn",
                    name_bn AS "nameBn",
                    code,
                    is_default AS "isDefault",
                    status::text AS status
                  FROM branches
                  WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
                  ORDER BY is_default DESC, name_en ASC
                  LIMIT 50
                ) b
              ), '[]'::json),
              'sections', COALESCE((
                SELECT json_agg(sec)
                FROM (
                  SELECT
                    s.id,
                    s.name,
                    s.level_id AS "levelId",
                    json_build_object(
                      'id', l.id,
                      'name', l.name,
                      'nameBn', l.name_bn
                    ) AS level,
                    CASE
                      WHEN t.id IS NOT NULL THEN json_build_object(
                        'nameEn', t.name_en,
                        'nameBn', t.name_bn
                      )
                      ELSE NULL
                    END AS "classTeacher"
                  FROM sections s
                  INNER JOIN levels l ON l.tenant_id = s.tenant_id AND l.id = s.level_id
                  LEFT JOIN teachers t
                    ON t.tenant_id = s.tenant_id
                    AND t.id = s.class_teacher_id
                    AND t.deleted_at IS NULL
                  WHERE s.tenant_id = ${tenantId}::uuid AND s.deleted_at IS NULL
                  ORDER BY l.order_index ASC, s.name ASC
                  LIMIT 100
                ) sec
              ), '[]'::json),
              'recentNotices', COALESCE((
                SELECT json_agg(n)
                FROM (
                  SELECT
                    id,
                    title,
                    published_at AS "publishedAt",
                    created_at AS "createdAt"
                  FROM notices
                  WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
                  ORDER BY is_pinned DESC, published_at DESC NULLS LAST, created_at DESC
                  LIMIT 5
                ) n
              ), '[]'::json),
              'staffAttendance', COALESCE((
                SELECT json_agg(json_build_object('status', status::text, 'count', cnt))
                FROM (
                  SELECT status, COUNT(*)::int AS cnt
                  FROM staff_attendance_records
                  WHERE tenant_id = ${tenantId}::uuid
                    AND date >= ${startDateStr}::date
                    AND date <= ${endDateStr}::date
                  GROUP BY status
                ) sa
              ), '[]'::json),
              'studentAttendance', COALESCE((
                SELECT json_agg(json_build_object('status', status::text, 'count', cnt))
                FROM (
                  SELECT status, COUNT(*)::int AS cnt
                  FROM student_attendance_records
                  WHERE tenant_id = ${tenantId}::uuid
                    AND period = 'DAILY'
                    AND date >= ${startDateStr}::date
                    AND date <= ${endDateStr}::date
                  GROUP BY status
                ) sta
              ), '[]'::json)
            ) AS payload
          `;
          return rows[0]?.payload ?? {};
        }

        if (isTeacher) {
          const userId = principal.userId;
          const rows = await tx.$queryRaw<RawOverviewRow[]>`
            WITH current_teacher AS (
              SELECT id FROM teachers
              WHERE tenant_id = ${tenantId}::uuid
                AND user_id = ${userId}::uuid
                AND deleted_at IS NULL
              LIMIT 1
            ),
            assigned_section_ids AS (
              SELECT s.id
              FROM sections s
              INNER JOIN current_teacher ct ON s.class_teacher_id = ct.id
              WHERE s.tenant_id = ${tenantId}::uuid AND s.deleted_at IS NULL
              UNION
              SELECT sst.section_id AS id
              FROM section_subject_teachers sst
              INNER JOIN current_teacher ct ON sst.teacher_id = ct.id
              WHERE sst.tenant_id = ${tenantId}::uuid AND sst.deleted_at IS NULL
            )
            SELECT json_build_object(
              'totalStudents', (
                SELECT COUNT(*)::int FROM students
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
              ),
              'totalExams', (
                SELECT COUNT(*)::int FROM exams
                WHERE tenant_id = ${tenantId}::uuid
              ),
              'activeYearName', (
                SELECT name FROM academic_years
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
                ORDER BY (CASE WHEN status::text = 'ACTIVE' THEN 0 ELSE 1 END), start_date DESC
                LIMIT 1
              ),
              'sections', COALESCE((
                SELECT json_agg(sec)
                FROM (
                  SELECT
                    s.id,
                    s.name,
                    s.level_id AS "levelId",
                    json_build_object(
                      'id', l.id,
                      'name', l.name,
                      'nameBn', l.name_bn
                    ) AS level,
                    CASE
                      WHEN t.id IS NOT NULL THEN json_build_object(
                        'nameEn', t.name_en,
                        'nameBn', t.name_bn
                      )
                      ELSE NULL
                    END AS "classTeacher"
                  FROM sections s
                  INNER JOIN assigned_section_ids asi ON asi.id = s.id
                  INNER JOIN levels l ON l.tenant_id = s.tenant_id AND l.id = s.level_id
                  LEFT JOIN teachers t
                    ON t.tenant_id = s.tenant_id
                    AND t.id = s.class_teacher_id
                    AND t.deleted_at IS NULL
                  WHERE s.tenant_id = ${tenantId}::uuid AND s.deleted_at IS NULL
                  ORDER BY l.order_index ASC, s.name ASC
                  LIMIT 100
                ) sec
              ), '[]'::json),
              'recentNotices', COALESCE((
                SELECT json_agg(n)
                FROM (
                  SELECT
                    id,
                    title,
                    published_at AS "publishedAt",
                    created_at AS "createdAt"
                  FROM notices
                  WHERE tenant_id = ${tenantId}::uuid
                    AND deleted_at IS NULL
                    AND status = 'PUBLISHED'
                    AND (published_at IS NULL OR published_at <= NOW())
                    AND (expires_at IS NULL OR expires_at >= NOW())
                    AND (
                      target_type = 'ALL'
                      OR (target_type = 'ROLE' AND (${role} = ANY(target_roles) OR 'TEACHER' = ANY(target_roles)))
                      OR (target_type = 'INDIVIDUAL' AND ${userId} = ANY(target_user_ids))
                    )
                  ORDER BY is_pinned DESC, published_at DESC NULLS LAST, created_at DESC
                  LIMIT 5
                ) n
              ), '[]'::json),
              'staffAttendance', COALESCE((
                SELECT json_agg(json_build_object('status', status::text, 'count', cnt))
                FROM (
                  SELECT status, COUNT(*)::int AS cnt
                  FROM staff_attendance_records
                  WHERE tenant_id = ${tenantId}::uuid
                    AND date >= ${startDateStr}::date
                    AND date <= ${endDateStr}::date
                  GROUP BY status
                ) sa
              ), '[]'::json),
              'studentAttendance', COALESCE((
                SELECT json_agg(json_build_object('status', status::text, 'count', cnt))
                FROM (
                  SELECT status, COUNT(*)::int AS cnt
                  FROM student_attendance_records
                  WHERE tenant_id = ${tenantId}::uuid
                    AND period = 'DAILY'
                    AND date >= ${startDateStr}::date
                    AND date <= ${endDateStr}::date
                  GROUP BY status
                ) sta
              ), '[]'::json)
            ) AS payload
          `;
          return rows[0]?.payload ?? {};
        }

        // Other Staff (Accountant/Librarian/Staff) & Portal users (Student/Guardian):
        // Strictly minimal audience-scoped published notices (+ active year for staff).
        const userId = principal.userId;
        const rows = await tx.$queryRaw<RawOverviewRow[]>`
          SELECT json_build_object(
            'activeYearName', (
              CASE WHEN ${isOtherStaff} THEN (
                SELECT name FROM academic_years
                WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
                ORDER BY (CASE WHEN status::text = 'ACTIVE' THEN 0 ELSE 1 END), start_date DESC
                LIMIT 1
              ) ELSE NULL END
            ),
            'recentNotices', COALESCE((
              SELECT json_agg(n)
              FROM (
                SELECT
                  id,
                  title,
                  published_at AS "publishedAt",
                  created_at AS "createdAt"
                FROM notices
                WHERE tenant_id = ${tenantId}::uuid
                  AND deleted_at IS NULL
                  AND status = 'PUBLISHED'
                  AND (published_at IS NULL OR published_at <= NOW())
                  AND (expires_at IS NULL OR expires_at >= NOW())
                  AND (
                    target_type = 'ALL'
                    OR (target_type = 'ROLE' AND ${role} = ANY(target_roles))
                    OR (target_type = 'INDIVIDUAL' AND ${userId} = ANY(target_user_ids))
                  )
                ORDER BY is_pinned DESC, published_at DESC NULLS LAST, created_at DESC
                LIMIT 5
              ) n
            ), '[]'::json)
          ) AS payload
        `;
        return rows[0]?.payload ?? {};
      },
    );

    const [feed, raw] = await Promise.all([feedPromise, dbPromise]);

    const teachersCount = isAdmin ? Number(raw.teachersCount ?? 0) : 0;
    const hrStaffCount = isAdmin ? Number(raw.hrStaffCount ?? 0) : 0;
    const openAdmissionsCount = isAdmin ? Number(raw.openAdmissionsCount ?? 0) : 0;
    const totalAdmissionsCount = isAdmin ? Number(raw.totalAdmissionsCount ?? 0) : 0;
    const branches = isAdmin && Array.isArray(raw.branches) ? raw.branches : [];
    const sections = (isAdmin || isTeacher) && Array.isArray(raw.sections) ? raw.sections : [];
    const recentNotices = Array.isArray(raw.recentNotices) ? raw.recentNotices : [];

    const attendanceOverview =
      isAdmin || isTeacher
        ? {
            scope,
            label,
            date: todayStr,
            month: monthStr,
            teachers: this.buildAttendanceGroupStats(raw.staffAttendance ?? []),
            students: this.buildAttendanceGroupStats(raw.studentAttendance ?? []),
          }
        : null;

    return {
      role,
      kpis: {
        totalStudents: isAdmin || isTeacher ? Number(raw.totalStudents ?? 0) : 0,
        teachersCount,
        hrStaffCount,
        totalStaff: isAdmin ? Math.max(teachersCount, hrStaffCount) : 0,
        activeAdmissions: isAdmin
          ? openAdmissionsCount > 0
            ? openAdmissionsCount
            : totalAdmissionsCount
          : 0,
        totalExams: isAdmin || isTeacher ? Number(raw.totalExams ?? 0) : 0,
        branchesCount: isAdmin ? Math.max(branches.length, 1) : 1,
        activeYearName: isAdmin || isTeacher || isOtherStaff ? (raw.activeYearName ?? null) : null,
      },
      branches,
      sections,
      recentNotices,
      attendanceOverview,
      notificationsFeed: {
        items: Array.isArray(feed.items) ? feed.items : [],
        unreadCount: Number(feed.unreadCount ?? 0),
      },
    };
  }

  private toPercent(numerator: number, denominator: number): number {
    if (denominator <= 0) return 0;
    return Number(((numerator / denominator) * 100).toFixed(1));
  }

  private async computeMetrics(
    tenantId: string,
    role: DashboardRoleType,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<Record<string, unknown>> {
    const isOrgWide =
      role === 'OWNER'
        ? principal.role === 'SUPER_ADMIN' ||
          principal.role === 'ADMIN' ||
          principal.role === 'OWNER' ||
          principal.role === 'PRINCIPAL' ||
          principal.role === 'HEADMASTER' ||
          Boolean(principal.isOrgWide)
        : Boolean(principal.isOrgWide);

    const todayDate = this.getDhakaTodayDate();
    const monthStart = new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), 1));
    const yearStart = new Date(Date.UTC(todayDate.getUTCFullYear(), 0, 1));

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: branchId || principal.activeBranchId,
        isOrgWide,
      },
      async (tx) => {
        const studentWhere = branchId
          ? { tenantId, branchId, deletedAt: null }
          : { tenantId, deletedAt: null };
        const teacherWhere = branchId
          ? { tenantId, branchId, deletedAt: null }
          : { tenantId, deletedAt: null };

        if (role === 'PRINCIPAL') {
          const totalStudents = await tx.student.count({ where: studentWhere });
          const totalTeachers = await tx.teacher.count({ where: teacherWhere });
          const studentAttToday = await tx.studentAttendanceRecord.findMany({
            where: branchId
              ? { tenantId, date: todayDate, student: { branchId } }
              : { tenantId, date: todayDate },
            select: { status: true },
          });
          const staffAttToday = tx.staffAttendanceRecord
            ? await tx.staffAttendanceRecord.findMany({
                where: { tenantId, date: todayDate },
                select: { status: true },
              })
            : [];
          const examResults = await tx.examResult.findMany({
            where: { tenantId, isPublished: true },
            select: { isPass: true },
          });

          const studentPresentToday = studentAttToday.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
          ).length;
          const staffPresentToday = staffAttToday.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
          ).length;
          const passedExams = examResults.filter((r) => r.isPass).length;

          return {
            totalStudents,
            totalTeachers,
            todayStudentAttendanceMarked: studentAttToday.length,
            dailyAttendancePercentage: this.toPercent(studentPresentToday, studentAttToday.length),
            publishedExamResultsCount: examResults.length,
            publishedExamPassRate: this.toPercent(passedExams, examResults.length),
            todayStaffAttendanceMarked: staffAttToday.length,
            teacherAttendancePercentage: this.toPercent(staffPresentToday, staffAttToday.length),
          };
        }

        if (role === 'ACCOUNTANT') {
          const invoiceWhere = branchId ? { tenantId, student: { branchId } } : { tenantId };

          const invoices = await tx.invoice.findMany({
            where: invoiceWhere,
            select: {
              totalNetAmount: true,
              paidAmount: true,
              dueDate: true,
              updatedAt: true,
              issueDate: true,
            },
          });

          let totalInvoiced = 0;
          let totalCollected = 0;
          let monthlyCollected = 0;
          let bucket0To30 = 0;
          let bucket31To60 = 0;
          let bucket60Plus = 0;
          const nowMs = Date.now();

          for (const inv of invoices) {
            const net = Number(inv.totalNetAmount ?? 0);
            const paid = Number(inv.paidAmount ?? 0);
            const due = Math.max(0, net - paid);
            totalInvoiced += net;
            totalCollected += paid;

            const refDate = inv.updatedAt ?? inv.issueDate;
            if (refDate && new Date(refDate).getTime() >= monthStart.getTime()) {
              monthlyCollected += paid;
            }

            if (due > 0 && inv.dueDate) {
              const diffDays = Math.floor(
                (nowMs - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24),
              );
              if (diffDays > 60) {
                bucket60Plus += due;
              } else if (diffDays > 30) {
                bucket31To60 += due;
              } else {
                bucket0To30 += due;
              }
            }
          }
          const totalDues = Math.max(0, totalInvoiced - totalCollected);

          return {
            invoiceCount: invoices.length,
            totalInvoicedPoisha: totalInvoiced,
            totalCollectedPoisha: totalCollected,
            monthlyCollectedPoisha: monthlyCollected,
            totalDuesPoisha: totalDues,
            duesAging: {
              bucket0To30Poisha: bucket0To30,
              bucket31To60Poisha: bucket31To60,
              bucket60PlusPoisha: bucket60Plus,
            },
            collectionRatePercentage:
              totalInvoiced > 0 ? Number(((totalCollected / totalInvoiced) * 100).toFixed(2)) : 0,
          };
        }

        if (role === 'TEACHER') {
          const teacher = tx.teacher.findFirst
            ? await tx.teacher.findFirst({
                where: { tenantId, userId: principal.userId, deletedAt: null },
                select: { id: true },
              })
            : null;

          let assignedSectionsCount = 0;
          let sectionIds: string[] = [];

          if (teacher && tx.sectionSubjectTeacher && tx.section) {
            const [subjectSections, classSections] = await Promise.all([
              tx.sectionSubjectTeacher.findMany({
                where: { tenantId, teacherId: teacher.id, deletedAt: null },
                select: { sectionId: true },
              }),
              tx.section.findMany({
                where: { tenantId, classTeacherId: teacher.id, deletedAt: null },
                select: { id: true },
              }),
            ]);
            const uniqueSectionIds = new Set<string>([
              ...subjectSections.map((s) => s.sectionId),
              ...classSections.map((s) => s.id),
            ]);
            sectionIds = Array.from(uniqueSectionIds);
            assignedSectionsCount = sectionIds.length;
          } else if (tx.section) {
            assignedSectionsCount = await tx.section.count({
              where: branchId
                ? { tenantId, branchId, deletedAt: null }
                : { tenantId, deletedAt: null },
            });
          }

          const [studentAttToday, upcomingExamsCount, totalSubmissions, pendingGradingCount] =
            await Promise.all([
              tx.studentAttendanceRecord.findMany({
                where:
                  sectionIds.length > 0
                    ? { tenantId, date: todayDate, sectionId: { in: sectionIds } }
                    : { tenantId, date: todayDate },
                select: { status: true },
              }),
              tx.exam
                ? tx.exam.count({
                    where: { tenantId, endDate: { gte: todayDate } },
                  })
                : Promise.resolve(0),
              tx.lmsSubmission
                ? tx.lmsSubmission.count({ where: { tenantId } })
                : Promise.resolve(0),
              tx.lmsSubmission
                ? tx.lmsSubmission.count({
                    where: { tenantId, status: 'SUBMITTED' },
                  })
                : Promise.resolve(0),
            ]);

          const presentToday = studentAttToday.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
          ).length;
          const gradedSubmissions = Math.max(0, totalSubmissions - pendingGradingCount);

          return {
            assignedSectionsCount,
            studentAttendanceTodayPercentage: this.toPercent(presentToday, studentAttToday.length),
            todayAttendanceMarkedCount: studentAttToday.length,
            upcomingExamsCount,
            pendingGradingSubmissionsCount: pendingGradingCount,
            totalHomeworkSubmissionsCount: totalSubmissions,
            homeworkSubmissionRatePercentage: this.toPercent(gradedSubmissions, totalSubmissions),
          };
        }

        if (role === 'BRANCH_HEAD') {
          const branchStudents = await tx.student.count({ where: studentWhere });
          const branchTeachers = await tx.teacher.count({ where: teacherWhere });
          const branchInvoices = await tx.invoice.findMany({
            where: branchId ? { tenantId, student: { branchId } } : { tenantId },
            select: { paidAmount: true, updatedAt: true, issueDate: true },
          });
          const branchAttToday = await tx.studentAttendanceRecord.findMany({
            where: branchId
              ? { tenantId, date: todayDate, student: { branchId } }
              : { tenantId, date: todayDate },
            select: { status: true },
          });

          let branchMonthlyCollectionPoisha = 0;
          for (const inv of branchInvoices) {
            const refDate = inv.updatedAt ?? inv.issueDate;
            if (refDate && new Date(refDate).getTime() >= monthStart.getTime()) {
              branchMonthlyCollectionPoisha += Number(inv.paidAmount ?? 0);
            }
          }
          const presentToday = branchAttToday.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
          ).length;

          return {
            branchStudentsCount: branchStudents,
            branchTeacherCount: branchTeachers,
            branchMonthlyCollectionPoisha,
            branchAttendanceRatePercentage: this.toPercent(presentToday, branchAttToday.length),
          };
        }

        // OWNER (Consolidated Organization-Wide)
        const totalBranches = await tx.branch.count({ where: { tenantId } });
        const allStudents = await tx.student.count({ where: { tenantId, deletedAt: null } });
        const activeStudents = await tx.student.count({
          where: { tenantId, status: 'ACTIVE', deletedAt: null },
        });
        const allInvoices = await tx.invoice.findMany({
          where: { tenantId },
          select: { paidAmount: true, issueDate: true, updatedAt: true },
        });
        const orgAttToday = await tx.studentAttendanceRecord.findMany({
          where: { tenantId, date: todayDate },
          select: { status: true },
        });

        let totalAnnualRevenuePoisha = 0;
        for (const inv of allInvoices) {
          const refDate = inv.updatedAt ?? inv.issueDate;
          if (!refDate || new Date(refDate).getTime() >= yearStart.getTime()) {
            totalAnnualRevenuePoisha += Number(inv.paidAmount ?? 0);
          }
        }
        const orgPresentToday = orgAttToday.filter(
          (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
        ).length;

        return {
          totalBranchesCount: totalBranches,
          totalStudentsCount: allStudents,
          activeStudentsCount: activeStudents,
          studentRetentionRatePercentage: this.toPercent(activeStudents, allStudents),
          totalAnnualRevenuePoisha,
          orgAttendanceRatePercentage: this.toPercent(orgPresentToday, orgAttToday.length),
        };
      },
    );
  }
}
