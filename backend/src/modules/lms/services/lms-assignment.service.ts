import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { LmsPublishStatus, LmsSubmissionStatus } from '@prisma/client';
import type {
  CreateAssignmentDto,
  UpdateAssignmentDto,
  SubmitAssignmentDto,
  GradeSubmissionDto,
} from '../dto/assignment.dto.js';
import { sanitizeLmsRichText } from '../utils/lms-html-sanitizer.js';
import { LmsCourseService } from './lms-course.service.js';

@Injectable()
export class LmsAssignmentService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
  ) {}

  /**
   * Creates an assignment with optional rubric criteria.
   */
  async createAssignment(
    tenantId: string,
    courseId: string,
    dto: CreateAssignmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) {
        throw new NotFoundException('Course not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, course, principal);

      const sanitizedDesc = sanitizeLmsRichText(dto.description);
      const sanitizedInstructions = dto.instructions ? sanitizeLmsRichText(dto.instructions) : null;

      const assignment = await tx.lmsAssignment.create({
        data: {
          tenantId,
          courseId,
          lessonId: dto.lessonId ?? null,
          title: dto.title,
          description: sanitizedDesc,
          instructions: sanitizedInstructions,
          totalPoints: dto.totalPoints,
          dueDate: new Date(dto.dueDate),
          allowLateSubmissions: dto.allowLateSubmissions ?? true,
          rubricCriteria: dto.rubricCriteria ? (dto.rubricCriteria as any) : undefined,
          attachmentStorageKey: dto.attachmentStorageKey ?? null,
          attachmentFileName: dto.attachmentFileName ?? null,
          attachmentMimeType: dto.attachmentMimeType ?? null,
          status: LmsPublishStatus.DRAFT,
          gradesReleased: false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_ASSIGNMENT_CREATED',
        entityType: 'LmsAssignment',
        entityId: assignment.id,
      });

      return assignment;
    });
  }

  /**
   * Updates an existing assignment.
   */
  async updateAssignment(
    tenantId: string,
    assignmentId: string,
    dto: UpdateAssignmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.lmsAssignment.findFirst({
        where: { tenantId, id: assignmentId },
        include: { course: true },
      });
      if (!assignment) {
        throw new NotFoundException('Assignment not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, assignment.course, principal);

      const updated = await tx.lmsAssignment.update({
        where: { tenantId_id: { tenantId, id: assignmentId } },
        data: {
          title: dto.title ?? undefined,
          description: dto.description ? sanitizeLmsRichText(dto.description) : undefined,
          instructions: dto.instructions ? sanitizeLmsRichText(dto.instructions) : undefined,
          totalPoints: dto.totalPoints ?? undefined,
          dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
          allowLateSubmissions: dto.allowLateSubmissions ?? undefined,
          rubricCriteria: dto.rubricCriteria ? (dto.rubricCriteria as any) : undefined,
          status: dto.status ?? undefined,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_ASSIGNMENT_UPDATED',
        entityType: 'LmsAssignment',
        entityId: assignment.id,
      });

      return updated;
    });
  }

  /**
   * Publishes an assignment so learners can view and submit.
   */
  async publishAssignment(
    tenantId: string,
    assignmentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.lmsAssignment.findFirst({
        where: { tenantId, id: assignmentId },
        include: { course: true },
      });
      if (!assignment) throw new NotFoundException('Assignment not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, assignment.course, principal);

      return tx.lmsAssignment.update({
        where: { tenantId_id: { tenantId, id: assignmentId } },
        data: { status: LmsPublishStatus.PUBLISHED },
      });
    });
  }

  /**
   * Releases grades for an assignment. Once released, learners can see marks & rubrics.
   */
  async releaseGrades(
    tenantId: string,
    assignmentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.lmsAssignment.findFirst({
        where: { tenantId, id: assignmentId },
        include: { course: true },
      });
      if (!assignment) throw new NotFoundException('Assignment not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, assignment.course, principal);

      const updated = await tx.lmsAssignment.update({
        where: { tenantId_id: { tenantId, id: assignmentId } },
        data: {
          gradesReleased: true,
          gradesReleasedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_GRADES_RELEASED',
        entityType: 'LmsAssignment',
        entityId: assignment.id,
      });

      return updated;
    });
  }

  /**
   * Student submits an assignment.
   */
  async submitAssignment(
    tenantId: string,
    assignmentId: string,
    dto: SubmitAssignmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      if (principal.role !== 'STUDENT') {
        throw new ForbiddenException('Only students can submit assignments');
      }

      const student = await tx.student.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!student) throw new ForbiddenException('Student profile not found');

      const assignment = await tx.lmsAssignment.findFirst({
        where: { tenantId, id: assignmentId },
        include: { course: true },
      });
      if (!assignment) throw new NotFoundException('Assignment not found');

      // Verify active enrollment in course's section
      const isEnrolled = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId: student.id,
          sectionId: assignment.course.sectionId,
          status: 'ACTIVE',
        },
      });
      if (!isEnrolled) {
        throw new ForbiddenException('You are not enrolled in the section for this assignment');
      }

      if (assignment.status !== LmsPublishStatus.PUBLISHED) {
        throw new BadRequestException('Assignment is not open for submission');
      }

      const now = new Date();
      const isLate = now > assignment.dueDate;
      if (isLate && !assignment.allowLateSubmissions) {
        throw new BadRequestException('The submission deadline has passed and late submissions are disallowed');
      }

      const sanitizedText = dto.submissionText ? sanitizeLmsRichText(dto.submissionText) : null;

      const submission = await tx.lmsSubmission.upsert({
        where: {
          tenantId_assignmentId_studentId: {
            tenantId,
            assignmentId,
            studentId: student.id,
          },
        },
        update: {
          submittedAt: now,
          submissionText: sanitizedText,
          attachmentKeysJson: dto.attachmentKeys ? (dto.attachmentKeys as any) : [],
          isLate,
          status: LmsSubmissionStatus.SUBMITTED,
        },
        create: {
          tenantId,
          assignmentId,
          studentId: student.id,
          submittedAt: now,
          submissionText: sanitizedText,
          attachmentKeysJson: dto.attachmentKeys ? (dto.attachmentKeys as any) : [],
          isLate,
          status: LmsSubmissionStatus.SUBMITTED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_ASSIGNMENT_SUBMITTED',
        entityType: 'LmsSubmission',
        entityId: submission.id,
      });

      return submission;
    });
  }

  /**
   * Teacher grades a student submission with rubric score breakdown.
   */
  async gradeSubmission(
    tenantId: string,
    submissionId: string,
    dto: GradeSubmissionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const submission = await tx.lmsSubmission.findFirst({
        where: { tenantId, id: submissionId },
        include: {
          assignment: { include: { course: true } },
        },
      });
      if (!submission) throw new NotFoundException('Submission not found');

      await this.courseService.assertTeacherCanEditCourse(
        tx,
        tenantId,
        submission.assignment.course,
        principal,
      );

      if (dto.gradePoints > submission.assignment.totalPoints) {
        throw new BadRequestException(
          `Grade points (${dto.gradePoints}) cannot exceed assignment total points (${submission.assignment.totalPoints})`,
        );
      }

      const graded = await tx.lmsSubmission.update({
        where: { tenantId_id: { tenantId, id: submissionId } },
        data: {
          gradePoints: dto.gradePoints,
          rubricScores: dto.rubricScores ? (dto.rubricScores as any) : undefined,
          feedback: dto.feedback ?? null,
          gradedById: principal.userId,
          gradedAt: new Date(),
          status: LmsSubmissionStatus.GRADED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_SUBMISSION_GRADED',
        entityType: 'LmsSubmission',
        entityId: submission.id,
      });

      return graded;
    });
  }

  /**
   * Retrieves an assignment by ID.
   * If grades are not released yet, students and guardians will have gradePoints and rubricScores redacted.
   */
  async getAssignment(
    tenantId: string,
    assignmentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.lmsAssignment.findFirst({
        where: { tenantId, id: assignmentId },
        include: {
          course: true,
          submissions: {
            where: { tenantId },
            include: {
              student: {
                select: { id: true, studentCode: true, nameEn: true, nameBn: true },
              },
            },
          },
        },
      });

      if (!assignment) throw new NotFoundException('Assignment not found');

      // Check student or guardian visibility
      if (principal.role === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!student) throw new ForbiddenException('Student profile not found');

        const isEnrolled = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: student.id,
            sectionId: assignment.course.sectionId,
            status: 'ACTIVE',
          },
        });
        if (!isEnrolled) {
          throw new ForbiddenException('Access denied: You are not enrolled in this section');
        }

        // Student only sees their own submission
        const ownSubmission = assignment.submissions.find((s) => s.studentId === student.id);
        const redactedSubmission = ownSubmission
          ? {
              ...ownSubmission,
              gradePoints: assignment.gradesReleased ? ownSubmission.gradePoints : null,
              rubricScores: assignment.gradesReleased ? ownSubmission.rubricScores : null,
              feedback: assignment.gradesReleased ? ownSubmission.feedback : null,
            }
          : null;

        return {
          ...assignment,
          submissions: redactedSubmission ? [redactedSubmission] : [],
        };
      }

      if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) throw new ForbiddenException('Guardian profile not found');

        const links = await tx.studentGuardian.findMany({
          where: { tenantId, guardianId: guardian.id },
          select: { studentId: true },
        });
        const linkedStudentIds = new Set(links.map((l) => l.studentId));

        const wardSubmissions = assignment.submissions
          .filter((s) => linkedStudentIds.has(s.studentId))
          .map((s) => ({
            ...s,
            gradePoints: assignment.gradesReleased ? s.gradePoints : null,
            rubricScores: assignment.gradesReleased ? s.rubricScores : null,
            feedback: assignment.gradesReleased ? s.feedback : null,
          }));

        return {
          ...assignment,
          submissions: wardSubmissions,
        };
      }

      return assignment;
    });
  }
}
