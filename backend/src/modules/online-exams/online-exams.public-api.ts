import { Inject, Injectable } from '@nestjs/common';
import { AttemptStatus, OnlineExamStatus } from '@prisma/client';
import { TenantDbService } from '../../core/database/tenant-db.service.js';

export interface StudentOnlineExamSummary {
  attemptId: string;
  examId: string;
  examTitle: string;
  studentId: string;
  totalScore: number | null;
  isPassed: boolean | null;
  status: AttemptStatus;
  submittedAt: Date | null;
}

@Injectable()
export class OnlineExamsPublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Retrieves summary of a student's attempt on a specific online exam.
   */
  async getStudentOnlineExamSummary(
    tenantId: string,
    studentId: string,
    examId: string,
  ): Promise<StudentOnlineExamSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, examId, studentId },
        include: { exam: true },
        orderBy: { attemptNumber: 'desc' },
      });

      if (!attempt) return null;

      return {
        attemptId: attempt.id,
        examId: attempt.examId,
        examTitle: attempt.exam.title,
        studentId: attempt.studentId,
        totalScore: attempt.totalScore ? Number(attempt.totalScore) : null,
        isPassed: attempt.isPassed,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
      };
    });
  }

  /**
   * Lists all completed/graded online exam attempts for a student.
   */
  async listStudentCompletedExams(
    tenantId: string,
    studentId: string,
  ): Promise<StudentOnlineExamSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attempts = await tx.onlineExamAttempt.findMany({
        where: {
          tenantId,
          studentId,
          status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.GRADED] },
        },
        include: { exam: true },
        orderBy: { submittedAt: 'desc' },
      });

      return attempts.map((a) => ({
        attemptId: a.id,
        examId: a.examId,
        examTitle: a.exam.title,
        studentId: a.studentId,
        totalScore: a.totalScore ? Number(a.totalScore) : null,
        isPassed: a.isPassed,
        status: a.status,
        submittedAt: a.submittedAt,
      }));
    });
  }

  /**
   * Checks whether an online exam is currently published and open for taking.
   */
  async isExamActive(tenantId: string, examId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const exam = await tx.onlineExam.findFirst({
        where: {
          tenantId,
          id: examId,
          status: OnlineExamStatus.PUBLISHED,
          startTime: { lte: now },
          endTime: { gte: now },
          deletedAt: null,
        },
      });

      return !!exam;
    });
  }
}
