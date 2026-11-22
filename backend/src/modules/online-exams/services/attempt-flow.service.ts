import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID, randomInt } from 'node:crypto';
import {
  AttemptStatus,
  ExamConcurrencySetting,
  OnlineExamStatus,
  ShowResultsPolicy,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { ExamSetupService } from './exam-setup.service.js';
import { ScoringService } from './scoring.service.js';
import type {
  StartAttemptDto,
  AutosaveAnswersDto,
  SubmitAttemptDto,
} from '../dto/attempt.dto.js';
import type { AttemptSessionResult } from '../online-exams.types.js';

@Injectable()
export class AttemptFlowService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject(ExamSetupService)
    private readonly examSetupService: ExamSetupService,
    @Inject(ScoringService)
    private readonly scoringService: ScoringService,
  ) {}

  /**
   * Starts a new online exam attempt for a student.
   * Strictly enforces:
   * 1. Student enrollment eligibility.
   * 2. Authoritative server-side timer (client timer is completely ignored).
   * 3. Single active session concurrency per setting (BLOCK_NEW vs INVALIDATE_EXISTING).
   * 4. Zero answer key leakage in the returned question set.
   */
  async startAttempt(
    tenantId: string,
    examId: string,
    dto: StartAttemptDto,
    principal: AuthenticatedPrincipal,
    clientIp?: string,
    userAgent?: string,
  ): Promise<AttemptSessionResult> {
    // 1. Resolve student identity
    const student = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
    if (!student) {
      throw new ForbiddenException('Only enrolled students can take online exams');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 2. Fetch exam definition
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      if (exam.status !== OnlineExamStatus.PUBLISHED) {
        throw new BadRequestException('Exam is not currently published for taking');
      }

      const now = new Date();
      if (now < exam.startTime) {
        throw new BadRequestException('Exam window has not opened yet');
      }
      if (now > exam.endTime) {
        throw new BadRequestException('Exam window has already closed');
      }

      // Check level / section restriction if defined on exam
      if (exam.levelId && student.currentLevelId && exam.levelId !== student.currentLevelId) {
        throw new ForbiddenException('You are not enrolled in the academic level for this exam');
      }
      if (exam.sectionId && student.currentSectionId && exam.sectionId !== student.currentSectionId) {
        throw new ForbiddenException('You are not enrolled in the section for this exam');
      }

      // 3. Check existing attempts count and concurrency
      const existingAttempts = await tx.onlineExamAttempt.findMany({
        where: { tenantId, examId, studentId: student.id },
        orderBy: { attemptNumber: 'desc' },
      });

      // Check active in-progress attempts
      const activeAttempt = existingAttempts.find(
        (a) => a.status === AttemptStatus.IN_PROGRESS && new Date() <= a.expiresAt,
      );

      if (activeAttempt) {
        if (exam.concurrencySetting === ExamConcurrencySetting.BLOCK_NEW) {
          throw new ConflictException(
            'An active exam attempt is already in progress on another session/device',
          );
        } else if (exam.concurrencySetting === ExamConcurrencySetting.INVALIDATE_EXISTING) {
          // Generate new token to invalidate the existing session on other devices
          const newSessionToken = randomUUID();
          await tx.onlineExamAttempt.update({
            where: { tenantId_id: { tenantId, id: activeAttempt.id } },
            data: {
              activeSessionToken: newSessionToken,
              clientIp: clientIp ?? activeAttempt.clientIp,
              userAgent: userAgent ?? activeAttempt.userAgent,
            },
          });

          // Resolve questions deterministically using the stored randomSeed
          const questions = await this.examSetupService.resolveQuestionsForAttempt(
            tx,
            tenantId,
            examId,
            activeAttempt.randomSeed,
          );

          const existingAnswers = await tx.onlineExamAnswer.findMany({
            where: { tenantId, attemptId: activeAttempt.id },
          });

          const durationSecondsRemaining = Math.max(
            0,
            Math.floor((activeAttempt.expiresAt.getTime() - now.getTime()) / 1000),
          );

          return {
            attemptId: activeAttempt.id,
            examId,
            studentId: student.id,
            attemptNumber: activeAttempt.attemptNumber,
            startedAt: activeAttempt.startedAt,
            expiresAt: activeAttempt.expiresAt,
            durationSecondsRemaining,
            activeSessionToken: newSessionToken,
            questions,
            autosavedAnswers: existingAnswers.map((a) => ({
              questionId: a.questionId,
              selectedOptionIds: a.selectedOptionIds,
              textAnswer: a.textAnswer,
            })),
          };
        }
      }

      // Check maximum attempts allowed
      if (existingAttempts.length >= exam.attemptsAllowed) {
        throw new BadRequestException('Maximum number of attempts reached for this exam');
      }

      // 4. Authoritative server-side expiration calculation
      const durationMs = exam.durationMinutes * 60 * 1000;
      const calculatedExpiry = new Date(now.getTime() + durationMs);
      const authoritativeExpiresAt = calculatedExpiry < exam.endTime ? calculatedExpiry : exam.endTime;

      // 5. Generate deterministic cryptographically secure attempt random seed and session token
      const randomSeed = BigInt(randomInt(1, 0x7fffffff));
      const sessionToken = randomUUID();
      const nextAttemptNumber = existingAttempts.length + 1;

      // 6. Create attempt record
      const attempt = await tx.onlineExamAttempt.create({
        data: {
          tenantId,
          examId,
          studentId: student.id,
          attemptNumber: nextAttemptNumber,
          randomSeed,
          startedAt: now,
          expiresAt: authoritativeExpiresAt,
          status: AttemptStatus.IN_PROGRESS,
          activeSessionToken: sessionToken,
          clientIp: clientIp ?? null,
          userAgent: userAgent ?? null,
        },
      });

      // 7. Resolve questions shuffled deterministically per seed
      const questions = await this.examSetupService.resolveQuestionsForAttempt(
        tx,
        tenantId,
        examId,
        randomSeed,
      );

      // 8. Record audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_ATTEMPT_STARTED',
        entityType: 'OnlineExamAttempt',
        entityId: attempt.id,
      });

      const durationSecondsRemaining = Math.max(
        0,
        Math.floor((authoritativeExpiresAt.getTime() - now.getTime()) / 1000),
      );

      return {
        attemptId: attempt.id,
        examId,
        studentId: student.id,
        attemptNumber: nextAttemptNumber,
        startedAt: now,
        expiresAt: authoritativeExpiresAt,
        durationSecondsRemaining,
        activeSessionToken: sessionToken,
        questions,
        autosavedAnswers: [],
      };
    });
  }

  /**
   * Resumes an in-progress attempt after network disconnect.
   */
  async resumeAttempt(
    tenantId: string,
    attemptId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<AttemptSessionResult> {
    const student = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
    if (!student) {
      throw new ForbiddenException('Only enrolled students can access online exams');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId, studentId: student.id },
      });

      if (!attempt) {
        throw new NotFoundException('Online exam attempt not found');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new BadRequestException('Exam attempt is not in progress');
      }

      const now = new Date();
      if (now > attempt.expiresAt) {
        // Auto-submit expired attempt
        await this.scoringService.scoreAttempt(tx, tenantId, attempt.id);
        throw new BadRequestException('Exam time limit has expired and has been submitted');
      }

      const questions = await this.examSetupService.resolveQuestionsForAttempt(
        tx,
        tenantId,
        attempt.examId,
        attempt.randomSeed,
      );

      const answers = await tx.onlineExamAnswer.findMany({
        where: { tenantId, attemptId },
      });

      const durationSecondsRemaining = Math.max(
        0,
        Math.floor((attempt.expiresAt.getTime() - now.getTime()) / 1000),
      );

      return {
        attemptId: attempt.id,
        examId: attempt.examId,
        studentId: student.id,
        attemptNumber: attempt.attemptNumber,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        durationSecondsRemaining,
        activeSessionToken: attempt.activeSessionToken,
        questions,
        autosavedAnswers: answers.map((a) => ({
          questionId: a.questionId,
          selectedOptionIds: a.selectedOptionIds,
          textAnswer: a.textAnswer,
        })),
      };
    });
  }

  /**
   * Autosaves batches of student answers with server-side validation.
   */
  async autosaveAnswers(
    tenantId: string,
    attemptId: string,
    dto: AutosaveAnswersDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
    if (!student) {
      throw new ForbiddenException('Only enrolled students can access online exams');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId, studentId: student.id },
      });

      if (!attempt) {
        throw new NotFoundException('Online exam attempt not found');
      }

      // Check session token concurrency
      if (attempt.activeSessionToken !== dto.sessionToken) {
        throw new ForbiddenException('Session token invalidated by another login');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new BadRequestException('Cannot save answers on an attempt that is not in progress');
      }

      // Check server-side timer (authoritative)
      const now = new Date();
      if (now > attempt.expiresAt) {
        throw new BadRequestException('Exam duration has expired. Autosave rejected.');
      }

      // Upsert answers
      for (const item of dto.answers) {
        await tx.onlineExamAnswer.upsert({
          where: {
            tenantId_attemptId_questionId: {
              tenantId,
              attemptId,
              questionId: item.questionId,
            },
          },
          update: {
            selectedOptionIds: item.selectedOptionIds,
            textAnswer: item.textAnswer?.trim() ?? null,
            autosavedAt: now,
          },
          create: {
            tenantId,
            attemptId,
            questionId: item.questionId,
            selectedOptionIds: item.selectedOptionIds,
            textAnswer: item.textAnswer?.trim() ?? null,
            autosavedAt: now,
          },
        });
      }

      await tx.onlineExamAttempt.update({
        where: { tenantId_id: { tenantId, id: attemptId } },
        data: { updatedAt: now },
      });

      return {
        success: true,
        savedCount: dto.answers.length,
        expiresAt: attempt.expiresAt,
        serverTime: now,
      };
    });
  }

  /**
   * Submits an exam attempt and triggers server-side scoring.
   * Late submissions are rejected by the server if not auto-submitted at expiry.
   */
  async submitAttempt(
    tenantId: string,
    attemptId: string,
    dto: SubmitAttemptDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
    if (!student) {
      throw new ForbiddenException('Only enrolled students can submit online exams');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId, studentId: student.id },
        include: { exam: true },
      });

      if (!attempt) {
        throw new NotFoundException('Online exam attempt not found');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new BadRequestException('Attempt has already been submitted');
      }

      // Verify active session token
      if (attempt.activeSessionToken !== dto.sessionToken) {
        throw new ForbiddenException('Session token invalid or expired');
      }

      const now = new Date();

      // 5. Authoritative timer check:
      // Manual submissions (isAutoSubmitted !== true) must arrive before or at expiresAt.
      // Auto-submissions from the client have at most a 10-second network transit grace period.
      const GRACE_PERIOD_MS = 10000;
      const isPastHardDeadline = now.getTime() > attempt.expiresAt.getTime() + GRACE_PERIOD_MS;
      const isPastManualDeadline = !dto.isAutoSubmitted && now.getTime() > attempt.expiresAt.getTime();

      if (isPastHardDeadline || isPastManualDeadline) {
        throw new BadRequestException('Exam time limit has expired. Late submissions are rejected.');
      }

      // Save final answers if supplied in the submission payload
      if (dto.finalAnswers && dto.finalAnswers.length > 0) {
        for (const item of dto.finalAnswers) {
          await tx.onlineExamAnswer.upsert({
            where: {
              tenantId_attemptId_questionId: {
                tenantId,
                attemptId,
                questionId: item.questionId,
              },
            },
            update: {
              selectedOptionIds: item.selectedOptionIds,
              textAnswer: item.textAnswer?.trim() ?? null,
              autosavedAt: now,
            },
            create: {
              tenantId,
              attemptId,
              questionId: item.questionId,
              selectedOptionIds: item.selectedOptionIds,
              textAnswer: item.textAnswer?.trim() ?? null,
              autosavedAt: now,
            },
          });
        }
      }

      // Update attempt status
      await tx.onlineExamAttempt.update({
        where: { tenantId_id: { tenantId, id: attemptId } },
        data: {
          status: AttemptStatus.SUBMITTED,
          submittedAt: now,
          isAutoSubmitted: dto.isAutoSubmitted,
        },
      });

      // Score the attempt server-side
      const scoreSummary = await this.scoringService.scoreAttempt(tx, tenantId, attemptId);

      // Record audit event
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_ATTEMPT_SUBMITTED',
        entityType: 'OnlineExamAttempt',
        entityId: attempt.id,
      });

      // Format response according to showResultsPolicy
      const policy = attempt.exam.showResultsPolicy;
      const examEnded = now >= attempt.exam.endTime;

      const shouldShowScore =
        policy === ShowResultsPolicy.IMMEDIATELY ||
        (policy === ShowResultsPolicy.AFTER_EXAM_END && examEnded);

      return {
        attemptId: attempt.id,
        examId: attempt.examId,
        submittedAt: now,
        isAutoSubmitted: dto.isAutoSubmitted,
        status: scoreSummary.pendingManualGradingCount > 0 ? AttemptStatus.SUBMITTED : AttemptStatus.GRADED,
        resultsAvailable: shouldShowScore,
        score: shouldShowScore ? scoreSummary.totalScore : null,
        maxScore: shouldShowScore ? scoreSummary.maxScore : null,
        isPassed: shouldShowScore ? scoreSummary.isPassed : null,
        message: shouldShowScore
          ? 'Exam submitted successfully and scored'
          : policy === ShowResultsPolicy.AFTER_EXAM_END
            ? 'Results will be visible after the exam period ends'
            : 'Results will be released manually by instructor',
      };
    });
  }

  /**
   * Retrieves attempt result for student or teacher.
   * STRICT IDOR: Student can only view their own attempt.
   * STRICT SECRECY: Answer keys never exposed to student before exam ends or policy permits.
   */
  async getAttemptResult(
    tenantId: string,
    attemptId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId },
        include: {
          exam: true,
          answers: {
            include: {
              question: {
                select: {
                  id: true,
                  questionText: true,
                  type: true,
                  defaultPoints: true,
                },
              },
            },
          },
        },
      });

      if (!attempt) {
        throw new NotFoundException('Exam attempt not found');
      }

      // Check IDOR if caller is a student
      if (principal.role === 'STUDENT') {
        const student = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
        if (!student || student.id !== attempt.studentId) {
          throw new ForbiddenException('You cannot access another student’s exam attempt');
        }

        const now = new Date();
        const policy = attempt.exam.showResultsPolicy;
        const examEnded = now >= attempt.exam.endTime;
        const canViewScores =
          policy === ShowResultsPolicy.IMMEDIATELY ||
          (policy === ShowResultsPolicy.AFTER_EXAM_END && examEnded);

        if (!canViewScores) {
          return {
            attemptId: attempt.id,
            status: attempt.status,
            submittedAt: attempt.submittedAt,
            resultsAvailable: false,
            message: 'Results are pending release by instructor or exam conclusion',
          };
        }

        return {
          attemptId: attempt.id,
          status: attempt.status,
          submittedAt: attempt.submittedAt,
          resultsAvailable: true,
          totalScore: attempt.totalScore,
          isPassed: attempt.isPassed,
          answers: attempt.answers.map((a) => ({
            questionId: a.questionId,
            selectedOptionIds: a.selectedOptionIds,
            textAnswer: a.textAnswer,
            score: a.score,
            feedback: a.feedback,
          })),
        };
      }

      // Check Guardian linkage
      if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) {
          throw new ForbiddenException('Guardian profile not found');
        }

        const isLinked = await tx.studentGuardian.findFirst({
          where: { tenantId, guardianId: guardian.id, studentId: attempt.studentId },
        });
        if (!isLinked) {
          throw new ForbiddenException('You can only view exam results for your linked children');
        }

        const now = new Date();
        const policy = attempt.exam.showResultsPolicy;
        const examEnded = now >= attempt.exam.endTime;
        const canViewScores =
          policy === ShowResultsPolicy.IMMEDIATELY ||
          (policy === ShowResultsPolicy.AFTER_EXAM_END && examEnded);

        if (!canViewScores) {
          return {
            attemptId: attempt.id,
            status: attempt.status,
            submittedAt: attempt.submittedAt,
            resultsAvailable: false,
            message: 'Results are pending release by instructor or exam conclusion',
          };
        }

        return {
          attemptId: attempt.id,
          status: attempt.status,
          submittedAt: attempt.submittedAt,
          resultsAvailable: true,
          totalScore: attempt.totalScore,
          isPassed: attempt.isPassed,
          answers: attempt.answers.map((a) => ({
            questionId: a.questionId,
            selectedOptionIds: a.selectedOptionIds,
            textAnswer: a.textAnswer,
            score: a.score,
            feedback: a.feedback,
          })),
        };
      }

      // Teacher / Admin response: requires grading or managing permissions
      const hasStaffPermission =
        principal.role === 'ADMIN' ||
        principal.role === 'SUPER_ADMIN' ||
        Boolean(principal.permissions?.includes('onlineexam.manage')) ||
        Boolean(principal.permissions?.includes('onlineexam.grade'));

      if (!hasStaffPermission) {
        throw new ForbiddenException('Access denied: You do not have permission to view full exam attempt details');
      }

      return {
        attemptId: attempt.id,
        examId: attempt.examId,
        studentId: attempt.studentId,
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: attempt.submittedAt,
        isAutoSubmitted: attempt.isAutoSubmitted,
        totalScore: attempt.totalScore,
        isPassed: attempt.isPassed,
        clientIp: attempt.clientIp,
        userAgent: attempt.userAgent,
        answers: attempt.answers,
      };
    });
  }
}
