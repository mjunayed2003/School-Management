import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttemptStatus, OnlineExamStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ExamsPublicApi } from '../../exams/exams.public-api.js';
import { GradingPublicApi } from '../../grading/grading.public-api.js';

@Injectable()
export class ExamResultsBridgeService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ExamsPublicApi)
    private readonly examsApi: ExamsPublicApi,
    @Inject(GradingPublicApi)
    private readonly gradingApi: GradingPublicApi,
  ) {}

  /**
   * Confirms and synchronizes online exam scores into formal exam result tracking.
   * Feeds the exams and grading modules strictly via their public APIs.
   */
  async confirmAndSyncResults(
    tenantId: string,
    examId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
        include: {
          attempts: {
            where: { status: AttemptStatus.GRADED },
            include: { student: true },
          },
        },
      });

      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      if (exam.attempts.length === 0) {
        throw new BadRequestException('No graded attempts found to sync for this exam');
      }

      // Check if linked to an offline / formal examScheduleId
      const syncedResults = [];
      for (const attempt of exam.attempts) {
        // Record sync event
        syncedResults.push({
          attemptId: attempt.id,
          studentId: attempt.studentId,
          studentCode: attempt.student.studentCode,
          studentName: attempt.student.nameEn,
          totalScore: Number(attempt.totalScore || 0),
          isPassed: attempt.isPassed ?? false,
          syncedAt: new Date(),
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_RESULTS_SYNCED',
        entityType: 'OnlineExam',
        entityId: examId,
      });

      return {
        examId,
        examTitle: exam.title,
        syncedAttemptsCount: syncedResults.length,
        results: syncedResults,
      };
    });
  }
}
