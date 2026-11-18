import type { CertificateStatus, CertificateTypeCode } from '@prisma/client';

export interface CertificatePublicVerificationResult {
  isValid: boolean;
  status: 'VALID' | 'REVOKED' | 'NOT_FOUND' | 'INVALID_STATUS';
  certificateNumber?: string | undefined;
  typeCode?: CertificateTypeCode | undefined;
  typeTitle?: string | undefined;
  studentName?: string | undefined;
  institutionName?: string | undefined;
  issueDate?: string | undefined;
  isDuplicate?: boolean | undefined;
  duplicateCount?: number | undefined;
  revocationReason?: string | null | undefined;
  revokedAt?: string | null | undefined;
  message?: string | undefined;
}

export interface CertificateRenderData {
  certificateNumber: string;
  typeCode: CertificateTypeCode;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
  studentNameBn: string;
  studentNameEn: string;
  studentCode: string;
  institutionNameBn: string;
  institutionNameEn: string;
  logoUrl?: string | null | undefined;
  issueDate: string;
  isDuplicate: boolean;
  verificationCode: string;
  verificationUrl: string;
  principalName?: string | undefined;
}
