import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { LmsPublishStatus, LmsProgressStatus } from '@prisma/client';

export interface CourseSummary {
  id: string;
  tenantId: string;
  title: string;
  sectionId: string;
  subjectId: string;
  teacherId: string;
  isPublished: boolean;
}

export interface StudentCourseProgressSummary {
  courseId: string;
  studentId: string;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
}

@Injectable()
export class LmsPublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Retrieves summary details of a course.
   */
  async getCourseSummary(
    tenantId: string,
    courseId: string,
  ): Promise<CourseSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) return null;

      return {
        id: course.id,
        tenantId: course.tenantId,
        title: course.title,
        sectionId: course.sectionId,
        subjectId: course.subjectId,
        teacherId: course.teacherId,
        isPublished: course.isPublished,
      };
    });
  }

  /**
   * Checks whether a student is enrolled in the section for this course.
   */
  async isStudentEnrolledInCourse(
    tenantId: string,
    studentId: string,
    courseId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) return false;

      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId,
          sectionId: course.sectionId,
          status: 'ACTIVE',
        },
      });

      return Boolean(enrollment);
    });
  }

  /**
   * Retrieves overall progress metrics for a student in a course.
   */
  async getStudentCourseProgress(
    tenantId: string,
    studentId: string,
    courseId: string,
  ): Promise<StudentCourseProgressProgressSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
        include: {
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
      if (!course) return null;

      const totalLessons = course.modules.flatMap((m: any) => m.lessons).length;
      const completedCount = await tx.lmsLessonProgress.count({
        where: {
          tenantId,
          courseId,
          studentId,
          status: LmsProgressStatus.COMPLETED,
        },
      });

      const percentage =
        totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      return {
        courseId,
        studentId,
        totalLessons,
        completedLessons: completedCount,
        percentage,
      };
    });
  }
}

type StudentCourseProgressProgressSummary = StudentCourseProgressSummary;
