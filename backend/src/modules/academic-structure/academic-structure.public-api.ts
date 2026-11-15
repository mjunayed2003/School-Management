import { Inject, Injectable } from '@nestjs/common';
import { AcademicStructureService } from './services/academic-structure.service.js';

@Injectable()
export class AcademicStructurePublicApi {
  constructor(
    @Inject(AcademicStructureService)
    private readonly academicService: AcademicStructureService,
  ) {}

  /**
   * Retrieves the currently active academic year for a tenant.
   */
  async getActiveAcademicYear(tenantId: string) {
    return this.academicService.getActiveAcademicYear(tenantId);
  }

  /**
   * Retrieves academic year by ID.
   */
  async getAcademicYearById(tenantId: string, id: string) {
    return this.academicService.getAcademicYearById(tenantId, id);
  }

  /**
   * Lists sections belonging to a level and/or academic year.
   */
  async listSections(tenantId: string, levelId?: string, academicYearId?: string) {
    return this.academicService.listSections(tenantId, levelId, academicYearId);
  }

  /**
   * Lists all levels for a tenant.
   */
  async listLevels(tenantId: string) {
    return this.academicService.listLevels(tenantId);
  }

  /**
   * Lists subjects assigned to a specific level.
   */
  async listLevelSubjects(tenantId: string, levelId: string) {
    return this.academicService.listLevelSubjects(tenantId, levelId);
  }

  /**
   * Verifies if a teacher is assigned to a section subject.
   */
  async isTeacherAssignedToSectionSubject(
    tenantId: string,
    sectionId: string,
    subjectId: string,
    teacherId: string,
  ): Promise<boolean> {
    const teachers = await this.academicService.listSectionSubjectTeachers(tenantId, sectionId);
    return teachers.some((t) => t.subjectId === subjectId && t.teacherId === teacherId);
  }
}
