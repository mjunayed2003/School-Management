import type {
  AiDraftStatus,
  AiDraftType,
  StudentRiskLevel,
} from '@prisma/client';

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsdCents: number;
}

export interface LlmGenerateOptions {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  model?: string;
  timeoutMs?: number;
}

export interface LlmResponse {
  content: string;
  usage: TokenUsage;
  model: string;
  durationMs: number;
}

export interface PiiFinding {
  type: 'PHONE' | 'NID_OR_BRN' | 'EMAIL' | 'STUDENT_CODE' | 'NAME';
  matchedValue: string;
  index: number;
}

export interface RiskFactorItem {
  factor: 'ATTENDANCE_DROP' | 'ACADEMIC_DROP' | 'FEES_OVERDUE' | 'ASSIGNMENT_INCOMPLETE';
  explanation: string;
  score: number;
  weight: number;
}

export interface StudentRiskCalculationResult {
  studentId: string;
  overallRiskScore: number;
  riskLevel: StudentRiskLevel;
  factors: RiskFactorItem[];
  attendanceScore: number;
  academicScore: number;
  feesDueScore: number;
  assignmentScore: number;
  isAdvisoryOnly: true;
}

export interface WeakTopicStat {
  topic: string;
  subjectId: string;
  totalQuestions: number;
  avgDifficultyIndex: number; // Low value = high difficulty
  recommendation: string;
}

export interface ClassPerformanceAnalytics {
  classLevelId: string;
  sectionId?: string | null;
  totalStudents: number;
  averageAttendancePercent: number;
  averageScorePercent: number;
  passRatePercent: number;
  highRiskStudentCount: number;
  mediumRiskStudentCount: number;
  lowRiskStudentCount: number;
  weakTopics: WeakTopicStat[];
}
