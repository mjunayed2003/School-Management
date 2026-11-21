import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { LmsProgressStatus, LmsPublishStatus } from '@prisma/client';
import { LmsCourseService } from './lms-course.service.js';

export interface StudentProgressSummary {
  studentId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  totalLessons: number;
  completedLessons: number;
  completionPercentage: number;
  lessons: Array<{
    lessonId: string;
    title: string;
    status: LmsProgressStatus;
    completedAt: Date | null;
    lastViewedAt: Date | null;
  }>;
}

@Injectable()
export class LmsProgressService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
  ) {}

  /**
   * Student marks a lesson as COMPLETED.
   */
  async markLessonCompleted(
    tenantId: string,
    lessonId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      if (principal.role !== 'STUDENT') {
        throw new ForbiddenException('Only students can record lesson progress');
      }

      const student = await tx.student.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!student) throw new ForbiddenException('Student profile not found');

      const lesson = await tx.lmsLesson.findFirst({
        where: { tenantId, id: lessonId },
        include: { course: true },
      });
      if (!lesson) throw new NotFoundException('Lesson not found');

      // Verify active enrollment
      const isEnrolled = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId: student.id,
          sectionId: lesson.course.sectionId,
          status: 'ACTIVE',
        },
      });
      if (!isEnrolled) {
        throw new ForbiddenException('You are not enrolled in the section for this lesson');
      }

      const progress = await tx.lmsLessonProgress.upsert({
        where: {
          tenantId_lessonId_studentId: {
            tenantId,
            lessonId,
            studentId: student.id,
          },
        },
        update: {
          status: LmsProgressStatus.COMPLETED,
          completedAt: new Date(),
        },
        create: {
          tenantId,
          courseId: lesson.courseId,
          lessonId,
          studentId: student.id,
          status: LmsProgressStatus.COMPLETED,
          completedAt: new Date(),
          lastViewedAt: new Date(),
        },
      });

      return progress;
    });
  }

  /**
   * Retrieves course progress for a specific student.
   * Enforces that students can only see their own progress, and guardians only see their linked child's progress.
   */
  async getStudentProgress(
    tenantId: string,
    courseId: string,
    requestedStudentId: string | undefined,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentProgressSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
        include: {
          modules: {
            where: { isPublished: true, deletedAt: null },
            include: {
              lessons: {
                where: { status: LmsPublishStatus.PUBLISHED, deletedAt: null },
                orderBy: { orderIndex: 'asc' },
              },
            },
          },
        },
      });
      if (!course) throw new NotFoundException('Course not found');

      let targetStudentId = requestedStudentId;

      if (principal.role === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!student) throw new ForbiddenException('Student profile not found');

        // Cannot request another student's progress
        if (targetStudentId && targetStudentId !== student.id) {
          throw new ForbiddenException('You can only view your own course progress');
        }
        targetStudentId = student.id;
      } else if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) throw new ForbiddenException('Guardian profile not found');

        if (!targetStudentId) {
          throw new BadRequestException('Student ID is required for guardian progress lookup');
        }

        // Verify that target student is linked to this guardian
        const isLinked = await tx.studentGuardian.findFirst({
          where: {
            tenantId,
            guardianId: guardian.id,
            studentId: targetStudentId,
          },
        });

        if (!isLinked) {
          throw new ForbiddenException(
            'Access denied: You can only view the progress of your own child',
          );
        }
      } else {
        // Teacher / Admin
        if (!targetStudentId) {
          throw new BadRequestException('Student ID is required');
        }
        await this.courseService.assertTeacherCanEditCourse(tx, tenantId, course, principal);
      }

      const student = await tx.student.findFirst({
        where: { tenantId, id: targetStudentId },
      });
      if (!student) throw new NotFoundException('Student not found');

      // Flatten published lessons
      const allLessons = course.modules.flatMap((m: any) => m.lessons);
      const totalLessons = allLessons.length;

      const progressRecords = await tx.lmsLessonProgress.findMany({
        where: {
          tenantId,
          courseId,
          studentId: targetStudentId,
        },
      });

      const progressMap = new Map(progressRecords.map((p) => [p.lessonId, p]));

      let completedCount = 0;
      const lessonSummaries = allLessons.map((l: any) => {
        const prog = progressMap.get(l.id);
        const status = prog?.status ?? LmsProgressStatus.NOT_STARTED;
        if (status === LmsProgressStatus.COMPLETED) completedCount++;

        return {
          lessonId: l.id,
          title: l.title,
          status,
          completedAt: prog?.completedAt ?? null,
          lastViewedAt: prog?.lastViewedAt ?? null,
        };
      });

      const completionPercentage =
        totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      return {
        studentId: student.id,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        totalLessons,
        completedLessons: completedCount,
        completionPercentage,
        lessons: lessonSummaries,
      };
    });
  }

  /**
   * Teacher progress dashboard: aggregate progress for all enrolled students in the course section.
   */
  async getSectionProgressDashboard(
    tenantId: string,
    courseId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
        include: {
          section: true,
          modules: {
            where: { isPublished: true, deletedAt: null },
            include: {
              lessons: {
                where: { status: LmsPublishStatus.PUBLISHED, deletedAt: null },
              },
            },
          },
        },
      });
      if (!course) throw new NotFoundException('Course not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, course, principal);

      const totalLessons = course.modules.flatMap((m: any) => m.lessons).length;

      // Find all actively enrolled students in section
      const enrollments = await tx.studentEnrollment.findMany({
        where: {
          tenantId,
          sectionId: course.sectionId,
          status: 'ACTIVE',
        },
        include: {
          student: {
            select: {
              id: true,
              studentCode: true,
              nameEn: true,
              nameBn: true,
              gender: true,
            },
          },
        },
        orderBy: { rollNumber: 'asc' },
      });

      const studentIds = enrollments.map((e) => e.studentId);

      const allProgress = await tx.lmsLessonProgress.findMany({
        where: {
          tenantId,
          courseId,
          studentId: { in: studentIds },
          status: LmsProgressStatus.COMPLETED,
        },
      });

      const completedCountPerStudent = new Map<string, number>();
      for (const p of allProgress) {
        completedCountPerStudent.set(
          p.studentId,
          (completedCountPerStudent.get(p.studentId) ?? 0) + 1,
        );
      }

      const rows = enrollments.map((e) => {
        const completed = completedCountPerStudent.get(e.studentId) ?? 0;
        const percentage =
          totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0;
        return {
          studentId: e.student.id,
          studentCode: e.student.studentCode,
          rollNumber: e.rollNumber,
          nameEn: e.student.nameEn,
          nameBn: e.student.nameBn,
          completedLessons: completed,
          totalLessons,
          completionPercentage: percentage,
        };
      });

      return {
        courseId: course.id,
        courseTitle: course.title,
        sectionName: course.section.name,
        totalLessons,
        enrolledStudentsCount: enrollments.length,
        students: rows,
      };
    });
  }
}
