import type { RoundingRuleType } from './fixed-point.js';

export interface GradeScaleRowItem {
  minPercentage: number; // in hundredths: 8000 = 80.00%
  maxPercentage: number; // in hundredths: 10000 = 100.00%
  letter: string; // "A+", "A", "F"
  gradePoint: number; // in hundredths: 500 = 5.00
  isFail?: boolean | undefined;
  description?: string | null | undefined;
}

export interface GradeScaleDefinition {
  id?: string | undefined;
  name: string;
  scaleType: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE' | 'CUSTOM';
  rows: GradeScaleRowItem[];
}

export interface OptionalSubjectRuleConfig {
  enabled: boolean;
  bonusThresholdGradePoint: number; // in hundredths: 200 = 2.00
  failingOptionalFailsOverall: boolean;
}

export type TieBreakerRule = 'GPA_DESC' | 'TOTAL_MARKS_DESC' | 'COMPULSORY_MARKS_DESC' | 'ROLL_ASC';

export interface GradingPolicyDefinition {
  id?: string | undefined;
  name: string;
  code: string;
  version: number;
  isLocked: boolean;
  passMarkPercentage: number; // in hundredths: 3300 = 33.00%
  componentPassRequired: boolean;
  failAnySubjectFailsAll: boolean;
  optionalSubjectRule: OptionalSubjectRuleConfig;
  creditWeighted: boolean;
  roundingRule: RoundingRuleType;
  decimalPlaces: number;
  tieBreakerRules: TieBreakerRule[];
}

export interface ComponentScoreInput {
  componentId: string;
  name: string;
  maxMarks: number; // in hundredths: 10000 = 100.00
  obtainedMarks: number; // in hundredths: 8000 = 80.00
  passMarks?: number | undefined; // in hundredths: 3300 = 33.00
  isAbsent?: boolean | undefined;
  isWithheld?: boolean | undefined;
  isExempt?: boolean | undefined;
}

export interface SubjectScoreInput {
  subjectId: string;
  name: string;
  code?: string | undefined;
  isOptional?: boolean | undefined;
  creditHours?: number | undefined; // e.g. 3.0 or in hundredths 300
  components: ComponentScoreInput[];
}

export interface SubjectCalculationResult {
  subjectId: string;
  name: string;
  isOptional: boolean;
  creditHours: number;
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number; // in hundredths (e.g. 8000 = 80.00%)
  letter: string;
  gradePoint: number; // in hundredths (e.g. 500 = 5.00)
  isPass: boolean;
  isAbsent: boolean;
  isWithheld: boolean;
  isExempt: boolean;
  failedComponents: string[];
}

export interface StudentSubjectSet {
  studentId: string;
  rollNumber?: number | string | undefined;
  subjects: SubjectScoreInput[];
}

export interface OverallStudentResult {
  studentId: string;
  rollNumber?: number | string | undefined;
  subjectResults: SubjectCalculationResult[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  compulsoryObtainedMarks: number;
  overallPercentage: number;
  gpa: number; // in hundredths (e.g. 500 = 5.00)
  letterGrade: string;
  isPass: boolean;
  hasFailedCompulsory: boolean;
  failedSubjectCount: number;
  compulsorySubjectCount: number;
  optionalBonusPoints: number; // in hundredths
  meritPosition?: number | undefined;
}
