import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type {
  ComponentScoreInput,
  OverallStudentResult,
  StudentSubjectSet,
  SubjectScoreInput,
} from '../../grading/engine/index.js';
import { GradingPublicApi } from '../../grading/grading.public-api.js';
import type {
  TabulationRow,
  TabulationSheetResponse,
  TabulationSubjectMark,
} from '../exams.types.js';

@Injectable()
export class ResultsComputationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(GradingPublicApi)
    private readonly gradingPublicApi: GradingPublicApi,
  ) {}

  /**
   * Computes overall result for a single student in an examination.
   */
  async calculateStudentResult(
    tenantId: string,
    examId: string,
    studentId: string,
  ): Promise<OverallStudentResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: examId } },
      });
      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      const marks = await tx.examMark.findMany({
        where: {
          tenantId,
          examId,
          studentId,
        },
        include: {
          subject: true,
          examSchedule: true,
        },
      });

      if (marks.length === 0) {
        throw new BadRequestException('No marks found for this student in this examination');
      }

      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: studentId } },
      });

      const subjects: SubjectScoreInput[] = marks.map((m) => ({
        subjectId: m.subjectId,
        name: m.subject.name,
        code: m.subject.code,
        isOptional: m.subject.isOptional,
        creditHours: m.subject.creditHours ? Number(m.subject.creditHours) : 1,
        components: (m.componentMarks as unknown as ComponentScoreInput[]) || [],
      }));

      return this.gradingPublicApi.calculateOverall(
        tenantId,
        exam.gradingPolicyId,
        studentId,
        subjects,
        student?.currentRollNumber ?? undefined,
      );
    });
  }

  /**
   * Computes batch results and assigns merit positions for an examination cohort.
   */
  async calculateBatchCohortResults(
    tenantId: string,
    examId: string,
    levelId?: string,
    sectionId?: string,
  ): Promise<OverallStudentResult[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: examId } },
      });
      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      // 1. Fetch all students in the level/section or having marks in this exam
      const marks = await tx.examMark.findMany({
        where: {
          tenantId,
          examId,
          ...(levelId ? { examSchedule: { levelId } } : {}),
          ...(sectionId ? { examSchedule: { sectionId } } : {}),
        },
        include: {
          subject: true,
          student: true,
        },
      });

      if (marks.length === 0) {
        return [];
      }

      // 2. Group marks by student
      const studentMap = new Map<
        string,
        {
          student: {
            id: string;
            currentRollNumber?: string | null;
          };
          marks: typeof marks;
        }
      >();

      for (const m of marks) {
        if (!studentMap.has(m.studentId)) {
          studentMap.set(m.studentId, {
            student: m.student,
            marks: [],
          });
        }
        studentMap.get(m.studentId)!.marks.push(m);
      }

      // 3. Build StudentSubjectSet[]
      const studentSubjectSets: StudentSubjectSet[] = [];
      for (const [studentId, entry] of studentMap.entries()) {
        const subjects: SubjectScoreInput[] = entry.marks.map((m) => ({
          subjectId: m.subjectId,
          name: m.subject.name,
          code: m.subject.code,
          isOptional: m.subject.isOptional,
          creditHours: m.subject.creditHours ? Number(m.subject.creditHours) : 1,
          components: (m.componentMarks as unknown as ComponentScoreInput[]) || [],
        }));

        studentSubjectSets.push({
          studentId,
          rollNumber: entry.student.currentRollNumber ?? undefined,
          subjects,
        });
      }

      // 4. Calculate batch merit positions using Grading Engine
      return this.gradingPublicApi.calculateBatchMerit(
        tenantId,
        exam.gradingPolicyId,
        studentSubjectSets,
      );
    });
  }

  /**
   * Generates Tabulation Sheet for an exam level/section.
   */
  async getTabulationSheet(
    tenantId: string,
    examId: string,
    levelId: string,
    sectionId?: string,
  ): Promise<TabulationSheetResponse> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: examId } },
      });
      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      const level = await tx.level.findUnique({
        where: { tenantId_id: { tenantId, id: levelId } },
      });
      if (!level) {
        throw new NotFoundException('Level not found');
      }

      let sectionName: string | null = null;
      if (sectionId) {
        const section = await tx.section.findUnique({
          where: { tenantId_id: { tenantId, id: sectionId } },
        });
        sectionName = section?.name ?? null;
      }

      // Compute or retrieve batch results
      const batchResults = await this.calculateBatchCohortResults(
        tenantId,
        examId,
        levelId,
        sectionId,
      );

      // Fetch student details for display
      const studentIds = batchResults.map((r) => r.studentId);
      const students = await tx.student.findMany({
        where: {
          tenantId,
          id: { in: studentIds },
        },
      });
      const studentMap = new Map(students.map((s) => [s.id, s]));

      const rows: TabulationRow[] = batchResults.map((res) => {
        const s = studentMap.get(res.studentId);
        const subjectMarks: TabulationSubjectMark[] = res.subjectResults.map((sub) => ({
          subjectId: sub.subjectId,
          subjectName: sub.name,
          totalMax: sub.totalMaxMarks,
          totalObtained: sub.totalObtainedMarks,
          letterGrade: sub.letter,
          gradePoint: sub.gradePoint,
          isPass: sub.isPass,
        }));

        return {
          studentId: res.studentId,
          studentCode: s?.studentCode ?? '',
          studentName: s ? s.nameBn || s.nameEn : '',
          rollNumber: s?.currentRollNumber ?? null,
          subjects: subjectMarks,
          totalMaxMarks: res.totalMaxMarks,
          totalObtainedMarks: res.totalObtainedMarks,
          gpa: res.gpa,
          letterGrade: res.letterGrade,
          isPass: res.isPass,
          meritPosition: res.meritPosition ?? null,
        };
      });

      return {
        examId: exam.id,
        examName: exam.name,
        levelId: level.id,
        levelName: level.nameBn || level.name,
        sectionId: sectionId ?? null,
        sectionName,
        rows,
      };
    });
  }
}
