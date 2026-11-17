import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ComponentScoreInput } from '../../grading/engine/index.js';
import { GradingPublicApi } from '../../grading/grading.public-api.js';
import type { ApproveAmendmentDto, RequestAmendmentDto } from '../dto/exams.dto.js';
import { ResultsComputationService } from './results-computation.service.js';

@Injectable()
export class ResultsAmendmentService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(GradingPublicApi)
    private readonly gradingPublicApi: GradingPublicApi,
    @Inject(ResultsComputationService)
    private readonly computationService: ResultsComputationService,
  ) {}

  /**
   * Request an amendment to a published exam result.
   * Creates a PENDING amendment record.
   */
  async requestAmendment(
    tenantId: string,
    dto: RequestAmendmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const result = await tx.examResult.findUnique({
        where: { tenantId_id: { tenantId, id: dto.examResultId } },
        include: {
          exam: true,
          student: true,
        },
      });

      if (!result) {
        throw new NotFoundException('Exam result not found');
      }

      if (!result.isPublished) {
        throw new BadRequestException('Cannot request amendment on an unpublished result');
      }

      // Check if there is already an active pending amendment for this result
      const pendingExisting = await tx.examResultAmendment.findFirst({
        where: {
          tenantId,
          examResultId: result.id,
          status: 'PENDING',
        },
      });

      if (pendingExisting) {
        throw new BadRequestException(
          'A pending amendment request already exists for this examination result',
        );
      }

      // Calculate preview of new result with updated marks
      const oldMarks = await tx.examMark.findMany({
        where: {
          tenantId,
          examId: result.examId,
          studentId: result.studentId,
        },
      });

      // Prepare updated mark structures
      const updatedMarksMap = new Map(dto.updatedMarks.map((u) => [u.subjectId, u.componentMarks]));

      const recomputedSubjects = oldMarks.map((m) => {
        const newComps = updatedMarksMap.get(m.subjectId);
        return {
          subjectId: m.subjectId,
          name: '', // filled during overall calculation
          components: newComps || ((m.componentMarks as unknown as ComponentScoreInput[]) ?? []),
        };
      });

      // Fetch subject details
      const subjectsWithNames = await Promise.all(
        recomputedSubjects.map(async (sub) => {
          const s = await tx.subject.findUnique({
            where: { tenantId_id: { tenantId, id: sub.subjectId } },
          });
          return {
            subjectId: sub.subjectId,
            name: s?.name || 'Subject',
            code: s?.code,
            isOptional: s?.isOptional || false,
            creditHours: s?.creditHours ? Number(s.creditHours) : 1,
            components: sub.components as ComponentScoreInput[],
          };
        }),
      );

      const previewOverall = await this.gradingPublicApi.calculateOverall(
        tenantId,
        result.gradingPolicyId,
        result.studentId,
        subjectsWithNames,
        result.student.currentRollNumber ?? undefined,
      );

      const amendment = await tx.examResultAmendment.create({
        data: {
          tenantId,
          examResultId: result.id,
          examId: result.examId,
          studentId: result.studentId,
          requestedById: principal.userId,
          status: 'PENDING',
          reason: dto.reason,
          oldMarksData: oldMarks as unknown as Prisma.InputJsonValue,
          newMarksData: dto.updatedMarks as unknown as Prisma.InputJsonValue,
          oldGpa: result.gpa,
          newGpa: previewOverall.gpa,
          oldLetterGrade: result.letterGrade,
          newLetterGrade: previewOverall.letterGrade,
        },
      });

      // Audit Log
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_RESULT_AMENDMENT_REQUESTED',
          entityType: 'ExamResultAmendment',
          entityId: amendment.id,
          newValues: {
            resultId: result.id,
            reason: dto.reason,
            oldGpa: result.gpa,
            newGpa: previewOverall.gpa,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-amend-req-${amendment.id}-${Date.now()}`,
        },
      });

      return amendment;
    });
  }

  /**
   * Approves or rejects a result amendment.
   * Segregation of duties: Requester cannot approve their own amendment!
   */
  async approveAmendment(
    tenantId: string,
    dto: ApproveAmendmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const amendment = await tx.examResultAmendment.findUnique({
        where: { tenantId_id: { tenantId, id: dto.amendmentId } },
        include: {
          examResult: true,
          exam: true,
        },
      });

      if (!amendment) {
        throw new NotFoundException('Amendment request not found');
      }

      if (amendment.status !== 'PENDING') {
        throw new BadRequestException(`Amendment is already ${amendment.status}`);
      }

      // 1. Maker-Checker Segregation of Duties: Approver CANNOT be the Requester!
      if (amendment.requestedById === principal.userId) {
        throw new ForbiddenException(
          'Segregation of duties violation: The requester of an amendment cannot approve it',
        );
      }

      if (dto.action === 'REJECT') {
        const rejected = await tx.examResultAmendment.update({
          where: { tenantId_id: { tenantId, id: amendment.id } },
          data: {
            status: 'REJECTED',
            approvedById: principal.userId,
            approvedAt: new Date(),
          },
        });

        const lastAudit = await tx.auditLog.findFirst({
          where: { tenantId },
          orderBy: { sequenceNumber: 'desc' },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: principal.userId,
            action: 'EXAM_RESULT_AMENDMENT_REJECTED',
            entityType: 'ExamResultAmendment',
            entityId: amendment.id,
            newValues: { reviewNote: dto.reviewNote },
            ipAddress: '127.0.0.1',
            sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
            hash: `audit-amend-rej-${amendment.id}-${Date.now()}`,
          },
        });

        return {
          amendment: rejected,
          updatedResult: null,
        };
      }

      // 2. Action === 'APPROVE': Apply marks and recompute result
      const newMarksData =
        (amendment.newMarksData as unknown as Array<{
          subjectId: string;
          componentMarks: ComponentScoreInput[];
        }>) || [];
      for (const item of newMarksData) {
        const subject = await tx.subject.findUnique({
          where: { tenantId_id: { tenantId, id: item.subjectId } },
        });
        if (!subject) continue;

        const components = item.componentMarks || [];
        const totalObt = components.reduce((sum, c) => sum + (c.obtainedMarks || 0), 0);

        const subCalc = await this.gradingPublicApi.calculateSubject(
          tenantId,
          amendment.exam.gradingPolicyId,
          {
            subjectId: item.subjectId,
            name: subject.name,
            code: subject.code,
            isOptional: subject.isOptional,
            creditHours: subject.creditHours ? Number(subject.creditHours) : 1,
            components,
          },
        );

        // Update exam mark
        const mark = await tx.examMark.findFirst({
          where: {
            tenantId,
            examId: amendment.examId,
            studentId: amendment.studentId,
            subjectId: item.subjectId,
          },
        });

        if (mark) {
          await tx.examMark.update({
            where: { tenantId_id: { tenantId, id: mark.id } },
            data: {
              componentMarks: components as unknown as Prisma.InputJsonValue,
              totalObtained: totalObt,
              gradePoint: subCalc.gradePoint,
              letterGrade: subCalc.letter,
              isPass: subCalc.isPass,
            },
          });
        }
      }

      // Recompute overall result
      const overall = await this.computationService.calculateStudentResult(
        tenantId,
        amendment.examId,
        amendment.studentId,
      );

      // Update ExamResult
      const updatedResult = await tx.examResult.update({
        where: { tenantId_id: { tenantId, id: amendment.examResultId } },
        data: {
          totalObtainedMarks: overall.totalObtainedMarks,
          totalMaxMarks: overall.totalMaxMarks,
          gpa: overall.gpa,
          letterGrade: overall.letterGrade,
          isPass: overall.isPass,
          tabulationData: overall as unknown as Prisma.InputJsonValue,
        },
      });

      // Update Amendment
      const approvedAmendment = await tx.examResultAmendment.update({
        where: { tenantId_id: { tenantId, id: amendment.id } },
        data: {
          status: 'APPROVED',
          approvedById: principal.userId,
          approvedAt: new Date(),
        },
      });

      // Audit Log with old and new values
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_RESULT_AMENDMENT_APPROVED',
          entityType: 'ExamResult',
          entityId: updatedResult.id,
          oldValues: {
            gpa: amendment.oldGpa,
            letterGrade: amendment.oldLetterGrade,
          },
          newValues: {
            gpa: overall.gpa,
            letterGrade: overall.letterGrade,
            amendmentId: amendment.id,
            reason: amendment.reason,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-amend-appr-${amendment.id}-${Date.now()}`,
        },
      });

      return {
        amendment: approvedAmendment,
        updatedResult,
      };
    });
  }

  async listAmendments(tenantId: string, examId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.examResultAmendment.findMany({
        where: {
          tenantId,
          ...(examId ? { examId } : {}),
        },
        include: {
          student: true,
          exam: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}
