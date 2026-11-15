export interface StudentResource {
  id: string;
  tenantId: string;
  fullName: string;
  userId: string;
  guardianUserIds: string[];
  classId: string;
  sectionId: string;
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface StudentQueryFilter {
  [key: string]: unknown;
  id?: string | { in: string[] } | undefined;
  userId?: string | undefined;
  classId?: string | { in: string[] } | undefined;
  sectionId?: string | undefined;
  status?: string | undefined;
  _impossible?: boolean | undefined;
}

/**
 * Contract representing public-api scope resolution services
 * provided by future domain modules (e.g. GuardianModule, AcademicModule).
 */
export interface StudentScopeProvider {
  getLinkedStudentIdsForGuardian(tenantId: string, guardianUserId: string): Promise<string[]>;
  getAssignedClassIdsForTeacher(tenantId: string, teacherUserId: string): Promise<string[]>;
  getAssignedSectionIdForClassTeacher(
    tenantId: string,
    teacherUserId: string,
  ): Promise<string | null>;
  getStudentIdForUser(tenantId: string, studentUserId: string): Promise<string | null>;
}
