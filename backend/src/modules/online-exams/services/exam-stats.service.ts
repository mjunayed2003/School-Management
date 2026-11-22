import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OnlineExamStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';

@Injectable()
export class ExamStatsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Computes item difficulty index and question statistics after exam is closed.
   * Formula: p = (Correct Attempts) / (Total Attempts)
   * High p (~0.8 - 1.0) indicates an easy question.
   * Low p (~0.0 - 0.3) indicates a difficult question.
   */
  async computeExamQuestionStats(tenantId: string, examId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId },
        include: {
          examQuestions: true,
          attempts: {
            where: { status: { in: ['SUBMITTED', 'GRADED'] } },
            include: { answers: true },
          },
        },
      });

      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      // Collect all question IDs present in exam
      const questionIds = new Set<string>();
      for (const eq of exam.examQuestions) {
        questionIds.add(eq.questionId);
      }
      for (const att of exam.attempts) {
        for (const ans of att.answers) {
          questionIds.add(ans.questionId);
        }
      }

      const statsResults = [];

      for (const qid of questionIds) {
        let totalAttempts = 0;
        let correctAttempts = 0;

        for (const att of exam.attempts) {
          const ans = att.answers.find((a: any) => a.questionId === qid);
          if (ans) {
            totalAttempts++;
            if (ans.score && Number(ans.score) > 0) {
              correctAttempts++;
            }
          }
        }

        const difficultyIndex = totalAttempts > 0
          ? Math.round((correctAttempts / totalAttempts) * 1000) / 1000
          : 0.0;

        const statRecord = await tx.onlineExamQuestionStat.upsert({
          where: {
            tenantId_examId_questionId: {
              tenantId,
              examId,
              questionId: qid,
            },
          },
          update: {
            totalAttempts,
            correctAttempts,
            difficultyIndex,
          },
          create: {
            tenantId,
            examId,
            questionId: qid,
            totalAttempts,
            correctAttempts,
            difficultyIndex,
          },
        });

        statsResults.push(statRecord);
      }

      return statsResults;
    });
  }

  /**
   * Returns calculated question statistics for an exam.
   */
  async getExamStats(tenantId: string, examId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.onlineExamQuestionStat.findMany({
        where: { tenantId, examId },
        include: {
          question: {
            select: {
              id: true,
              questionText: true,
              type: true,
              difficulty: true,
            },
          },
        },
        orderBy: { difficultyIndex: 'asc' },
      });
    });
  }
}
