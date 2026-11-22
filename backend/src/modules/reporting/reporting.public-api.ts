import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { ReportQueryDto } from './dto/report-query.dto.js';
import type {
  DashboardMetricSummary,
  DashboardRoleType,
  DatasetQueryResult,
  PredefinedDataset,
} from './reporting.types.js';
import { DashboardAggregateService } from './services/dashboard-aggregate.service.js';
import { DatasetRegistryService } from './services/dataset-registry.service.js';
import { ReportBuilderService } from './services/report-builder.service.js';
import { StandardReportsService } from './services/standard-reports.service.js';

export interface ReportingPublicService {
  registerModuleDataset(dataset: PredefinedDataset): void;

  executeReportQuery(
    tenantId: string,
    dto: ReportQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DatasetQueryResult>;

  getDashboardMetrics(
    tenantId: string,
    role: DashboardRoleType,
    principal: AuthenticatedPrincipal,
    targetBranchId?: string,
  ): Promise<DashboardMetricSummary>;

  getEnrollmentStatistics(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult>;

  getFeeCollectionAging(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult>;
}

@Injectable()
export class ReportingPublicServiceImpl implements ReportingPublicService {
  constructor(
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(ReportBuilderService)
    private readonly reportBuilder: ReportBuilderService,
    @Inject(DashboardAggregateService)
    private readonly dashboardService: DashboardAggregateService,
    @Inject(StandardReportsService)
    private readonly standardReportsService: StandardReportsService,
  ) {}

  registerModuleDataset(dataset: PredefinedDataset): void {
    this.datasetRegistry.registerDataset(dataset);
  }

  async executeReportQuery(
    tenantId: string,
    dto: ReportQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DatasetQueryResult> {
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  async getDashboardMetrics(
    tenantId: string,
    role: DashboardRoleType,
    principal: AuthenticatedPrincipal,
    targetBranchId?: string,
  ): Promise<DashboardMetricSummary> {
    return this.dashboardService.getDashboardMetrics(
      tenantId,
      role,
      principal,
      targetBranchId,
    );
  }

  async getEnrollmentStatistics(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult> {
    return this.standardReportsService.getEnrollmentStatistics(
      tenantId,
      principal,
      branchId,
    );
  }

  async getFeeCollectionAging(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult> {
    return this.standardReportsService.getFeeCollectionAging(
      tenantId,
      principal,
      branchId,
    );
  }
}
