import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import { type BackgroundJob, executeTenantJob } from '../../../core/tenancy/tenant-job.wrapper.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ReportCardPdfService } from './report-card-pdf.service.js';

export interface BulkReportCardJobData extends Record<string, unknown> {
  tenantId: string;
  examId: string;
  sectionId?: string | undefined;
  actorId: string;
}

@Injectable()
export class ExamQueueService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(ReportCardPdfService)
    private readonly pdfService: ReportCardPdfService,
  ) {}

  /**
   * Enqueues and processes bulk report card generation for an examination cohort.
   * Runs through executeTenantJob to enforce tenant isolation and context.
   */
  async processBulkReportCards(jobData: BulkReportCardJobData): Promise<{
    processedCount: number;
    successCount: number;
    failureCount: number;
  }> {
    const job: BackgroundJob<BulkReportCardJobData> = {
      id: `bulk-rc-${jobData.examId}-${Date.now()}`,
      name: 'generate_bulk_report_cards',
      data: jobData,
    };

    return executeTenantJob(this.tenantDb, job, async (tx, data) => {
      appLogger.info(
        { tenantId: data.tenantId, examId: data.examId, sectionId: data.sectionId },
        '[ExamQueueService] Starting background batch report card generation',
      );

      // Fetch students with published results for this exam
      const results = await tx.examResult.findMany({
        where: {
          tenantId: data.tenantId,
          examId: data.examId,
          isPublished: true,
        },
      });

      let successCount = 0;
      let failureCount = 0;

      const dummyPrincipal: AuthenticatedPrincipal = {
        userId: data.actorId,
        tenantId: data.tenantId,
        role: 'ADMIN',
      };

      for (const res of results) {
        try {
          await this.pdfService.generateReportCardPdf(
            data.tenantId,
            data.examId,
            res.studentId,
            dummyPrincipal,
          );
          successCount++;
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err);
          appLogger.warn(
            { tenantId: data.tenantId, studentId: res.studentId, error: errMsg },
            '[ExamQueueService] Failed generating report card for student',
          );
          failureCount++;
        }
      }

      appLogger.info(
        {
          tenantId: data.tenantId,
          examId: data.examId,
          total: results.length,
          successCount,
          failureCount,
        },
        '[ExamQueueService] Completed background batch report card generation',
      );

      return {
        processedCount: results.length,
        successCount,
        failureCount,
      };
    });
  }
}
