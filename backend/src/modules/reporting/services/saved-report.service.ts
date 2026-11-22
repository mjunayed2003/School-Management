import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateSavedReportDto,
  UpdateSavedReportDto,
} from '../dto/saved-report.dto.js';
import { AUDIT_ACTIONS, REPORTING_PERMISSIONS } from '../reporting.constants.js';
import { DatasetRegistryService } from './dataset-registry.service.js';

@Injectable()
export class SavedReportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createSavedReport(
    tenantId: string,
    dto: CreateSavedReportDto,
    principal: AuthenticatedPrincipal,
  ) {
    const dataset = this.datasetRegistry.getDataset(dto.datasetId);
    if (!dataset) {
      throw new BadRequestException(`Dataset '${dto.datasetId}' not found`);
    }

    const hasSensitivePermission =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      (principal.permissions ?? []).includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

    // Validate fields allowlist
    this.datasetRegistry.validateAndFilterFields(
      dataset,
      dto.selectedFields,
      hasSensitivePermission,
      dto.includeSensitive,
    );

    // Branch scoping validation
    let branchId: string | null = null;
    if (!principal.isOrgWide) {
      const allowed = principal.allowedBranchIds ?? [];
      const requestedBranch = dto.branchId || principal.activeBranchId;
      if (!requestedBranch || !allowed.includes(requestedBranch)) {
        throw new ForbiddenException(
          `Access denied: You do not have permissions to create report definitions for campus branch '${requestedBranch || 'null'}'`,
        );
      }
      branchId = requestedBranch;
    } else {
      branchId = dto.branchId || null;
    }

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: branchId || undefined,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const report = await tx.reportDefinition.create({
          data: {
            tenantId,
            branchId,
            name: dto.name,
            description: dto.description || null,
            datasetId: dto.datasetId,
            selectedFields: dto.selectedFields,
            filters: (dto.filters as Prisma.InputJsonValue) || [],
            sorts: (dto.sorts as Prisma.InputJsonValue) || [],
            includeSensitive: dto.includeSensitive || false,
            createdById: principal.userId,
            isPublic: dto.isPublic || false,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: AUDIT_ACTIONS.REPORT_DEFINITION_CREATED,
          entityType: 'REPORT_DEFINITION',
          entityId: report.id,
          newValues: { name: report.name, datasetId: report.datasetId },
        });

        return report;
      },
    );
  }

  async getSavedReportById(
    tenantId: string,
    reportId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const report = await tx.reportDefinition.findFirst({
          where: {
            tenantId,
            id: reportId,
          },
        });

        if (!report) {
          throw new NotFoundException(`Saved report '${reportId}' not found`);
        }

        // Object-level IDOR check: author or public or admin
        if (
          !report.isPublic &&
          report.createdById !== principal.userId &&
          principal.role !== 'ADMIN' &&
          principal.role !== 'SUPER_ADMIN'
        ) {
          throw new ForbiddenException(
            'Access denied: You do not have permission to view this report definition',
          );
        }

        return report;
      },
    );
  }

  async listSavedReports(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const isOrgAdmin = principal.role === 'ADMIN' || principal.role === 'SUPER_ADMIN';
        const where: Prisma.ReportDefinitionWhereInput = {
          tenantId,
          OR: isOrgAdmin
            ? undefined
            : [{ createdById: principal.userId }, { isPublic: true }],
        };

        return tx.reportDefinition.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        });
      },
    );
  }

  async updateSavedReport(
    tenantId: string,
    reportId: string,
    dto: UpdateSavedReportDto,
    principal: AuthenticatedPrincipal,
  ) {
    const existing = await this.getSavedReportById(tenantId, reportId, principal);

    if (
      existing.createdById !== principal.userId &&
      principal.role !== 'ADMIN' &&
      principal.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException(
        'Access denied: Only the report creator or an admin can modify this definition',
      );
    }

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const updated = await tx.reportDefinition.update({
          where: { tenantId_id: { tenantId, id: reportId } },
          data: {
            ...(dto.name ? { name: dto.name } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.selectedFields ? { selectedFields: dto.selectedFields } : {}),
            ...(dto.filters ? { filters: dto.filters as Prisma.InputJsonValue } : {}),
            ...(dto.sorts ? { sorts: dto.sorts as Prisma.InputJsonValue } : {}),
            ...(dto.includeSensitive !== undefined
              ? { includeSensitive: dto.includeSensitive }
              : {}),
            ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: AUDIT_ACTIONS.REPORT_DEFINITION_UPDATED,
          entityType: 'REPORT_DEFINITION',
          entityId: reportId,
        });

        return updated;
      },
    );
  }

  async deleteSavedReport(
    tenantId: string,
    reportId: string,
    principal: AuthenticatedPrincipal,
  ) {
    const existing = await this.getSavedReportById(tenantId, reportId, principal);

    if (
      existing.createdById !== principal.userId &&
      principal.role !== 'ADMIN' &&
      principal.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException(
        'Access denied: Only the report creator or an admin can delete this definition',
      );
    }

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        await tx.reportDefinition.delete({
          where: { tenantId_id: { tenantId, id: reportId } },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: AUDIT_ACTIONS.REPORT_DEFINITION_DELETED,
          entityType: 'REPORT_DEFINITION',
          entityId: reportId,
        });

        return { success: true };
      },
    );
  }
}
