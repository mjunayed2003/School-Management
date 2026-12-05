import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateLeaveRequestDto,
  ReviewLeaveRequestDto,
  StaffAttendanceDto,
} from '../dto/attendance.dto.js';
import { AttendanceCalendarService } from './attendance-calendar.service.js';
import { AttendanceLockService } from './attendance-lock.service.js';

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

  /**
   * Marks daily attendance for a staff member / teacher.
   */
  async markStaffAttendance(
    tenantId: string,
    dto: StaffAttendanceDto,
    principal?: AuthenticatedPrincipal,
  ) {
    const targetDate = new Date(dto.date);
    if (isNaN(targetDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: dto.teacherId },
      });
      if (!teacher) {
        throw new NotFoundException('Teacher not found');
      }

      const existing = await tx.staffAttendanceRecord.findUnique({
        where: {
          tenantId_teacherId_date: {
            tenantId,
            teacherId: dto.teacherId,
            date: targetDate,
          },
        },
      });

      if (existing) {
        await this.lockService.assertCanModifyRecord(
          tenantId,
          existing.date,
          existing.isLocked,
          dto.overrideReason,
          principal,
        );

        const isOverriding = existing.isLocked;
        const updated = await tx.staffAttendanceRecord.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            status: dto.status,
            checkInTime: dto.checkInTime ? new Date(dto.checkInTime) : existing.checkInTime,
            checkOutTime: dto.checkOutTime ? new Date(dto.checkOutTime) : existing.checkOutTime,
            remarks: dto.remarks?.trim() ?? existing.remarks,
            ...(isOverriding
              ? {
                  overrideReason: dto.overrideReason ?? null,
                  overrideById: principal?.userId ?? null,
                  overriddenAt: new Date(),
                }
              : {}),
          },
        });

        if (isOverriding && principal) {
          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            actorRole: principal.role,
            action: 'STAFF_ATTENDANCE_OVERRIDDEN',
            entityType: 'StaffAttendanceRecord',
            entityId: updated.id,
            oldValues: { status: existing.status, remarks: existing.remarks },
            newValues: {
              status: updated.status,
              remarks: updated.remarks,
              overrideReason: dto.overrideReason,
            },
          });
        }

        return updated;
      }

      await this.lockService.assertCanModifyRecord(
        tenantId,
        targetDate,
        false,
        dto.overrideReason,
        principal,
      );

      return tx.staffAttendanceRecord.create({
        data: {
          tenantId,
          teacherId: dto.teacherId,
          date: targetDate,
          status: dto.status,
          checkInTime: dto.checkInTime ? new Date(dto.checkInTime) : null,
          checkOutTime: dto.checkOutTime ? new Date(dto.checkOutTime) : null,
          markMethod: 'MANUAL',
          markedById: principal?.userId ?? null,
          remarks: dto.remarks?.trim() ?? null,
        },
      });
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
}
