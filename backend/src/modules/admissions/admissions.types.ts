import type {
  AdmissionApplicationStatus,
  AdmissionCycleStatus,
  AdmissionDocumentType,
  Gender,
  GuardianRelationshipType,
  Religion,
  BloodGroup,
} from '@prisma/client';

export type {
  AdmissionApplicationStatus,
  AdmissionCycleStatus,
  AdmissionDocumentType,
  Gender,
  GuardianRelationshipType,
  Religion,
  BloodGroup,
};

// ============================================================================
// STATE MACHINE & ALLOWED TRANSITIONS
// ============================================================================

export const ALLOWED_STATUS_TRANSITIONS: Record<
  AdmissionApplicationStatus,
  readonly AdmissionApplicationStatus[]
> = {
  SUBMITTED: ['UNDER_REVIEW', 'WITHDRAWN', 'REJECTED'],
  UNDER_REVIEW: [
    'TEST_SCHEDULED',
    'SHORTLISTED',
    'WAITLISTED',
    'SELECTED',
    'REJECTED',
    'WITHDRAWN',
  ],
  TEST_SCHEDULED: ['TEST_RESULT_ENTERED', 'UNDER_REVIEW', 'WITHDRAWN', 'REJECTED'],
  TEST_RESULT_ENTERED: [
    'SHORTLISTED',
    'WAITLISTED',
    'SELECTED',
    'UNDER_REVIEW',
    'REJECTED',
    'WITHDRAWN',
  ],
  SHORTLISTED: ['SELECTED', 'WAITLISTED', 'UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  WAITLISTED: ['SELECTED', 'UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  SELECTED: ['OFFER_SENT', 'UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  OFFER_SENT: ['ACCEPTED', 'UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  ACCEPTED: ['ENROLLED', 'UNDER_REVIEW', 'WITHDRAWN'],
  ENROLLED: [], // Terminal state
  REJECTED: ['UNDER_REVIEW'], // Can only be reopened by admin with audit
  WITHDRAWN: [], // Terminal state
} as const;

// ============================================================================
// DATA CONTRACTS & RESPONSES
// ============================================================================

export interface PublicApplicationSubmissionResult {
  trackingCode: string;
  status: AdmissionApplicationStatus;
  appliedAt: string;
  applicantNameEn: string;
  cycleName: string;
  message: string;
}

export interface MinimalPublicStatusResponse {
  trackingCode: string;
  status: AdmissionApplicationStatus;
  applicantNameEn: string;
  cycleName: string;
  appliedAt: string;
  testScheduledAt?: string | null;
  testVenue?: string | null;
  testRollNumber?: string | null;
  note?: string | null;
}

export interface MeritRankingEntry {
  applicationId: string;
  trackingCode: string;
  applicantNameEn: string;
  testMarks: number;
  previousGpa: number;
  calculatedScore: number;
  rank: number;
  quotaApplied?: string | null;
  selectionStatus: 'SELECTED' | 'WAITLISTED' | 'NOT_SELECTED';
}

export interface MeritCalculationCriteria {
  testWeight: number; // 0 - 100
  previousGpaWeight: number; // 0 - 100
  seatCount: number;
  quotas?:
    | Array<{
        quotaName: string;
        reservedSeats: number;
        categoryId?: string | undefined;
      }>
    | undefined;
  tieBreakers?: Array<'TEST_MARKS' | 'PREVIOUS_GPA' | 'AGE_OLDER' | 'AGE_YOUNGER'> | undefined;
}

export interface DocumentUploadInput {
  documentType: AdmissionDocumentType;
  fileName: string;
  contentBase64: string;
}
