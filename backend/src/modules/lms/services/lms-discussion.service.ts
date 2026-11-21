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
import { LmsModerationStatus } from '@prisma/client';
import type {
  CreateDiscussionQuestionDto,
  CreateDiscussionReplyDto,
  ReportDiscussionDto,
  ModerateDiscussionDto,
} from '../dto/discussion.dto.js';
import { scanForAbuse } from '../../messaging/utils/abuse-filter.util.js';
import { sanitizeLmsRichText } from '../utils/lms-html-sanitizer.js';
import { LmsCourseService } from './lms-course.service.js';

interface RateLimitEntry {
  timestamps: number[];
}

@Injectable()
export class LmsDiscussionService {
  // In-memory sliding window rate limiter: max 5 posts per minute per user
  private readonly rateLimits = new Map<string, RateLimitEntry>();
  private readonly RATE_LIMIT_WINDOW_MS = 60 * 1000;
  private readonly MAX_POSTS_PER_WINDOW = 5;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
  ) {}

  private checkRateLimit(userId: string) {
    const now = Date.now();
    const entry = this.rateLimits.get(userId) ?? { timestamps: [] };
    // Filter timestamps within the current window
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < this.RATE_LIMIT_WINDOW_MS);

    if (entry.timestamps.length >= this.MAX_POSTS_PER_WINDOW) {
      throw new BadRequestException(
        'Discussion rate limit exceeded. Please wait a minute before posting again.',
      );
    }

    entry.timestamps.push(now);
    this.rateLimits.set(userId, entry);
  }

  /**
   * Posts a discussion question in a course.
   * Moderated with bilingual abuse detection.
   * Direct messaging between students is strictly impossible.
   */
  async askQuestion(
    tenantId: string,
    courseId: string,
    dto: CreateDiscussionQuestionDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.checkRateLimit(principal.userId);

    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) throw new NotFoundException('Course not found');

      // Verify access to course
      await this.assertCourseAccess(tx, tenantId, course.sectionId, principal);

      // Abuse scanning
      const abuseCheckTitle = scanForAbuse(dto.title);
      if (abuseCheckTitle.isAbusive) {
        throw new BadRequestException(
          'Discussion question title contains inappropriate language or profanity',
        );
      }

      const abuseCheckContent = scanForAbuse(dto.content);
      if (abuseCheckContent.isAbusive) {
        throw new BadRequestException(
          'Discussion question content contains inappropriate language or profanity',
        );
      }

      const sanitizedContent = sanitizeLmsRichText(dto.content);

      // Resolve author display name
      const authorName = await this.resolveAuthorName(tx, tenantId, principal);

      const question = await tx.lmsDiscussionQuestion.create({
        data: {
          tenantId,
          courseId,
          lessonId: dto.lessonId ?? null,
          authorUserId: principal.userId,
          authorRole: principal.role,
          authorName,
          title: dto.title,
          content: sanitizedContent,
          status: LmsModerationStatus.APPROVED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_DISCUSSION_QUESTION_POSTED',
        entityType: 'LmsDiscussionQuestion',
        entityId: question.id,
      });

      return question;
    });
  }

  /**
   * Replies to an existing question.
   */
  async replyQuestion(
    tenantId: string,
    questionId: string,
    dto: CreateDiscussionReplyDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.checkRateLimit(principal.userId);

    return this.tenantDb.run(tenantId, async (tx) => {
      const question = await tx.lmsDiscussionQuestion.findFirst({
        where: { tenantId, id: questionId },
        include: { course: true },
      });
      if (!question) throw new NotFoundException('Discussion question not found');

      if (question.isClosed) {
        throw new BadRequestException('This discussion thread has been closed');
      }

      await this.assertCourseAccess(tx, tenantId, question.course.sectionId, principal);

      const abuseCheck = scanForAbuse(dto.content);
      if (abuseCheck.isAbusive) {
        throw new BadRequestException(
          'Reply content contains inappropriate language or profanity',
        );
      }

      const sanitizedContent = sanitizeLmsRichText(dto.content);
      const authorName = await this.resolveAuthorName(tx, tenantId, principal);
      const isTeacherAnswer = principal.role === 'TEACHER';

      const reply = await tx.lmsDiscussionReply.create({
        data: {
          tenantId,
          questionId,
          authorUserId: principal.userId,
          authorRole: principal.role,
          authorName,
          content: sanitizedContent,
          isTeacherAnswer,
          status: LmsModerationStatus.APPROVED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_DISCUSSION_REPLY_POSTED',
        entityType: 'LmsDiscussionReply',
        entityId: reply.id,
      });

      return reply;
    });
  }

  /**
   * Lists discussion questions for a course.
   */
  async listQuestions(
    tenantId: string,
    courseId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) throw new NotFoundException('Course not found');

      await this.assertCourseAccess(tx, tenantId, course.sectionId, principal);

      return tx.lmsDiscussionQuestion.findMany({
        where: {
          tenantId,
          courseId,
          deletedAt: null,
          status: { not: LmsModerationStatus.HIDDEN },
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: {
          replies: {
            where: {
              tenantId,
              deletedAt: null,
              status: { not: LmsModerationStatus.HIDDEN },
            },
            orderBy: [{ isTeacherAnswer: 'desc' }, { createdAt: 'asc' }],
          },
        },
      });
    });
  }

  /**
   * Reports a discussion question or reply for moderation review.
   */
  async reportDiscussion(
    tenantId: string,
    dto: ReportDiscussionDto,
    options: { questionId?: string; replyId?: string },
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      if (!options.questionId && !options.replyId) {
        throw new BadRequestException('Either questionId or replyId must be specified');
      }

      const report = await tx.lmsDiscussionReport.create({
        data: {
          tenantId,
          questionId: options.questionId ?? null,
          replyId: options.replyId ?? null,
          reportedByUserId: principal.userId,
          reason: dto.reason,
          status: 'PENDING',
        },
      });

      // Automatically flag entity if multiple reports exist
      if (options.questionId) {
        const count = await tx.lmsDiscussionReport.count({
          where: { tenantId, questionId: options.questionId },
        });
        if (count >= 2) {
          await tx.lmsDiscussionQuestion.update({
            where: { tenantId_id: { tenantId, id: options.questionId } },
            data: { status: LmsModerationStatus.FLAGGED },
          });
        }
      }

      return report;
    });
  }

  /**
   * Moderates a discussion thread (pin, close, hide/approve).
   */
  async moderateQuestion(
    tenantId: string,
    questionId: string,
    dto: ModerateDiscussionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const question = await tx.lmsDiscussionQuestion.findFirst({
        where: { tenantId, id: questionId },
        include: { course: true },
      });
      if (!question) throw new NotFoundException('Discussion question not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, question.course, principal);

      const updated = await tx.lmsDiscussionQuestion.update({
        where: { tenantId_id: { tenantId, id: questionId } },
        data: {
          status: dto.status ?? undefined,
          isPinned: dto.isPinned ?? undefined,
          isClosed: dto.isClosed ?? undefined,
        },
      });

      return updated;
    });
  }

  private async assertCourseAccess(
    tx: any,
    tenantId: string,
    sectionId: string,
    principal: AuthenticatedPrincipal,
  ) {
    if (
      principal.role === 'ADMIN' ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'TEACHER' ||
      Boolean(principal.permissions?.includes('lms.manage'))
    ) {
      return;
    }

    if (principal.role === 'STUDENT') {
      const student = await tx.student.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!student) throw new ForbiddenException('Student profile not found');

      const isEnrolled = await tx.studentEnrollment.findFirst({
        where: { tenantId, studentId: student.id, sectionId, status: 'ACTIVE' },
      });
      if (!isEnrolled) {
        throw new ForbiddenException('You are not enrolled in this course');
      }
      return;
    }

    if (principal.role === 'GUARDIAN') {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!guardian) throw new ForbiddenException('Guardian profile not found');

      const linkedGuardians = await tx.studentGuardian.findMany({
        where: { tenantId, guardianId: guardian.id },
        select: { studentId: true },
      });
      const studentIds = linkedGuardians.map((sg: any) => sg.studentId);

      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId: { in: studentIds },
          sectionId,
          status: 'ACTIVE',
        },
      });

      if (!enrollment) {
        throw new ForbiddenException('None of your children are enrolled in this course');
      }
      return;
    }

    throw new ForbiddenException('Unauthorized to participate in course discussions');
  }

  private async resolveAuthorName(
    tx: any,
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<string> {
    if (principal.role === 'STUDENT') {
      const student = await tx.student.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      return student ? student.nameEn : 'Student';
    }
    if (principal.role === 'TEACHER') {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      return teacher ? `${teacher.nameEn} (${teacher.designation})` : 'Teacher';
    }
    return principal.role;
  }
}
