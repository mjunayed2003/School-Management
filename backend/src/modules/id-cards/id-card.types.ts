import type { IdCardHolderType, IdCardStatus } from '@prisma/client';

export interface IdCardRenderData {
  cardNumber: string;
  cardHolderType: IdCardHolderType;
  holderNameBn: string;
  holderNameEn: string;
  codeOrDesignation: string; // studentCode or staff designation
  classLevelEn?: string | null | undefined;
  classLevelBn?: string | null | undefined;
  sectionName?: string | null | undefined;
  rollNumber?: number | null | undefined;
  bloodGroup?: string | null | undefined;
  emergencyContact?: string | null | undefined;
  photoUrl?: string | null | undefined;
  institutionNameBn: string;
  institutionNameEn: string;
  logoUrl?: string | null | undefined;
  issueDate: string;
  expiryDate: string;
  opaqueSignedToken: string;
  verificationUrl: string;
  status: IdCardStatus;
}

export interface IdCardTokenPayload {
  cardId: string;
  tenantId: string;
  expiresAt: number; // Unix timestamp in seconds
  nonce: string;
}

export interface VerifyIdCardResult {
  isValid: boolean;
  status: IdCardStatus | 'INVALID_TOKEN' | 'EXPIRED' | 'NOT_FOUND';
  cardNumber?: string | undefined;
  cardHolderType?: IdCardHolderType | undefined;
  holderName?: string | undefined;
  institutionName?: string | undefined;
  expiryDate?: string | undefined;
  issueDate?: string | undefined;
  deactivationReason?: string | null | undefined;
  message?: string | undefined;
}
