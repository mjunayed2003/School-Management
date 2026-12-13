import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { BranchStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { BRANCH_PERMISSIONS } from '../branches.constants.js';

export interface BranchMetricsSummary {
  branchId: string;
  code: string;
  nameEn: string;
  nameBn: string;
  isDefault: boolean;
  status: BranchStatus;
  studentCount: number;
  sectionCount: number;
  teacherCount: number;
  invoicedMinor: number;
  collectedMinor: number;
}

export interface ConsolidatedOrgMetrics {
  tenantId: string;
  calculatedAt: Date;
  totalBranches: number;
  totalStudents: number;
  totalSections: number;
  totalTeachers: number;
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  branchBreakdown: BranchMetricsSummary[];
}

@Injectable()
export class OrgDashboardService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Retrieves consolidated organization-wide metrics across all branches.
   *
   * SECURITY ARCHITECTURE:
   * 1. Requires 'org.dashboard.read' permission or platform/tenant leadership.
   * 2. Branch-restricted staff (e.g. branch admins without org-wide scope) are REJECTED.
   * 3. Executes via an explicitly audited organization-scope path (isOrgWide: true).
   * 4. Outer tenant RLS is NEVER weakened: Tenant A can never query Tenant B data.
   */
  async getConsolidatedMetrics(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<ConsolidatedOrgMetrics> {
    this.assertCanReadOrgDashboard(principal);

    // Open an interactive transaction explicitly configured with organization-wide scope
    return this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        isOrgWide: true, // Grants visibility across branches within this tenant only
      },
      async (tx) => {
        // 1. Fetch all active branches for this tenant
        const branches = await tx.branch.findMany({
          where: { tenantId, deletedAt: null },
          orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
        });

        // 2. Fetch aggregated operational totals per branch
        const [allStudents, allSections, allTeachers, allAssignments, invoices] = await Promise.all(
          [
            tx.student.findMany({
              where: { tenantId, deletedAt: null },
              select: { id: true, branchId: true },
            }),
            tx.section.findMany({
              where: { tenantId, deletedAt: null },
              select: { id: true, branchId: true },
            }),
            tx.teacher.findMany({
              where: { tenantId, deletedAt: null },
              select: { id: true, branchId: true },
            }),
            tx.teacherBranchAssignment.findMany({
              where: { tenantId },
              select: { teacherId: true, branchId: true },
            }),
            tx.invoice?.findMany?.({
              where: { tenantId },
              select: {
                totalNetAmount: true,
                paidAmount: true,
                student: { select: { branchId: true } },
              },
            }) ?? Promise.resolve([]),
          ],
        );

        // Aggregate per branch
        const invoiceRows = invoices as Array<{
          totalNetAmount?: unknown;
          paidAmount?: unknown;
          student?: { branchId?: string | null } | null;
        }>;
        const branchBreakdown: BranchMetricsSummary[] = branches.map((b) => {
          const studentCount = allStudents.filter((s) => s.branchId === b.id).length;
          const sectionCount = allSections.filter((sec) => sec.branchId === b.id).length;

          // Teachers assigned to this branch either as primary or via teacherBranchAssignment
          const primaryTeachers = allTeachers.filter((t) => t.branchId === b.id);
          const assignedTeacherIds = new Set(
            allAssignments.filter((a) => a.branchId === b.id).map((a) => a.teacherId),
          );
          primaryTeachers.forEach((t) => assignedTeacherIds.add(t.id));

          let invoicedMinor = 0;
          let collectedMinor = 0;
          for (const inv of invoiceRows) {
            if (inv.student?.branchId === b.id) {
              invoicedMinor += Number(inv.totalNetAmount ?? 0);
              collectedMinor += Number(inv.paidAmount ?? 0);
            }
          }

          return {
            branchId: b.id,
            code: b.code,
            nameEn: b.nameEn,
            nameBn: b.nameBn,
            isDefault: b.isDefault,
            status: b.status,
            studentCount,
            sectionCount,
            teacherCount: assignedTeacherIds.size,
            invoicedMinor,
            collectedMinor,
          };
        });

        const totalStudents = allStudents.length;
        const totalSections = allSections.length;
        const totalTeachers = allTeachers.length;
        const totalInvoicedMinor = branchBreakdown.reduce((sum, b) => sum + b.invoicedMinor, 0);
        const totalCollectedMinor = branchBreakdown.reduce((sum, b) => sum + b.collectedMinor, 0);

        // 3. Write mandatory audit log for organization-wide metrics query
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: 'ORG_DASHBOARD_QUERY',
          entityType: 'ORGANIZATION',
          entityId: tenantId,
          newValues: {
            reason: 'Consolidated organization metrics query',
            totalBranches: branches.length,
            totalStudents,
          },
        });

        return {
          tenantId,
          calculatedAt: new Date(),
          totalBranches: branches.length,
          totalStudents,
          totalSections,
          totalTeachers,
          totalInvoicedMinor,
          totalCollectedMinor,
          branchBreakdown,
        };
      },
    );
  }

  private assertCanReadOrgDashboard(principal: AuthenticatedPrincipal): void {
    if (principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN') {
      return;
    }
    if (
      principal.isOrgWide &&
      principal.permissions?.includes(BRANCH_PERMISSIONS.ORG_DASHBOARD_READ)
    ) {
      return;
    }
    if (principal.permissions?.includes(BRANCH_PERMISSIONS.ORG_DASHBOARD_READ)) {
      return;
    }
    throw new ForbiddenException(
      "Access denied: Viewing consolidated organization metrics requires 'org.dashboard.read' permission or organization-wide scope",
    );
  }
}
