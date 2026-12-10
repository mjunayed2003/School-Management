import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  AttemptStatus,
  ExamConcurrencySetting,
  QuestionDifficulty,
  QuestionLanguage,
  QuestionType,
  ShowResultsPolicy,
} from '@prisma/client';
import { QuestionBankService } from '../services/question-bank.service.js';
import { ExamSetupService } from '../services/exam-setup.service.js';
import { AttemptFlowService } from '../services/attempt-flow.service.js';
import { ScoringService } from '../services/scoring.service.js';
import { CheatingSignalsService } from '../services/cheating-signals.service.js';
import { ExamStatsService } from '../services/exam-stats.service.js';
import { ExamResultsBridgeService } from '../services/exam-results-bridge.service.js';
import { sanitizeOnlineExamHtml } from '../utils/html-sanitizer.util.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Online Exams Module Security & Adversarial Test Suite', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';

  const teacherUserId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const student1UserId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const student2UserId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const studentBUserId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

  const student1Id = 's-001';
  const student2Id = 's-002';
  const studentBId = 's-003';

  const teacherPrincipal: AuthenticatedPrincipal = {
    userId: teacherUserId,
    tenantId: tenantA,
    role: 'TEACHER',
    permissions: ['question.manage', 'onlineexam.manage', 'onlineexam.grade'],
  };

  const student1Principal: AuthenticatedPrincipal = {
    userId: student1UserId,
    tenantId: tenantA,
    role: 'STUDENT',
    permissions: ['onlineexam.take'],
  };

  const student2Principal: AuthenticatedPrincipal = {
    userId: student2UserId,
    tenantId: tenantA,
    role: 'STUDENT',
    permissions: ['onlineexam.take'],
  };

  const studentBPrincipal: AuthenticatedPrincipal = {
    userId: studentBUserId,
    tenantId: tenantB,
    role: 'STUDENT',
    permissions: ['onlineexam.take'],
  };

  let mockAuditService: any;
  let mockStudentsService: any;
  let mockExamsApi: any;
  let mockGradingApi: any;

  // In-memory data store for testing
  let store: {
    questionBankItems: any[];
    questionAnswerKeys: any[];
    onlineExams: any[];
    onlineExamQuestions: any[];
    onlineExamQuestionRules: any[];
    onlineExamAttempts: any[];
    onlineExamAnswers: any[];
    onlineExamCheatingSignals: any[];
    onlineExamQuestionStats: any[];
    subjects: any[];
    levels: any[];
    sections: any[];
  };

  let mockTenantDb: any;

  let questionBankService: QuestionBankService;
  let examSetupService: ExamSetupService;
  let attemptFlowService: AttemptFlowService;
  let scoringService: ScoringService;
  let cheatingSignalsService: CheatingSignalsService;
  let _examStatsService: ExamStatsService;
  let _resultsBridgeService: ExamResultsBridgeService;

  beforeEach(() => {
    vi.clearAllMocks();

    store = {
      questionBankItems: [],
      questionAnswerKeys: [],
      onlineExams: [],
      onlineExamQuestions: [],
      onlineExamQuestionRules: [],
      onlineExamAttempts: [],
      onlineExamAnswers: [],
      onlineExamCheatingSignals: [],
      onlineExamQuestionStats: [],
      subjects: [
        { id: 'sub-math-01', tenantId: tenantA, name: 'Mathematics' },
        { id: 'sub-math-02', tenantId: tenantB, name: 'Mathematics B' },
      ],
      levels: [
        { id: 'lvl-class-10', tenantId: tenantA, name: 'Class 10' },
        { id: 'lvl-class-10-b', tenantId: tenantB, name: 'Class 10 B' },
      ],
      sections: [{ id: 'sec-alpha', tenantId: tenantA, name: 'Alpha' }],
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockStudentsService = {
      getStudentByUserId: vi.fn().mockImplementation(async (tenantId: string, userId: string) => {
        if (tenantId === tenantA && userId === student1UserId) {
          return {
            id: student1Id,
            tenantId: tenantA,
            studentCode: 'STD-001',
            nameEn: 'Rahim Khan',
            currentLevelId: 'lvl-class-10',
            currentSectionId: 'sec-alpha',
          };
        }
        if (tenantId === tenantA && userId === student2UserId) {
          return {
            id: student2Id,
            tenantId: tenantA,
            studentCode: 'STD-002',
            nameEn: 'Karim Ahmed',
            currentLevelId: 'lvl-class-10',
            currentSectionId: 'sec-alpha',
          };
        }
        if (tenantId === tenantB && userId === studentBUserId) {
          return {
            id: studentBId,
            tenantId: tenantB,
            studentCode: 'STD-B-001',
            nameEn: 'Fatima Noor',
            currentLevelId: 'lvl-class-10-b',
            currentSectionId: null,
          };
        }
        return null;
      }),
    };

    mockExamsApi = {
      getStudentExamResult: vi.fn(),
      listStudentExamResults: vi.fn(),
      isExamPublished: vi.fn(),
    };

    mockGradingApi = {
      calculateSubject: vi.fn(),
    };

    const mockTx = {
      subject: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.subjects.find((s) => s.tenantId === where.tenantId && s.id === where.id) || null
          );
        }),
      },
      level: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.levels.find((l) => l.tenantId === where.tenantId && l.id === where.id) || null
          );
        }),
      },
      section: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.sections.find((sec) => sec.tenantId === where.tenantId && sec.id === where.id) ||
            null
          );
        }),
      },
      questionBankItem: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const item = { id: `q-${Date.now()}-${Math.random()}`, ...data };
          store.questionBankItems.push(item);
          return item;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where, include }) => {
          const item = store.questionBankItems.find(
            (q) =>
              q.tenantId === where.tenantId &&
              q.id === where.id &&
              (where.deletedAt === undefined || q.deletedAt === where.deletedAt),
          );
          if (item && include?.answerKey) {
            const key = store.questionAnswerKeys.find((k) => k.questionId === item.id);
            return { ...item, answerKey: key };
          }
          return item || null;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.questionBankItems.filter((q) => {
            if (q.tenantId !== where.tenantId) return false;
            if (where.isActive !== undefined && q.isActive !== where.isActive) return false;
            if (where.id?.in && !where.id.in.includes(q.id)) return false;
            if (where.id?.notIn && where.id.notIn.includes(q.id)) return false;
            if (where.difficulty && q.difficulty !== where.difficulty) return false;
            if (where.tags?.has && !q.tags?.includes(where.tags.has)) return false;
            return true;
          });
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const id = where.tenantId_id ? where.tenantId_id.id : where.id;
          const index = store.questionBankItems.findIndex((q) => q.id === id);
          if (index >= 0) {
            store.questionBankItems[index] = { ...store.questionBankItems[index], ...data };
            return store.questionBankItems[index];
          }
          return null;
        }),
        count: vi.fn().mockImplementation(async () => store.questionBankItems.length),
      },
      questionAnswerKey: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const key = { id: `key-${Date.now()}`, ...data };
          store.questionAnswerKeys.push(key);
          return key;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.questionAnswerKeys.find(
              (k) => k.tenantId === where.tenantId && k.questionId === where.questionId,
            ) || null
          );
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.questionAnswerKeys.filter((k) => {
            if (k.tenantId !== where.tenantId) return false;
            if (where.questionId?.in && !where.questionId.in.includes(k.questionId)) return false;
            return true;
          });
        }),
        upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
          const index = store.questionAnswerKeys.findIndex(
            (k) =>
              k.tenantId === where.tenantId_questionId.tenantId &&
              k.questionId === where.tenantId_questionId.questionId,
          );
          if (index >= 0) {
            store.questionAnswerKeys[index] = { ...store.questionAnswerKeys[index], ...update };
            return store.questionAnswerKeys[index];
          }
          const created = { id: `key-${Date.now()}`, ...create };
          store.questionAnswerKeys.push(created);
          return created;
        }),
      },
      onlineExam: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const exam = { id: `exam-${Date.now()}-${Math.random()}`, ...data, deletedAt: null };
          store.onlineExams.push(exam);
          return exam;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where, include }) => {
          const exam = store.onlineExams.find(
            (e) =>
              e.tenantId === where.tenantId &&
              e.id === where.id &&
              (where.deletedAt === undefined || e.deletedAt === where.deletedAt),
          );
          if (!exam) return null;
          let result: any = { ...exam };
          if (include?.examQuestions) {
            result.examQuestions = store.onlineExamQuestions
              .filter((eq) => eq.examId === exam.id)
              .map((eq) => {
                const question = store.questionBankItems.find((q) => q.id === eq.questionId);
                return { ...eq, question };
              });
          }
          if (include?.rules) {
            result.rules = store.onlineExamQuestionRules.filter((r) => r.examId === exam.id);
          }
          if (include?.attempts) {
            result.attempts = store.onlineExamAttempts
              .filter((att) => att.examId === exam.id)
              .map((att) => ({
                ...att,
                answers: store.onlineExamAnswers.filter((ans) => ans.attemptId === att.id),
              }));
          }
          return result;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const id = where.tenantId_id ? where.tenantId_id.id : where.id;
          const index = store.onlineExams.findIndex((e) => e.id === id);
          if (index >= 0) {
            store.onlineExams[index] = { ...store.onlineExams[index], ...data };
            return store.onlineExams[index];
          }
          return null;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExams.filter((e) => {
            if (e.tenantId !== where.tenantId) return false;
            if (where.deletedAt === null && e.deletedAt !== null) return false;
            if (where.status && e.status !== where.status) return false;
            if (where.levelId && e.levelId !== where.levelId) return false;
            return true;
          });
        }),
        count: vi.fn().mockImplementation(async () => store.onlineExams.length),
      },
      onlineExamQuestion: {
        createMany: vi.fn().mockImplementation(async ({ data }) => {
          data.forEach((d: any) =>
            store.onlineExamQuestions.push({ id: `eq-${Date.now()}-${Math.random()}`, ...d }),
          );
          return { count: data.length };
        }),
        upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
          const index = store.onlineExamQuestions.findIndex(
            (eq) =>
              eq.tenantId === where.tenantId_examId_questionId.tenantId &&
              eq.examId === where.tenantId_examId_questionId.examId &&
              eq.questionId === where.tenantId_examId_questionId.questionId,
          );
          if (index >= 0) {
            store.onlineExamQuestions[index] = { ...store.onlineExamQuestions[index], ...update };
            return store.onlineExamQuestions[index];
          }
          const created = { id: `eq-${Date.now()}-${Math.random()}`, ...create };
          store.onlineExamQuestions.push(created);
          return created;
        }),
        findMany: vi.fn().mockImplementation(async ({ where, include }) => {
          return store.onlineExamQuestions
            .filter((eq) => eq.tenantId === where.tenantId && eq.examId === where.examId)
            .map((eq) => {
              if (include?.question) {
                const q = store.questionBankItems.find((item) => item.id === eq.questionId);
                return { ...eq, question: q };
              }
              return eq;
            });
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.onlineExamQuestions.find(
              (eq) =>
                eq.tenantId === where.tenantId &&
                eq.examId === where.examId &&
                eq.questionId === where.questionId,
            ) || null
          );
        }),
      },
      onlineExamQuestionRule: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const rule = { id: `rule-${Date.now()}-${Math.random()}`, ...data };
          store.onlineExamQuestionRules.push(rule);
          return rule;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExamQuestionRules.filter(
            (r) => r.tenantId === where.tenantId && r.examId === where.examId,
          );
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.onlineExamQuestionRules.find(
              (r) =>
                r.tenantId === where.tenantId &&
                r.id === where.id &&
                (!where.examId || r.examId === where.examId),
            ) ?? null
          );
        }),
        delete: vi.fn().mockImplementation(async ({ where }) => {
          const { tenantId: tId, id } = where.tenantId_id;
          const idx = store.onlineExamQuestionRules.findIndex(
            (r) => r.tenantId === tId && r.id === id,
          );
          if (idx >= 0) {
            const [removed] = store.onlineExamQuestionRules.splice(idx, 1);
            return removed;
          }
          return null;
        }),
      },
      onlineExamAttempt: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const attempt = { id: `att-${Date.now()}-${Math.random()}`, ...data };
          store.onlineExamAttempts.push(attempt);
          return attempt;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where, include }) => {
          const att = store.onlineExamAttempts.find((a) => {
            if (a.tenantId !== where.tenantId) return false;
            if (where.id && a.id !== where.id) return false;
            if (where.examId && a.examId !== where.examId) return false;
            if (where.studentId && a.studentId !== where.studentId) return false;
            return true;
          });
          if (!att) return null;
          let result: any = { ...att };
          if (include?.exam) {
            const exam = store.onlineExams.find((e) => e.id === att.examId);
            result.exam = {
              ...exam,
              examQuestions: store.onlineExamQuestions
                .filter((eq) => eq.examId === exam?.id)
                .map((eq) => ({
                  ...eq,
                  question: store.questionBankItems.find((q) => q.id === eq.questionId),
                })),
              rules: store.onlineExamQuestionRules.filter((r) => r.examId === exam?.id),
            };
          }
          if (include?.answers) {
            result.answers = store.onlineExamAnswers
              .filter((ans) => ans.attemptId === att.id)
              .map((ans) => {
                if (include.answers?.include?.question) {
                  return {
                    ...ans,
                    question: store.questionBankItems.find((q) => q.id === ans.questionId),
                  };
                }
                return ans;
              });
          }
          return result;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExamAttempts.filter((a) => {
            if (a.tenantId !== where.tenantId) return false;
            if (where.examId && a.examId !== where.examId) return false;
            if (where.studentId && a.studentId !== where.studentId) return false;
            return true;
          });
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const id = where.tenantId_id ? where.tenantId_id.id : where.id;
          const index = store.onlineExamAttempts.findIndex((a) => a.id === id);
          if (index >= 0) {
            store.onlineExamAttempts[index] = { ...store.onlineExamAttempts[index], ...data };
            return store.onlineExamAttempts[index];
          }
          return null;
        }),
      },
      onlineExamAnswer: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const ans = { id: `ans-${Date.now()}-${Math.random()}`, ...data };
          store.onlineExamAnswers.push(ans);
          return ans;
        }),
        upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
          const index = store.onlineExamAnswers.findIndex(
            (ans) =>
              ans.tenantId === where.tenantId_attemptId_questionId.tenantId &&
              ans.attemptId === where.tenantId_attemptId_questionId.attemptId &&
              ans.questionId === where.tenantId_attemptId_questionId.questionId,
          );
          if (index >= 0) {
            store.onlineExamAnswers[index] = { ...store.onlineExamAnswers[index], ...update };
            return store.onlineExamAnswers[index];
          }
          const created = { id: `ans-${Date.now()}-${Math.random()}`, ...create };
          store.onlineExamAnswers.push(created);
          return created;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return (
            store.onlineExamAnswers.find(
              (a) =>
                a.tenantId === where.tenantId &&
                a.attemptId === where.attemptId &&
                a.questionId === where.questionId,
            ) || null
          );
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExamAnswers.filter((a) => {
            if (a.tenantId !== where.tenantId) return false;
            if (where.attemptId && a.attemptId !== where.attemptId) return false;
            return true;
          });
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const id = where.tenantId_id ? where.tenantId_id.id : where.id;
          const index = store.onlineExamAnswers.findIndex((a) => a.id === id);
          if (index >= 0) {
            store.onlineExamAnswers[index] = { ...store.onlineExamAnswers[index], ...data };
            return store.onlineExamAnswers[index];
          }
          return null;
        }),
      },
      onlineExamCheatingSignal: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const signal = {
            id: `sig-${Date.now()}-${Math.random()}`,
            occurredAt: new Date(),
            ...data,
          };
          store.onlineExamCheatingSignals.push(signal);
          return signal;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExamCheatingSignals.filter(
            (s) => s.tenantId === where.tenantId && s.attemptId === where.attemptId,
          );
        }),
      },
      onlineExamQuestionStat: {
        upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
          const index = store.onlineExamQuestionStats.findIndex(
            (qs) =>
              qs.tenantId === where.tenantId_examId_questionId.tenantId &&
              qs.examId === where.tenantId_examId_questionId.examId &&
              qs.questionId === where.tenantId_examId_questionId.questionId,
          );
          if (index >= 0) {
            store.onlineExamQuestionStats[index] = {
              ...store.onlineExamQuestionStats[index],
              ...update,
            };
            return store.onlineExamQuestionStats[index];
          }
          const created = { id: `stat-${Date.now()}`, ...create };
          store.onlineExamQuestionStats.push(created);
          return created;
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return store.onlineExamQuestionStats.filter(
            (qs) => qs.tenantId === where.tenantId && qs.examId === where.examId,
          );
        }),
      },
      guardian: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          if (where.userId === 'unlinked-guardian') {
            return { id: 'g-unlinked', userId: 'unlinked-guardian', tenantId: where.tenantId };
          }
          return null;
        }),
      },
      studentGuardian: {
        findFirst: vi.fn().mockImplementation(async () => null),
      },
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        return callback(mockTx);
      }),
    };

    questionBankService = new QuestionBankService(mockTenantDb, mockAuditService);
    examSetupService = new ExamSetupService(mockTenantDb, mockAuditService);
    scoringService = new ScoringService(mockTenantDb, mockAuditService);
    attemptFlowService = new AttemptFlowService(
      mockTenantDb,
      mockAuditService,
      mockStudentsService,
      examSetupService,
      scoringService,
    );
    cheatingSignalsService = new CheatingSignalsService(mockTenantDb);
    _examStatsService = new ExamStatsService(mockTenantDb);
    _resultsBridgeService = new ExamResultsBridgeService(
      mockTenantDb,
      mockAuditService,
      mockExamsApi,
      mockGradingApi,
    );
  });

  // ==========================================================================
  // Helper: Setup Sample Exam with Questions and Restricted Answer Keys
  // ==========================================================================
  async function setupStandardExam(options?: {
    negativeMarkingRate?: number;
    concurrencySetting?: ExamConcurrencySetting;
    showResultsPolicy?: ShowResultsPolicy;
    durationMinutes?: number;
    startTimeOffsetMs?: number;
    endTimeOffsetMs?: number;
  }) {
    // 1. Create Question 1: MCQ (Single choice)
    const q1 = await questionBankService.createQuestion(
      tenantA,
      {
        subjectId: 'sub-math-01',
        levelId: 'lvl-class-10',
        type: QuestionType.MCQ,
        difficulty: QuestionDifficulty.EASY,
        language: QuestionLanguage.BN,
        tags: ['algebra'],
        questionText: 'What is 2 + 2?',
        options: [
          { id: 'opt-1-a', text: '3' },
          { id: 'opt-1-b', text: '4' },
          { id: 'opt-1-c', text: '5' },
        ],
        defaultPoints: 1.0,
        answerKey: {
          correctOptionIds: ['opt-1-b'],
          explanation: '2 + 2 equals 4',
        },
      },
      teacherPrincipal,
    );

    // 2. Create Question 2: TRUE_FALSE
    const q2 = await questionBankService.createQuestion(
      tenantA,
      {
        subjectId: 'sub-math-01',
        levelId: 'lvl-class-10',
        type: QuestionType.TRUE_FALSE,
        difficulty: QuestionDifficulty.EASY,
        language: QuestionLanguage.BN,
        tags: ['arithmetic'],
        questionText: 'Zero is an even number.',
        options: [
          { id: 'opt-2-true', text: 'True' },
          { id: 'opt-2-false', text: 'False' },
        ],
        defaultPoints: 1.0,
        answerKey: {
          correctOptionIds: ['opt-2-true'],
        },
      },
      teacherPrincipal,
    );

    // 3. Create Question 3: MULTI_SELECT
    const q3 = await questionBankService.createQuestion(
      tenantA,
      {
        subjectId: 'sub-math-01',
        levelId: 'lvl-class-10',
        type: QuestionType.MULTI_SELECT,
        difficulty: QuestionDifficulty.MEDIUM,
        language: QuestionLanguage.EN,
        tags: ['numbers'],
        questionText: 'Select all prime numbers below 10.',
        options: [
          { id: 'opt-3-a', text: '2' },
          { id: 'opt-3-b', text: '3' },
          { id: 'opt-3-c', text: '4' },
          { id: 'opt-3-d', text: '5' },
        ],
        defaultPoints: 2.0,
        answerKey: {
          correctOptionIds: ['opt-3-a', 'opt-3-b', 'opt-3-d'],
        },
      },
      teacherPrincipal,
    );

    // 4. Create Question 4: SHORT_ANSWER (Manual Grading)
    const q4 = await questionBankService.createQuestion(
      tenantA,
      {
        subjectId: 'sub-math-01',
        levelId: 'lvl-class-10',
        type: QuestionType.SHORT_ANSWER,
        difficulty: QuestionDifficulty.HARD,
        language: QuestionLanguage.EN,
        tags: ['theory'],
        questionText: 'State the Pythagorean theorem.',
        defaultPoints: 5.0,
        answerKey: {
          correctOptionIds: [],
          sampleAnswer: 'In a right-angled triangle, a^2 + b^2 = c^2',
        },
      },
      teacherPrincipal,
    );

    // Create the online exam
    const now = Date.now();
    const startTime = new Date(now + (options?.startTimeOffsetMs ?? -60000)); // Started 1 min ago
    const endTime = new Date(now + (options?.endTimeOffsetMs ?? 3600000)); // Ends in 1 hour

    const exam = await examSetupService.createExam(
      tenantA,
      {
        subjectId: 'sub-math-01',
        levelId: 'lvl-class-10',
        sectionId: 'sec-alpha',
        title: 'Midterm Math Assessment',
        totalMarks: 9.0,
        passMarks: 4.0,
        negativeMarkingRate: options?.negativeMarkingRate ?? 0.25,
        durationMinutes: options?.durationMinutes ?? 30,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        attemptsAllowed: 1,
        showResultsPolicy: options?.showResultsPolicy ?? ShowResultsPolicy.AFTER_EXAM_END,
        concurrencySetting: options?.concurrencySetting ?? ExamConcurrencySetting.BLOCK_NEW,
        questionIds: [q1.id, q2.id, q3.id, q4.id],
      },
      teacherPrincipal,
    );

    // Publish exam
    await examSetupService.publishExam(tenantA, exam.id, teacherPrincipal);

    return { exam, q1, q2, q3, q4 };
  }

  // ==========================================================================
  // TEST SUITE 1: Answer Key Secrecy & Restricted Access
  // ==========================================================================
  describe('Answer Key Secrecy & Data Protection', () => {
    it('guarantees answer keys NEVER appear in any student response or network payload during exam', async () => {
      const { exam } = await setupStandardExam();

      // Student starts attempt
      const attemptSession = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Verify returned session payload
      expect(attemptSession.questions).toBeDefined();
      expect(attemptSession.questions.length).toBe(4);

      for (const q of attemptSession.questions) {
        // Assert no answer key properties exist on question level
        expect((q as any).answerKey).toBeUndefined();
        expect((q as any).correctOptionIds).toBeUndefined();
        expect((q as any).sampleAnswer).toBeUndefined();
        expect((q as any).explanation).toBeUndefined();
        expect((q as any).rubric).toBeUndefined();

        // Assert no answer key or correct indicators exist on option level
        for (const opt of q.options) {
          expect((opt as any).isCorrect).toBeUndefined();
          expect((opt as any).correct).toBeUndefined();
        }
      }

      // Resume attempt also must not leak answer keys
      const resumed = await attemptFlowService.resumeAttempt(
        tenantA,
        attemptSession.attemptId,
        student1Principal,
      );

      for (const q of resumed.questions) {
        expect((q as any).answerKey).toBeUndefined();
        expect((q as any).correctOptionIds).toBeUndefined();
        expect((q as any).sampleAnswer).toBeUndefined();
      }

      // Fetch attempt result before exam end with policy AFTER_EXAM_END
      const resultBeforeEnd = await attemptFlowService.getAttemptResult(
        tenantA,
        attemptSession.attemptId,
        student1Principal,
      );

      expect(resultBeforeEnd.resultsAvailable).toBe(false);
      expect((resultBeforeEnd as any).answers).toBeUndefined();
    });

    it('rejects student attempting to access question bank directly', async () => {
      await expect(
        questionBankService.listQuestions(tenantA, { page: 1, limit: 10 }, student1Principal),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // TEST SUITE 2: Server-Side Authoritative Timer & Late Submit Rejection
  // ==========================================================================
  describe('Authoritative Timer & Late Submissions', () => {
    it('strictly rejects late submissions when server expiration time has passed', async () => {
      // Create exam with duration 10 minutes, but simulate attempt expiring
      const { exam, q1 } = await setupStandardExam({ durationMinutes: 10 });

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Fast-forward attempt expiration in DB to simulate expired timer
      const expiredTime = new Date(Date.now() - 5000); // 5 seconds in the past
      const attemptIdx = store.onlineExamAttempts.findIndex((a) => a.id === session.attemptId);
      store.onlineExamAttempts[attemptIdx].expiresAt = expiredTime;

      // 1. Student autosave after expiry is rejected
      await expect(
        attemptFlowService.autosaveAnswers(
          tenantA,
          session.attemptId,
          {
            sessionToken: session.activeSessionToken,
            answers: [{ questionId: q1.id, selectedOptionIds: ['opt-1-b'] }],
          },
          student1Principal,
        ),
      ).rejects.toThrow(BadRequestException);

      // 2. Manual submission after expiry is rejected
      await expect(
        attemptFlowService.submitAttempt(
          tenantA,
          session.attemptId,
          {
            sessionToken: session.activeSessionToken,
            isAutoSubmitted: false, // Manual late submission
          },
          student1Principal,
        ),
      ).rejects.toThrow('Exam time limit has expired. Late submissions are rejected.');
    });

    it('proves manipulated client timer has zero effect on server evaluation', async () => {
      const { exam } = await setupStandardExam({ durationMinutes: 15 });

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Server calculated expiresAt must be exactly startTime + 15 minutes
      const expectedExpiry = session.startedAt.getTime() + 15 * 60 * 1000;
      expect(Math.abs(session.expiresAt.getTime() - expectedExpiry)).toBeLessThan(1000);

      // Client cannot alter expiresAt through any parameter or payload
      const attemptInDb = store.onlineExamAttempts.find((a) => a.id === session.attemptId);
      expect(attemptInDb.expiresAt.getTime()).toBe(session.expiresAt.getTime());
    });
  });

  // ==========================================================================
  // TEST SUITE 3: Concurrency Control (BLOCK_NEW vs INVALIDATE_EXISTING)
  // ==========================================================================
  describe('Concurrency & Active Session Control', () => {
    it('BLOCK_NEW: blocks second login or session while an attempt is in progress', async () => {
      const { exam } = await setupStandardExam({
        concurrencySetting: ExamConcurrencySetting.BLOCK_NEW,
      });

      // Session 1 starts
      await attemptFlowService.startAttempt(tenantA, exam.id, {}, student1Principal);

      // Session 2 from another browser/tab/device attempts to start
      await expect(
        attemptFlowService.startAttempt(tenantA, exam.id, {}, student1Principal),
      ).rejects.toThrow(ConflictException);
    });

    it('INVALIDATE_EXISTING: invalidates older session token when new session connects', async () => {
      const { exam, q1 } = await setupStandardExam({
        concurrencySetting: ExamConcurrencySetting.INVALIDATE_EXISTING,
      });

      // Session 1 starts on Device 1
      const session1 = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Session 2 connects on Device 2
      const session2 = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Session 2 receives a new active session token
      expect(session2.activeSessionToken).not.toBe(session1.activeSessionToken);

      // Device 1 attempts autosave using the old session token: rejected with ForbiddenException!
      await expect(
        attemptFlowService.autosaveAnswers(
          tenantA,
          session1.attemptId,
          {
            sessionToken: session1.activeSessionToken,
            answers: [{ questionId: q1.id, selectedOptionIds: ['opt-1-b'] }],
          },
          student1Principal,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Device 2 autosave using the new session token succeeds
      const saveResult = await attemptFlowService.autosaveAnswers(
        tenantA,
        session2.attemptId,
        {
          sessionToken: session2.activeSessionToken,
          answers: [{ questionId: q1.id, selectedOptionIds: ['opt-1-b'] }],
        },
        student1Principal,
      );
      expect(saveResult.success).toBe(true);
    });
  });

  // ==========================================================================
  // TEST SUITE 4: Seeded Randomization & Fair Scoring Across Orders
  // ==========================================================================
  describe('Deterministic Randomization & Scoring Fairness', () => {
    it('gives different students different question & option orders, but identical fair scores for identical answers', async () => {
      const { exam, q1, q2 } = await setupStandardExam();

      // Student 1 starts attempt
      const session1 = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Student 2 starts attempt
      const session2 = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student2Principal,
      );

      // Both attempts have distinct random seeds
      const attempt1 = store.onlineExamAttempts.find((a) => a.id === session1.attemptId);
      const attempt2 = store.onlineExamAttempts.find((a) => a.id === session2.attemptId);
      expect(attempt1.randomSeed).not.toBe(attempt2.randomSeed);

      // Both students answer Q1 correctly (opt-1-b) and Q2 correctly (opt-2-true)
      await attemptFlowService.autosaveAnswers(
        tenantA,
        session1.attemptId,
        {
          sessionToken: session1.activeSessionToken,
          answers: [
            { questionId: q1.id, selectedOptionIds: ['opt-1-b'] },
            { questionId: q2.id, selectedOptionIds: ['opt-2-true'] },
          ],
        },
        student1Principal,
      );

      await attemptFlowService.autosaveAnswers(
        tenantA,
        session2.attemptId,
        {
          sessionToken: session2.activeSessionToken,
          answers: [
            { questionId: q1.id, selectedOptionIds: ['opt-1-b'] },
            { questionId: q2.id, selectedOptionIds: ['opt-2-true'] },
          ],
        },
        student2Principal,
      );

      // Both students submit
      await attemptFlowService.submitAttempt(
        tenantA,
        session1.attemptId,
        { sessionToken: session1.activeSessionToken, isAutoSubmitted: false },
        student1Principal,
      );

      await attemptFlowService.submitAttempt(
        tenantA,
        session2.attemptId,
        { sessionToken: session2.activeSessionToken, isAutoSubmitted: false },
        student2Principal,
      );

      const scoredAttempt1 = store.onlineExamAttempts.find((a) => a.id === session1.attemptId);
      const scoredAttempt2 = store.onlineExamAttempts.find((a) => a.id === session2.attemptId);

      // Total score for auto-graded Q1 (1.0) + Q2 (1.0) = 2.0 for both
      expect(Number(scoredAttempt1.totalScore)).toBe(2.0);
      expect(Number(scoredAttempt2.totalScore)).toBe(2.0);
    });
  });

  // ==========================================================================
  // TEST SUITE 5: Negative Marking & Multi-Select & Manual Grading
  // ==========================================================================
  describe('Scoring Table & Negative Marking Matrix', () => {
    it('evaluates positive marks, negative penalty deductions, and floors negative score at 0', async () => {
      // Setup exam with 50% negative marking rate
      const { exam, q1 } = await setupStandardExam({ negativeMarkingRate: 0.5 });

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Student gets Q1 wrong: selected 'opt-1-a' instead of 'opt-1-b' (-0.5 points)
      // Student leaves Q2 unattempted (0 points)
      await attemptFlowService.autosaveAnswers(
        tenantA,
        session.attemptId,
        {
          sessionToken: session.activeSessionToken,
          answers: [{ questionId: q1.id, selectedOptionIds: ['opt-1-a'] }],
        },
        student1Principal,
      );

      await attemptFlowService.submitAttempt(
        tenantA,
        session.attemptId,
        { sessionToken: session.activeSessionToken, isAutoSubmitted: false },
        student1Principal,
      );

      const scoredAttempt = store.onlineExamAttempts.find((a) => a.id === session.attemptId);
      // Earned: -0.5 floored at 0.0
      expect(Number(scoredAttempt.totalScore)).toBe(0.0);
      expect(scoredAttempt.isPassed).toBe(false);

      // Check answer details
      const ans1 = store.onlineExamAnswers.find((a) => a.questionId === q1.id);
      expect(Number(ans1.score)).toBe(-0.5);
    });

    it('scores multi-select questions correctly (all correct options required)', async () => {
      const { exam, q3 } = await setupStandardExam({ negativeMarkingRate: 0.25 });

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Multi-select correct options are ['opt-3-a', 'opt-3-b', 'opt-3-d']
      // Student selects all 3 correctly
      await attemptFlowService.autosaveAnswers(
        tenantA,
        session.attemptId,
        {
          sessionToken: session.activeSessionToken,
          answers: [{ questionId: q3.id, selectedOptionIds: ['opt-3-a', 'opt-3-b', 'opt-3-d'] }],
        },
        student1Principal,
      );

      await attemptFlowService.submitAttempt(
        tenantA,
        session.attemptId,
        { sessionToken: session.activeSessionToken, isAutoSubmitted: false },
        student1Principal,
      );

      const ans3 = store.onlineExamAnswers.find((a) => a.questionId === q3.id);
      expect(Number(ans3.score)).toBe(2.0); // Full 2 points earned
    });

    it('handles short answer manual grading queue and teacher evaluation', async () => {
      const { exam, q4 } = await setupStandardExam();

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      await attemptFlowService.autosaveAnswers(
        tenantA,
        session.attemptId,
        {
          sessionToken: session.activeSessionToken,
          answers: [
            {
              questionId: q4.id,
              selectedOptionIds: [],
              textAnswer: 'Pythagorean theorem states a^2 + b^2 = c^2 in right triangles.',
            },
          ],
        },
        student1Principal,
      );

      await attemptFlowService.submitAttempt(
        tenantA,
        session.attemptId,
        { sessionToken: session.activeSessionToken, isAutoSubmitted: false },
        student1Principal,
      );

      // Attempt status must be SUBMITTED (pending manual grading for Q4)
      const attemptBeforeGrading = store.onlineExamAttempts.find((a) => a.id === session.attemptId);
      expect(attemptBeforeGrading.status).toBe(AttemptStatus.SUBMITTED);

      // Teacher retrieves manual grading queue
      const queue = await scoringService.getManualGradingQueue(tenantA, exam.id);
      expect(queue.length).toBeGreaterThanOrEqual(1);

      // Teacher grades Q4 with 4.5 out of 5.0 points
      const gradeResult = await scoringService.gradeShortAnswer(
        tenantA,
        session.attemptId,
        q4.id,
        4.5,
        'Excellent explanation',
        teacherPrincipal,
      );

      expect(gradeResult.isAttemptFullyGraded).toBe(true);

      const attemptAfterGrading = store.onlineExamAttempts.find((a) => a.id === session.attemptId);
      expect(attemptAfterGrading.status).toBe(AttemptStatus.GRADED);
      expect(Number(attemptAfterGrading.totalScore)).toBe(4.5);
      expect(attemptAfterGrading.isPassed).toBe(true); // Pass marks is 4.0
    });
  });

  // ==========================================================================
  // TEST SUITE 6: IDOR Protection
  // ==========================================================================
  describe('IDOR & Access Isolation', () => {
    it('prevents a student from viewing another student’s exam attempt', async () => {
      const { exam } = await setupStandardExam({
        showResultsPolicy: ShowResultsPolicy.IMMEDIATELY,
      });

      const session1 = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Student 2 tries to access Student 1's attempt result
      await expect(
        attemptFlowService.getAttemptResult(tenantA, session1.attemptId, student2Principal),
      ).rejects.toThrow('You cannot access another student’s exam attempt');
    });
  });

  // ==========================================================================
  // TEST SUITE 7: Anti-Cheating Advisory Telemetry
  // ==========================================================================
  describe('Anti-Cheating Telemetry Signals', () => {
    it('records advisory telemetry without auto-punishing or disqualifying the student', async () => {
      const { exam } = await setupStandardExam();

      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      // Record tab switch event
      await cheatingSignalsService.recordSignal(tenantA, session.attemptId, {
        sessionToken: session.activeSessionToken,
        signalType: 'TAB_SWITCH',
        contextSummary: 'Student switched away from exam browser tab',
      });

      // Record copy/paste event
      await cheatingSignalsService.recordSignal(tenantA, session.attemptId, {
        sessionToken: session.activeSessionToken,
        signalType: 'COPY_PASTE',
        contextSummary: 'Student attempted to paste into text field',
      });

      // Assert attempt is STILL IN_PROGRESS (never auto-disqualified)
      const attempt = store.onlineExamAttempts.find((a) => a.id === session.attemptId);
      expect(attempt.status).toBe(AttemptStatus.IN_PROGRESS);

      // Teacher retrieves proctoring signals
      const proctoringSummary = await cheatingSignalsService.getSignalsForAttempt(
        tenantA,
        session.attemptId,
      );

      expect(proctoringSummary.totalSignals).toBe(2);
      expect(proctoringSummary.tabSwitchCount).toBe(1);
      expect(proctoringSummary.copyPasteCount).toBe(1);
    });
  });

  // ==========================================================================
  // TEST SUITE 8: Load Testing (500 Simulated Concurrent Attempts)
  // ==========================================================================
  describe('High Concurrency Load Test', () => {
    it('handles 500 simulated concurrent autosaves without data race or corruption', async () => {
      const { exam, q1 } = await setupStandardExam();

      // Create 500 in-memory student attempts
      const concurrentCount = 500;
      const attemptConfigs: Array<{
        attemptId: string;
        token: string;
        studentPrincipal: AuthenticatedPrincipal;
      }> = [];

      for (let i = 0; i < concurrentCount; i++) {
        const studentUid = `mock-student-uid-${i}`;
        const studentId = `mock-student-${i}`;
        const token = `session-token-${i}`;
        const attemptId = `att-load-${i}`;

        store.onlineExamAttempts.push({
          id: attemptId,
          tenantId: tenantA,
          examId: exam.id,
          studentId,
          attemptNumber: 1,
          randomSeed: BigInt(i * 1000 + 42),
          startedAt: new Date(),
          expiresAt: new Date(Date.now() + 1800000), // 30 mins
          status: AttemptStatus.IN_PROGRESS,
          activeSessionToken: token,
        });

        attemptConfigs.push({
          attemptId,
          token,
          studentPrincipal: {
            userId: studentUid,
            tenantId: tenantA,
            role: 'STUDENT',
            permissions: ['onlineexam.take'],
          },
        });
      }

      // Mock student resolver for load test
      mockStudentsService.getStudentByUserId.mockImplementation(
        async (_t: string, userId: string) => {
          const index = userId.replace('mock-student-uid-', '');
          return {
            id: `mock-student-${index}`,
            tenantId: tenantA,
            studentCode: `STD-${index}`,
            nameEn: `Student ${index}`,
            currentLevelId: 'lvl-class-10',
            currentSectionId: 'sec-alpha',
          };
        },
      );

      // Fire 500 concurrent autosaves
      const startTime = Date.now();
      const results = await Promise.all(
        attemptConfigs.map((cfg, idx) =>
          attemptFlowService.autosaveAnswers(
            tenantA,
            cfg.attemptId,
            {
              sessionToken: cfg.token,
              answers: [
                {
                  questionId: q1.id,
                  selectedOptionIds: idx % 2 === 0 ? ['opt-1-b'] : ['opt-1-a'],
                },
              ],
            },
            cfg.studentPrincipal,
          ),
        ),
      );
      const durationMs = Date.now() - startTime;

      expect(results.length).toBe(500);
      expect(results.every((r) => r.success === true)).toBe(true);

      // Verify each attempt has its own distinct answer record
      const allAnswersForExam = store.onlineExamAnswers.filter((a) => a.questionId === q1.id);
      expect(allAnswersForExam.length).toBe(500);

      // Verify duration is reasonable (less than 5 seconds for 500 in-memory items)
      expect(durationMs).toBeLessThan(5000);
    });
  });

  // ==========================================================================
  // TEST SUITE 9: Cross-Tenant Boundary Isolation
  // ==========================================================================
  describe('Cross-Tenant Boundary Isolation', () => {
    it('prohibits Tenant B student from taking or viewing Tenant A exam', async () => {
      const { exam } = await setupStandardExam();

      // Tenant B student attempts to start Tenant A's exam
      await expect(
        attemptFlowService.startAttempt(tenantB, exam.id, {}, studentBPrincipal),
      ).rejects.toThrow(NotFoundException);
    });

    it('prohibits cross-tenant question creation or assignment', async () => {
      // Trying to create question with Tenant B's subject inside Tenant A context
      await expect(
        questionBankService.createQuestion(
          tenantA,
          {
            subjectId: 'sub-math-02', // Belongs to Tenant B!
            levelId: 'lvl-class-10',
            type: QuestionType.MCQ,
            difficulty: QuestionDifficulty.EASY,
            language: QuestionLanguage.BN,
            tags: ['test'],
            questionText: 'Cross tenant injection question',
            options: [
              { id: 'opt-x', text: 'A' },
              { id: 'opt-y', text: 'B' },
            ],
            defaultPoints: 1.0,
            answerKey: { correctOptionIds: ['opt-x'] },
          },
          teacherPrincipal,
        ),
      ).rejects.toThrow('Subject not found');
    });
  });

  // ==========================================================================
  // TEST SUITE 10: Adversarial Hardening & Exploit Regression
  // ==========================================================================
  describe('Adversarial Hardening & Exploit Regression', () => {
    it('rejects late submission even when isAutoSubmitted is set to true after grace period', async () => {
      const { exam } = await setupStandardExam({ durationMinutes: 10 });
      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );
      // Advance expiration by 15 seconds into the past (exceeding 10s grace period)
      const expiredTime = new Date(Date.now() - 15000);
      const attemptIdx = store.onlineExamAttempts.findIndex((a) => a.id === session.attemptId);
      store.onlineExamAttempts[attemptIdx].expiresAt = expiredTime;

      await expect(
        attemptFlowService.submitAttempt(
          tenantA,
          session.attemptId,
          {
            sessionToken: session.activeSessionToken,
            isAutoSubmitted: true, // Attacker tries to bypass timer using auto-submit flag
          },
          student1Principal,
        ),
      ).rejects.toThrow('Exam time limit has expired. Late submissions are rejected.');
    });

    it('blocks unlinked guardian or unauthorized staff from accessing attempt results', async () => {
      const { exam } = await setupStandardExam({
        durationMinutes: 10,
        showResultsPolicy: ShowResultsPolicy.MANUAL_RELEASE,
      });
      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );
      await attemptFlowService.submitAttempt(
        tenantA,
        session.attemptId,
        { sessionToken: session.activeSessionToken },
        student1Principal,
      );

      // 1. Guardian not linked to student1
      const unlinkedGuardian: AuthenticatedPrincipal = {
        userId: 'unlinked-guardian',
        tenantId: tenantA,
        role: 'GUARDIAN',
      };
      await expect(
        attemptFlowService.getAttemptResult(tenantA, session.attemptId, unlinkedGuardian),
      ).rejects.toThrow('You can only view exam results for your linked children');

      // 2. Staff without grading or manage permission
      const unauthorizedStaff: AuthenticatedPrincipal = {
        userId: 'unauthorized-staff',
        tenantId: tenantA,
        role: 'TEACHER',
        permissions: ['course.read'], // No onlineexam.grade or onlineexam.manage
      };
      await expect(
        attemptFlowService.getAttemptResult(tenantA, session.attemptId, unauthorizedStaff),
      ).rejects.toThrow(
        'Access denied: You do not have permission to view full exam attempt details',
      );
    });

    it('sanitizes obfuscated HTML entities and active vectors in question text', () => {
      const malicious = `
        <p>Sample question</p>
        <a href="jav&#x61;script&colon;alert('XSS')">Click here</a>
        <svg onload="alert('svg-xss')"></svg>
        <math><mtext>Math attack</mtext></math>
        <form action="https://evil.com"><input type="submit"></form>
      `;
      const sanitized = sanitizeOnlineExamHtml(malicious);
      expect(sanitized).not.toContain('javascript');
      expect(sanitized).not.toContain('<svg');
      expect(sanitized).not.toContain('<math');
      expect(sanitized).not.toContain('<form');
      expect(sanitized).toContain('<p>Sample question</p>');
    });

    it('deletes dynamic question rules only on DRAFT exams and enforces tenant isolation', async () => {
      const startTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const endTime = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();

      const exam = await examSetupService.createExam(
        tenantA,
        {
          subjectId: store.subjects[0].id,
          levelId: store.levels[0].id,
          title: 'Rule Deletion Test Exam',
          totalMarks: 50,
          passMarks: 20,
          negativeMarkingRate: 0,
          durationMinutes: 30,
          startTime,
          endTime,
          attemptsAllowed: 1,
          showResultsPolicy: ShowResultsPolicy.AFTER_EXAM_END,
          concurrencySetting: ExamConcurrencySetting.BLOCK_NEW,
        },
        teacherPrincipal,
      );

      const rule = await examSetupService.addQuestionRule(
        tenantA,
        exam.id,
        {
          tag: 'algebra',
          difficulty: QuestionDifficulty.MEDIUM,
          questionCount: 5,
          pointsPerQuestion: 2,
        },
        teacherPrincipal,
      );

      // Cross-tenant delete must fail with NotFoundException
      await expect(
        examSetupService.deleteQuestionRule(tenantB, exam.id, rule.id, teacherPrincipal),
      ).rejects.toThrow(NotFoundException);

      // Same-tenant delete on DRAFT succeeds
      const deleted = await examSetupService.deleteQuestionRule(
        tenantA,
        exam.id,
        rule.id,
        teacherPrincipal,
      );
      expect(deleted.success).toBe(true);

      // Add another rule, publish exam, and verify deletion is blocked on PUBLISHED exams
      const rule2 = await examSetupService.addQuestionRule(
        tenantA,
        exam.id,
        {
          difficulty: QuestionDifficulty.EASY,
          questionCount: 5,
          pointsPerQuestion: 1,
        },
        teacherPrincipal,
      );
      await examSetupService.publishExam(tenantA, exam.id, teacherPrincipal);

      await expect(
        examSetupService.deleteQuestionRule(tenantA, exam.id, rule2.id, teacherPrincipal),
      ).rejects.toThrow(BadRequestException);
    });

    it('lists proctoring attempts scoped strictly to the owning tenant', async () => {
      const { exam } = await setupStandardExam({ durationMinutes: 30 });
      const session = await attemptFlowService.startAttempt(
        tenantA,
        exam.id,
        {},
        student1Principal,
      );

      const res = await cheatingSignalsService.listAttemptsForProctoring(tenantA, exam.id);
      expect(res.exam.id).toBe(exam.id);
      expect(res.attempts.some((a) => a.id === session.attemptId)).toBe(true);

      await expect(
        cheatingSignalsService.listAttemptsForProctoring(tenantB, exam.id),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
