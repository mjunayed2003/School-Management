import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import {
  createBullMqRedisOptions,
  createThrottledLogger,
  RedisService,
} from '../../../core/security/redis.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { RequestReportExportDto } from '../dto/export-report.dto.js';
import { REPORT_LIMITS, REPORTING_PERMISSIONS } from '../reporting.constants.js';
import { DatasetRegistryService } from './dataset-registry.service.js';
import { ForbiddenException } from '@nestjs/common';
import { ReportExportService } from './report-export.service.js';

export interface ReportExportJobData {
  tenantId: string;
  dto: RequestReportExportDto;
  principal: AuthenticatedPrincipal;
}

@Injectable()
export class ReportQueueService implements OnModuleInit, OnModuleDestroy {
  private queue: Queue<ReportExportJobData> | null = null;
  private worker: Worker<ReportExportJobData> | null = null;
  private readonly queueName = 'report_export_queue';

  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(RedisService)
    private readonly redisService: RedisService,
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(ReportExportService)
    private readonly exportService: ReportExportService,
  ) {}

  onModuleInit(): void {
    if (this.config.get('isTest')) {
      return;
    }
    const rawRedisUrl = this.config.get('redisUrl').unwrap();

    try {
      const connectionOptions = createBullMqRedisOptions(rawRedisUrl);
      const logQueueError = createThrottledLogger('ReportQueueService');
      const logWorkerError = createThrottledLogger('ReportQueueService');

      this.queue = new Queue<ReportExportJobData>(this.queueName, {
        connection: connectionOptions,
        defaultJobOptions: {
          attempts: 2,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: { count: 500 },
          removeOnFail: false,
        },
      });

      this.queue.on('error', (err) => {
        logQueueError(err, 'Queue Redis connection error');
      });

      this.worker = new Worker<ReportExportJobData>(
        this.queueName,
        async (job: Job<ReportExportJobData>) => {
          await this.processExportJob(job.data);
        },
        {
          connection: connectionOptions,
          concurrency: 3,
        },
      );

      this.worker.on('error', (err) => {
        logWorkerError(err, 'Worker Redis connection error');
      });

      this.worker.on('failed', (job, err) => {
        appLogger.error(
          { context: 'ReportQueueService', jobId: job?.id, err: err.message },
          'Async report export job failed',
        );
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      appLogger.warn(
        { context: 'ReportQueueService', err: msg },
        'Redis queue offline; falling back to direct mode',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
    if (this.queue) {
      await this.queue.close();
    }
  }

  /**
   * Enqueues an async export request without blocking the API caller.
   */
  async enqueueExport(
    tenantId: string,
    dto: RequestReportExportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    status: 'ENQUEUED' | 'PROCESSED_DIRECT';
    jobId: string;
    exportId?: string | undefined;
    downloadUrl?: string | undefined;
    rowCount?: number | undefined;
    expiresAt?: string | undefined;
  }> {
    // Validate branch authorization
    const activeBranchId = dto.branchId || principal.activeBranchId;
    if (activeBranchId && !principal.isOrgWide) {
      const allowed = principal.allowedBranchIds ?? [];
      if (!allowed.includes(activeBranchId)) {
        throw new ForbiddenException(
          `Access denied: You do not have permissions for campus branch '${activeBranchId}'`,
        );
      }
    }

    // Validate sensitive permission upfront before queuing
    if (dto.includeSensitive) {
      const hasPermission =
        principal.role === 'SUPER_ADMIN' ||
        principal.role === 'ADMIN' ||
        (principal.permissions ?? []).includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

      if (!hasPermission) {
        throw new ForbiddenException(
          'Exporting sensitive fields requires report.sensitive permission',
        );
      }
    }

    if (this.queue) {
      try {
        const job = await this.queue.add('export_report', {
          tenantId,
          dto,
          principal,
        });
        return { status: 'ENQUEUED', jobId: job.id ?? 'direct' };
      } catch (err: unknown) {
        appLogger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          '[ReportQueueService] Queue add failed, falling back to in-process execution',
        );
      }
    }

    // Direct in-process fallback
    const generated = await this.processExportJob({ tenantId, dto, principal });
    return {
      status: 'PROCESSED_DIRECT',
      jobId: generated?.exportId ?? 'in-process',
      exportId: generated?.exportId,
      downloadUrl: generated?.downloadUrl,
      rowCount: generated?.rowCount,
      expiresAt: generated?.expiresAt?.toISOString(),
    };
  }

  /**
   * Processes the export job inside the tenant's RLS boundary.
   */
  private async processExportJob(data: ReportExportJobData) {
    const { tenantId, dto, principal } = data;
    const dataset = this.datasetRegistry.getDataset(dto.datasetId);
    if (!dataset) return null;

    const hasSensitivePermission =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      (principal.permissions ?? []).includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

    const validatedFields = this.datasetRegistry.validateAndFilterFields(
      dataset,
      dto.selectedFields,
      hasSensitivePermission,
      dto.includeSensitive,
    );

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: dto.branchId || principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const queryRes = await dataset.resolveQuery(tx, {
          tenantId,
          branchIds: principal.allowedBranchIds,
          activeBranchId: dto.branchId || principal.activeBranchId,
          isOrgWide: principal.isOrgWide,
          selectedFields: dto.selectedFields,
          filters: dto.filters,
          sorts: dto.sorts,
          limit: REPORT_LIMITS.MAX_EXPORT_ROWS,
          offset: 0,
          principal,
        });

        return this.exportService.generateExport(
          tenantId,
          dto,
          queryRes.rows,
          validatedFields,
          principal,
        );
      },
    );
  }
}
