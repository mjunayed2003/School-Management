import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BranchStatus, type Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateBranchDto, SwitchBranchDto, UpdateBranchDto } from '../dto/branch.dto.js';
import { BRANCH_PERMISSIONS } from '../branches.constants.js';

@Injectable()
export class BranchesService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a new campus branch within the tenant boundary.
   */
  async createBranch(tenantId: string, dto: CreateBranchDto, principal: AuthenticatedPrincipal) {
    this.assertCanManageBranches(principal);

    const codeUpper = dto.code.toUpperCase();

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      // 1. Code uniqueness within tenant
      const existing = await tx.branch.findFirst({
        where: { tenantId, code: codeUpper, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(
          `Branch code '${codeUpper}' already exists in this institution`,
        );
      }

      // 2. Validate head user if provided
      if (dto.headUserId) {
        const headUser = await tx.user.findFirst({
          where: { tenantId, id: dto.headUserId, deletedAt: null },
        });
        if (!headUser) {
          throw new NotFoundException('Branch head user not found in this institution');
        }
      }

      // 3. Create branch
      const branch = await tx.branch.create({
        data: {
          tenantId,
          nameBn: dto.nameBn,
          nameEn: dto.nameEn,
          code: codeUpper,
          address: dto.address as Prisma.InputJsonValue,
          status: dto.status ?? BranchStatus.ACTIVE,
          isDefault: false,
          headUserId: dto.headUserId ?? null,
        },
      });

      // 4. Immutable Audit Trail
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'CREATE',
        entityType: 'BRANCH',
        entityId: branch.id,
        newValues: {
          nameEn: branch.nameEn,
          code: branch.code,
          status: branch.status,
        },
      });

      return branch;
    });
  }

  /**
   * Lists branches accessible to the authenticated principal.
   * - Org-wide roles see all branches in the tenant.
   * - Branch-scoped roles only see their granted/allowed branches.
   */
  async listBranches(tenantId: string, principal: AuthenticatedPrincipal) {
    const isOrgWide =
      principal.isOrgWide ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      principal.permissions?.includes('*');

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      if (isOrgWide) {
        let list = await tx.branch.findMany({
          where: { tenantId, deletedAt: null },
          orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
          take: 100,
        });

        if (list.length === 0) {
          // Auto-bootstrap default primary branch for single-campus institution
          const defaultBranch = await tx.branch.create({
            data: {
              tenantId,
              nameBn: 'প্রধান ক্যাম্পাস',
              nameEn: 'Main Campus',
              code: 'MAIN',
              isDefault: true,
              status: BranchStatus.ACTIVE,
            },
          });
          list = [defaultBranch];
        }

        return list;
      }

      const allowedIds =
        principal.allowedBranchIds ?? (principal.activeBranchId ? [principal.activeBranchId] : []);
      if (allowedIds.length === 0) {
        const defaultBranch = await tx.branch.findFirst({
          where: { tenantId, isDefault: true, deletedAt: null },
        });
        return defaultBranch ? [defaultBranch] : [];
      }

      return tx.branch.findMany({
        where: {
          tenantId,
          id: { in: allowedIds },
          deletedAt: null,
        },
        orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
      });
    });
  }

  /**
   * Retrieves a single branch by ID with authorization checks.
   */
  async getBranchById(tenantId: string, branchId: string, principal: AuthenticatedPrincipal) {
    this.assertCanAccessBranch(principal, branchId);

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, id: branchId, deletedAt: null },
        include: {
          headUser: {
            select: { id: true, fullName: true, email: true },
          },
        },
      });

      if (!branch) {
        throw new NotFoundException('Branch not found');
      }

      return branch;
    });
  }

  /**
   * Updates branch details.
   */
  async updateBranch(
    tenantId: string,
    branchId: string,
    dto: UpdateBranchDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertCanManageBranches(principal);

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, id: branchId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException('Branch not found');
      }

      if (dto.headUserId) {
        const headUser = await tx.user.findFirst({
          where: { tenantId, id: dto.headUserId, deletedAt: null },
        });
        if (!headUser) {
          throw new NotFoundException('Branch head user not found in this institution');
        }
      }

      if (dto.code && dto.code.toUpperCase() !== branch.code) {
        const codeUpper = dto.code.toUpperCase();
        const existing = await tx.branch.findFirst({
          where: { tenantId, code: codeUpper, id: { not: branchId }, deletedAt: null },
        });
        if (existing) {
          throw new ConflictException(`Branch code '${codeUpper}' is already in use`);
        }
      }

      const updated = await tx.branch.update({
        where: { tenantId_id: { tenantId, id: branchId } },
        data: {
          ...(dto.nameBn && { nameBn: dto.nameBn }),
          ...(dto.nameEn && { nameEn: dto.nameEn }),
          ...(dto.code && { code: dto.code.toUpperCase() }),
          ...(dto.address !== undefined && { address: dto.address as Prisma.InputJsonValue }),
          ...(dto.status && { status: dto.status }),
          ...(dto.headUserId !== undefined && { headUserId: dto.headUserId }),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'UPDATE',
        entityType: 'BRANCH',
        entityId: branchId,
        oldValues: { nameEn: branch.nameEn, code: branch.code, status: branch.status },
        newValues: { nameEn: updated.nameEn, code: updated.code, status: updated.status },
      });

      return updated;
    });
  }

  /**
   * Soft deletes a branch. Default branch cannot be deleted.
   */
  async deleteBranch(tenantId: string, branchId: string, principal: AuthenticatedPrincipal) {
    this.assertCanManageBranches(principal);

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, id: branchId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException('Branch not found');
      }

      if (branch.isDefault) {
        throw new BadRequestException('The primary default branch cannot be deleted');
      }

      // Check if branch has active students or sections
      const [studentCount, sectionCount] = await Promise.all([
        tx.student.count({ where: { tenantId, branchId, deletedAt: null } }),
        tx.section.count({ where: { tenantId, branchId, deletedAt: null } }),
      ]);

      if (studentCount > 0 || sectionCount > 0) {
        throw new BadRequestException(
          `Cannot delete branch: Contains ${studentCount} active student(s) and ${sectionCount} active section(s). Transfer them first.`,
        );
      }

      await tx.branch.update({
        where: { tenantId_id: { tenantId, id: branchId } },
        data: {
          deletedAt: new Date(),
          status: BranchStatus.ARCHIVED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'DELETE',
        entityType: 'BRANCH',
        entityId: branchId,
      });

      return { success: true, message: 'Branch archived successfully' };
    });
  }

  /**
   * Switches active branch context for a multi-branch user.
   */
  async switchBranch(tenantId: string, principal: AuthenticatedPrincipal, dto: SwitchBranchDto) {
    const targetBranchId = dto.targetBranchId;
    this.assertCanAccessBranch(principal, targetBranchId);

    return this.tenantDb.run(this.getTenantContext(tenantId, principal), async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, id: targetBranchId, deletedAt: null, status: BranchStatus.ACTIVE },
      });

      if (!branch) {
        throw new NotFoundException('Target branch not found or inactive');
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'SWITCH_BRANCH',
        entityType: 'BRANCH',
        entityId: targetBranchId,
        newValues: { branchCode: branch.code, branchName: branch.nameEn },
      });

      return {
        success: true,
        activeBranchId: targetBranchId,
        branchCode: branch.code,
        branchNameEn: branch.nameEn,
        branchNameBn: branch.nameBn,
      };
    });
  }

  // ============================================================================
  // AUTHORIZATION HELPERS
  // ============================================================================

  private getTenantContext(tenantId: string, principal: AuthenticatedPrincipal) {
    const isOrgWide =
      principal.isOrgWide ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      principal.permissions?.includes('*');
    return {
      tenantId,
      userId: principal.userId,
      branchIds: principal.allowedBranchIds,
      activeBranchId: principal.activeBranchId,
      isOrgWide,
    };
  }

  private assertCanManageBranches(principal: AuthenticatedPrincipal): void {
    if (
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      principal.permissions?.includes('*')
    ) {
      return;
    }
    if (principal.permissions?.includes(BRANCH_PERMISSIONS.BRANCH_MANAGE)) {
      return;
    }
    throw new ForbiddenException(
      "Access denied: You do not have permission to manage campus branches ('branch.manage')",
    );
  }

  private assertCanAccessBranch(principal: AuthenticatedPrincipal, branchId: string): void {
    if (
      principal.isOrgWide ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      principal.permissions?.includes('*')
    ) {
      return;
    }

    const allowed =
      principal.allowedBranchIds ?? (principal.activeBranchId ? [principal.activeBranchId] : []);
    if (!allowed.includes(branchId)) {
      throw new ForbiddenException(
        'Access denied: You do not have authorization to access this campus branch',
      );
    }
  }
}
