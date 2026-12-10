import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AttemptStatus, type Prisma, QuestionType } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ExamScoringSummary } from '../online-exams.types.js';

@Injectable()
export class ScoringService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Scores an attempt server-side.
   * Handles MCQ, True/False, Multi-Select with negative marking deductions.
   * Leaves Short Answer questions in manual grading queue.
   */
  async scoreAttempt(
    tx: TenantTx,
    tenantId: string,
    attemptId: string,
  ): Promise<ExamScoringSummary> {
    const attempt = await tx.onlineExamAttempt.findFirst({
      where: { tenantId, id: attemptId },
      include: {
        exam: {
          include: {
            examQuestions: {
              include: { question: true },
            },
            rules: true,
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Online exam attempt not found');
    }

    // 1. Collect all questions relevant to this exam
    // Fetch fixed questions
    const questionPointsMap = new Map<string, number>();
    const questionTypeMap = new Map<string, QuestionType>();

    for (const eq of attempt.exam.examQuestions) {
      questionPointsMap.set(eq.questionId, Number(eq.points));
      questionTypeMap.set(eq.questionId, eq.question.type);
    }

    // If an answer was autosaved for a question not in fixed questions (e.g. from dynamic rules), fetch its points
    const submittedQuestionIds = attempt.answers.map((a) => a.questionId);
    const missingQuestionIds = submittedQuestionIds.filter((qid) => !questionPointsMap.has(qid));

    if (missingQuestionIds.length > 0) {
      const extraQuestions = await tx.questionBankItem.findMany({
        where: { tenantId, id: { in: missingQuestionIds } },
      });
      // Find matching rule points or fallback to defaultPoints
      const defaultRulePoints =
        attempt.exam.rules.length > 0 ? Number(attempt.exam.rules[0]!.pointsPerQuestion) : 1.0;
      for (const eq of extraQuestions) {
        questionPointsMap.set(eq.id, defaultRulePoints);
        questionTypeMap.set(eq.id, eq.type);
      }
    }

    const allQuestionIds = Array.from(questionPointsMap.keys());

    // 2. Fetch answer keys from restricted question_answer_keys table
    const answerKeys = await tx.questionAnswerKey.findMany({
      where: {
        tenantId,
        questionId: { in: allQuestionIds },
      },
    });

    const answerKeyMap = new Map<string, { correctOptionIds: string[] }>();
    for (const ak of answerKeys) {
      answerKeyMap.set(ak.questionId, {
        correctOptionIds: ak.correctOptionIds || [],
      });
    }

    // 3. Score each question
    const answerMap = new Map<string, (typeof attempt.answers)[number]>();
    for (const ans of attempt.answers) {
      answerMap.set(ans.questionId, ans);
    }

    const negativeMarkingRate = Number(attempt.exam.negativeMarkingRate || 0);
    let totalScore = 0;
    let maxPossibleScore = 0;
    let autoGradedCount = 0;
    let pendingManualGradingCount = 0;
    const scoringDetails: ExamScoringSummary['details'] = [];

    for (const questionId of allQuestionIds) {
      const points = questionPointsMap.get(questionId) || 1.0;
      const type = questionTypeMap.get(questionId) || QuestionType.MCQ;
      const key = answerKeyMap.get(questionId);
      const studentAnswer = answerMap.get(questionId);

      maxPossibleScore += points;

      if (type === QuestionType.SHORT_ANSWER) {
        pendingManualGradingCount++;
        // If already graded manually, respect existing score
        if (studentAnswer && studentAnswer.score !== null && studentAnswer.score !== undefined) {
          const earned = Number(studentAnswer.score);
          totalScore += earned;
          scoringDetails.push({
            questionId,
            pointsPossible: points,
            pointsEarned: earned,
            isCorrect: earned === points,
            isPendingManualGrading: false,
          });
        } else {
          // Record as pending manual grading
          if (studentAnswer) {
            await tx.onlineExamAnswer.update({
              where: { tenantId_id: { tenantId, id: studentAnswer.id } },
              data: { isAutoGraded: false, score: null },
            });
          }
          scoringDetails.push({
            questionId,
            pointsPossible: points,
            pointsEarned: 0,
            isCorrect: null,
            isPendingManualGrading: true,
          });
        }
        continue;
      }

      // Objective questions (MCQ, MULTI_SELECT, TRUE_FALSE)
      autoGradedCount++;
      const correctOptionIds = key ? key.correctOptionIds : [];
      const selectedOptionIds = studentAnswer ? studentAnswer.selectedOptionIds : [];

      let pointsEarned = 0;
      let isCorrect: boolean | null = null;

      if (!selectedOptionIds || selectedOptionIds.length === 0) {
        // Unanswered: 0 points, no negative deduction
        pointsEarned = 0;
        isCorrect = false;
      } else if (type === QuestionType.MULTI_SELECT) {
        // All correct options must match exactly
        const sortedSelected = [...selectedOptionIds].sort();
        const sortedCorrect = [...correctOptionIds].sort();
        const isMatch =
          sortedSelected.length === sortedCorrect.length &&
          sortedSelected.every((val, idx) => val === sortedCorrect[idx]);

        if (isMatch) {
          pointsEarned = points;
          isCorrect = true;
        } else {
          pointsEarned = -Math.round(points * negativeMarkingRate * 100) / 100;
          isCorrect = false;
        }
      } else {
        // MCQ or TRUE_FALSE: single option selection
        if (selectedOptionIds.length === 1 && correctOptionIds.includes(selectedOptionIds[0]!)) {
          pointsEarned = points;
          isCorrect = true;
        } else {
          pointsEarned = -Math.round(points * negativeMarkingRate * 100) / 100;
          isCorrect = false;
        }
      }

      totalScore += pointsEarned;

      // Update answer score in database
      if (studentAnswer) {
        await tx.onlineExamAnswer.update({
          where: { tenantId_id: { tenantId, id: studentAnswer.id } },
          data: {
            score: pointsEarned,
            isAutoGraded: true,
          },
        });
      } else {
        // Create an empty answer record for unattempted question
        await tx.onlineExamAnswer.create({
          data: {
            tenantId,
            attemptId,
            questionId,
            selectedOptionIds: [],
            score: 0,
            isAutoGraded: true,
          },
        });
      }

      scoringDetails.push({
        questionId,
        pointsPossible: points,
        pointsEarned,
        isCorrect,
        isPendingManualGrading: false,
      });
    }

    // Floor total score at 0 if negative
    const finalScore = Math.max(0, Math.round(totalScore * 100) / 100);
    const passMarks = Number(attempt.exam.passMarks || 40.0);
    const isPassed = finalScore >= passMarks;

    // 4. Update attempt state
    const isAllGraded = pendingManualGradingCount === 0;
    await tx.onlineExamAttempt.update({
      where: { tenantId_id: { tenantId, id: attemptId } },
      data: {
        totalScore: finalScore,
        isPassed,
        status: isAllGraded ? AttemptStatus.GRADED : AttemptStatus.SUBMITTED,
      },
    });

    return {
      attemptId,
      studentId: attempt.studentId,
      totalScore: finalScore,
      maxScore: maxPossibleScore,
      isPassed,
      autoGradedCount,
      pendingManualGradingCount,
      details: scoringDetails,
    };
  }

  /**
   * Allows teachers with onlineexam.grade permission to manually grade a short answer question.
   */
  async gradeShortAnswer(
    tenantId: string,
    attemptId: string,
    questionId: string,
    score: number,
    feedback: string | undefined,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId },
        include: { exam: true },
      });

      if (!attempt) {
        throw new NotFoundException('Online exam attempt not found');
      }

      const answer = await tx.onlineExamAnswer.findFirst({
        where: { tenantId, attemptId, questionId },
      });

      if (!answer) {
        throw new NotFoundException('Answer for this question not found on the attempt');
      }

      // Verify question is SHORT_ANSWER
      const question = await tx.questionBankItem.findFirst({
        where: { tenantId, id: questionId },
      });

      if (!question || question.type !== QuestionType.SHORT_ANSWER) {
        throw new BadRequestException('Only short answer questions can be manually graded');
      }

      // Find max points for this question
      const examQuestion = await tx.onlineExamQuestion.findFirst({
        where: { tenantId, examId: attempt.examId, questionId },
      });
      const maxPoints = examQuestion ? Number(examQuestion.points) : Number(question.defaultPoints);

      if (score < 0 || score > maxPoints) {
        throw new BadRequestException(
          `Score must be between 0 and maximum possible points (${maxPoints})`,
        );
      }

      // Update answer score
      await tx.onlineExamAnswer.update({
        where: { tenantId_id: { tenantId, id: answer.id } },
        data: {
          score,
          feedback: feedback?.trim() ?? null,
          gradedById: principal.userId,
          gradedAt: new Date(),
        },
      });

      // Check if all answers for this attempt are now graded
      const allAnswers = await tx.onlineExamAnswer.findMany({
        where: { tenantId, attemptId },
      });

      const hasUngraded = allAnswers.some((a) => a.score === null || a.score === undefined);

      if (!hasUngraded) {
        const total = allAnswers.reduce((sum, a) => sum + Number(a.score || 0), 0);
        const passMarks = Number(attempt.exam.passMarks || 40.0);
        await tx.onlineExamAttempt.update({
          where: { tenantId_id: { tenantId, id: attemptId } },
          data: {
            totalScore: Math.max(0, Math.round(total * 100) / 100),
            isPassed: total >= passMarks,
            status: AttemptStatus.GRADED,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_ANSWER_GRADED',
        entityType: 'OnlineExamAnswer',
        entityId: answer.id,
      });

      return {
        attemptId,
        questionId,
        score,
        isAttemptFullyGraded: !hasUngraded,
      };
    });
  }

  /**
   * Retrieves pending manual grading items for a specific exam or across tenant.
   */
  async getManualGradingQueue(tenantId: string, examId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.OnlineExamAnswerWhereInput = {
        tenantId,
        isAutoGraded: false,
        score: null,
      };

      if (examId) {
        where.attempt = { examId };
      }

      const rows = await tx.onlineExamAnswer.findMany({
        where,
        take: 100,
        include: {
          attempt: {
            select: {
              id: true,
              examId: true,
              studentId: true,
              submittedAt: true,
              exam: {
                select: {
                  id: true,
                  title: true,
                },
              },
              student: {
                select: {
                  id: true,
                  nameEn: true,
                  nameBn: true,
                  studentCode: true,
                },
              },
            },
          },
          question: {
            select: {
              id: true,
              questionText: true,
              defaultPoints: true,
            },
          },
        },
        orderBy: { autosavedAt: 'asc' },
      });

      return rows;
    });
  }
}
