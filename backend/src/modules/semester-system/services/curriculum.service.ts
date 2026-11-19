import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type {
  AddCoursePrerequisiteDto,
  CreateCurriculumCourseDto,
  CreateCurriculumDto,
} from '../dto/program-curriculum.dto.js';

@Injectable()
export class CurriculumService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createCurriculum(tenantId: string, dto: CreateCurriculumDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const program = await tx.academicProgram.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.programId,
          },
        },
      });

      if (!program) {
        throw new NotFoundException(`Academic program with ID ${dto.programId} not found`);
      }

      const existing = await tx.curriculum.findUnique({
        where: {
          tenantId_programId_regulationYear: {
            tenantId,
            programId: dto.programId,
            regulationYear: dto.regulationYear,
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Curriculum for regulation year ${dto.regulationYear} already exists for this program`,
        );
      }

      return tx.curriculum.create({
        data: {
          tenantId,
          programId: dto.programId,
          regulationYear: dto.regulationYear,
          nameEn: dto.nameEn.trim(),
          nameBn: dto.nameBn.trim(),
          minCreditPerSemester: dto.minCreditPerSemester,
          maxCreditPerSemester: dto.maxCreditPerSemester,
          totalCredits: dto.totalCredits,
          gradingScaleId: dto.gradingScaleId ?? null,
          gradingPolicyId: dto.gradingPolicyId ?? null,
          templateType: dto.templateType ?? 'NATIONAL_UNIVERSITY',
          retakePolicy: dto.retakePolicy ?? 'HIGHEST_GRADE',
          retakeGradeCap: dto.retakeGradeCap ?? 2.5,
          maxImprovementAttempts: dto.maxImprovementAttempts ?? 2,
          probationCgpaThreshold: dto.probationCgpaThreshold ?? 2.0,
        },
      });
    });
  }

  async getCurriculumById(tenantId: string, curriculumId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const curriculum = await tx.curriculum.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: curriculumId,
          },
        },
        include: {
          program: true,
          courses: {
            include: {
              prerequisites: true,
            },
            orderBy: [{ semesterNumber: 'asc' }, { courseCode: 'asc' }],
          },
        },
      });

      if (!curriculum) {
        throw new NotFoundException(`Curriculum with ID ${curriculumId} not found`);
      }

      return curriculum;
    });
  }

  async addCourseToCurriculum(tenantId: string, dto: CreateCurriculumCourseDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const curriculum = await tx.curriculum.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.curriculumId,
          },
        },
      });

      if (!curriculum) {
        throw new NotFoundException(`Curriculum with ID ${dto.curriculumId} not found`);
      }

      const existing = await tx.curriculumCourse.findUnique({
        where: {
          tenantId_curriculumId_courseCode: {
            tenantId,
            curriculumId: dto.curriculumId,
            courseCode: dto.courseCode.trim().toUpperCase(),
          },
        },
      });

      if (existing) {
        throw new ConflictException(`Course ${dto.courseCode} already exists in this curriculum`);
      }

      return tx.curriculumCourse.create({
        data: {
          tenantId,
          curriculumId: dto.curriculumId,
          courseCode: dto.courseCode.trim().toUpperCase(),
          courseTitleEn: dto.courseTitleEn.trim(),
          courseTitleBn: dto.courseTitleBn.trim(),
          creditHours: dto.creditHours,
          courseType: dto.courseType ?? 'THEORY',
          semesterNumber: dto.semesterNumber,
          isElective: dto.isElective ?? false,
          electiveGroupId: dto.electiveGroupId ?? null,
          continuousMaxMarks: dto.continuousMaxMarks ?? 40,
          theoryFinalMaxMarks: dto.theoryFinalMaxMarks ?? 60,
          practicalMaxMarks: dto.practicalMaxMarks ?? 0,
          passPercentageContinuous: dto.passPercentageContinuous ?? 40,
          passPercentageTheory: dto.passPercentageTheory ?? 40,
          passPercentagePractical: dto.passPercentagePractical ?? 40,
        },
      });
    });
  }

  async addCoursePrerequisite(tenantId: string, dto: AddCoursePrerequisiteDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const course = await tx.curriculumCourse.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.curriculumCourseId,
          },
        },
      });

      if (!course) {
        throw new NotFoundException(`Course with ID ${dto.curriculumCourseId} not found`);
      }

      const existing = await tx.coursePrerequisite.findUnique({
        where: {
          tenantId_curriculumCourseId_prerequisiteCourseCode: {
            tenantId,
            curriculumCourseId: dto.curriculumCourseId,
            prerequisiteCourseCode: dto.prerequisiteCourseCode.trim().toUpperCase(),
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Prerequisite ${dto.prerequisiteCourseCode} already added to course ${course.courseCode}`,
        );
      }

      return tx.coursePrerequisite.create({
        data: {
          tenantId,
          curriculumCourseId: dto.curriculumCourseId,
          prerequisiteCourseCode: dto.prerequisiteCourseCode.trim().toUpperCase(),
          minGradePoint: dto.minGradePoint ?? 2.0,
        },
      });
    });
  }

  async getCoursePrerequisites(tenantId: string, curriculumCourseId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.coursePrerequisite.findMany({
        where: {
          tenantId,
          curriculumCourseId,
        },
      });
    });
  }

  async listCurriculumCourses(tenantId: string, curriculumId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.curriculumCourse.findMany({
        where: { tenantId, curriculumId },
        include: { prerequisites: true },
        orderBy: [{ semesterNumber: 'asc' }, { courseCode: 'asc' }],
      });
    });
  }
}
