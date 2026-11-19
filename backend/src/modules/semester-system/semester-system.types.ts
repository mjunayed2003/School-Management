export type DegreeType = 'HONOURS' | 'DEGREE_PASS' | 'DIPLOMA' | 'HSC' | 'MASTERS';

export type CourseType = 'THEORY' | 'PRACTICAL' | 'LAB' | 'PROJECT';

export type ResultTemplateType = 'NATIONAL_UNIVERSITY' | 'BTEB' | 'STANDARD';

export type RetakePolicy = 'HIGHEST_GRADE' | 'LATEST_GRADE' | 'CAPPED_GRADE';

export type AcademicStanding = 'NORMAL' | 'PROBATION_1' | 'PROBATION_2' | 'DISMISSED' | 'GRADUATED';

export type AmendmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ComponentMarksInput {
  continuousMarks: number;
  theoryFinalMarks: number;
  practicalMarks?: number;
}

export interface StudentCourseEvaluationInput {
  curriculumCourseId: string;
  continuousMarks: number;
  theoryFinalMarks: number;
  practicalMarks?: number;
}

export interface CalculatedCourseGrade {
  curriculumCourseId: string;
  courseCode: string;
  courseTitleEn: string;
  creditHours: number;
  continuousMarks: number;
  theoryFinalMarks: number;
  practicalMarks: number;
  totalMarks: number;
  isComponentFailed: boolean;
  letterGrade: string;
  gradePoint: number;
  isRetake: boolean;
  isImprovement: boolean;
  effectiveInCgpa: boolean;
}

export interface CalculatedSemesterResult {
  studentId: string;
  termCode: string;
  semesterNumber: number;
  creditsAttempted: number;
  creditsEarned: number;
  sgpa: number;
  cgpa: number;
  cumulativeCreditsEarned: number;
  academicStanding: AcademicStanding;
  courseGrades: CalculatedCourseGrade[];
}

export interface GraduationCheckResult {
  isEligible: boolean;
  totalCreditsEarned: number;
  totalCreditsRequired: number;
  finalCgpa: number;
  passingCgpa: number;
  missingMandatoryCourses: string[];
  outstandingFailsCount: number;
  reasons: string[];
}
