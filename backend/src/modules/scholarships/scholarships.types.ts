import type {
  ScholarshipDiscountType,
  ScholarshipApplicationStatus,
  DisbursementMethod,
} from '@prisma/client';

export {
  ScholarshipDiscountType,
  ScholarshipApplicationStatus,
  DisbursementMethod,
};

export interface ScholarshipSchemeSummary {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  nameBn?: string | null;
  description?: string | null;
  eligibilityRules: Record<string, unknown>;
  discountType: ScholarshipDiscountType;
  discountValue: string; // BigInt as string
  fundId?: string | null;
  fundName?: string | null;
  maxBeneficiaries: number;
  renewalConditions?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipApplicationDetail {
  id: string;
  tenantId: string;
  schemeId: string;
  schemeName?: string;
  studentId: string;
  academicYearId: string;
  applicationDate: string;
  status: ScholarshipApplicationStatus;
  gpa?: string | null;
  familyAnnualIncomeMinorUnits?: string | null;
  specialCategory?: string | null;
  reason?: string | null;
  approvedAmountMinorUnits?: string | null;
  reviewerUserId?: string | null;
  reviewerNotes?: string | null;
  approvedAt?: string | null;
  disbursementsCount?: number;
  totalDisbursedMinorUnits?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipDisbursementDetail {
  id: string;
  tenantId: string;
  applicationId: string;
  disbursementDate: string;
  amountMinorUnits: string;
  method: DisbursementMethod;
  journalEntryId?: string | null;
  voucherNumber?: string | null;
  notes?: string | null;
  processedById: string;
  createdAt: string;
}
