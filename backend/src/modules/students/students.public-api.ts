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
}
