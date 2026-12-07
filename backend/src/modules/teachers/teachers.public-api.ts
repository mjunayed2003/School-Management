import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateTeacherDto } from './dto/teacher.dto.js';
import type { TeacherProfile } from './teachers.types.js';

export interface TeacherSummary {
  id: string;
  tenantId: string;
  userId?: string | null;
  nameBn: string;
  nameEn: string;
  designation: string;
  phone: string;
  email?: string | null;
  status: string;
}

export interface TeachersPublicService {
  getTeacherByUserId(tenantId: string, userId: string): Promise<TeacherSummary | null>;
  getTeacherById(tenantId: string, teacherId: string): Promise<TeacherSummary | null>;
  getTeacherAssignedSectionIds(tenantId: string, userId: string): Promise<string[]>;
  getTeacherAssignedSubjectIdsForSection?(
    tenantId: string,
    userId: string,
    sectionId: string,
  ): Promise<string[]>;
  getClassTeacherSectionId(tenantId: string, userId: string): Promise<string | null>;
  createTeacher(
    tenantId: string,
    dto: CreateTeacherDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<TeacherProfile>;
}
