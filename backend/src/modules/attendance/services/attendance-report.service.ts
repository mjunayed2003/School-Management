import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type {
  DailyAttendanceReport,
  MonthlyAttendanceReport,
  SectionSummaryReport,
  StudentAttendancePercentageReport,
} from '../attendance.types.js';
import type {
  DailyReportQueryDto,
  InstitutionAttendanceOverviewQueryDto,
  MonthlyReportQueryDto,
  SectionSummaryQueryDto,
  StudentPercentageQueryDto,
} from '../dto/attendance.dto.js';
import { AttendanceCalendarService } from './attendance-calendar.service.js';

@Injectable()
export class AttendanceReportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService?: GuardiansPublicService,
  ) {}

  /**
   * Generates a daily attendance aggregation for a section or the entire institution.
   */
  async getDailyReport(
    tenantId: string,
    query: DailyReportQueryDto,
    _principal?: AuthenticatedPrincipal,
  ): Promise<DailyAttendanceReport> {
    const targetDate = new Date(query.date);

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.StudentAttendanceRecordWhereInput = {
        tenantId,
        date: targetDate,
        ...(query.sectionId ? { sectionId: query.sectionId } : {}),
      };

      const records = await tx.studentAttendanceRecord.findMany({
        where,
        select: { status: true },
      });

      let presentCount = 0;
      let absentCount = 0;
      let lateCount = 0;
      let halfDayCount = 0;
      let leaveCount = 0;
      let holidayCount = 0;

      for (const r of records) {
        switch (r.status) {
          case 'PRESENT':
            presentCount++;
            break;
          case 'ABSENT':
            absentCount++;
            break;
          case 'LATE':
            lateCount++;
            break;
          case 'HALF_DAY':
            halfDayCount++;
            break;
          case 'LEAVE':
            leaveCount++;
            break;
          case 'HOLIDAY':
            holidayCount++;
            break;
        }
      }

      const totalStudents = records.length;
      const totalAttended = presentCount + lateCount + halfDayCount * 0.5;
      const totalEligible = totalStudents - holidayCount;
      const attendancePercentage =
        totalEligible > 0 ? Math.round((totalAttended / totalEligible) * 10000) / 100 : 0;

      return {
        date: query.date,
        tenantId,
        ...(query.sectionId ? { sectionId: query.sectionId } : {}),
        totalStudents,
        presentCount,
        absentCount,
        lateCount,
        halfDayCount,
        leaveCount,
        holidayCount,
        attendancePercentage,
      };
    });
  }

  /**
   * Generates a monthly calendar summary for a section.
   */
  async getMonthlyReport(
    tenantId: string,
    query: MonthlyReportQueryDto,
    _principal?: AuthenticatedPrincipal,
  ): Promise<MonthlyAttendanceReport> {
    const { year, month, sectionId } = query;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month - 1, daysInMonth));

    return this.tenantDb.run(tenantId, async (tx) => {
      const records = await tx.studentAttendanceRecord.findMany({
        where: {
          tenantId,
          sectionId,
          date: { gte: startDate, lte: endDate },
        },
        select: { date: true, status: true },
      });

      const dayMap = new Map<
        string,
        { present: number; absent: number; late: number; leave: number }
      >();

      for (const r of records) {
        const dateKey = r.date.toISOString().substring(0, 10);
        const existing = dayMap.get(dateKey) ?? {
          present: 0,
          absent: 0,
          late: 0,
          leave: 0,
        };
        if (r.status === 'PRESENT') existing.present++;
        else if (r.status === 'ABSENT') existing.absent++;
        else if (r.status === 'LATE') existing.late++;
        else if (r.status === 'LEAVE') existing.leave++;
        dayMap.set(dateKey, existing);
      }

      let totalSchoolDays = 0;
      const daysSummary = [];

      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(Date.UTC(year, month - 1, d));
        const dateStr = dateObj.toISOString().substring(0, 10);
        const workingCheck = await this.calendarService.checkDateWorkingDay(tenantId, dateStr);

        if (workingCheck.isWorkingDay) {
          totalSchoolDays++;
        }

        const counts = dayMap.get(dateStr) ?? {
          present: 0,
          absent: 0,
          late: 0,
          leave: 0,
        };
        daysSummary.push({
          date: dateStr,
          isWorkingDay: workingCheck.isWorkingDay,
          holidayReason: workingCheck.reason,
          ...counts,
        });
      }

      return {
        year,
        month,
        sectionId,
        totalSchoolDays,
        daysSummary,
      };
    });
  }

  /**
   * Generates attendance percentage and breakdown for an individual student.
   * Guardian scope enforced: guardians can only access their own linked children.
   */
  async getStudentAttendancePercentage(
    tenantId: string,
    query: StudentPercentageQueryDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentAttendancePercentageReport> {
    // 1. Guardian scope check
    if (principal && (principal.role ?? '').toUpperCase() === 'GUARDIAN') {
      if (this.guardiansPublicService) {
        const linkedIds = await this.guardiansPublicService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        if (!linkedIds.includes(query.studentId)) {
          // Return 404 instead of 403 to prevent student ID enumeration per AGENTS.md rule 5
          throw new NotFoundException('Student attendance records not found');
        }
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: query.studentId } },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      const where: Prisma.StudentAttendanceRecordWhereInput = {
        tenantId,
        studentId: query.studentId,
      };

      if (query.startDate || query.endDate) {
        where.date = {
          ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
          ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
        };
      }

      const records = await tx.studentAttendanceRecord.findMany({
        where,
        select: { status: true, date: true },
      });

      let presentDays = 0;
      let absentDays = 0;
      let lateDays = 0;
      let leaveDays = 0;

      for (const r of records) {
        if (r.status === 'PRESENT') presentDays++;
        else if (r.status === 'ABSENT') absentDays++;
        else if (r.status === 'LATE') lateDays++;
        else if (r.status === 'LEAVE') leaveDays++;
      }

      const totalWorkingDays = presentDays + absentDays + lateDays + leaveDays;
      const attended = presentDays + lateDays;
      const attendancePercentage =
        totalWorkingDays > 0 ? Math.round((attended / totalWorkingDays) * 10000) / 100 : 0;

      return {
        studentId: student.id,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        startDate: query.startDate ?? '',
        endDate: query.endDate ?? '',
        totalWorkingDays,
        presentDays,
        absentDays,
        lateDays,
        leaveDays,
        attendancePercentage,
      };
    });
  }

  /**
   * Generates a section attendance summary report with pagination.
   */
  async getSectionSummary(
    tenantId: string,
    query: SectionSummaryQueryDto,
    _principal?: AuthenticatedPrincipal,
  ): Promise<SectionSummaryReport> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);

    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findUnique({
        where: { tenantId_id: { tenantId, id: query.sectionId } },
      });

      if (!section) {
        throw new NotFoundException('Section not found');
      }

      // Total students in section
      const totalStudents = await tx.student.count({
        where: { tenantId, currentSectionId: query.sectionId },
      });

      const students = await tx.student.findMany({
        where: { tenantId, currentSectionId: query.sectionId },
        orderBy: [{ currentRollNumber: 'asc' }, { studentCode: 'asc' }],
        skip,
        take: limit,
      });

      const studentIds = students.map((s) => s.id);
      const records = await tx.studentAttendanceRecord.findMany({
        where: {
          tenantId,
          sectionId: query.sectionId,
          studentId: { in: studentIds },
          date: { gte: start, lte: end },
        },
        select: { studentId: true, status: true },
      });

      const statsMap = new Map<
        string,
        { present: number; absent: number; late: number; leave: number }
      >();

      for (const r of records) {
        const stats = statsMap.get(r.studentId) ?? {
          present: 0,
          absent: 0,
          late: 0,
          leave: 0,
        };
        if (r.status === 'PRESENT') stats.present++;
        else if (r.status === 'ABSENT') stats.absent++;
        else if (r.status === 'LATE') stats.late++;
        else if (r.status === 'LEAVE') stats.leave++;
        statsMap.set(r.studentId, stats);
      }

      let totalSectionPercentage = 0;
      let countedStudents = 0;

      const studentSummaries = students.map((s) => {
        const stats = statsMap.get(s.id) ?? {
          present: 0,
          absent: 0,
          late: 0,
          leave: 0,
        };
        const totalDays = stats.present + stats.absent + stats.late + stats.leave;
        const attended = stats.present + stats.late;
        const percentage = totalDays > 0 ? Math.round((attended / totalDays) * 10000) / 100 : 0;

        if (totalDays > 0) {
          totalSectionPercentage += percentage;
          countedStudents++;
        }

        return {
          studentId: s.id,
          studentCode: s.studentCode,
          nameEn: s.nameEn,
          nameBn: s.nameBn,
          rollNumber: s.currentRollNumber ?? undefined,
          presentDays: stats.present,
          absentDays: stats.absent,
          lateDays: stats.late,
          leaveDays: stats.leave,
          attendancePercentage: percentage,
        };
      });

      const averageAttendancePercentage =
        countedStudents > 0
          ? Math.round((totalSectionPercentage / countedStudents) * 100) / 100
          : 0;

      return {
        sectionId: section.id,
        sectionName: section.name,
        startDate: query.startDate,
        endDate: query.endDate,
        totalWorkingDays: 0,
        totalStudents,
        averageAttendancePercentage,
        students: studentSummaries,
        pagination: {
          page,
          limit,
          total: totalStudents,
          totalPages: Math.ceil(totalStudents / limit),
        },
      };
    });
  }

  /**
   * Returns daily attendance percentage breakdown across ALL classes & sections for a given date.
   */
  async getDailyByClassReport(tenantId: string, date: string) {
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '')
      ? date
      : new Date().toISOString().slice(0, 10);
    const targetDate = new Date(safeDate);

    return this.tenantDb.run(tenantId, async (tx) => {
      const [sections, records] = await Promise.all([
        tx.section.findMany({
          where: { tenantId },
          include: {
            level: { select: { id: true, name: true, nameBn: true } },
          },
          take: 200,
        }),
        tx.studentAttendanceRecord.findMany({
          where: { tenantId, date: targetDate },
          select: { sectionId: true, status: true },
          take: 5000,
        }),
      ]);

      const bySection = new Map<
        string,
        {
          present: number;
          absent: number;
          late: number;
          halfDay: number;
          leave: number;
          holiday: number;
          total: number;
        }
      >();

      for (const r of records) {
        let bucket = bySection.get(r.sectionId);
        if (!bucket) {
          bucket = { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, holiday: 0, total: 0 };
          bySection.set(r.sectionId, bucket);
        }
        bucket.total++;
        if (r.status === 'PRESENT') bucket.present++;
        else if (r.status === 'ABSENT') bucket.absent++;
        else if (r.status === 'LATE') bucket.late++;
        else if (r.status === 'HALF_DAY') bucket.halfDay++;
        else if (r.status === 'LEAVE') bucket.leave++;
        else if (r.status === 'HOLIDAY') bucket.holiday++;
      }

      const classes = sections
        .sort((a, b) => (a.level?.name || '').localeCompare(b.level?.name || ''))
        .map((sec) => {
          const b = bySection.get(sec.id) ?? {
            present: 0,
            absent: 0,
            late: 0,
            halfDay: 0,
            leave: 0,
            holiday: 0,
            total: 0,
          };
          const eligible = b.total - b.holiday;
          const attended = b.present + b.late + b.halfDay * 0.5;
          const attendancePercentage =
            eligible > 0 ? Math.round((attended / eligible) * 1000) / 10 : 0;

          return {
            levelId: sec.levelId,
            levelName: sec.level?.name || 'Class',
            levelNameBn: sec.level?.nameBn || sec.level?.name || 'শ্রেণি',
            sectionId: sec.id,
            sectionName: sec.name,
            totalStudents: b.total,
            presentCount: b.present,
            absentCount: b.absent,
            lateCount: b.late,
            leaveCount: b.leave,
            attendancePercentage,
          };
        });

      const overallTotals = classes.reduce(
        (acc, c) => {
          acc.totalStudents += c.totalStudents;
          acc.presentCount += c.presentCount;
          acc.absentCount += c.absentCount;
          acc.lateCount += c.lateCount;
          acc.leaveCount += c.leaveCount;
          return acc;
        },
        { totalStudents: 0, presentCount: 0, absentCount: 0, lateCount: 0, leaveCount: 0 },
      );

      const overallPercentage =
        overallTotals.totalStudents > 0
          ? Math.round(
              ((overallTotals.presentCount + overallTotals.lateCount) /
                overallTotals.totalStudents) *
                1000,
            ) / 10
          : 0;

      return {
        date: safeDate,
        overall: {
          ...overallTotals,
          attendancePercentage: overallPercentage,
        },
        classes,
      };
    });
  }

  /**
   * Returns a compact, tenant-isolated attendance breakdown (Present, Absent, Late, Leave, Half Day
   * + percentages) for both Teachers/Staff and Students for either Today or a selected Month.
   */
  async getInstitutionAttendanceOverview(
    tenantId: string,
    query: InstitutionAttendanceOverviewQueryDto = {},
  ) {
    const scope = query.scope ?? 'month';
    const nowIso = new Date().toISOString();
    const todayStr = query.date ?? nowIso.slice(0, 10);
    const monthStr = query.month ?? todayStr.slice(0, 7);

    let startDate: Date;
    let endDate: Date;
    let label: string;

    if (scope === 'today') {
      const parts = todayStr.split('-').map(Number);
      startDate = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!));
      endDate = startDate;
      label = todayStr;
    } else {
      const parts = monthStr.split('-').map(Number);
      const year = parts[0]!;
      const month = parts[1]!;
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      startDate = new Date(Date.UTC(year, month - 1, 1));
      endDate = new Date(Date.UTC(year, month - 1, daysInMonth));
      label = monthStr;
    }

    const computeGroupStats = (statuses: string[]) => {
      let presentCount = 0;
      let absentCount = 0;
      let lateCount = 0;
      let leaveCount = 0;
      let halfDayCount = 0;
      let holidayCount = 0;

      for (const s of statuses) {
        switch (s) {
          case 'PRESENT':
            presentCount++;
            break;
          case 'ABSENT':
            absentCount++;
            break;
          case 'LATE':
            lateCount++;
            break;
          case 'LEAVE':
          case 'ON_LEAVE':
            leaveCount++;
            break;
          case 'HALF_DAY':
            halfDayCount++;
            break;
          case 'HOLIDAY':
            holidayCount++;
            break;
        }
      }

      const totalMarked = statuses.length;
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
    };

    const computeGroupStatsFromCounts = (counts: Array<{ status: string; count: number }>) => {
      let presentCount = 0;
      let absentCount = 0;
      let lateCount = 0;
      let leaveCount = 0;
      let halfDayCount = 0;
      let holidayCount = 0;
      let totalMarked = 0;

      for (const item of counts) {
        const c = Number(item.count ?? 0);
        totalMarked += c;
        switch (item.status) {
          case 'PRESENT':
            presentCount += c;
            break;
          case 'ABSENT':
            absentCount += c;
            break;
          case 'LATE':
            lateCount += c;
            break;
          case 'LEAVE':
          case 'ON_LEAVE':
            leaveCount += c;
            break;
          case 'HALF_DAY':
            halfDayCount += c;
            break;
          case 'HOLIDAY':
            holidayCount += c;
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
    };

    return this.tenantDb.run(tenantId, async (tx) => {
      const dateFilter = scope === 'today' ? startDate : { gte: startDate, lte: endDate };

      if (
        typeof tx.staffAttendanceRecord.groupBy === 'function' &&
        typeof tx.studentAttendanceRecord.groupBy === 'function'
      ) {
        const staffGrouped = await tx.staffAttendanceRecord.groupBy({
          by: ['status'],
          where: { tenantId, date: dateFilter },
          _count: { _all: true },
        });
        const studentGrouped = await tx.studentAttendanceRecord.groupBy({
          by: ['status'],
          where: { tenantId, period: 'DAILY', date: dateFilter },
          _count: { _all: true },
        });

        return {
          scope,
          label,
          date: todayStr,
          month: monthStr,
          teachers: computeGroupStatsFromCounts(
            staffGrouped.map((g) => ({ status: String(g.status), count: g._count._all })),
          ),
          students: computeGroupStatsFromCounts(
            studentGrouped.map((g) => ({ status: String(g.status), count: g._count._all })),
          ),
        };
      }

      const staffRecords = await tx.staffAttendanceRecord.findMany({
        where: { tenantId, date: dateFilter },
        select: { status: true },
      });
      const studentRecords = await tx.studentAttendanceRecord.findMany({
        where: { tenantId, period: 'DAILY', date: dateFilter },
        select: { status: true },
      });

      return {
        scope,
        label,
        date: todayStr,
        month: monthStr,
        teachers: computeGroupStats(staffRecords.map((r) => String(r.status))),
        students: computeGroupStats(studentRecords.map((r) => String(r.status))),
      };
    });
  }
}
