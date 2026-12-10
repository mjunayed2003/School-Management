import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { LmsPublishStatus, type Prisma } from '@prisma/client';
import type { CreateCourseDto, UpdateCourseDto, CourseQueryDto } from '../dto/course.dto.js';
import { AcademicStructurePublicApi } from '../../academic-structure/academic-structure.public-api.js';

@Injectable()
export class LmsCourseService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AcademicStructurePublicApi)
    private readonly academicApi: AcademicStructurePublicApi,
  ) {}

  /**
   * Creates a new LMS course.
   * Can be created by an administrator with lms.manage or a teacher assigned to the section-subject.
   */
  async createCourse(tenantId: string, dto: CreateCourseDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify that teacher is assigned to section & subject if caller is a teacher
      if (principal.role === 'TEACHER' && !principal.permissions?.includes('lms.manage')) {
        const teacherProfile = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!teacherProfile || teacherProfile.id !== dto.teacherId) {
          throw new ForbiddenException('Teachers can only create courses assigned to themselves');
        }

        const isAssigned = await this.academicApi.isTeacherAssignedToSectionSubject(
          tenantId,
          dto.sectionId,
          dto.subjectId,
          dto.teacherId,
        );
        if (!isAssigned) {
          throw new ForbiddenException(
            'Teacher is not assigned to teach this subject in this section',
          );
        }
      }

      // 2. Create the course in DRAFT status
      const course = await tx.lmsCourse.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          termId: dto.termId ?? null,
          levelId: dto.levelId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
          title: dto.title,
          description: dto.description ?? null,
          status: LmsPublishStatus.DRAFT,
          isPublished: false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_COURSE_CREATED',
        entityType: 'LmsCourse',
        entityId: course.id,
      });

      return course;
    });
  }

  /**
   * Updates an existing course. Only the assigned instructor or lms.manage can update.
   */
  async updateCourse(
    tenantId: string,
    courseId: string,
    dto: UpdateCourseDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) {
        throw new NotFoundException('Course not found');
      }

      await this.assertTeacherCanEditCourse(tx, tenantId, course, principal);

      const updated = await tx.lmsCourse.update({
        where: { tenantId_id: { tenantId, id: courseId } },
        data: {
          title: dto.title ?? undefined,
          description: dto.description ?? undefined,
          teacherId: dto.teacherId ?? undefined,
          status: dto.status ?? undefined,
          isPublished: dto.status ? dto.status === LmsPublishStatus.PUBLISHED : undefined,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_COURSE_UPDATED',
        entityType: 'LmsCourse',
        entityId: course.id,
      });

      return updated;
    });
  }

  /**
   * Publishes or unpublishes a course.
   */
  async setPublishStatus(
    tenantId: string,
    courseId: string,
    status: LmsPublishStatus,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) {
        throw new NotFoundException('Course not found');
      }

      await this.assertTeacherCanEditCourse(tx, tenantId, course, principal);

      const updated = await tx.lmsCourse.update({
        where: { tenantId_id: { tenantId, id: courseId } },
        data: {
          status,
          isPublished: status === LmsPublishStatus.PUBLISHED,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_COURSE_STATUS_CHANGED',
        entityType: 'LmsCourse',
        entityId: course.id,
      });

      return updated;
    });
  }

  /**
   * Retrieves a course with role-based filtering:
   * - Students must be enrolled in the section and only see published modules/lessons that have reached releaseDate.
   * - Guardians must have a child enrolled in the section and also only see published content.
   * - Teachers must be assigned to the course or hold lms.manage.
   */
  async getCourse(tenantId: string, courseId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
        include: {
          subject: { select: { id: true, code: true, name: true, nameEn: true, nameBn: true } },
          section: { select: { id: true, name: true } },
          level: { select: { id: true, name: true, nameBn: true } },
          teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
          modules: {
            where: { deletedAt: null },
            orderBy: { orderIndex: 'asc' },
            include: {
              lessons: {
                where: { deletedAt: null },
                orderBy: { orderIndex: 'asc' },
                include: {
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
              },
            },
          },
          assignments: {
            where: { deletedAt: null },
            orderBy: { dueDate: 'asc' },
          },
          liveSessions: {
            orderBy: { scheduledStartTime: 'asc' },
          },
        },
      });

      if (!course) {
        throw new NotFoundException('Course not found');
      }

      const isManagerOrAdmin =
        ['ADMIN', 'SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER'].includes(principal.role) ||
        Boolean(principal.permissions?.includes('lms.manage'));

      // Check Student Enrollment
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
            sectionId: course.sectionId,
            status: 'ACTIVE',
          },
        });

        if (!isEnrolled) {
          throw new ForbiddenException(
            'Access denied: You are not enrolled in the section for this course',
          );
        }

        if (course.status !== LmsPublishStatus.PUBLISHED) {
          throw new NotFoundException('Course is not published');
        }

        return this.filterCourseForLearner(course);
      }

      // Check Guardian Linkage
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
        const studentIds = linkedGuardians.map((sg) => sg.studentId);

        const enrollment = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: { in: studentIds },
            sectionId: course.sectionId,
            status: 'ACTIVE',
          },
        });

        if (!enrollment) {
          throw new ForbiddenException(
            "Access denied: None of your children are enrolled in this course's section",
          );
        }

        if (course.status !== LmsPublishStatus.PUBLISHED) {
          throw new NotFoundException('Course is not published');
        }

        return this.filterCourseForLearner(course);
      }

      // Check Teacher Assignment
      if (principal.role === 'TEACHER' && !isManagerOrAdmin) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!teacher || teacher.id !== course.teacherId) {
          throw new ForbiddenException('Access denied: You are not the instructor for this course');
        }
      }

      return course;
    });
  }

  /**
   * Lists courses accessible to the authenticated principal.
   */
  async listCourses(tenantId: string, query: CourseQueryDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const isManagerOrAdmin =
        ['ADMIN', 'SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER'].includes(principal.role) ||
        Boolean(principal.permissions?.includes('lms.manage'));

      const where: Prisma.LmsCourseWhereInput = {
        tenantId,
        deletedAt: null,
      };

      if (query.sectionId) where.sectionId = query.sectionId;
      if (query.subjectId) where.subjectId = query.subjectId;
      if (query.teacherId) where.teacherId = query.teacherId;

      if (principal.role === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!student) return [];

        const enrollments = await tx.studentEnrollment.findMany({
          where: { tenantId, studentId: student.id, status: 'ACTIVE' },
          select: { sectionId: true },
        });
        const sectionIds = enrollments.map((e) => e.sectionId);

        where.sectionId = { in: sectionIds };
        where.status = LmsPublishStatus.PUBLISHED;
      } else if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) return [];

        const linkedGuardians = await tx.studentGuardian.findMany({
          where: { tenantId, guardianId: guardian.id },
          select: { studentId: true },
        });
        const studentIds = linkedGuardians.map((sg) => sg.studentId);

        const enrollments = await tx.studentEnrollment.findMany({
          where: {
            tenantId,
            studentId: { in: studentIds },
            status: 'ACTIVE',
          },
          select: { sectionId: true },
        });

        const sectionIds = Array.from(new Set(enrollments.map((e) => e.sectionId)));

        where.sectionId = { in: sectionIds };
        where.status = LmsPublishStatus.PUBLISHED;
      } else if (principal.role === 'TEACHER' && !isManagerOrAdmin) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!teacher) return [];
        where.teacherId = teacher.id;
        if (query.status) where.status = query.status;
      } else {
        // Admin / manager
        if (query.status) where.status = query.status;
      }

      return tx.lmsCourse.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          subject: { select: { id: true, code: true, name: true, nameEn: true, nameBn: true } },
          section: { select: { id: true, name: true } },
          level: { select: { id: true, name: true, nameBn: true } },
          teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
        },
      });
    });
  }

  /**
   * Validates that the teacher is authorized to edit the course.
   */
  async assertTeacherCanEditCourse(
    tx: TenantTx,
    tenantId: string,
    course: { teacherId: string },
    principal: AuthenticatedPrincipal,
  ) {
    if (
      ['ADMIN', 'SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER'].includes(principal.role) ||
      Boolean(principal.permissions?.includes('lms.manage'))
    ) {
      return;
    }

    if (principal.role !== 'TEACHER') {
      throw new ForbiddenException(
        'Only teachers or LMS administrators can modify course contents',
      );
    }

    const teacher = await tx.teacher.findFirst({
      where: { tenantId, userId: principal.userId },
    });
    if (!teacher || teacher.id !== course.teacherId) {
      throw new ForbiddenException(
        'You can only modify courses assigned to you as the primary instructor',
      );
    }
  }

  /**
   * Filters course content for students and guardians.
   * Strips unpublished modules, unpublished lessons, and scheduled lessons before releaseDate.
   */
  private filterCourseForLearner<
    T extends {
      modules?: Array<{
        isPublished: boolean;
        lessons?: Array<{ status: LmsPublishStatus; releaseDate?: Date | string | null }>;
      }>;
      assignments?: Array<{ status: LmsPublishStatus }>;
      liveSessions?: Array<{
        scheduledStartTime: Date | string;
        scheduledEndTime: Date | string;
        meetingUrl: string | null;
        meetingPassword: string | null;
      }>;
    },
  >(course: T) {
    const now = new Date();

    const filteredModules = (course.modules || [])
      .filter((m) => m.isPublished)
      .map((m) => {
        const filteredLessons = (m.lessons || []).filter((l) => {
          if (l.status !== LmsPublishStatus.PUBLISHED) return false;
          if (l.releaseDate && new Date(l.releaseDate) > now) return false;
          return true;
        });
        return {
          ...m,
          lessons: filteredLessons,
        };
      });

    const filteredAssignments = (course.assignments || []).filter(
      (a) => a.status === LmsPublishStatus.PUBLISHED,
    );

    const nowMs = now.getTime();
    const WINDOW_MS = 30 * 60 * 1000; // 30 minutes before scheduled start time

    const filteredLiveSessions = (course.liveSessions || []).map((session) => {
      const startMs = new Date(session.scheduledStartTime).getTime();
      const endMs = new Date(session.scheduledEndTime).getTime();
      const isWithinWindow = nowMs >= startMs - WINDOW_MS && nowMs <= endMs;

      return {
        ...session,
        meetingUrl: isWithinWindow ? session.meetingUrl : null,
        meetingPassword: isWithinWindow ? session.meetingPassword : null,
        isLinkAvailable: isWithinWindow,
      };
    });

    return {
      ...course,
      modules: filteredModules,
      assignments: filteredAssignments,
      liveSessions: filteredLiveSessions,
    };
  }
}
