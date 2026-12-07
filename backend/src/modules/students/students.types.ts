import type { BloodGroup, EnrollmentStatus, Gender, Religion, StudentStatus } from '@prisma/client';

export interface StudentProfile {
  id: string;
  tenantId: string;
  userId?: string | null;
  studentCode: string;
  nameBn: string;
  nameEn: string;
  nameAr?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  dateOfBirth: string; // YYYY-MM-DD
  gender: Gender;
  religion?: Religion | null;
  bloodGroup?: BloodGroup | null;
  birthRegNo: string; // Masked by default
  address?: Record<string, unknown> | null;
  photoUrl?: string | null;
  categoryId?: string | null;
  previousInstitution?: string | null;
  status: StudentStatus;
  currentAcademicYearId?: string | null;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
  currentRollNumber?: string | null;
  canViewProfile?: boolean;
  guardians?: Array<{
    guardianId: string;
    relationship: string;
    isPrimary: boolean;
    isEmergencyContact: boolean;
    nameEn: string;
    nameBn?: string | null;
    email?: string | null;
    phone: string;
  }>;
  guardianAccount?: {
    guardianId: string;
    userId: string | null;
    loginIdentifier: string;
    email: string | null;
    isNewAccount: boolean;
    temporaryPassword?: string;
  };
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface StudentEnrollmentRecord {
  id: string;
  tenantId: string;
  studentId: string;
  academicYearId: string;
  academicYearName?: string;
  levelId: string;
  levelName?: string;
  sectionId: string;
  sectionName?: string;
  rollNumber: string;
  status: EnrollmentStatus;
  sessionStart?: string | null;
  sessionEnd?: string | null;
  createdAt: string;
}

export interface StudentQueryFilter {
  id?: string | { in: string[] };
  userId?: string;
  studentCode?: string;
  currentSectionId?: string | { in: string[] };
  currentLevelId?: string | { in: string[] };
  currentAcademicYearId?: string;
  status?: StudentStatus;
  search?: string;
  page?: number;
  limit?: number;
  _impossible?: boolean;
}

export interface DuplicateDetectionResult {
  isDuplicate: boolean;
  warnings: string[];
  existingStudentId?: string | undefined;
  existingStudentCode?: string | undefined;
}
