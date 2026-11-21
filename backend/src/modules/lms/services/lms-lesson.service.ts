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
import { LmsPublishStatus, LmsVideoProvider } from '@prisma/client';
import type {
  CreateModuleDto,
  UpdateModuleDto,
  CreateLessonDto,
  UpdateLessonDto,
} from '../dto/lesson.dto.js';
import { sanitizeLmsRichText } from '../utils/lms-html-sanitizer.js';
import { validateLmsVideoUrl } from '../utils/video-validator.js';
import { LmsCourseService } from './lms-course.service.js';

@Injectable()
export class LmsLessonService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
  ) {}

  /**
   * Creates a new module inside a course.
   */
  async createModule(
    tenantId: string,
    courseId: string,
    dto: CreateModuleDto,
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

      const module = await tx.lmsModule.create({
        data: {
          tenantId,
          courseId,
          title: dto.title,
          description: dto.description ?? null,
          orderIndex: dto.orderIndex ?? 0,
          isPublished: false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_MODULE_CREATED',
        entityType: 'LmsModule',
        entityId: module.id,
      });

      return module;
    });
  }

  /**
   * Updates an existing module.
   */
  async updateModule(
    tenantId: string,
    moduleId: string,
    dto: UpdateModuleDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const module = await tx.lmsModule.findFirst({
        where: { tenantId, id: moduleId },
        include: { course: true },
      });
      if (!module) {
        throw new NotFoundException('Module not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, module.course, principal);

      const updated = await tx.lmsModule.update({
        where: { tenantId_id: { tenantId, id: moduleId } },
        data: {
          title: dto.title ?? undefined,
          description: dto.description ?? undefined,
          orderIndex: dto.orderIndex ?? undefined,
          isPublished: dto.isPublished ?? undefined,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_MODULE_UPDATED',
        entityType: 'LmsModule',
        entityId: module.id,
      });

      return updated;
    });
  }

  /**
   * Creates a lesson inside a module.
   * Sanitizes rich text content and validates video links against allowlist.
   */
  async createLesson(
    tenantId: string,
    moduleId: string,
    dto: CreateLessonDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const module = await tx.lmsModule.findFirst({
        where: { tenantId, id: moduleId },
        include: { course: true },
      });
      if (!module) {
        throw new NotFoundException('Module not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, module.course, principal);

      // Sanitize rich text
      const sanitizedContent = dto.content ? sanitizeLmsRichText(dto.content) : null;

      // Validate video URL if provided
      let videoProvider: LmsVideoProvider = LmsVideoProvider.NONE;
      let finalVideoUrl: string | null = null;
      if (dto.videoUrl) {
        const validated = validateLmsVideoUrl(dto.videoUrl);
        videoProvider = validated.provider;
        finalVideoUrl = validated.url;
      }

      const lesson = await tx.lmsLesson.create({
        data: {
          tenantId,
          courseId: module.courseId,
          moduleId,
          title: dto.title,
          summary: dto.summary ?? null,
          content: sanitizedContent,
          videoProvider,
          videoUrl: finalVideoUrl,
          orderIndex: dto.orderIndex ?? 0,
          status: LmsPublishStatus.DRAFT,
          releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_LESSON_CREATED',
        entityType: 'LmsLesson',
        entityId: lesson.id,
      });

      return lesson;
    });
  }

  /**
   * Updates an existing lesson.
   */
  async updateLesson(
    tenantId: string,
    lessonId: string,
    dto: UpdateLessonDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const lesson = await tx.lmsLesson.findFirst({
        where: { tenantId, id: lessonId },
        include: { course: true },
      });
      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, lesson.course, principal);

      let sanitizedContent: string | undefined = undefined;
      if (dto.content !== undefined) {
        sanitizedContent = dto.content ? sanitizeLmsRichText(dto.content) : '';
      }

      let videoProvider: LmsVideoProvider | undefined = undefined;
      let finalVideoUrl: string | null | undefined = undefined;
      if (dto.videoUrl !== undefined) {
        if (dto.videoUrl) {
          const validated = validateLmsVideoUrl(dto.videoUrl);
          videoProvider = validated.provider;
          finalVideoUrl = validated.url;
        } else {
          videoProvider = LmsVideoProvider.NONE;
          finalVideoUrl = null;
        }
      }

      const updated = await tx.lmsLesson.update({
        where: { tenantId_id: { tenantId, id: lessonId } },
        data: {
          title: dto.title ?? undefined,
          summary: dto.summary ?? undefined,
          content: sanitizedContent,
          videoProvider,
          videoUrl: finalVideoUrl,
          orderIndex: dto.orderIndex ?? undefined,
          status: dto.status ?? undefined,
          releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_LESSON_UPDATED',
        entityType: 'LmsLesson',
        entityId: lesson.id,
      });

      return updated;
    });
  }

  /**
   * Retrieves a lesson by ID.
   * Enforces enrollment checks for students/guardians, release dates, and auto-records VIEWED progress.
   */
  async getLesson(
    tenantId: string,
    lessonId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const lesson = await tx.lmsLesson.findFirst({
        where: { tenantId, id: lessonId },
        include: {
          course: true,
          module: true,
          attachments: {
            select: {
              id: true,
              title: true,
              fileName: true,
              fileSizeBytes: true,
              mimeType: true,
              createdAt: true,
            },
          },
        },
      });

      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      const isManagerOrAdmin =
        principal.role === 'ADMIN' ||
        principal.role === 'SUPER_ADMIN' ||
        Boolean(principal.permissions?.includes('lms.manage'));

      // Check student access
      if (principal.role === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!student) {
          throw new ForbiddenException('Student profile not found');
        }

        const isEnrolled = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: student.id,
            sectionId: lesson.course.sectionId,
            status: 'ACTIVE',
          },
        });
        if (!isEnrolled) {
          throw new ForbiddenException(
            'Access denied: You are not enrolled in the section for this course',
          );
        }

        // Unpublished / release check
        if (
          lesson.status !== LmsPublishStatus.PUBLISHED ||
          lesson.course.status !== LmsPublishStatus.PUBLISHED ||
          !lesson.module.isPublished
        ) {
          throw new NotFoundException('Lesson is not available');
        }

        if (lesson.releaseDate && new Date(lesson.releaseDate) > new Date()) {
          throw new ForbiddenException('This lesson has not been released yet');
        }

        // Auto-record VIEWED progress
        await tx.lmsLessonProgress.upsert({
          where: {
            tenantId_lessonId_studentId: {
              tenantId,
              lessonId,
              studentId: student.id,
            },
          },
          update: {
            lastViewedAt: new Date(),
          },
          create: {
            tenantId,
            courseId: lesson.courseId,
            lessonId,
            studentId: student.id,
            status: 'VIEWED',
            lastViewedAt: new Date(),
          },
        });

        return lesson;
      }

      // Check guardian access
      if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) {
          throw new ForbiddenException('Guardian profile not found');
        }

        const linkedGuardians = await tx.studentGuardian.findMany({
          where: { tenantId, guardianId: guardian.id },
          select: { studentId: true },
        });
        const studentIds = linkedGuardians.map((sg: any) => sg.studentId);

        const enrollment = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: { in: studentIds },
            sectionId: lesson.course.sectionId,
            status: 'ACTIVE',
          },
        });

        if (!enrollment) {
          throw new ForbiddenException('Access denied: None of your children are enrolled in this course');
        }

        if (
          lesson.status !== LmsPublishStatus.PUBLISHED ||
          lesson.course.status !== LmsPublishStatus.PUBLISHED ||
          !lesson.module.isPublished
        ) {
          throw new NotFoundException('Lesson is not available');
        }

        if (lesson.releaseDate && new Date(lesson.releaseDate) > new Date()) {
          throw new ForbiddenException('This lesson has not been released yet');
        }

        return lesson;
      }

      // Check teacher access
      if (principal.role === 'TEACHER' && !isManagerOrAdmin) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!teacher || teacher.id !== lesson.course.teacherId) {
          throw new ForbiddenException('Access denied: You are not assigned to this course');
        }
      }

      return lesson;
    });
  }
}
