import type { TeacherStatus } from '@prisma/client';

export interface TeacherProfile {
  id: string;
  tenantId: string;
  userId?: string | null;
  nameBn: string;
  nameEn: string;
  designation: string;
  subjects: string[];
  qualification: string;
  joiningDate: string; // ISO date string (YYYY-MM-DD)
  phone: string; // Masked by default
  phoneBidx?: string;
  email?: string | null;
  status: TeacherStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface TeacherQueryFilter {
  id?: string | { in: string[] };
  userId?: string;
  status?: TeacherStatus;
  search?: string;
  page?: number;
  limit?: number;
  _impossible?: boolean;
}

export interface TeacherAssignedSections {
  classTeacherSectionId?: string | null;
  subjectSectionIds: string[];
}
