import type { GuardianRelationshipType } from '@prisma/client';

export interface GuardianProfile {
  id: string;
  tenantId: string;
  userId?: string | null;
  nameBn?: string | null;
  nameEn: string;
  relationshipType: GuardianRelationshipType;
  phone: string; // Masked by default
  phoneBidx: string;
  email?: string | null;
  occupation?: string | null;
  nid?: string | null; // Masked by default
  nidBidx?: string | null;
  address?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface GuardianQueryFilter {
  id?: string | { in: string[] };
  userId?: string;
  phoneBidx?: string;
  nidBidx?: string;
  search?: string;
  page?: number;
  limit?: number;
  _impossible?: boolean;
}

export interface SiblingSummary {
  studentId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  dateOfBirth: string;
  gender: string;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
  currentRollNumber?: string | null;
  sharedGuardianIds: string[];
}
