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
  getClassTeacherSectionId(tenantId: string, userId: string): Promise<string | null>;
}
