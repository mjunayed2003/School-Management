import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  RequestTimeoutException,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ReportQueryDto } from '../dto/report-query.dto.js';
import {
  AUDIT_ACTIONS,
  REPORT_LIMITS,
  REPORTING_PERMISSIONS,
} from '../reporting.constants.js';
import type { DatasetQueryResult } from '../reporting.types.js';
import { DatasetRegistryService } from './dataset-registry.service.js';

// Injection check regex: blocks classic SQL injection fragments
const SQL_INJECTION_PATTERN =
  /(\b(DROP|DELETE|TRUNCATE|ALTER|EXEC|UNION|SELECT|INSERT|UPDATE)\b|--|\/\*|\*\/|;|'|"|`)/i;

@Injectable()
export class ReportBuilderService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Executes a safe, allowlisted dataset query within the tenant and branch boundary.
   */
  async executeQuery(
    tenantId: string,
    dto: ReportQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DatasetQueryResult & { executionTimeMs: number }> {
    const dataset = this.datasetRegistry.getDataset(dto.datasetId);
    if (!dataset) {
      throw new BadRequestException(`Dataset '${dto.datasetId}' not found`);
    }

    const hasSensitivePermission =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      (principal.permissions ?? []).includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

    // Validate fields allowlist and sensitivity
    const validatedFields = this.datasetRegistry.validateAndFilterFields(
      dataset,
      dto.selectedFields,
      hasSensitivePermission,
      dto.includeSensitive,
    );

    let hasSensitiveFields = validatedFields.some(
      (f) => f.sensitivity === 'SENSITIVE' || f.sensitivity === 'RESTRICTED',
    );

    // Validate Filters
    const fieldMap = new Map(dataset.fields.map((f) => [f.id, f]));
    for (const filter of dto.filters ?? []) {
      const fieldDef = fieldMap.get(filter.field);
      if (!fieldDef) {
        throw new BadRequestException(
          `Filter field '${filter.field}' is not allowlisted for dataset '${dto.datasetId}'`,
        );
      }

      // Check sensitivity FIRST: filtering on SENSITIVE/RESTRICTED fields requires report.sensitive
      if (
        fieldDef.sensitivity === 'SENSITIVE' ||
        fieldDef.sensitivity === 'RESTRICTED'
      ) {
        if (!hasSensitivePermission) {
          throw new ForbiddenException(
            `Filtering on sensitive field '${filter.field}' requires '${REPORTING_PERMISSIONS.REPORT_SENSITIVE}' permission`,
          );
        }
        hasSensitiveFields = true;
      }

      if (!fieldDef.filterable) {
        throw new BadRequestException(
          `Field '${filter.field}' cannot be used in report filters`,
        );
      }
      if (!fieldDef.allowedOperators.includes(filter.operator)) {
        throw new BadRequestException(
          `Operator '${filter.operator}' is not supported for field '${filter.field}'`,
        );
      }

      // Limit filter string length and check for injection payloads
      if (typeof filter.value === 'string') {
        if (filter.value.length > 500) {
          throw new BadRequestException(
            `Filter value for field '${filter.field}' exceeds maximum allowed length of 500 characters`,
          );
        }
        if (SQL_INJECTION_PATTERN.test(filter.value)) {
          throw new BadRequestException(
            `Potential injection payload detected in filter value for field '${filter.field}'`,
          );
        }
      }
    }

    // Validate Sorts
    for (const sort of dto.sorts ?? []) {
      const fieldDef = fieldMap.get(sort.field);
      if (!fieldDef) {
        throw new BadRequestException(
          `Sort field '${sort.field}' is not allowlisted for dataset '${dto.datasetId}'`,
        );
      }

      // Check sensitivity FIRST: sorting on SENSITIVE/RESTRICTED fields requires report.sensitive
      if (
        fieldDef.sensitivity === 'SENSITIVE' ||
        fieldDef.sensitivity === 'RESTRICTED'
      ) {
        if (!hasSensitivePermission) {
          throw new ForbiddenException(
            `Sorting on sensitive field '${sort.field}' requires '${REPORTING_PERMISSIONS.REPORT_SENSITIVE}' permission`,
          );
        }
        hasSensitiveFields = true;
      }

      if (!fieldDef.sortable) {
        throw new BadRequestException(
          `Field '${sort.field}' cannot be used in report sorting`,
        );
      }
    }

    // Branch scoping
    const activeBranchId = dto.branchId || principal.activeBranchId;
    if (activeBranchId && !principal.isOrgWide) {
      const allowed = principal.allowedBranchIds ?? [];
      if (!allowed.includes(activeBranchId)) {
        throw new ForbiddenException(
          `Access denied: You do not have permissions for branch '${activeBranchId}'`,
        );
      }
    }

    const rawPageSize = dto.pageSize ? Number(dto.pageSize) : REPORT_LIMITS.DEFAULT_PAGE_SIZE;
    const pageSize = Math.min(rawPageSize, REPORT_LIMITS.MAX_PAGE_SIZE);
    const page = Math.max(1, dto.page ? Number(dto.page) : 1);
    const offset = (page - 1) * pageSize;

    const startTime = Date.now();

    // Execute through TenantDbService with authoritative session variables
    const tenantContext = {
      tenantId,
      branchIds: principal.allowedBranchIds,
      activeBranchId,
      isOrgWide: principal.isOrgWide,
      requestId: `rpt-query-${Date.now()}`,
    };

    let timerHandle: NodeJS.Timeout | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerHandle = setTimeout(
        () => reject(new RequestTimeoutException('Report query execution timed out')),
        REPORT_LIMITS.QUERY_TIMEOUT_MS,
      );
    });

    try {
      const queryTask = this.tenantDb.run(tenantContext, async (tx) => {
        const result = await dataset.resolveQuery(tx, {
          tenantId,
          branchIds: principal.allowedBranchIds,
          activeBranchId,
          isOrgWide: principal.isOrgWide,
          selectedFields: dto.selectedFields,
          filters: dto.filters,
          sorts: dto.sorts,
          limit: pageSize,
          offset,
          principal,
        });

        // Audit sensitive queries
        if (hasSensitiveFields) {
          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            action: AUDIT_ACTIONS.REPORT_QUERY_EXECUTED,
            entityType: 'REPORT_QUERY',
            entityId: dto.datasetId,
            newValues: {
              datasetId: dto.datasetId,
              hasSensitiveFields: true,
              rowCount: result.rows.length,
            },
          });
        }

        return result;
      });

      const res = await Promise.race([queryTask, timeoutPromise]);
      const executionTimeMs = Date.now() - startTime;

      return {
        ...res,
        executionTimeMs,
      };
    } finally {
      if (timerHandle) clearTimeout(timerHandle);
    }
  }
}
