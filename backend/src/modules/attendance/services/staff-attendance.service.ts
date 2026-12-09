import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { RealtimeNotificationsService } from '../../../core/realtime/realtime-notifications.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  BulkStaffAttendanceDto,
  CreateLeaveRequestDto,
  GrantStaffLeaveDto,
  MyStaffAttendanceQueryDto,
  ReviewLeaveRequestDto,
  StaffAttendanceDto,
  StaffCalendarQueryDto,
  StaffRosterQueryDto,
  StaffSummaryQueryDto,
  SwapStaffDayDto,
  UpsertStaffScheduleDto,
} from '../dto/attendance.dto.js';
import { AttendanceCalendarService } from './attendance-calendar.service.js';
import { AttendanceLockService } from './attendance-lock.service.js';

const PRINCIPAL_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'ADMIN', 'PRINCIPAL', 'HEADMASTER']);

export type NormalizedStaffRole = 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';

export interface StaffMemberInfo {
  staffKey: string;
  userId: string | null;
  teacherId: string | null;
  name: string;
  nameBn: string | null;
  email: string | null;
  role: NormalizedStaffRole;
  rawRole: string;
  designation: string;
}

export interface StaffAttendanceCounts {
  presentDays: number;
  lateDays: number;
  onLeaveDays: number;
  absentDays: number;
  halfDayDays: number;
  holidayDays: number;
  totalMarkedDays: number;
  attendancePercentage: number;
}

const DEFAULT_LEAVE_TYPES = [
  { code: 'CASUAL', name: 'Casual Leave', daysPerYear: 10, isPaid: true },
  { code: 'SICK', name: 'Medical / Sick Leave', daysPerYear: 14, isPaid: true },
  { code: 'EARNED', name: 'Earned / Annual Leave', daysPerYear: 15, isPaid: true },
  { code: 'MATERNITY', name: 'Maternity Leave', daysPerYear: 120, isPaid: true },
  { code: 'PATERNITY', name: 'Paternity Leave', daysPerYear: 15, isPaid: true },
  { code: 'UNPAID', name: 'Unpaid Leave', daysPerYear: 30, isPaid: false },
];

@Injectable()
export class StaffAttendanceService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Inject(AttendanceLockService)
    private readonly lockService: AttendanceLockService,
    @Optional()
    @Inject(RealtimeNotificationsService)
    private readonly realtimeNotifications?: RealtimeNotificationsService,
  ) {}

  /**
   * Initializes standard Bangladeshi institutional leave types if not yet created.
   */
  async getOrCreateLeaveTypes(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.staffLeaveType.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });

      if (existing.length > 0) {
        return existing;
      }

      for (const t of DEFAULT_LEAVE_TYPES) {
        await tx.staffLeaveType.create({
          data: {
            tenantId,
            code: t.code,
            name: t.name,
            daysPerYear: t.daysPerYear,
            isPaid: t.isPaid,
          },
        });
      }

      return tx.staffLeaveType.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });
    });
  }

  private assertPrincipal(principal?: AuthenticatedPrincipal): void {
    const role = (principal?.role ?? '').toUpperCase();
    if (!principal || !PRINCIPAL_ROLES.has(role)) {
      throw new ForbiddenException(
        'Only the Principal can manually take or manage staff attendance',
      );
    }
  }

  private normalizeStaffRole(rawRole?: string | null): NormalizedStaffRole | null {
    const upper = (rawRole ?? '').trim().toUpperCase().replace(/\s+/g, '_');
    if (upper === 'TEACHER' || upper === 'CLASS_TEACHER' || upper.includes('TEACHER')) {
      return 'TEACHER';
    }
    if (upper === 'ACCOUNTANT' || upper.includes('ACCOUNT')) {
      return 'ACCOUNTANT';
    }
    if (upper === 'LIBRARIAN' || upper.includes('LIBRAR')) {
      return 'LIBRARIAN';
    }
    return null;
  }

  private parseUtcDateOnly(dateStr: string): Date {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    return d;
  }

  private resolveDateRange(input: {
    month?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
  }): {
    fromStr: string;
    toStr: string;
    fromDate: Date;
    toDate: Date;
  } {
    if (input.from && input.to) {
      if (input.from > input.to) {
        throw new BadRequestException('from date must be before or equal to to date');
      }
      return {
        fromStr: input.from,
        toStr: input.to,
        fromDate: this.parseUtcDateOnly(input.from),
        toDate: this.parseUtcDateOnly(input.to),
      };
    }

    const now = new Date();
    const targetMonth =
      input.month ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const [yearStr, monthStr] = targetMonth.split('-');
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const fromStr = `${yearStr}-${monthStr}-01`;
    const toStr = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    return {
      fromStr,
      toStr,
      fromDate: this.parseUtcDateOnly(fromStr),
      toDate: this.parseUtcDateOnly(toStr),
    };
  }

  private computeCounts(records: Array<{ status: string }>): StaffAttendanceCounts {
    let presentDays = 0;
    let lateDays = 0;
    let onLeaveDays = 0;
    let absentDays = 0;
    let halfDayDays = 0;
    let holidayDays = 0;

    for (const r of records) {
      switch (r.status) {
        case 'PRESENT':
          presentDays += 1;
          break;
        case 'LATE':
          lateDays += 1;
          break;
        case 'ON_LEAVE':
          onLeaveDays += 1;
          break;
        case 'ABSENT':
          absentDays += 1;
          break;
        case 'HALF_DAY':
          halfDayDays += 1;
          break;
        case 'HOLIDAY':
          holidayDays += 1;
          break;
      }
    }

    const workingMarkedDays = presentDays + lateDays + onLeaveDays + absentDays + halfDayDays;
    const totalMarkedDays = workingMarkedDays + holidayDays;
    const attendedWeight = presentDays + lateDays + halfDayDays * 0.5;
    const attendancePercentage =
      workingMarkedDays > 0 ? Math.round((attendedWeight / workingMarkedDays) * 1000) / 10 : 0;

    return {
      presentDays,
      lateDays,
      onLeaveDays,
      absentDays,
      halfDayDays,
      holidayDays,
      totalMarkedDays,
      attendancePercentage,
    };
  }

  private async loadEligibleStaffRoster(
    tx: TenantTx,
    tenantId: string,
    roleFilter: 'ALL' | 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN' = 'ALL',
  ): Promise<StaffMemberInfo[]> {
    const teachers = await tx.teacher.findMany({
      where: { tenantId, deletedAt: null, status: 'ACTIVE' },
      orderBy: { nameEn: 'asc' },
      select: {
        id: true,
        userId: true,
        nameEn: true,
        nameBn: true,
        email: true,
        designation: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            userRoles: { select: { role: { select: { name: true } } } },
          },
        },
      },
    });

    const staffUsers = await tx.user.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: 'ACTIVE',
      },
      orderBy: { fullName: 'asc' },
      take: 250,
      select: {
        id: true,
        fullName: true,
        email: true,
        userRoles: { select: { role: { select: { name: true } } } },
        teacherProfile: {
          select: {
            id: true,
            nameEn: true,
            nameBn: true,
            designation: true,
            deletedAt: true,
          },
        },
      },
    });

    const byKey = new Map<string, StaffMemberInfo>();

    for (const t of teachers) {
      const roleNames = t.user?.userRoles.map((ur) => ur.role.name.toUpperCase()) ?? [];
      const matchedRaw = roleNames.find((rn) => this.normalizeStaffRole(rn) !== null) ?? 'TEACHER';
      const normalized = this.normalizeStaffRole(matchedRaw) ?? 'TEACHER';
      const staffKey = t.userId ?? t.id;
      byKey.set(staffKey, {
        staffKey,
        userId: t.userId ?? null,
        teacherId: t.id,
        name: t.nameEn || t.user?.fullName || 'Teacher',
        nameBn: t.nameBn || null,
        email: t.email ?? t.user?.email ?? null,
        role: normalized,
        rawRole: matchedRaw,
        designation: t.designation || 'Teacher',
      });
    }

    for (const u of staffUsers) {
      if (byKey.has(u.id)) continue;
      const roleNames = u.userRoles.map((ur) => ur.role.name.toUpperCase());
      const matchedRaw =
        roleNames.find((rn) => rn === 'ACCOUNTANT') ??
        roleNames.find((rn) => rn === 'LIBRARIAN') ??
        roleNames.find((rn) => rn === 'TEACHER' || rn === 'CLASS_TEACHER');
      const normalized = this.normalizeStaffRole(matchedRaw);
      if (!normalized || !matchedRaw) continue;

      const activeTeacherId =
        u.teacherProfile && !u.teacherProfile.deletedAt ? u.teacherProfile.id : null;
      const defaultDesignation =
        normalized === 'ACCOUNTANT'
          ? 'Accountant'
          : normalized === 'LIBRARIAN'
            ? 'Librarian'
            : 'Teacher';

      byKey.set(u.id, {
        staffKey: u.id,
        userId: u.id,
        teacherId: activeTeacherId,
        name: u.teacherProfile?.nameEn || u.fullName,
        nameBn: u.teacherProfile?.nameBn || null,
        email: u.email ?? null,
        role: normalized,
        rawRole: matchedRaw,
        designation: u.teacherProfile?.designation || defaultDesignation,
      });
    }

    const all = Array.from(byKey.values());
    const filtered = roleFilter === 'ALL' ? all : all.filter((s) => s.role === roleFilter);
    const roleOrder: Record<NormalizedStaffRole, number> = {
      TEACHER: 0,
      ACCOUNTANT: 1,
      LIBRARIAN: 2,
    };
    return filtered.sort((a, b) => {
      if (roleOrder[a.role] !== roleOrder[b.role]) {
        return roleOrder[a.role] - roleOrder[b.role];
      }
      return a.name.localeCompare(b.name);
    });
  }

  private async resolveTargetStaff(
    tx: TenantTx,
    tenantId: string,
    input: { teacherId?: string | undefined; userId?: string | undefined },
  ): Promise<{ teacherId: string | null; userId: string | null }> {
    let teacherId: string | null = input.teacherId ?? null;
    let userId: string | null = input.userId ?? null;

    if (teacherId) {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: teacherId, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!teacher) {
        throw new NotFoundException('Teacher not found');
      }
      teacherId = teacher.id;
      if (!userId && teacher.userId) {
        userId = teacher.userId;
      }
    }

    if (userId) {
      const user = await tx.user.findFirst({
        where: { tenantId, id: userId, deletedAt: null },
        select: {
          id: true,
          userRoles: { select: { role: { select: { name: true } } } },
          teacherProfile: { select: { id: true, deletedAt: true } },
        },
      });
      if (!user) {
        throw new NotFoundException('Staff user not found');
      }
      const roleNames = user.userRoles.map((ur) => ur.role.name.toUpperCase());
      const isEligibleUser =
        roleNames.some((rn) => this.normalizeStaffRole(rn) !== null) ||
        Boolean(user.teacherProfile && !user.teacherProfile.deletedAt);
      if (!isEligibleUser) {
        throw new BadRequestException(
          'Manual staff attendance can only be recorded for Teacher, Accountant, or Librarian accounts',
        );
      }
      if (!teacherId && user.teacherProfile && !user.teacherProfile.deletedAt) {
        teacherId = user.teacherProfile.id;
      }
    }

    if (!teacherId && !userId) {
      throw new BadRequestException('Either teacherId or userId is required');
    }

    return { teacherId, userId };
  }

  private async upsertSingleStaffRecord(
    tx: TenantTx,
    tenantId: string,
    targetDate: Date,
    item: {
      teacherId?: string | undefined;
      userId?: string | undefined;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'HOLIDAY';
      checkInTime?: string | undefined;
      checkOutTime?: string | undefined;
      remarks?: string | undefined;
    },
    overrideReason: string | undefined,
    principal: AuthenticatedPrincipal,
  ) {
    const resolved = await this.resolveTargetStaff(tx, tenantId, {
      teacherId: item.teacherId,
      userId: item.userId,
    });

    const orClauses: Array<{ teacherId?: string; userId?: string }> = [];
    if (resolved.userId) orClauses.push({ userId: resolved.userId });
    if (resolved.teacherId) orClauses.push({ teacherId: resolved.teacherId });

    const existing = await tx.staffAttendanceRecord.findFirst({
      where: {
        tenantId,
        date: targetDate,
        OR: orClauses,
      },
    });

    if (existing) {
      await this.lockService.assertCanModifyRecord(
        tenantId,
        existing.date,
        existing.isLocked,
        overrideReason,
        principal,
      );

      const isOverriding = existing.isLocked;
      const updated = await tx.staffAttendanceRecord.update({
        where: { tenantId_id: { tenantId, id: existing.id } },
        data: {
          teacherId: resolved.teacherId ?? existing.teacherId,
          userId: resolved.userId ?? existing.userId,
          status: item.status,
          markMethod: 'MANUAL',
          markedById: principal.userId,
          checkInTime: item.checkInTime ? new Date(item.checkInTime) : existing.checkInTime,
          checkOutTime: item.checkOutTime ? new Date(item.checkOutTime) : existing.checkOutTime,
          remarks: item.remarks !== undefined ? item.remarks.trim() || null : existing.remarks,
          ...(isOverriding
            ? {
                overrideReason: overrideReason ?? null,
                overrideById: principal.userId,
                overriddenAt: new Date(),
              }
            : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: isOverriding ? 'STAFF_ATTENDANCE_OVERRIDDEN' : 'STAFF_ATTENDANCE_UPDATED',
        entityType: 'StaffAttendanceRecord',
        entityId: updated.id,
        oldValues: { status: existing.status, remarks: existing.remarks },
        newValues: {
          status: updated.status,
          remarks: updated.remarks,
          markMethod: 'MANUAL',
          ...(isOverriding ? { overrideReason } : {}),
        },
      });

      return updated;
    }

    await this.lockService.assertCanModifyRecord(
      tenantId,
      targetDate,
      false,
      overrideReason,
      principal,
    );

    const created = await tx.staffAttendanceRecord.create({
      data: {
        tenantId,
        teacherId: resolved.teacherId,
        userId: resolved.userId,
        date: targetDate,
        status: item.status,
        checkInTime: item.checkInTime ? new Date(item.checkInTime) : null,
        checkOutTime: item.checkOutTime ? new Date(item.checkOutTime) : null,
        markMethod: 'MANUAL',
        markedById: principal.userId,
        remarks: item.remarks?.trim() || null,
      },
    });

    await this.auditService.record(tx, {
      tenantId,
      userId: principal.userId,
      actorRole: principal.role,
      action: 'STAFF_ATTENDANCE_MARKED',
      entityType: 'StaffAttendanceRecord',
      entityId: created.id,
      newValues: {
        teacherId: resolved.teacherId,
        userId: resolved.userId,
        date: targetDate.toISOString().slice(0, 10),
        status: created.status,
        markMethod: 'MANUAL',
      },
    });

    return created;
  }

  /**
   * Marks daily manual attendance for a single staff member (Principal-only).
   */
  async markStaffAttendance(
    tenantId: string,
    dto: StaffAttendanceDto,
    principal?: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const targetDate = this.parseUtcDateOnly(dto.date);

    const saved = await this.tenantDb.run(tenantId, async (tx) => {
      return this.upsertSingleStaffRecord(
        tx,
        tenantId,
        targetDate,
        dto,
        dto.overrideReason,
        principal!,
      );
    });

    if (saved.userId && this.realtimeNotifications) {
      void this.realtimeNotifications
        .emitToUser(tenantId, saved.userId, {
          title: `Attendance Updated (${saved.status})`,
          titleBn: `উপস্থিতি আপডেট (${saved.status})`,
          message: `Principal marked your attendance for ${dto.date} as ${saved.status}.`,
          messageBn: `অধ্যক্ষ ${dto.date} তারিখে আপনার উপস্থিতি ${saved.status} হিসেবে রেকর্ড করেছেন।`,
          category: 'ATTENDANCE',
          href: '/dashboard/my-attendance',
        })
        .catch(() => {});
    }

    return saved;
  }

  /**
   * Marks daily manual attendance in bulk for Teachers, Accountants, and Librarians (Principal-only).
   */
  async bulkMarkStaffAttendance(
    tenantId: string,
    dto: BulkStaffAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const targetDate = this.parseUtcDateOnly(dto.date);

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const saved = [];
      for (const item of dto.records) {
        const record = await this.upsertSingleStaffRecord(
          tx,
          tenantId,
          targetDate,
          item,
          dto.overrideReason,
          principal,
        );
        saved.push(record);
      }

      return {
        date: dto.date,
        savedCount: saved.length,
        records: saved,
      };
    });

    if (this.realtimeNotifications) {
      for (const rec of result.records) {
        if (rec.userId) {
          void this.realtimeNotifications
            .emitToUser(tenantId, rec.userId, {
              title: `Attendance Recorded (${rec.status})`,
              titleBn: `উপস্থিতি রেকর্ড (${rec.status})`,
              message: `Principal recorded your attendance for ${dto.date} as ${rec.status}.`,
              messageBn: `অধ্যক্ষ ${dto.date} তারিখে আপনার উপস্থিতি ${rec.status} হিসেবে রেকর্ড করেছেন।`,
              category: 'ATTENDANCE',
              href: '/dashboard/my-attendance',
            })
            .catch(() => {});
        }
      }
    }

    return result;
  }

  /**
   * Principal-only daily roll-call sheet of all Teachers, Accountants, and Librarians,
   * with their status for the selected date and current-month cumulative counts.
   */
  async getStaffRosterForDate(
    tenantId: string,
    query: StaffRosterQueryDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const dateStr = query.date ?? new Date().toISOString().slice(0, 10);
    const targetDate = this.parseUtcDateOnly(dateStr);
    const roleFilter = query.role ?? 'ALL';
    const monthStr = dateStr.slice(0, 7);
    const { fromDate: monthStart, toDate: monthEnd } = this.resolveDateRange({ month: monthStr });

    return this.tenantDb.run(tenantId, async (tx) => {
      const roster = await this.loadEligibleStaffRoster(tx, tenantId, roleFilter);
      const dayRecords = await tx.staffAttendanceRecord.findMany({
        where: { tenantId, date: targetDate },
      });
      const monthRecords = await tx.staffAttendanceRecord.findMany({
        where: {
          tenantId,
          date: { gte: monthStart, lte: monthEnd },
        },
        select: { teacherId: true, userId: true, status: true },
      });

      const dayByUser = new Map<string, (typeof dayRecords)[number]>();
      const dayByTeacher = new Map<string, (typeof dayRecords)[number]>();
      for (const rec of dayRecords) {
        if (rec.userId) dayByUser.set(rec.userId, rec);
        if (rec.teacherId) dayByTeacher.set(rec.teacherId, rec);
      }

      const totals = {
        totalStaff: roster.length,
        marked: 0,
        unmarked: 0,
        present: 0,
        late: 0,
        onLeave: 0,
        absent: 0,
        halfDay: 0,
        holiday: 0,
      };

      const staff = roster.map((member) => {
        const rec =
          (member.userId ? dayByUser.get(member.userId) : undefined) ??
          (member.teacherId ? dayByTeacher.get(member.teacherId) : undefined) ??
          null;

        if (rec) {
          totals.marked += 1;
          if (rec.status === 'PRESENT') totals.present += 1;
          else if (rec.status === 'LATE') totals.late += 1;
          else if (rec.status === 'ON_LEAVE') totals.onLeave += 1;
          else if (rec.status === 'ABSENT') totals.absent += 1;
          else if (rec.status === 'HALF_DAY') totals.halfDay += 1;
          else if (rec.status === 'HOLIDAY') totals.holiday += 1;
        } else {
          totals.unmarked += 1;
        }

        const memberMonthRecords = monthRecords.filter(
          (mr) =>
            (member.userId && mr.userId === member.userId) ||
            (member.teacherId && mr.teacherId === member.teacherId),
        );

        return {
          ...member,
          record: rec
            ? {
                id: rec.id,
                status: rec.status,
                checkInTime: rec.checkInTime?.toISOString() ?? null,
                checkOutTime: rec.checkOutTime?.toISOString() ?? null,
                remarks: rec.remarks ?? null,
                markMethod: rec.markMethod,
                markedById: rec.markedById ?? null,
                updatedAt: rec.updatedAt.toISOString(),
              }
            : null,
          monthSummary: this.computeCounts(memberMonthRecords),
        };
      });

      return {
        date: dateStr,
        month: monthStr,
        roleFilter,
        totals,
        staff,
      };
    });
  }

  /**
   * Principal-only per-staff attendance summary across a month or date range
   * (tracks how many days each Teacher, Accountant, and Librarian was Present, Late, On Leave, Absent, Half-Day).
   */
  async getStaffAttendanceSummary(
    tenantId: string,
    query: StaffSummaryQueryDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const { fromStr, toStr, fromDate, toDate } = this.resolveDateRange(query);
    const roleFilter = query.role ?? 'ALL';

    return this.tenantDb.run(tenantId, async (tx) => {
      const roster = await this.loadEligibleStaffRoster(tx, tenantId, roleFilter);
      const records = await tx.staffAttendanceRecord.findMany({
        where: {
          tenantId,
          date: { gte: fromDate, lte: toDate },
        },
        select: {
          teacherId: true,
          userId: true,
          status: true,
          date: true,
        },
      });

      const staffSummaries = roster.map((member) => {
        const memberRecords = records.filter(
          (r) =>
            (member.userId && r.userId === member.userId) ||
            (member.teacherId && r.teacherId === member.teacherId),
        );
        return {
          ...member,
          summary: this.computeCounts(memberRecords),
        };
      });

      return {
        from: fromStr,
        to: toStr,
        roleFilter,
        totalStaff: staffSummaries.length,
        overall: this.computeCounts(records),
        staff: staffSummaries,
      };
    });
  }

  /**
   * Self-service endpoint for Teacher, Accountant, and Librarian accounts to view
   * ONLY their own attendance history (Present, Late, On Leave, Absent, Half-Day) and summary.
   * Strictly scoped to principal.userId (IDOR-proof).
   */
  async getMyStaffAttendance(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    query: MyStaffAttendanceQueryDto,
  ) {
    const { fromStr, toStr, fromDate, toDate } = this.resolveDateRange(query);

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findFirst({
        where: { tenantId, id: principal.userId, deletedAt: null },
        select: {
          id: true,
          fullName: true,
          email: true,
          userRoles: { select: { role: { select: { name: true } } } },
          teacherProfile: {
            select: {
              id: true,
              nameEn: true,
              nameBn: true,
              designation: true,
              deletedAt: true,
            },
          },
        },
      });

      if (!user) {
        throw new NotFoundException('Staff account not found');
      }

      const teacherId =
        user.teacherProfile && !user.teacherProfile.deletedAt ? user.teacherProfile.id : null;

      const orClauses: Array<{ userId?: string; teacherId?: string }> = [{ userId: user.id }];
      if (teacherId) {
        orClauses.push({ teacherId });
      }

      const allRangeRecords = await tx.staffAttendanceRecord.findMany({
        where: {
          tenantId,
          date: { gte: fromDate, lte: toDate },
          OR: orClauses,
        },
        orderBy: { date: 'desc' },
      });

      const filteredRecords = query.status
        ? allRangeRecords.filter((r) => r.status === query.status)
        : allRangeRecords;

      const calendarCtx = await this.loadCalendarContext(tx, tenantId, fromDate, toDate);
      const shift = await this.resolveStaffShift(
        tx,
        tenantId,
        { userId: user.id, teacherId },
        calendarCtx,
      );

      const roleName =
        user.userRoles[0]?.role?.name?.toUpperCase() ?? (principal.role ?? 'STAFF').toUpperCase();

      return {
        staff: {
          userId: user.id,
          teacherId,
          name: user.teacherProfile?.nameEn || user.fullName,
          nameBn: user.teacherProfile?.nameBn || null,
          email: user.email ?? null,
          role: roleName,
          designation: user.teacherProfile?.designation || roleName,
        },
        range: {
          from: fromStr,
          to: toStr,
          statusFilter: query.status ?? null,
        },
        shift,
        weeklyOffDays: shift.weeklyOffDays,
        holidays: calendarCtx.holidays,
        summary: this.computeCounts(allRangeRecords),
        records: filteredRecords.map((r) => ({
          id: r.id,
          date: r.date.toISOString().slice(0, 10),
          status: r.status,
          checkInTime: r.checkInTime?.toISOString() ?? null,
          checkOutTime: r.checkOutTime?.toISOString() ?? null,
          remarks: r.remarks ?? null,
          markMethod: r.markMethod,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    });
  }

  private async loadCalendarContext(
    tx: TenantTx,
    tenantId: string,
    fromDate: Date,
    toDate: Date,
  ): Promise<{
    weeklyOffDays: string[];
    defaultShiftStart: string;
    defaultShiftEnd: string;
    holidays: Array<{
      id: string;
      name: string;
      startDate: string;
      endDate: string;
      description: string | null;
    }>;
  }> {
    const setting = tx.attendanceSetting?.findUnique
      ? await tx.attendanceSetting.findUnique({ where: { tenantId } })
      : null;
    const weeklyOffDays = setting ? setting.weeklyOffDays : ['FRIDAY', 'SATURDAY'];
    const defaultShiftStart = setting?.defaultShiftStart ?? '09:00';
    const defaultShiftEnd = setting?.defaultShiftEnd ?? '16:00';

    const holidayRows = tx.attendanceHoliday?.findMany
      ? await tx.attendanceHoliday.findMany({
          where: {
            tenantId,
            startDate: { lte: toDate },
            endDate: { gte: fromDate },
          },
          orderBy: { startDate: 'asc' },
        })
      : [];

    return {
      weeklyOffDays,
      defaultShiftStart,
      defaultShiftEnd,
      holidays: holidayRows.map((h) => ({
        id: h.id,
        name: h.name,
        startDate: h.startDate.toISOString().slice(0, 10),
        endDate: h.endDate.toISOString().slice(0, 10),
        description: h.description ?? null,
      })),
    };
  }

  private async resolveStaffShift(
    tx: TenantTx,
    tenantId: string,
    target: { userId: string | null; teacherId: string | null },
    calendarCtx: {
      weeklyOffDays: string[];
      defaultShiftStart: string;
      defaultShiftEnd: string;
    },
  ): Promise<{
    shiftName: string;
    startTime: string;
    endTime: string;
    weeklyOffDays: string[];
    useInstitutionOffDays: boolean;
    isCustom: boolean;
  }> {
    const orClauses: Array<{ userId?: string; teacherId?: string }> = [];
    if (target.userId) orClauses.push({ userId: target.userId });
    if (target.teacherId) orClauses.push({ teacherId: target.teacherId });

    const schedule =
      orClauses.length > 0 && tx.staffAttendanceSchedule?.findFirst
        ? await tx.staffAttendanceSchedule.findFirst({
            where: { tenantId, OR: orClauses },
          })
        : null;

    if (!schedule) {
      return {
        shiftName: 'Institution Default',
        startTime: calendarCtx.defaultShiftStart,
        endTime: calendarCtx.defaultShiftEnd,
        weeklyOffDays: calendarCtx.weeklyOffDays,
        useInstitutionOffDays: true,
        isCustom: false,
      };
    }

    return {
      shiftName: schedule.shiftName,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      weeklyOffDays: schedule.useInstitutionOffDays
        ? calendarCtx.weeklyOffDays
        : schedule.weeklyOffDays,
      useInstitutionOffDays: schedule.useInstitutionOffDays,
      isCustom: true,
    };
  }

  /**
   * Principal-only monthly PeopleDesk calendar for any Teacher, Accountant, or Librarian.
   */
  async getStaffCalendarForPrincipal(
    tenantId: string,
    query: StaffCalendarQueryDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const { fromStr, toStr, fromDate, toDate } = this.resolveDateRange({ month: query.month });

    return this.tenantDb.run(tenantId, async (tx) => {
      const resolved = await this.resolveTargetStaff(tx, tenantId, {
        teacherId: query.teacherId,
        userId: query.userId,
      });

      const teacher = resolved.teacherId
        ? await tx.teacher.findFirst({
            where: { tenantId, id: resolved.teacherId, deletedAt: null },
            select: { id: true, nameEn: true, nameBn: true, designation: true, email: true },
          })
        : null;

      const user = resolved.userId
        ? await tx.user.findFirst({
            where: { tenantId, id: resolved.userId, deletedAt: null },
            select: {
              id: true,
              fullName: true,
              email: true,
              userRoles: { select: { role: { select: { name: true } } } },
            },
          })
        : null;

      const orClauses: Array<{ userId?: string; teacherId?: string }> = [];
      if (resolved.userId) orClauses.push({ userId: resolved.userId });
      if (resolved.teacherId) orClauses.push({ teacherId: resolved.teacherId });

      const records = await tx.staffAttendanceRecord.findMany({
        where: {
          tenantId,
          date: { gte: fromDate, lte: toDate },
          OR: orClauses,
        },
        orderBy: { date: 'desc' },
      });

      const calendarCtx = await this.loadCalendarContext(tx, tenantId, fromDate, toDate);
      const shift = await this.resolveStaffShift(
        tx,
        tenantId,
        { userId: resolved.userId, teacherId: resolved.teacherId },
        calendarCtx,
      );
      const roleName = user?.userRoles[0]?.role?.name?.toUpperCase() ?? 'TEACHER';

      return {
        staff: {
          userId: resolved.userId,
          teacherId: resolved.teacherId,
          name: teacher?.nameEn || user?.fullName || 'Staff',
          nameBn: teacher?.nameBn || null,
          email: teacher?.email ?? user?.email ?? null,
          role: roleName,
          designation: teacher?.designation || roleName,
        },
        range: { from: fromStr, to: toStr },
        shift,
        weeklyOffDays: shift.weeklyOffDays,
        holidays: calendarCtx.holidays,
        summary: this.computeCounts(records),
        records: records.map((r) => ({
          id: r.id,
          date: r.date.toISOString().slice(0, 10),
          status: r.status,
          checkInTime: r.checkInTime?.toISOString() ?? null,
          checkOutTime: r.checkOutTime?.toISOString() ?? null,
          remarks: r.remarks ?? null,
          markMethod: r.markMethod,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    });
  }

  /**
   * Principal-only multi-day manual Leave / Holiday grant for a Teacher, Accountant, or Librarian.
   */
  async grantStaffLeaveRange(
    tenantId: string,
    dto: GrantStaffLeaveDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);
    const start = this.parseUtcDateOnly(dto.startDate);
    const end = this.parseUtcDateOnly(dto.endDate);
    const totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (totalDays <= 0 || totalDays > 31) {
      throw new BadRequestException('Leave grant range must be between 1 and 31 days');
    }

    const status = dto.status ?? 'ON_LEAVE';
    const remarks =
      dto.reason?.trim() ||
      (status === 'HOLIDAY'
        ? 'Special Holiday / Offday granted by Principal'
        : 'Leave granted by Principal');

    return this.tenantDb
      .run(tenantId, async (tx) => {
        const saved = [];
        const cursor = new Date(start.getTime());
        while (cursor <= end) {
          const record = await this.upsertSingleStaffRecord(
            tx,
            tenantId,
            new Date(cursor.getTime()),
            {
              teacherId: dto.teacherId,
              userId: dto.userId,
              status,
              remarks,
            },
            undefined,
            principal,
          );
          saved.push(record);
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STAFF_LEAVE_GRANTED',
          entityType: 'StaffAttendanceRecord',
          entityId: saved[0]?.id ?? tenantId,
          newValues: {
            teacherId: dto.teacherId ?? null,
            userId: dto.userId ?? null,
            startDate: dto.startDate,
            endDate: dto.endDate,
            status,
            totalDays: saved.length,
            reason: remarks,
          },
        });

        return {
          startDate: dto.startDate,
          endDate: dto.endDate,
          status,
          daysGranted: saved.length,
          notifiedUserId: saved[0]?.userId ?? null,
        };
      })
      .then((res) => {
        if (res.notifiedUserId && this.realtimeNotifications) {
          void this.realtimeNotifications
            .emitToUser(tenantId, res.notifiedUserId, {
              title: status === 'HOLIDAY' ? 'Special Offday Granted' : 'Leave Granted',
              titleBn: status === 'HOLIDAY' ? 'বিশেষ ছুটি/অফডে প্রদান' : 'ছুটি অনুমোদিত হয়েছে',
              message: `Principal granted ${res.daysGranted} day(s) (${dto.startDate} to ${dto.endDate}).`,
              messageBn: `অধ্যক্ষ ${dto.startDate} থেকে ${dto.endDate} পর্যন্ত ${res.daysGranted} দিনের ছুটি প্রদান করেছেন।`,
              category: 'LEAVE',
              href: '/dashboard/my-attendance',
            })
            .catch(() => {});
        }
        return {
          startDate: res.startDate,
          endDate: res.endDate,
          status: res.status,
          daysGranted: res.daysGranted,
        };
      });
  }

  /**
   * Principal-only atomic Leave / Offday Swap between two dates for a staff member
   * (e.g., swapping a Friday Offday to PRESENT and turning Sunday into a swapped HOLIDAY/ON_LEAVE).
   */
  async swapStaffDay(tenantId: string, dto: SwapStaffDayDto, principal: AuthenticatedPrincipal) {
    this.assertPrincipal(principal);
    const sourceDate = this.parseUtcDateOnly(dto.sourceDate);
    const targetDate = this.parseUtcDateOnly(dto.targetDate);
    const swapNote = dto.reason?.trim()
      ? `Swap (${dto.sourceDate} ↔ ${dto.targetDate}): ${dto.reason.trim()}`
      : `Day swap (${dto.sourceDate} ↔ ${dto.targetDate})`;

    return this.tenantDb
      .run(tenantId, async (tx) => {
        const sourceRecord = await this.upsertSingleStaffRecord(
          tx,
          tenantId,
          sourceDate,
          {
            teacherId: dto.teacherId,
            userId: dto.userId,
            status: dto.sourceNewStatus,
            remarks: swapNote,
          },
          undefined,
          principal,
        );

        const targetRecord = await this.upsertSingleStaffRecord(
          tx,
          tenantId,
          targetDate,
          {
            teacherId: dto.teacherId,
            userId: dto.userId,
            status: dto.targetNewStatus,
            remarks: swapNote,
          },
          undefined,
          principal,
        );

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STAFF_ATTENDANCE_DAY_SWAPPED',
          entityType: 'StaffAttendanceRecord',
          entityId: sourceRecord.id,
          newValues: {
            teacherId: dto.teacherId ?? null,
            userId: dto.userId ?? null,
            sourceDate: dto.sourceDate,
            sourceNewStatus: dto.sourceNewStatus,
            targetDate: dto.targetDate,
            targetNewStatus: dto.targetNewStatus,
            reason: dto.reason ?? null,
          },
        });

        return {
          swapped: true,
          notifiedUserId: sourceRecord.userId ?? targetRecord.userId ?? null,
          source: {
            id: sourceRecord.id,
            date: dto.sourceDate,
            status: sourceRecord.status,
            remarks: sourceRecord.remarks,
          },
          target: {
            id: targetRecord.id,
            date: dto.targetDate,
            status: targetRecord.status,
            remarks: targetRecord.remarks,
          },
        };
      })
      .then((res) => {
        if (res.notifiedUserId && this.realtimeNotifications) {
          void this.realtimeNotifications
            .emitToUser(tenantId, res.notifiedUserId, {
              title: 'Leave / Offday Swapped',
              titleBn: 'ছুটি / অফডে সোয়াপ সম্পন্ন',
              message: `Principal swapped ${dto.sourceDate} (${dto.sourceNewStatus}) ↔ ${dto.targetDate} (${dto.targetNewStatus}).`,
              messageBn: `অধ্যক্ষ ${dto.sourceDate} (${dto.sourceNewStatus}) ↔ ${dto.targetDate} (${dto.targetNewStatus}) সোয়াপ করেছেন।`,
              category: 'SWAP',
              href: '/dashboard/my-attendance',
            })
            .catch(() => {});
        }
        return {
          swapped: res.swapped,
          source: res.source,
          target: res.target,
        };
      });
  }

  /**
   * Retrieves or initializes annual leave balances for a teacher.
   */
  async getStaffLeaveBalances(
    tenantId: string,
    teacherId: string,
    year = new Date().getFullYear(),
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const leaveTypes = await this.getOrCreateLeaveTypes(tenantId);
      const existingBalances = await tx.staffLeaveBalance.findMany({
        where: { tenantId, teacherId, year },
        include: { leaveType: true },
      });

      const balanceMap = new Map(existingBalances.map((b) => [b.leaveTypeId, b]));
      const results = [];

      for (const lt of leaveTypes) {
        let b = balanceMap.get(lt.id);
        if (!b) {
          b = await tx.staffLeaveBalance.create({
            data: {
              tenantId,
              teacherId,
              leaveTypeId: lt.id,
              year,
              allocatedDays: lt.daysPerYear,
              usedDays: 0,
              pendingDays: 0,
            },
            include: { leaveType: true },
          });
        }
        results.push({
          leaveTypeId: lt.id,
          code: lt.code,
          name: lt.name,
          isPaid: lt.isPaid,
          year,
          allocatedDays: b.allocatedDays,
          usedDays: b.usedDays,
          pendingDays: b.pendingDays,
          remainingDays: Math.max(0, b.allocatedDays - b.usedDays - b.pendingDays),
        });
      }

      return results;
    });
  }

  /**
   * Submits a staff leave request with balance verification.
   */
  async requestLeave(
    tenantId: string,
    teacherId: string,
    dto: CreateLeaveRequestDto,
    principal?: AuthenticatedPrincipal,
  ) {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    const year = start.getFullYear();

    const diffMs = end.getTime() - start.getTime();
    const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;

    if (totalDays <= 0) {
      throw new BadRequestException('Leave duration must be at least 1 day');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const leaveType = await tx.staffLeaveType.findFirst({
        where: { tenantId, code: dto.leaveTypeCode, isActive: true },
      });

      if (!leaveType) {
        throw new NotFoundException(`Leave type '${dto.leaveTypeCode}' not found or inactive`);
      }

      // Check balance
      let balance = await tx.staffLeaveBalance.findUnique({
        where: {
          tenantId_teacherId_leaveTypeId_year: {
            tenantId,
            teacherId,
            leaveTypeId: leaveType.id,
            year,
          },
        },
      });

      if (!balance) {
        balance = await tx.staffLeaveBalance.create({
          data: {
            tenantId,
            teacherId,
            leaveTypeId: leaveType.id,
            year,
            allocatedDays: leaveType.daysPerYear,
            usedDays: 0,
            pendingDays: 0,
          },
        });
      }

      const available = balance.allocatedDays - balance.usedDays - balance.pendingDays;
      if (leaveType.isPaid && available < totalDays) {
        throw new BadRequestException(
          `Insufficient leave balance: requested ${totalDays} day(s), but only ${available} available`,
        );
      }

      // Create request
      const request = await tx.staffLeaveRequest.create({
        data: {
          tenantId,
          teacherId,
          leaveTypeId: leaveType.id,
          startDate: start,
          endDate: end,
          totalDays,
          reason: dto.reason.trim(),
          status: 'PENDING',
        },
      });

      // Increment pending days
      await tx.staffLeaveBalance.update({
        where: { tenantId_id: { tenantId, id: balance.id } },
        data: { pendingDays: { increment: totalDays } },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STAFF_LEAVE_REQUESTED',
          entityType: 'StaffLeaveRequest',
          entityId: request.id,
          newValues: {
            teacherId,
            leaveType: leaveType.code,
            startDate: dto.startDate,
            endDate: dto.endDate,
            totalDays,
          },
        });
      }

      return request;
    });
  }

  /**
   * Reviews and approves or rejects a staff leave request.
   */
  async reviewLeaveRequest(
    tenantId: string,
    requestId: string,
    dto: ReviewLeaveRequestDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const request = await tx.staffLeaveRequest.findFirst({
        where: { tenantId, id: requestId },
        include: { leaveType: true },
      });

      if (!request) {
        throw new NotFoundException('Leave request not found');
      }

      if (request.status !== 'PENDING') {
        throw new ConflictException(`Cannot review leave request with status '${request.status}'`);
      }

      const year = request.startDate.getFullYear();
      const balance = await tx.staffLeaveBalance.findUnique({
        where: {
          tenantId_teacherId_leaveTypeId_year: {
            tenantId,
            teacherId: request.teacherId,
            leaveTypeId: request.leaveTypeId,
            year,
          },
        },
      });

      const updated = await tx.staffLeaveRequest.update({
        where: { tenantId_id: { tenantId, id: requestId } },
        data: {
          status: dto.status,
          reviewedById: principal?.userId ?? null,
          reviewedAt: new Date(),
          reviewNote: dto.reviewNote?.trim() ?? null,
        },
      });

      if (balance) {
        if (dto.status === 'APPROVED') {
          await tx.staffLeaveBalance.update({
            where: { tenantId_id: { tenantId, id: balance.id } },
            data: {
              pendingDays: { decrement: request.totalDays },
              usedDays: { increment: request.totalDays },
            },
          });

          // Mark staff attendance ON_LEAVE for all working dates in range
          const curr = new Date(request.startDate);
          while (curr <= request.endDate) {
            const dateStr = curr.toISOString().substring(0, 10);
            const workingCheck = await this.calendarService.checkDateWorkingDay(tenantId, dateStr);

            if (workingCheck.isWorkingDay) {
              const existingRecord = await tx.staffAttendanceRecord.findUnique({
                where: {
                  tenantId_teacherId_date: {
                    tenantId,
                    teacherId: request.teacherId,
                    date: curr,
                  },
                },
              });

              if (existingRecord) {
                await tx.staffAttendanceRecord.update({
                  where: { tenantId_id: { tenantId, id: existingRecord.id } },
                  data: {
                    status: 'ON_LEAVE',
                    remarks: `Leave: ${request.leaveType.name}`,
                  },
                });
              } else {
                await tx.staffAttendanceRecord.create({
                  data: {
                    tenantId,
                    teacherId: request.teacherId,
                    date: curr,
                    status: 'ON_LEAVE',
                    markMethod: 'MANUAL',
                    remarks: `Leave: ${request.leaveType.name}`,
                  },
                });
              }
            }

            curr.setDate(curr.getDate() + 1);
          }
        } else {
          // REJECTED: restore pending days
          await tx.staffLeaveBalance.update({
            where: { tenantId_id: { tenantId, id: balance.id } },
            data: {
              pendingDays: { decrement: request.totalDays },
            },
          });
        }
      }

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: `STAFF_LEAVE_${dto.status}`,
          entityType: 'StaffLeaveRequest',
          entityId: requestId,
          oldValues: { status: 'PENDING' },
          newValues: { status: dto.status, reviewNote: dto.reviewNote },
        });
      }

      return updated;
    });
  }

  /**
   * Lists staff leave requests for the tenant (paginated/capped at 100).
   */
  async listLeaveRequests(tenantId: string, status?: string) {
    const allowedStatuses = new Set(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);
    const filterStatus =
      status && allowedStatuses.has(status.toUpperCase())
        ? (status.toUpperCase() as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED')
        : undefined;

    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.staffLeaveRequest.findMany({
        where: {
          tenantId,
          ...(filterStatus ? { status: filterStatus } : {}),
        },
        include: {
          leaveType: {
            select: { code: true, name: true },
          },
          teacher: {
            select: { id: true, nameEn: true, nameBn: true, designation: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    });
  }

  /**
   * Lists all staff members (Teachers, Accountants, Librarians) with their effective shift
   * duty hours and weekly off days (Principal-only).
   */
  async listStaffSchedules(tenantId: string, principal: AuthenticatedPrincipal) {
    this.assertPrincipal(principal);

    return this.tenantDb.run(tenantId, async (tx) => {
      const roster = await this.loadEligibleStaffRoster(tx, tenantId);
      const setting = tx.attendanceSetting?.findUnique
        ? await tx.attendanceSetting.findUnique({ where: { tenantId } })
        : null;
      const defaultWeeklyOffDays = setting ? setting.weeklyOffDays : ['FRIDAY', 'SATURDAY'];
      const defaultShiftStart = setting?.defaultShiftStart ?? '09:00';
      const defaultShiftEnd = setting?.defaultShiftEnd ?? '16:00';

      const schedules = tx.staffAttendanceSchedule?.findMany
        ? await tx.staffAttendanceSchedule.findMany({ where: { tenantId } })
        : [];

      const byUserId = new Map(schedules.filter((s) => s.userId).map((s) => [s.userId!, s]));
      const byTeacherId = new Map(
        schedules.filter((s) => s.teacherId).map((s) => [s.teacherId!, s]),
      );

      return {
        institutionDefault: {
          weeklyOffDays: defaultWeeklyOffDays,
          defaultShiftStart,
          defaultShiftEnd,
        },
        schedules: roster.map((member) => {
          const found =
            (member.userId ? byUserId.get(member.userId) : undefined) ??
            (member.teacherId ? byTeacherId.get(member.teacherId) : undefined) ??
            null;
          return {
            ...member,
            shiftName: found?.shiftName ?? 'Institution Default',
            startTime: found?.startTime ?? defaultShiftStart,
            endTime: found?.endTime ?? defaultShiftEnd,
            weeklyOffDays: found
              ? found.useInstitutionOffDays
                ? defaultWeeklyOffDays
                : found.weeklyOffDays
              : defaultWeeklyOffDays,
            useInstitutionOffDays: found ? found.useInstitutionOffDays : true,
            isCustom: Boolean(found),
          };
        }),
      };
    });
  }

  /**
   * Principal-only upsert for an individual staff member's duty shift and custom weekly off days
   * (e.g., 10:00-13:00 with only FRIDAY off vs 09:00-16:00 with FRIDAY+SATURDAY off).
   */
  async upsertStaffSchedule(
    tenantId: string,
    dto: UpsertStaffScheduleDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertPrincipal(principal);

    return this.tenantDb.run(tenantId, async (tx) => {
      const resolved = await this.resolveTargetStaff(tx, tenantId, {
        teacherId: dto.teacherId,
        userId: dto.userId,
      });

      const orClauses: Array<{ userId?: string; teacherId?: string }> = [];
      if (resolved.userId) orClauses.push({ userId: resolved.userId });
      if (resolved.teacherId) orClauses.push({ teacherId: resolved.teacherId });

      const existing = await tx.staffAttendanceSchedule.findFirst({
        where: { tenantId, OR: orClauses },
      });

      const saved = existing
        ? await tx.staffAttendanceSchedule.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: {
              teacherId: resolved.teacherId,
              userId: resolved.userId,
              shiftName: dto.shiftName.trim(),
              startTime: dto.startTime,
              endTime: dto.endTime,
              weeklyOffDays: dto.weeklyOffDays,
              useInstitutionOffDays: dto.useInstitutionOffDays,
            },
          })
        : await tx.staffAttendanceSchedule.create({
            data: {
              tenantId,
              teacherId: resolved.teacherId,
              userId: resolved.userId,
              shiftName: dto.shiftName.trim(),
              startTime: dto.startTime,
              endTime: dto.endTime,
              weeklyOffDays: dto.weeklyOffDays,
              useInstitutionOffDays: dto.useInstitutionOffDays,
            },
          });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'STAFF_SHIFT_SCHEDULE_UPDATED',
        entityType: 'StaffAttendanceSchedule',
        entityId: saved.id,
        oldValues: existing
          ? {
              shiftName: existing.shiftName,
              startTime: existing.startTime,
              endTime: existing.endTime,
              weeklyOffDays: existing.weeklyOffDays,
              useInstitutionOffDays: existing.useInstitutionOffDays,
            }
          : undefined,
        newValues: {
          teacherId: saved.teacherId,
          userId: saved.userId,
          shiftName: saved.shiftName,
          startTime: saved.startTime,
          endTime: saved.endTime,
          weeklyOffDays: saved.weeklyOffDays,
          useInstitutionOffDays: saved.useInstitutionOffDays,
        },
      });

      return saved;
    });
  }
}
