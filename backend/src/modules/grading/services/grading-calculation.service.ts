import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  calculateOverallResult,
  calculateSubjectResult,
  type GradeScaleDefinition,
  type GradingPolicyDefinition,
  type OverallStudentResult,
  sortStudentMerit,
  type StudentSubjectSet,
  type SubjectCalculationResult,
  type SubjectScoreInput,
} from '../engine/index.js';

@Injectable()
export class GradingCalculationService {
  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {}

  /**
   * Calculate marks and grade for a single subject.
   */
  async calculateSubject(
    tenantId: string,
    policyId: string,
    subjectInput: SubjectScoreInput,
  ): Promise<SubjectCalculationResult> {
    const { policy, scale } = await this.loadPolicyAndScale(tenantId, policyId);
    return calculateSubjectResult(subjectInput, policy, scale);
  }

  /**
   * Calculate overall GPA, letter grade, and pass/fail for a student across all subjects.
   */
  async calculateOverall(
    tenantId: string,
    policyId: string,
    studentId: string,
    subjects: SubjectScoreInput[],
    rollNumber?: number | string,
  ): Promise<OverallStudentResult> {
    const { policy, scale } = await this.loadPolicyAndScale(tenantId, policyId);

    // Calculate individual subjects first
    const subjectResults = subjects.map((sub) => calculateSubjectResult(sub, policy, scale));

    return calculateOverallResult(studentId, subjectResults, policy, scale, rollNumber);
  }

  /**
   * Calculate overall results and merit positions for a cohort/batch of students.
   */
  async calculateBatchMerit(
    tenantId: string,
    policyId: string,
    students: StudentSubjectSet[],
  ): Promise<OverallStudentResult[]> {
    const { policy, scale } = await this.loadPolicyAndScale(tenantId, policyId);

    const calculatedResults: OverallStudentResult[] = [];
    for (const student of students) {
      const subjectResults = student.subjects.map((sub) =>
        calculateSubjectResult(sub, policy, scale),
      );
      const overall = calculateOverallResult(
        student.studentId,
        subjectResults,
        policy,
        scale,
        student.rollNumber,
      );
      calculatedResults.push(overall);
    }

    // Apply merit tie-breaking
    return sortStudentMerit(calculatedResults, policy.tieBreakerRules);
  }

  /**
   * Internal helper to load policy and scale within the active tenant context.
   */
  private async loadPolicyAndScale(
    tenantId: string,
    policyId: string,
  ): Promise<{ policy: GradingPolicyDefinition; scale: GradeScaleDefinition }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const dbPolicy = await tx.gradingPolicy.findFirst({
        where: { tenantId, id: policyId, deletedAt: null },
        include: {
          gradeScale: {
            include: {
              rows: { orderBy: { minPercentage: 'desc' } },
            },
          },
        },
      });

      if (!dbPolicy) {
        throw new NotFoundException(`Grading policy '${policyId}' not found`);
      }

      const policy: GradingPolicyDefinition = {
        id: dbPolicy.id,
        name: dbPolicy.name,
        code: dbPolicy.code,
        version: dbPolicy.version,
        isLocked: dbPolicy.isLocked,
        passMarkPercentage: dbPolicy.passMarkPercentage,
        componentPassRequired: dbPolicy.componentPassRequired,
        failAnySubjectFailsAll: dbPolicy.failAnySubjectFailsAll,
        optionalSubjectRule: dbPolicy.optionalSubjectRule as any,
        creditWeighted: dbPolicy.creditWeighted,
        roundingRule: dbPolicy.roundingRule as any,
        decimalPlaces: dbPolicy.decimalPlaces,
        tieBreakerRules: dbPolicy.tieBreakerRules as any,
      };

      const scale: GradeScaleDefinition = {
        id: dbPolicy.gradeScale.id,
        name: dbPolicy.gradeScale.name,
        scaleType: dbPolicy.gradeScale.scaleType as any,
        rows: dbPolicy.gradeScale.rows.map((r: any) => ({
          minPercentage: r.minPercentage,
          maxPercentage: r.maxPercentage,
          letter: r.letter,
          gradePoint: r.gradePoint,
          isFail: r.isFail,
          description: r.description,
        })),
      };

      return { policy, scale };
    });
  }
}
