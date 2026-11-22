import type {
  QuestionType,
  QuestionDifficulty,
  QuestionLanguage,
  OnlineExamStatus,
  ShowResultsPolicy,
  ExamConcurrencySetting,
  AttemptStatus,
  CheatingSignalType,
} from '@prisma/client';

export interface QuestionOptionItem {
  id: string;
  text: string;
  imageStorageKey?: string | null;
}

export interface QuestionBankItemView {
  id: string;
  subjectId: string;
  levelId: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  tags: string[];
  questionText: string;
  imageStorageKey?: string | null;
  options: QuestionOptionItem[];
  defaultPoints: number;
  version: number;
  isActive: boolean;
}

export interface StudentExamQuestionView {
  questionId: string;
  orderIndex: number;
  type: QuestionType;
  questionText: string;
  imageStorageKey?: string | null;
  options: QuestionOptionItem[];
  points: number;
}

export interface AnswerKeyData {
  correctOptionIds: string[];
  sampleAnswer?: string | null;
  explanation?: string | null;
  rubric?: Record<string, unknown> | null;
}

export interface AttemptSessionResult {
  attemptId: string;
  examId: string;
  studentId: string;
  attemptNumber: number;
  startedAt: Date;
  expiresAt: Date;
  durationSecondsRemaining: number;
  activeSessionToken: string;
  questions: StudentExamQuestionView[];
  autosavedAnswers: Array<{
    questionId: string;
    selectedOptionIds: string[];
    textAnswer?: string | null;
  }>;
}

export interface ExamScoringSummary {
  attemptId: string;
  studentId: string;
  totalScore: number;
  maxScore: number;
  isPassed: boolean;
  autoGradedCount: number;
  pendingManualGradingCount: number;
  details: Array<{
    questionId: string;
    pointsPossible: number;
    pointsEarned: number;
    isCorrect?: boolean | null;
    isPendingManualGrading: boolean;
  }>;
}
