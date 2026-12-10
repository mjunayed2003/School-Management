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
import { GradingPublicApi } from '../../grading/grading.public-api.js';
import type { BulkMarksEntryInput, ReviewMarksSubmissionDto } from '../dto/exams.dto.js';
import type { ExamComponentDistribution } from '../exams.types.js';

@Injectable()
export class MarksEntryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(GradingPublicApi)
    private readonly gradingPublicApi: GradingPublicApi,
  ) {}

  /**
   * Bulk marks entry by the assigned subject teacher.
   * Validates teacher assignment against SectionSubjectTeacher.
   * Validates component marks against max marks.
   */
  async enterMarksBulk(
    tenantId: string,
    dto: BulkMarksEntryInput,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Fetch exam schedule
      const schedule = await tx.examSchedule.findUnique({
        where: { tenantId_id: { tenantId, id: dto.examScheduleId } },
        include: {
          exam: true,
          subject: true,
        },
      });

      if (!schedule) {
        throw new NotFoundException('Exam schedule not found');
      }

      // Check if results are already published for this exam
      const publishedCount = await tx.examResult.count({
        where: {
          tenantId,
          examId: schedule.examId,
          isPublished: true,
        },
      });
      if (publishedCount > 0) {
        throw new ForbiddenException(
          'Results for this examination are already published. Modifications require formal amendment flow.',
        );
      }

      // 2. Authorization check: Assigned Subject Teacher check
      const role = (principal.role ?? '').toUpperCase();
      const isAdminOrOwner =
        role === 'SUPER_ADMIN' || role === 'OWNER' || role === 'ADMIN' || role === 'PRINCIPAL';

      let teacherId = '';
      if (!isAdminOrOwner) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });

        if (!teacher) {
          throw new ForbiddenException('Teacher profile not found for authenticated user');
        }
        teacherId = teacher.id;

        // If schedule has a specific section, verify teacher is assigned to it
        if (schedule.sectionId) {
          const assignment = await tx.sectionSubjectTeacher.findFirst({
            where: {
              tenantId,
              sectionId: schedule.sectionId,
              subjectId: schedule.subjectId,
              teacherId: teacher.id,
            },
          });

          if (!assignment) {
            throw new ForbiddenException(
              'Access denied: You are not assigned to teach this subject for the specified section',
            );
          }
        } else {
          // If schedule is level-wide, verify teacher is assigned to this subject in at least one section
          const assignment = await tx.sectionSubjectTeacher.findFirst({
            where: {
              tenantId,
              subjectId: schedule.subjectId,
              teacherId: teacher.id,
            },
          });

          if (!assignment) {
            throw new ForbiddenException(
              'Access denied: You are not assigned to teach this subject',
            );
          }
        }
      } else {
        // Admin / Principal actor: resolve their Teacher profile or any active tenant teacher for FK safety
        const ownTeacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId, deletedAt: null },
        });
        if (ownTeacher) {
          teacherId = ownTeacher.id;
        } else {
          const fallbackTeacher = await tx.teacher.findFirst({
            where: { tenantId, deletedAt: null },
            select: { id: true },
          });
          teacherId = fallbackTeacher?.id ?? '';
        }
      }

      // 3. Check existing submission status (if LOCKED, reject edits)
      const existingSubmission = await tx.examMarksSubmission.findFirst({
        where: {
          tenantId,
          examScheduleId: schedule.id,
          ...(schedule.sectionId ? { sectionId: schedule.sectionId } : {}),
          subjectId: schedule.subjectId,
        },
      });

      if (existingSubmission && existingSubmission.status === 'LOCKED') {
        throw new ForbiddenException('Marks submission is locked and cannot be modified');
      }

      // 4. Validate marks distribution limits
      const distribution =
        (schedule.marksDistribution as unknown as ExamComponentDistribution[]) || [];
      const compMaxMap = new Map<string, number>();
      for (const comp of distribution) {
        compMaxMap.set(comp.id, comp.maxMarks);
      }

      // 5. Process and validate student marks
      const processedMarks = [];
      for (const entry of dto.marks) {
        // Verify student exists and belongs to tenant
        const student = await tx.student.findUnique({
          where: { tenantId_id: { tenantId, id: entry.studentId } },
        });
        if (!student) {
          throw new NotFoundException(`Student ${entry.studentId} not found`);
        }

        let studentTotalObtained = 0;

        const validatedComponents = entry.componentMarks.map((c) => {
          const maxAllowed = compMaxMap.get(c.componentId) ?? c.maxMarks;
          if (c.obtainedMarks > maxAllowed) {
            throw new BadRequestException(
              `Obtained marks (${c.obtainedMarks / 100}) for component '${c.name}' exceeds maximum allowed marks (${maxAllowed / 100})`,
            );
          }

          const isAbsent = entry.isAbsent || c.isAbsent || false;
          const isWithheld = entry.isWithheld || c.isWithheld || false;
          const obtainedMarks = isAbsent ? 0 : c.obtainedMarks;

          studentTotalObtained += obtainedMarks;

          return {
            componentId: c.componentId,
            name: c.name,
            maxMarks: maxAllowed,
            obtainedMarks,
            passMarks: c.passMarks,
            isAbsent,
            isWithheld,
          };
        });

        if (studentTotalObtained > schedule.maxMarks) {
          throw new BadRequestException(
            `Total obtained marks (${studentTotalObtained / 100}) exceeds maximum schedule marks (${schedule.maxMarks / 100})`,
          );
        }

        // Calculate single subject grade via GradingPublicApi
        const subjectCalculation = await this.gradingPublicApi.calculateSubject(
          tenantId,
          schedule.exam.gradingPolicyId,
          {
            subjectId: schedule.subjectId,
            name: schedule.subject.name,
            code: schedule.subject.code,
            isOptional: schedule.subject.isOptional,
            creditHours: schedule.subject.creditHours ? Number(schedule.subject.creditHours) : 1,
            components: validatedComponents,
          },
        );

        processedMarks.push({
          studentId: entry.studentId,
          componentMarks: validatedComponents,
          totalObtained: studentTotalObtained,
          totalMax: schedule.maxMarks,
          gradePoint: subjectCalculation.gradePoint,
          letterGrade: subjectCalculation.letter,
          isPass: subjectCalculation.isPass,
          isAbsent: entry.isAbsent || false,
          isWithheld: entry.isWithheld || false,
        });
      }

      // 6. Save marks and update submission status
      const submissionStatus = dto.saveAsDraft ? 'DRAFT' : 'SUBMITTED';

      let resolvedSectionId = schedule.sectionId ?? '';
      if (!resolvedSectionId && tx.section?.findFirst) {
        const levelSection = await tx.section.findFirst({
          where: { tenantId, levelId: schedule.levelId, deletedAt: null },
          select: { id: true },
        });
        resolvedSectionId = levelSection?.id ?? '';
      }

      let submissionRecord: { id: string; status: string } | null = null;
      if (existingSubmission) {
        submissionRecord = await tx.examMarksSubmission.update({
          where: { tenantId_id: { tenantId, id: existingSubmission.id } },
          data: {
            status: submissionStatus,
            submittedAt: dto.saveAsDraft ? null : new Date(),
            submittedById: dto.saveAsDraft ? null : principal.userId,
          },
        });
      } else if (resolvedSectionId && teacherId) {
        submissionRecord = await tx.examMarksSubmission.create({
          data: {
            tenantId,
            examId: schedule.examId,
            examScheduleId: schedule.id,
            sectionId: resolvedSectionId,
            subjectId: schedule.subjectId,
            teacherId,
            status: submissionStatus,
            submittedAt: dto.saveAsDraft ? null : new Date(),
            submittedById: dto.saveAsDraft ? null : principal.userId,
          },
        });
      }

      // Upsert individual student marks
      for (const m of processedMarks) {
        const existingMark = await tx.examMark.findFirst({
          where: {
            tenantId,
            examId: schedule.examId,
            examScheduleId: schedule.id,
            studentId: m.studentId,
          },
        });

        if (existingMark) {
          await tx.examMark.update({
            where: { tenantId_id: { tenantId, id: existingMark.id } },
            data: {
              componentMarks: m.componentMarks as unknown as Prisma.InputJsonValue,
              totalObtained: m.totalObtained,
              totalMax: m.totalMax,
              gradePoint: m.gradePoint,
              letterGrade: m.letterGrade,
              isPass: m.isPass,
              isAbsent: m.isAbsent,
              isWithheld: m.isWithheld,
              enteredById: principal.userId,
            },
          });
        } else {
          await tx.examMark.create({
            data: {
              tenantId,
              examId: schedule.examId,
              examScheduleId: schedule.id,
              studentId: m.studentId,
              subjectId: schedule.subjectId,
              componentMarks: m.componentMarks as unknown as Prisma.InputJsonValue,
              totalObtained: m.totalObtained,
              totalMax: m.totalMax,
              gradePoint: m.gradePoint,
              letterGrade: m.letterGrade,
              isPass: m.isPass,
              isAbsent: m.isAbsent,
              isWithheld: m.isWithheld,
              enteredById: principal.userId,
            },
          });
        }
      }

      // Append-only audit record
      const auditEntityId = submissionRecord?.id ?? schedule.id;
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_MARKS_ENTERED',
          entityType: 'ExamMarksSubmission',
          entityId: auditEntityId,
          newValues: {
            scheduleId: schedule.id,
            status: submissionStatus,
            studentCount: processedMarks.length,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-marks-${auditEntityId}-${Date.now()}`,
        },
      });

      return {
        submission: submissionRecord,
        savedStudentMarksCount: processedMarks.length,
        status: submissionStatus,
      };
    });
  }

  /**
   * Review submitted marks by class teacher, head of department, or principal.
   */
  async reviewMarksSubmission(
    tenantId: string,
    dto: ReviewMarksSubmissionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const submission = await tx.examMarksSubmission.findUnique({
        where: { tenantId_id: { tenantId, id: dto.submissionId } },
      });

      if (!submission) {
        throw new NotFoundException('Marks submission not found');
      }

      if (submission.status === 'DRAFT') {
        throw new BadRequestException(
          'Cannot review draft marks. Teacher must submit marks first.',
        );
      }

      const updated = await tx.examMarksSubmission.update({
        where: { tenantId_id: { tenantId, id: submission.id } },
        data: {
          status: dto.status,
          reviewedAt: new Date(),
          reviewedById: principal.userId,
          reviewNotes: dto.reviewNotes ?? null,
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
          action: 'EXAM_MARKS_REVIEWED',
          entityType: 'ExamMarksSubmission',
          entityId: updated.id,
          newValues: {
            oldStatus: submission.status,
            newStatus: dto.status,
            reviewNotes: dto.reviewNotes,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-review-${updated.id}-${Date.now()}`,
        },
      });

      return updated;
    });
  }

  /**
   * List marks for a schedule (for teacher / administrative view).
   */
  async getMarksForSchedule(tenantId: string, examScheduleId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const schedule = await tx.examSchedule.findUnique({
        where: { tenantId_id: { tenantId, id: examScheduleId } },
        include: {
          exam: true,
          subject: true,
          level: true,
          section: true,
          submissions: true,
          marks: {
            include: {
              student: true,
            },
            orderBy: { student: { currentRollNumber: 'asc' } },
          },
        },
      });

      if (!schedule) {
        throw new NotFoundException('Exam schedule not found');
      }

      return schedule;
    });
  }
}
