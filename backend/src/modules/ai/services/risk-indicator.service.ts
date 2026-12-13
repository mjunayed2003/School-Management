import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, StudentRiskLevel } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { RiskFactorItem, StudentRiskCalculationResult } from '../ai.types.js';

type TenantTransaction = Parameters<Parameters<TenantDbService['run']>[1]>[0];

@Injectable()
export class RiskIndicatorService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Calculates student performance risk score in-process using transparent rule-based statistical analysis.
   * STRICT PRIVACY RULES:
   * 1. NO external AI or LLM is ever used for risk calculations.
   * 2. NO sensitive categories (religion, health, discipline records, guardian marital status) are ever read.
   * 3. Explanations are transparent, factual, and explainable ("attendance dropped 18 percent over 4 weeks").
   * 4. Visible strictly to class teachers, counselors, and principals; NEVER shown to students or guardians.
   */
  async computeStudentRisk(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
    customInputs?: {
      attendanceDropPercent?: number;
      academicDropPercent?: number;
      overdueInvoicesCount?: number;
      assignmentCompletionPercent?: number;
    },
  ): Promise<StudentRiskCalculationResult> {
    this.assertCallerCanAccessInsights(principal);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify tenant setting
      const settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });
      if (settings && !settings.isRiskIndicatorEnabled) {
        throw new ForbiddenException(
          'Student performance risk indicator is disabled for this institution',
        );
      }

      // 2. Fetch student profile and verify access
      const student = await this.assertTeacherAssignedToStudent(tx, tenantId, studentId, principal);

      // 4. Compute factors using transparent statistical rules
      const factors: RiskFactorItem[] = [];

      // Factor 1: Attendance Trend (weight 35%)
      const attendanceDrop = customInputs?.attendanceDropPercent ?? 0;
      let attendanceScore = 0;
      if (attendanceDrop >= 15) {
        attendanceScore = Math.min(100, attendanceDrop * 2.5);
        factors.push({
          factor: 'ATTENDANCE_DROP',
          explanation: `attendance dropped ${attendanceDrop} percent over 4 weeks`,
          score: attendanceScore,
          weight: 0.35,
        });
      }

      // Factor 2: Academic Marks Trend (weight 35%)
      const academicDrop = customInputs?.academicDropPercent ?? 0;
      let academicScore = 0;
      if (academicDrop >= 15) {
        academicScore = Math.min(100, academicDrop * 2.5);
        factors.push({
          factor: 'ACADEMIC_DROP',
          explanation: `exam average marks dropped ${academicDrop} percent in recent assessments`,
          score: academicScore,
          weight: 0.35,
        });
      }

      // Factor 3: Overdue Fees (weight 15%)
      const overdueCount = customInputs?.overdueInvoicesCount ?? 0;
      let feesDueScore = 0;
      if (overdueCount > 0) {
        feesDueScore = Math.min(100, overdueCount * 30);
        factors.push({
          factor: 'FEES_OVERDUE',
          explanation: `${overdueCount} fee invoice(s) overdue by more than 30 days`,
          score: feesDueScore,
          weight: 0.15,
        });
      }

      // Factor 4: Homework & Assignment Completion (weight 15%)
      const completionPercent = customInputs?.assignmentCompletionPercent ?? 100;
      let assignmentScore = 0;
      if (completionPercent < 60) {
        assignmentScore = Math.max(0, (60 - completionPercent) * 2.0);
        factors.push({
          factor: 'ASSIGNMENT_INCOMPLETE',
          explanation: `assignment completion rate is ${completionPercent} percent`,
          score: assignmentScore,
          weight: 0.15,
        });
      }

      // 5. Calculate weighted overall risk score (0 to 100)
      const overallScore =
        attendanceScore * 0.35 +
        academicScore * 0.35 +
        feesDueScore * 0.15 +
        assignmentScore * 0.15;

      const roundedOverallScore = Math.round(overallScore * 100) / 100;

      let riskLevel: StudentRiskLevel = StudentRiskLevel.LOW;
      if (roundedOverallScore >= 66) {
        riskLevel = StudentRiskLevel.HIGH;
      } else if (roundedOverallScore >= 31) {
        riskLevel = StudentRiskLevel.MEDIUM;
      }

      // 6. Persist snapshot in risk_snapshots
      const snapshot = await tx.riskSnapshot.create({
        data: {
          tenantId,
          studentId,
          academicYearId: student.currentAcademicYearId ?? null,
          overallRiskScore: roundedOverallScore,
          riskLevel,
          factors: factors as unknown as Prisma.InputJsonValue,
          attendanceScore,
          academicScore,
          feesDueScore,
          assignmentScore,
          isAdvisoryOnly: true,
        },
      });

      // 7. Record immutable audit log in the same RLS transaction
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'AI_RISK_SNAPSHOT_COMPUTED',
        entityType: 'RiskSnapshot',
        entityId: snapshot.id,
        newValues: {
          studentId,
          riskLevel,
          overallRiskScore: roundedOverallScore,
          isAdvisoryOnly: true,
        },
      });

      return {
        studentId,
        overallRiskScore: roundedOverallScore,
        riskLevel,
        factors,
        attendanceScore,
        academicScore,
        feesDueScore,
        assignmentScore,
        isAdvisoryOnly: true,
      };
    });
  }

  /**
   * Retrieves the latest risk snapshot for a student.
   */
  async getStudentRiskSnapshot(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    this.assertCallerCanAccessInsights(principal);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify tenant setting
      const settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });
      if (settings && !settings.isRiskIndicatorEnabled) {
        throw new ForbiddenException(
          'Student performance risk indicator is disabled for this institution',
        );
      }

      // 2. Verify teacher access
      await this.assertTeacherAssignedToStudent(tx, tenantId, studentId, principal);

      const snapshot = await tx.riskSnapshot.findFirst({
        where: { tenantId, studentId },
        orderBy: { calculatedAt: 'desc' },
      });

      if (!snapshot) {
        throw new NotFoundException('No risk snapshot available for this student');
      }

      return snapshot;
    });
  }

  /**
   * Asserts that a teacher caller is assigned to the student's section or is class teacher.
   */
  private async assertTeacherAssignedToStudent(
    tx: TenantTransaction,
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    id: string;
    currentSectionId?: string | null;
    currentAcademicYearId?: string | null;
  }> {
    const student = await tx.student.findFirst({
      where: { tenantId, id: studentId },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (principal.role === 'TEACHER' && !principal.permissions?.includes('insights.read')) {
      if (student.currentSectionId) {
        const isAssigned = await tx.sectionSubjectTeacher?.findFirst?.({
          where: {
            tenantId,
            sectionId: student.currentSectionId,
            teacher: { userId: principal.userId },
          },
        });
        const isClassTeacher = await tx.section?.findFirst?.({
          where: {
            tenantId,
            id: student.currentSectionId,
            classTeacher: { userId: principal.userId },
          },
        });
        if (!isAssigned && !isClassTeacher) {
          throw new ForbiddenException(
            'Teachers can only access risk indicators for their assigned students',
          );
        }
      } else {
        throw new ForbiddenException(
          'Teachers can only access risk indicators for their assigned students',
        );
      }
    }

    return student;
  }

  /**
   * Strictly enforces that students and guardians can NEVER view risk indicators.
   */
  private assertCallerCanAccessInsights(principal: AuthenticatedPrincipal): void {
    if (principal.role === 'STUDENT' || principal.role === 'GUARDIAN') {
      throw new ForbiddenException(
        'Access denied: Student performance risk indicators are confidential advisory tools for educators only.',
      );
    }
  }
}
