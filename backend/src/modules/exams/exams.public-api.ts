export interface StudentResultSummary {
  examId: string;
  examName: string;
  gpa: number;
  letterGrade: string;
  isPass: boolean;
  meritPosition?: number | null | undefined;
  isPublished: boolean;
  publishedAt?: Date | null | undefined;
}

export abstract class ExamsPublicApi {
  abstract getStudentExamResult(
    tenantId: string,
    examId: string,
    studentId: string,
  ): Promise<StudentResultSummary | null>;

  abstract listStudentExamResults(
    tenantId: string,
    studentId: string,
  ): Promise<StudentResultSummary[]>;

  abstract isExamPublished(tenantId: string, examId: string): Promise<boolean>;
}
