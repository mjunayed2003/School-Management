import type { SiblingSummary } from './guardians.types.js';

export interface GuardianSummary {
  id: string;
  tenantId: string;
  userId?: string | null;
  nameEn: string;
  nameBn?: string | null;
  relationshipType: string;
  phone: string;
  email?: string | null;
}

export interface GuardiansPublicService {
  getGuardianByUserId(tenantId: string, userId: string): Promise<GuardianSummary | null>;
  getGuardianById(tenantId: string, guardianId: string): Promise<GuardianSummary | null>;
  getLinkedStudentIdsForGuardian(tenantId: string, userId: string): Promise<string[]>;
  getStudentSiblings(tenantId: string, studentId: string): Promise<SiblingSummary[]>;
}
