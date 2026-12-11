import type { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateLeaveTypeDto,
  UpdateLeaveTypeDto,
  AllocateLeaveBalanceDto,
  ApplyLeaveDto,
  ReviewLeaveStepDto,
  LeaveQueryDto,
} from '../dto/leave.dto.js';
import type { LeaveApplicationDetail, LeaveBalanceSummary } from '../hr.types.js';

@Injectable()
export class HrLeaveService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createLeaveType(
    tenantId: string,
    dto: CreateLeaveTypeDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.hrLeaveTypeConfig.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(`Leave type with code '${dto.code}' already exists`);
      }

      const created = await tx.hrLeaveTypeConfig.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn ?? null,
          daysPerYear: dto.daysPerYear,
          isPaid: dto.isPaid,
          carryForwardMaxDays: dto.carryForwardMaxDays,
          requiresAttachment: dto.requiresAttachment,
          accrualFrequency: dto.accrualFrequency,
          allowedGender: dto.allowedGender,
          isActive: dto.isActive,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_LEAVE_TYPE_CREATED',
        entityType: 'HrLeaveTypeConfig',
        entityId: created.id,
        newValues: { code: created.code, daysPerYear: created.daysPerYear, isPaid: created.isPaid },
      });

      return created;
    });
  }

  async updateLeaveType(
    tenantId: string,
    id: string,
    dto: UpdateLeaveTypeDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.hrLeaveTypeConfig.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Leave type config not found');
      }

      const updated = await tx.hrLeaveTypeConfig.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? existing.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : existing.nameBn,
          daysPerYear: dto.daysPerYear ?? existing.daysPerYear,
          isPaid: dto.isPaid !== undefined ? dto.isPaid : existing.isPaid,
          carryForwardMaxDays: dto.carryForwardMaxDays ?? existing.carryForwardMaxDays,
          requiresAttachment:
            dto.requiresAttachment !== undefined
              ? dto.requiresAttachment
              : existing.requiresAttachment,
          isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_LEAVE_TYPE_UPDATED',
        entityType: 'HrLeaveTypeConfig',
        entityId: updated.id,
      });

      return updated;
    });
  }

  async listLeaveTypes(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.hrLeaveTypeConfig.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });
    });
  }

  async allocateLeaveBalance(
    tenantId: string,
    dto: AllocateLeaveBalanceDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LeaveBalanceSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: dto.staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      const leaveType = await tx.hrLeaveTypeConfig.findFirst({
        where: { tenantId, id: dto.leaveTypeId },
      });
      if (!leaveType) {
        throw new NotFoundException('Leave type config not found');
      }

      const existingBalance = await tx.hrLeaveBalanceRecord.findFirst({
        where: {
          tenantId,
          staffProfileId: dto.staffProfileId,
          leaveTypeId: dto.leaveTypeId,
          year: dto.year,
        },
      });

      let record;
      if (existingBalance) {
        record = await tx.hrLeaveBalanceRecord.update({
          where: { tenantId_id: { tenantId, id: existingBalance.id } },
          data: {
            allocatedDays: dto.allocatedDays,
            remainingDays: dto.allocatedDays - existingBalance.usedDays,
          },
        });
      } else {
        record = await tx.hrLeaveBalanceRecord.create({
          data: {
            tenantId,
            staffProfileId: dto.staffProfileId,
            leaveTypeId: dto.leaveTypeId,
            year: dto.year,
            allocatedDays: dto.allocatedDays,
            usedDays: 0,
            pendingDays: 0,
            remainingDays: dto.allocatedDays,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_LEAVE_BALANCE_ALLOCATED',
        entityType: 'HrLeaveBalanceRecord',
        entityId: record.id,
        newValues: { allocatedDays: record.allocatedDays, year: record.year },
      });

      return {
        id: record.id,
        staffProfileId: record.staffProfileId,
        leaveTypeId: record.leaveTypeId,
        leaveTypeCode: leaveType.code,
        leaveTypeName: leaveType.name,
        year: record.year,
        allocatedDays: record.allocatedDays,
        usedDays: record.usedDays,
        pendingDays: record.pendingDays,
        remainingDays: record.remainingDays,
      };
    });
  }

  async getLeaveBalances(
    tenantId: string,
    staffProfileId: string,
    year: number,
    principal: AuthenticatedPrincipal,
  ): Promise<LeaveBalanceSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      // IDOR check
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (profile.userId !== principal.userId) {
          throw new ForbiddenException('You cannot view another employee leave balances');
        }
      }

      const records = await tx.hrLeaveBalanceRecord.findMany({
        where: { tenantId, staffProfileId, year },
        include: { leaveType: true },
      });

      return records.map((r) => ({
        id: r.id,
        staffProfileId: r.staffProfileId,
        leaveTypeId: r.leaveTypeId,
        leaveTypeCode: r.leaveType.code,
        leaveTypeName: r.leaveType.name,
        year: r.year,
        allocatedDays: r.allocatedDays,
        usedDays: r.usedDays,
        pendingDays: r.pendingDays,
        remainingDays: r.remainingDays,
      }));
    });
  }

  async applyLeave(
    tenantId: string,
    dto: ApplyLeaveDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LeaveApplicationDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Resolve staff profile for principal
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!profile) {
        throw new NotFoundException('No staff profile associated with your user account');
      }

      const startDate = new Date(dto.startDate);
      const endDate = new Date(dto.endDate);
      if (endDate < startDate) {
        throw new BadRequestException('End date cannot be earlier than start date');
      }

      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      const leaveYear = startDate.getFullYear();

      // 2. Validate leave type
      const leaveType = await tx.hrLeaveTypeConfig.findFirst({
        where: { tenantId, id: dto.leaveTypeId, isActive: true },
      });
      if (!leaveType) {
        throw new NotFoundException('Leave type not found or inactive');
      }

      if (leaveType.requiresAttachment && !dto.attachmentUrl) {
        throw new BadRequestException(`Attachment is mandatory for leave type '${leaveType.name}'`);
      }

      // 3. Check leave balance (accounting for already pending applications)
      const balance = await tx.hrLeaveBalanceRecord.findFirst({
        where: {
          tenantId,
          staffProfileId: profile.id,
          leaveTypeId: dto.leaveTypeId,
          year: leaveYear,
        },
      });

      const effectiveRemaining = balance ? balance.remainingDays - balance.pendingDays : 0;
      if (!balance || effectiveRemaining < totalDays) {
        throw new BadRequestException(
          `Insufficient leave balance. Requested: ${totalDays} day(s), Available (after pending): ${effectiveRemaining} day(s)`,
        );
      }

      // 4. Create application and standard 2-level approval chain
      // Level 1: Supervisor / Department Head (Role: HR_MANAGER or PRINCIPAL)
      // Level 2: Final Approver (Role: PRINCIPAL or ADMIN)
      const application = await tx.hrLeaveApplication.create({
        data: {
          tenantId,
          staffProfileId: profile.id,
          leaveTypeId: dto.leaveTypeId,
          startDate,
          endDate,
          totalDays,
          reason: dto.reason,
          contactDuringLeave: dto.contactDuringLeave ?? null,
          attachmentUrl: dto.attachmentUrl ?? null,
          status: 'PENDING_APPROVAL',
          currentApprovalLevel: 1,
          totalApprovalLevels: 2,
        },
      });

      // Chain steps
      await tx.hrLeaveApprovalChain.createMany({
        data: [
          {
            tenantId,
            applicationId: application.id,
            level: 1,
            approverRole: 'HR_MANAGER',
            status: 'PENDING',
          },
          {
            tenantId,
            applicationId: application.id,
            level: 2,
            approverRole: 'PRINCIPAL',
            status: 'PENDING',
          },
        ],
      });

      // Atomically increment pendingDays ensuring effectiveRemaining >= totalDays under concurrency
      const updatedBalance = await tx.hrLeaveBalanceRecord.updateMany({
        where: {
          tenantId,
          id: balance.id,
          remainingDays: { gte: balance.pendingDays + totalDays },
        },
        data: { pendingDays: { increment: totalDays } },
      });

      if (updatedBalance.count === 0) {
        throw new BadRequestException(
          'Concurrent leave application detected: Insufficient remaining days available',
        );
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_LEAVE_APPLIED',
        entityType: 'HrLeaveApplication',
        entityId: application.id,
        newValues: { totalDays, startDate: dto.startDate, endDate: dto.endDate },
      });

      const fullApp = await tx.hrLeaveApplication.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id: application.id } },
        include: { leaveType: true, staffProfile: true, approvals: { orderBy: { level: 'asc' } } },
      });

      return this.mapApplication(fullApp);
    });
  }

  async reviewLeaveStep(
    tenantId: string,
    applicationId: string,
    level: number,
    dto: ReviewLeaveStepDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LeaveApplicationDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const app = await tx.hrLeaveApplication.findFirst({
        where: { tenantId, id: applicationId },
        include: { approvals: { orderBy: { level: 'asc' } }, leaveType: true, staffProfile: true },
      });
      if (!app) {
        throw new NotFoundException('Leave application not found');
      }

      // Maker-checker rule: Applicant cannot approve their own leave application
      if (app.staffProfile?.userId === principal.userId) {
        throw new ForbiddenException(
          'Maker-checker violation: You cannot approve your own leave application',
        );
      }

      if (app.status !== 'PENDING_APPROVAL') {
        throw new BadRequestException(`Cannot review application with status '${app.status}'`);
      }

      // 1. Multi-level enforcement: Cannot skip steps
      if (level !== app.currentApprovalLevel) {
        throw new BadRequestException(
          `Cannot review level ${level}. Current expected approval level is ${app.currentApprovalLevel}`,
        );
      }

      // Check that all prior levels are APPROVED
      const priorSteps = app.approvals.filter((s) => s.level < level);
      const anyUnapprovedPrior = priorSteps.some((s) => s.status !== 'APPROVED');
      if (anyUnapprovedPrior) {
        throw new BadRequestException('Prior approval level must be approved first');
      }

      const currentStep = app.approvals.find((s) => s.level === level);
      if (!currentStep) {
        throw new NotFoundException(`Approval step for level ${level} not found`);
      }
      if (currentStep.status !== 'PENDING') {
        throw new BadRequestException(`Step ${level} is already decided (${currentStep.status})`);
      }

      const leaveYear = app.startDate.getFullYear();

      if (dto.action === 'REJECT') {
        // Step rejected -> Entire application REJECTED
        await tx.hrLeaveApprovalChain.update({
          where: { tenantId_id: { tenantId, id: currentStep.id } },
          data: {
            status: 'REJECTED',
            approverUserId: principal.userId,
            actionDate: new Date(),
            remarks: dto.remarks ?? null,
          },
        });

        await tx.hrLeaveApplication.update({
          where: { tenantId_id: { tenantId, id: app.id } },
          data: { status: 'REJECTED' },
        });

        // Release pendingDays from balance
        await tx.hrLeaveBalanceRecord.updateMany({
          where: {
            tenantId,
            staffProfileId: app.staffProfileId,
            leaveTypeId: app.leaveTypeId,
            year: leaveYear,
          },
          data: { pendingDays: { decrement: app.totalDays } },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'HR_LEAVE_REJECTED',
          entityType: 'HrLeaveApplication',
          entityId: app.id,
          newValues: { level, remarks: dto.remarks },
        });
      } else {
        // Step APPROVED
        await tx.hrLeaveApprovalChain.update({
          where: { tenantId_id: { tenantId, id: currentStep.id } },
          data: {
            status: 'APPROVED',
            approverUserId: principal.userId,
            actionDate: new Date(),
            remarks: dto.remarks ?? null,
          },
        });

        if (level < app.totalApprovalLevels) {
          // Advance to next level
          await tx.hrLeaveApplication.update({
            where: { tenantId_id: { tenantId, id: app.id } },
            data: { currentApprovalLevel: level + 1 },
          });
        } else {
          // FINAL LEVEL APPROVED -> Atomic deduction
          // Concurrency safety: check remainingDays >= app.totalDays atomically
          const updatedCount = await tx.hrLeaveBalanceRecord.updateMany({
            where: {
              tenantId,
              staffProfileId: app.staffProfileId,
              leaveTypeId: app.leaveTypeId,
              year: leaveYear,
              remainingDays: { gte: app.totalDays },
            },
            data: {
              remainingDays: { decrement: app.totalDays },
              usedDays: { increment: app.totalDays },
              pendingDays: { decrement: app.totalDays },
            },
          });

          if (updatedCount.count === 0) {
            throw new BadRequestException(
              'Atomic leave balance deduction failed: Insufficient remaining leave balance',
            );
          }

          await tx.hrLeaveApplication.update({
            where: { tenantId_id: { tenantId, id: app.id } },
            data: { status: 'APPROVED' },
          });

          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            actorRole: principal.role,
            action: 'HR_LEAVE_APPROVED_FINAL',
            entityType: 'HrLeaveApplication',
            entityId: app.id,
            newValues: { totalDays: app.totalDays },
          });
        }
      }

      const refreshed = await tx.hrLeaveApplication.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id: app.id } },
        include: { leaveType: true, staffProfile: true, approvals: { orderBy: { level: 'asc' } } },
      });

      return this.mapApplication(refreshed);
    });
  }

  async listLeaveApplications(
    tenantId: string,
    query: LeaveQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: LeaveApplicationDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.HrLeaveApplicationWhereInput = { tenantId };

      // IDOR restriction for teachers and staff
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        const profile = await tx.hrStaffProfile.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!profile) {
          return { data: [], total: 0, page: query.page, limit: query.limit };
        }
        where.staffProfileId = profile.id;
      } else if (query.staffProfileId) {
        where.staffProfileId = query.staffProfileId;
      }

      if (query.status) where.status = query.status;

      const skip = (query.page - 1) * query.limit;
      const [total, records] = await Promise.all([
        tx.hrLeaveApplication.count({ where }),
        tx.hrLeaveApplication.findMany({
          where,
          include: {
            leaveType: true,
            staffProfile: true,
            approvals: { orderBy: { level: 'asc' } },
          },
          skip,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        data: records.map((r) => this.mapApplication(r)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  private mapApplication(app: {
    id: string;
    tenantId: string;
    staffProfileId: string;
    staffProfile?: { employeeId?: string | null; metadata?: unknown } | null;
    leaveTypeId: string;
    leaveType?: { name?: string | null } | null;
    startDate: Date;
    endDate: Date;
    totalDays: number;
    reason: string;
    contactDuringLeave?: string | null;
    attachmentUrl?: string | null;
    status: LeaveApplicationDetail['status'];
    currentApprovalLevel: number;
    totalApprovalLevels: number;
    createdAt: Date;
    approvals?: Array<{
      id: string;
      level: number;
      approverRole: string;
      approverUserId?: string | null;
      status: LeaveApplicationDetail['approvals'][number]['status'];
      actionDate?: Date | null;
      remarks?: string | null;
    }>;
  }): LeaveApplicationDetail {
    const meta =
      app.staffProfile?.metadata && typeof app.staffProfile.metadata === 'object'
        ? (app.staffProfile.metadata as Record<string, unknown>)
        : null;
    const metaName =
      typeof meta?.fullName === 'string' && meta.fullName.trim()
        ? meta.fullName.trim()
        : typeof meta?.name === 'string' && meta.name.trim()
          ? meta.name.trim()
          : undefined;
    const employeeId: string | undefined = app.staffProfile?.employeeId || undefined;

    return {
      id: app.id,
      tenantId: app.tenantId,
      staffProfileId: app.staffProfileId,
      ...(metaName || employeeId ? { staffName: metaName || employeeId } : {}),
      ...(employeeId ? { employeeId } : {}),
      leaveTypeId: app.leaveTypeId,
      leaveTypeName: app.leaveType?.name ?? 'Unknown',
      startDate: app.startDate.toISOString().split('T')[0] ?? '',
      endDate: app.endDate.toISOString().split('T')[0] ?? '',
      totalDays: app.totalDays,
      reason: app.reason,
      contactDuringLeave: app.contactDuringLeave,
      attachmentUrl: app.attachmentUrl,
      status: app.status,
      currentApprovalLevel: app.currentApprovalLevel,
      totalApprovalLevels: app.totalApprovalLevels,
      createdAt: app.createdAt.toISOString(),
      approvals: (app.approvals || []).map((step) => ({
        id: step.id,
        level: step.level,
        approverRole: step.approverRole,
        approverUserId: step.approverUserId,
        status: step.status,
        actionDate: step.actionDate ? step.actionDate.toISOString() : null,
        remarks: step.remarks,
      })),
    };
  }
}
