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
import type { AssignTeacherBranchDto } from '../dto/branch.dto.js';
import { BRANCH_PERMISSIONS } from '../branches.constants.js';

@Injectable()
export class BranchTeacherService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Assigns a teacher to a branch campus, supporting shared teachers across multiple campuses.
   */
  async assignTeacherToBranch(
    tenantId: string,
    dto: AssignTeacherBranchDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertCanManageBranches(principal);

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
        // 1. Validate teacher
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: dto.teacherId, deletedAt: null },
        });
        if (!teacher) {
          throw new NotFoundException('Teacher profile not found');
        }

        // 2. Validate branch
        const branch = await tx.branch.findFirst({
          where: { tenantId, id: dto.branchId, deletedAt: null, status: BranchStatus.ACTIVE },
        });
        if (!branch) {
          throw new NotFoundException('Target branch not found or inactive');
        }

        // 3. If setting as primary, clear primary flag on other assignments
        if (dto.isPrimary) {
          await tx.teacherBranchAssignment.updateMany({
            where: { tenantId, teacherId: dto.teacherId, isPrimary: true },
            data: { isPrimary: false },
          });

          // Also update teacher's default branchId
          await tx.teacher.update({
            where: { tenantId_id: { tenantId, id: dto.teacherId } },
            data: { branchId: dto.branchId },
          });
        }

        // 4. Upsert assignment
        const assignment = await tx.teacherBranchAssignment.upsert({
          where: {
            tenantId_teacherId_branchId: {
              tenantId,
              teacherId: dto.teacherId,
              branchId: dto.branchId,
            },
          },
          create: {
            tenantId,
            teacherId: dto.teacherId,
            branchId: dto.branchId,
            isPrimary: dto.isPrimary ?? false,
            roleDescription: dto.roleDescription ?? null,
          },
          update: {
            isPrimary: dto.isPrimary ?? false,
            roleDescription: dto.roleDescription ?? null,
          },
          include: {
            branch: { select: { id: true, nameEn: true, code: true } },
            teacher: { select: { id: true, nameEn: true, designation: true } },
          },
        });

        // 5. Audit log
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: 'ASSIGN_TEACHER_BRANCH',
          entityType: 'TEACHER',
          entityId: dto.teacherId,
          newValues: {
            branchId: dto.branchId,
            branchCode: branch.code,
            isPrimary: dto.isPrimary,
            roleDescription: dto.roleDescription,
          },
        });

        return assignment;
      },
    );
  }

  /**
   * Retrieves all branch assignments for a teacher.
   */
  async getTeacherBranchAssignments(
    tenantId: string,
    teacherId: string,
    principal: AuthenticatedPrincipal,
  ) {
    const isAllowed =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      Boolean(principal.permissions?.includes(BRANCH_PERMISSIONS.BRANCH_MANAGE)) ||
      Boolean(principal.permissions?.includes(BRANCH_PERMISSIONS.ORG_DASHBOARD_READ)) ||
      principal.userId === teacherId;
    if (!isAllowed) {
      throw new ForbiddenException(
        'Access denied: Insufficient permissions to view teacher branch assignments',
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
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: teacherId, deletedAt: null },
        });
        if (!teacher) {
          throw new NotFoundException('Teacher profile not found');
        }

        return tx.teacherBranchAssignment.findMany({
          where: { tenantId, teacherId },
          orderBy: [{ isPrimary: 'desc' }, { assignedAt: 'asc' }],
          take: 100,
          include: {
            branch: {
              select: {
                id: true,
                nameEn: true,
                nameBn: true,
                code: true,
                status: true,
              },
            },
          },
        });
      },
    );
  }

  /**
   * Removes a teacher assignment from a branch.
   */
  async removeTeacherFromBranch(
    tenantId: string,
    teacherId: string,
    branchId: string,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertCanManageBranches(principal);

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
        const existing = await tx.teacherBranchAssignment.findFirst({
          where: { tenantId, teacherId, branchId },
        });
        if (!existing) {
          throw new NotFoundException('Teacher branch assignment not found');
        }

        if (existing.isPrimary) {
          throw new BadRequestException(
            'Cannot remove primary branch assignment. Designate another primary branch first.',
          );
        }

        await tx.teacherBranchAssignment.delete({
          where: { tenantId_id: { tenantId, id: existing.id } },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: 'REMOVE_TEACHER_BRANCH',
          entityType: 'TEACHER',
          entityId: teacherId,
          oldValues: { branchId },
        });

        return { success: true, message: 'Teacher assignment removed from branch' };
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
      "Access denied: You do not have permission to manage teacher branch assignments ('branch.manage')",
    );
  }
}
