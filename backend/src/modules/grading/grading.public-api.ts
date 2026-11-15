import { Inject, Injectable } from '@nestjs/common';
import type {
  OverallStudentResult,
  StudentSubjectSet,
  SubjectCalculationResult,
  SubjectScoreInput,
} from './engine/index.js';
import { GradeScaleService } from './services/grade-scale.service.js';
import { GradingCalculationService } from './services/grading-calculation.service.js';
import { GradingPolicyService } from './services/grading-policy.service.js';

@Injectable()
export class GradingPublicApi {
  constructor(
    @Inject(GradingCalculationService)
    private readonly calculationService: GradingCalculationService,
    @Inject(GradingPolicyService)
    private readonly policyService: GradingPolicyService,
    @Inject(GradeScaleService)
    private readonly scaleService: GradeScaleService,
  ) {}

  /**
   * Calculate marks and grade for a single subject.
   */
  async calculateSubject(
    tenantId: string,
    policyId: string,
    subjectInput: SubjectScoreInput,
  ): Promise<SubjectCalculationResult> {
    return this.calculationService.calculateSubject(tenantId, policyId, subjectInput);
  }

  /**
   * Calculate overall GPA and letter grade for a student.
   */
  async calculateOverall(
    tenantId: string,
    policyId: string,
    studentId: string,
    subjects: SubjectScoreInput[],
    rollNumber?: number | string,
  ): Promise<OverallStudentResult> {
    return this.calculationService.calculateOverall(
      tenantId,
      policyId,
      studentId,
      subjects,
      rollNumber,
    );
  }

  /**
   * Calculate overall results and merit positions for a student cohort.
   */
  async calculateBatchMerit(
    tenantId: string,
    policyId: string,
    students: StudentSubjectSet[],
  ): Promise<OverallStudentResult[]> {
    return this.calculationService.calculateBatchMerit(tenantId, policyId, students);
  }

  /**
   * Lock a policy version when publishing examination results to prevent retrospective tampering.
   */
  async lockPolicyVersion(tenantId: string, policyId: string, actorId: string) {
    return this.policyService.lockGradingPolicy(tenantId, policyId, actorId);
  }

  /**
   * Look up a policy by ID within tenant context.
   */
  async getPolicyById(tenantId: string, policyId: string) {
    return this.policyService.getGradingPolicyById(tenantId, policyId);
  }

  /**
   * Look up a grade scale by ID within tenant context.
   */
  async getGradeScaleById(tenantId: string, scaleId: string) {
    return this.scaleService.getGradeScaleById(tenantId, scaleId);
  }
}
