import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { ExamsPublicApi, type StudentResultSummary } from '../exams.public-api.js';

@Injectable()
export class ExamsPublicService implements ExamsPublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getStudentExamResult(
    tenantId: string,
    examId: string,
    studentId: string,
  ): Promise<StudentResultSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const result = await tx.examResult.findFirst({
        where: {
          tenantId,
          examId,
          studentId,
        },
        include: { exam: true },
      });

      if (!result) return null;

      return {
        examId: result.examId,
        examName: result.exam.name,
        gpa: result.gpa,
        letterGrade: result.letterGrade,
        isPass: result.isPass,
        meritPosition: result.meritPosition,
        isPublished: result.isPublished,
        publishedAt: result.publishedAt,
      };
    });
  }

  async listStudentExamResults(
    tenantId: string,
    studentId: string,
  ): Promise<StudentResultSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const results = await tx.examResult.findMany({
        where: {
          tenantId,
          studentId,
          isPublished: true,
        },
        include: { exam: true },
        orderBy: { createdAt: 'desc' },
      });

      return results.map((r) => ({
        examId: r.examId,
        examName: r.exam.name,
        gpa: r.gpa,
        letterGrade: r.letterGrade,
        isPass: r.isPass,
        meritPosition: r.meritPosition,
        isPublished: r.isPublished,
        publishedAt: r.publishedAt,
      }));
    });
  }

  async isExamPublished(tenantId: string, examId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const count = await tx.examResult.count({
        where: {
          tenantId,
          examId,
          isPublished: true,
        },
      });
      return count > 0;
    });
  }
}
