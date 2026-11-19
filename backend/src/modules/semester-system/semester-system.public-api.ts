import { Inject, Injectable } from '@nestjs/common';
import { CurriculumService } from './services/curriculum.service.js';
import { CourseOfferingService } from './services/course-offering.service.js';
import { ProgramsService } from './services/programs.service.js';
import { TenantDbService, type TenantTx } from '../../core/database/tenant-db.service.js';

@Injectable()
export class SemesterSystemPublicApi {
  constructor(
    @Inject(CurriculumService)
    private readonly curriculumService: CurriculumService,
    @Inject(CourseOfferingService)
    private readonly offeringService: CourseOfferingService,
    @Inject(ProgramsService)
    private readonly programsService: ProgramsService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getCurriculumById(tenantId: string, curriculumId: string) {
    return this.curriculumService.getCurriculumById(tenantId, curriculumId);
  }

  async getCoursePrerequisites(tenantId: string, curriculumCourseId: string) {
    return this.curriculumService.getCoursePrerequisites(tenantId, curriculumCourseId);
  }

  async getCourseOffering(tenantId: string, offeringId: string) {
    return this.offeringService.getCourseOfferingById(tenantId, offeringId);
  }

  async reserveCourseOfferingSeat(tenantId: string, offeringId: string, tx?: TenantTx) {
    return this.offeringService.reserveSeat(tenantId, offeringId, tx);
  }

  async releaseCourseOfferingSeat(tenantId: string, offeringId: string, tx?: TenantTx) {
    return this.offeringService.releaseSeat(tenantId, offeringId, tx);
  }

  /**
   * Retrieves all courses previously passed by a student (grade point > 0).
   */
  async getStudentPassedCourses(tenantId: string, studentId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const grades = await tx.studentCourseGrade.findMany({
        where: {
          tenantId,
          studentId,
          gradePoint: { gt: 0 },
        },
        include: {
          curriculumCourse: true,
        },
      });

      return grades.map((g) => ({
        courseCode: g.curriculumCourse.courseCode,
        curriculumCourseId: g.curriculumCourseId,
        gradePoint: Number(g.gradePoint),
        letterGrade: g.letterGrade,
      }));
    });
  }

  async getProgramById(tenantId: string, programId: string) {
    return this.programsService.getProgramById(tenantId, programId);
  }
}
