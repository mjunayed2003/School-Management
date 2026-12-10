import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import { RedisService } from '../../../core/security/redis.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { DashboardMetricSummary, DashboardRoleType } from '../reporting.types.js';

const CACHE_TTL_SECONDS = 300; // 5 minutes cache

@Injectable()
export class DashboardAggregateService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(RedisService)
    private readonly redisService: RedisService,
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

  private getDhakaTodayDate(): Date {
    const now = new Date();
    const dhakaStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    return new Date(`${dhakaStr}T00:00:00.000Z`);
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
          const [totalStudents, totalTeachers, studentAttToday, staffAttToday, examResults] =
            await Promise.all([
              tx.student.count({ where: studentWhere }),
              tx.teacher.count({ where: teacherWhere }),
              tx.studentAttendanceRecord.findMany({
                where: branchId
                  ? { tenantId, date: todayDate, student: { branchId } }
                  : { tenantId, date: todayDate },
                select: { status: true },
              }),
              tx.staffAttendanceRecord
                ? tx.staffAttendanceRecord.findMany({
                    where: { tenantId, date: todayDate },
                    select: { status: true },
                  })
                : Promise.resolve([]),
              tx.examResult.findMany({
                where: { tenantId, isPublished: true },
                select: { isPass: true },
              }),
            ]);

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
          const [branchStudents, branchTeachers, branchInvoices, branchAttToday] =
            await Promise.all([
              tx.student.count({ where: studentWhere }),
              tx.teacher.count({ where: teacherWhere }),
              tx.invoice.findMany({
                where: branchId ? { tenantId, student: { branchId } } : { tenantId },
                select: { paidAmount: true, updatedAt: true, issueDate: true },
              }),
              tx.studentAttendanceRecord.findMany({
                where: branchId
                  ? { tenantId, date: todayDate, student: { branchId } }
                  : { tenantId, date: todayDate },
                select: { status: true },
              }),
            ]);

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
        const [totalBranches, allStudents, activeStudents, allInvoices, orgAttToday] =
          await Promise.all([
            tx.branch.count({ where: { tenantId } }),
            tx.student.count({ where: { tenantId, deletedAt: null } }),
            tx.student.count({ where: { tenantId, status: 'ACTIVE', deletedAt: null } }),
            tx.invoice.findMany({
              where: { tenantId },
              select: { paidAmount: true, issueDate: true, updatedAt: true },
            }),
            tx.studentAttendanceRecord.findMany({
              where: { tenantId, date: todayDate },
              select: { status: true },
            }),
          ]);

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
