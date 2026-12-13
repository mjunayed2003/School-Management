import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

@Injectable()
export class BranchesPublicApi {
  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {}

  /**
   * Retrieves branch summary for inter-module integration.
   */
  async getBranch(tenantId: string, branchId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, id: branchId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException(`Branch '${branchId}' not found`);
      }
      return branch;
    });
  }

  /**
   * Retrieves the default branch for a tenant.
   */
  async getDefaultBranch(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const branch = await tx.branch.findFirst({
        where: { tenantId, isDefault: true, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException(`Default branch not found for tenant '${tenantId}'`);
      }
      return branch;
    });
  }

  /**
   * Validates whether a user principal has access to a specific branch.
   */
  validateBranchAccess(principal: AuthenticatedPrincipal, branchId: string): boolean {
    if (principal.isOrgWide || principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN') {
      return true;
    }
    const allowed =
      principal.allowedBranchIds ?? (principal.activeBranchId ? [principal.activeBranchId] : []);
    return allowed.includes(branchId);
  }

  /**
   * Verifies if a teacher is assigned to a specific branch.
   */
  async isTeacherAssignedToBranch(
    tenantId: string,
    teacherId: string,
    branchId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Check primary branch on Teacher record
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: teacherId, deletedAt: null },
        select: { branchId: true },
      });
      if (teacher?.branchId === branchId) {
        return true;
      }

      // Check multi-branch assignment table
      const assignment = await tx.teacherBranchAssignment.findFirst({
        where: { tenantId, teacherId, branchId },
      });
      return !!assignment;
    });
  }

  /**
   * Retrieves student's current branch.
   */
  async getStudentBranch(tenantId: string, studentId: string): Promise<string | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { tenantId, id: studentId, deletedAt: null },
        select: { branchId: true },
      });
      return student?.branchId ?? null;
    });
  }
}
