export type ExamType = 'CLASS_TEST' | 'TERM' | 'FINAL' | 'BOARD_STYLE';
export type ExamStatus = 'DRAFT' | 'SCHEDULED' | 'ONGOING' | 'COMPLETED';
export type MarksSubmissionStatus = 'DRAFT' | 'SUBMITTED' | 'REVIEWED' | 'LOCKED';
export type AmendmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ExamComponentDistribution {
  id: string;
  name: string;
  maxMarks: number; // in hundredths, e.g. 7000 = 70.00
  passMarks: number; // in hundredths, e.g. 2300 = 23.00
}

export interface ExamComponentMark {
  componentId: string;
  name: string;
  maxMarks: number; // in hundredths
  obtainedMarks: number; // in hundredths
  passMarks?: number | undefined;
  isAbsent?: boolean | undefined;
  isWithheld?: boolean | undefined;
}

export interface StudentMarksInput {
  studentId: string;
  componentMarks: ExamComponentMark[];
  isAbsent?: boolean | undefined;
  isWithheld?: boolean | undefined;
}

export interface BulkMarksEntryDto {
  examScheduleId: string;
  marks: StudentMarksInput[];
  saveAsDraft?: boolean | undefined;
}

export interface PublicVerificationResult {
  isValid: boolean;
  studentName: string;
  studentCode: string;
  levelName: string;
  sectionName: string | null;
  examName: string;
  academicYear: string;
  gpa: string; // e.g. "5.00"
  letterGrade: string;
  isPass: boolean;
  status: 'PASSED' | 'FAILED';
  publishedAt: Date | null;
}

export interface TabulationSubjectMark {
  subjectId: string;
  subjectName: string;
  totalMax: number;
  totalObtained: number;
  letterGrade: string;
  gradePoint: number;
  isPass: boolean;
}

export interface TabulationRow {
  studentId: string;
  studentCode: string;
  studentName: string;
  rollNumber: string | null;
  subjects: TabulationSubjectMark[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  gpa: number;
  letterGrade: string;
  isPass: boolean;
  meritPosition?: number | null | undefined;
}

export interface TabulationSheetResponse {
  examId: string;
  examName: string;
  levelId: string;
  levelName: string;
  sectionId?: string | null | undefined;
  sectionName?: string | null | undefined;
  rows: TabulationRow[];
}
