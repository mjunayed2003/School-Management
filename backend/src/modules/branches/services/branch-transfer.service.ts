import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BranchStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TransferStudentDto } from '../dto/branch.dto.js';
import { BRANCH_PERMISSIONS } from '../branches.constants.js';

@Injectable()
export class BranchTransferService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Executes a cross-branch student transfer.
   * - Retains full student history and previous records.
   * - Computes and carries over outstanding fee dues per institutional policy.
   * - Clears current section assignment to prevent cross-branch section reference.
   * - Writes an immutable audit trail record.
   */
  async transferStudent(
    tenantId: string,
    dto: TransferStudentDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertCanManageBranches(principal);

    if (dto.fromBranchId === dto.toBranchId) {
      throw new BadRequestException('Origin branch and destination branch cannot be identical');
    }

    const isOrgWide =
      principal.isOrgWide || principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN';
    return this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide,
      },
      async (tx) => {
        // 1. Validate student and origin branch
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId, deletedAt: null },
        });
        if (!student) {
          throw new NotFoundException('Student profile not found');
        }

        if (student.branchId && student.branchId !== dto.fromBranchId) {
          throw new BadRequestException(
            `Student is currently registered in branch '${student.branchId}', not specified origin '${dto.fromBranchId}'`,
          );
        }

        // 2. Validate destination branch
        const destinationBranch = await tx.branch.findFirst({
          where: { tenantId, id: dto.toBranchId, deletedAt: null, status: BranchStatus.ACTIVE },
        });
        if (!destinationBranch) {
          throw new NotFoundException(
            'Destination campus branch not found or is currently inactive',
          );
        }

        // 3. Calculate outstanding dues in origin branch
        let duesMinor = 0;
        if (dto.carryOverDues) {
          const unpaidInvoices = await tx.invoice?.findMany?.({
            where: {
              tenantId,
              studentId: student.id,
              status: { not: 'PAID' },
            },
            select: { totalNetAmount: true, paidAmount: true },
          });

          if (unpaidInvoices && unpaidInvoices.length > 0) {
            for (const inv of unpaidInvoices) {
              duesMinor += Math.max(0, Number(inv.totalNetAmount) - Number(inv.paidAmount ?? 0));
            }
          }
        }

        // 4. Update student's branch and clear previous branch's section assignment
        await tx.student.update({
          where: { tenantId_id: { tenantId, id: student.id } },
          data: {
            branchId: dto.toBranchId,
            currentSectionId: null, // Cleared so student is safely assigned to a section in new branch
          },
        });

        // 5. Create immutable transfer history record
        const transferRecord = await tx.studentTransferHistory.create({
          data: {
            tenantId,
            studentId: student.id,
            fromBranchId: dto.fromBranchId,
            toBranchId: dto.toBranchId,
            reason: dto.reason,
            transferredById: principal.userId,
            duesCarriedOverMinor: duesMinor,
          },
          include: {
            fromBranch: { select: { id: true, nameEn: true, code: true } },
            toBranch: { select: { id: true, nameEn: true, code: true } },
          },
        });

        // 6. Write comprehensive audit log
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: 'TRANSFER_STUDENT_BRANCH',
          entityType: 'STUDENT',
          entityId: student.id,
          oldValues: {
            branchId: dto.fromBranchId,
            previousSectionId: student.currentSectionId,
          },
          newValues: {
            branchId: dto.toBranchId,
            duesCarriedOverMinor: duesMinor,
            transferId: transferRecord.id,
            reason: dto.reason,
          },
        });

        return {
          success: true,
          transferId: transferRecord.id,
          studentId: student.id,
          studentName: student.nameEn,
          fromBranch: transferRecord.fromBranch,
          toBranch: transferRecord.toBranch,
          duesCarriedOverMinor: duesMinor,
          transferredAt: transferRecord.transferredAt,
          message: `Student '${student.nameEn}' successfully transferred to ${destinationBranch.nameEn}`,
        };
      },
    );
  }

  /**
   * Lists recent cross-branch transfers visible to branch/org administrators.
   */
  async listTransferHistory(tenantId: string, principal: AuthenticatedPrincipal, limit?: number) {
    this.assertCanManageBranches(principal);

    const isOrgWide =
      principal.isOrgWide || principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN';
    const allowedIds =
      principal.allowedBranchIds ?? (principal.activeBranchId ? [principal.activeBranchId] : []);
    const safeTake = Math.min(Math.max(1, limit ?? 50), 100);

    return this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide,
      },
      async (tx) => {
        return tx.studentTransferHistory.findMany({
          where: {
            tenantId,
            ...(!isOrgWide && allowedIds.length > 0
              ? {
                  OR: [{ fromBranchId: { in: allowedIds } }, { toBranchId: { in: allowedIds } }],
                }
              : {}),
          },
          orderBy: { transferredAt: 'desc' },
          take: safeTake,
          include: {
            student: {
              select: { id: true, studentCode: true, nameEn: true, nameBn: true },
            },
            fromBranch: { select: { id: true, nameEn: true, nameBn: true, code: true } },
            toBranch: { select: { id: true, nameEn: true, nameBn: true, code: true } },
            transferredBy: { select: { id: true, fullName: true, email: true } },
          },
        });
      },
    );
  }

  /**
   * Retrieves complete cross-branch transfer history for a student.
   */
  async getStudentTransferHistory(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    const isStaffAllowed =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      Boolean(principal.permissions?.includes(BRANCH_PERMISSIONS.BRANCH_MANAGE)) ||
      Boolean(principal.permissions?.includes(BRANCH_PERMISSIONS.ORG_DASHBOARD_READ));
    if (!isStaffAllowed && principal.userId !== studentId) {
      throw new ForbiddenException(
        'Access denied: Insufficient permissions to view student transfer history',
      );
    }

    const isOrgWide =
      principal.isOrgWide || principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN';
    return this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide,
      },
      async (tx) => {
        const student = await tx.student.findFirst({
          where: { tenantId, id: studentId, deletedAt: null },
        });
        if (!student) {
          throw new NotFoundException('Student profile not found');
        }

        return tx.studentTransferHistory.findMany({
          where: { tenantId, studentId },
          orderBy: { transferredAt: 'desc' },
          take: 100,
          include: {
            fromBranch: { select: { id: true, nameEn: true, nameBn: true, code: true } },
            toBranch: { select: { id: true, nameEn: true, nameBn: true, code: true } },
            transferredBy: { select: { id: true, fullName: true, email: true } },
          },
        });
      },
    );
  }

  private assertCanManageBranches(principal: AuthenticatedPrincipal): void {
    if (principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN') {
      return;
    }
    if (principal.permissions?.includes(BRANCH_PERMISSIONS.BRANCH_MANAGE)) {
      return;
    }
    throw new ForbiddenException(
      "Access denied: You do not have permission to execute campus student transfers ('branch.manage')",
    );
  }
}
