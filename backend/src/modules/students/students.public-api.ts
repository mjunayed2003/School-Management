import type { CreateStudentDto } from './dto/student.dto.js';
import type { StudentProfile } from './students.types.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export interface StudentSummary {
  id: string;
  tenantId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  gender: string;
  dateOfBirth: string;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
  currentRollNumber?: string | null;
  status: string;
}

export interface StudentsPublicService {
  getStudentByUserId(tenantId: string, userId: string): Promise<StudentSummary | null>;
  getStudentById(tenantId: string, studentId: string): Promise<StudentSummary | null>;
  getLinkedGuardianIdsForStudent(tenantId: string, studentId: string): Promise<string[]>;
  createStudent(
    tenantId: string,
    dto: CreateStudentDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentProfile>;
  listStudentsBySection(
    tenantId: string,
    academicYearId: string,
    levelId: string,
    sectionId?: string,
  ): Promise<StudentSummary[]>;
  createEnrollment(
    tenantId: string,
    data: {
      studentId: string;
      academicYearId: string;
      levelId: string;
      sectionId: string;
      rollNumber: string;
    },
    principal?: AuthenticatedPrincipal,
  ): Promise<string>;
  updateStudentPlacement(
    tenantId: string,
    studentId: string,
    data: {
      currentAcademicYearId?: string;
      currentLevelId?: string;
      currentSectionId?: string;
      currentRollNumber?: string;
      status?: string;
    },
    principal?: AuthenticatedPrincipal,
  ): Promise<void>;
  deleteEnrollment(
    tenantId: string,
    enrollmentId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<void>;
  hasDependentDataInYear(
    tenantId: string,
    studentId: string,
    academicYearId: string,
  ): Promise<boolean>;
}
