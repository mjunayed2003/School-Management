export type ExamType =
  | 'HSC'
  | 'SSC'
  | 'JSC'
  | 'DAKHIL'
  | 'ALIM'
  | 'FAZIL'
  | 'KAMIL'
  | 'DIPLOMA'
  | 'HONOURS'
  | 'DEGREE'
  | 'MASTERS';

export type CandidateType = 'REGULAR' | 'IRREGULAR' | 'IMPROVEMENT';

export type FormFillupStatus =
  'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'ADMIT_ISSUED';

export type FormFillupPaymentStatus = 'UNPAID' | 'PAID';

export type ExportFormat = 'CSV' | 'XLSX';

export interface SubjectRuleItem {
  code: string;
  nameEn: string;
  nameBn: string;
  credits?: number;
  isMandatory?: boolean;
}

export interface EligibilityResult {
  isEligible: boolean;
  reasons: string[];
  attendancePercentage: number | null;
  duesCleared: boolean;
  priorResultsSatisfied: boolean;
}

export interface AdmitCardVerificationResult {
  isValid: boolean;
  admitCardNumber?: string | undefined;
  studentCode?: string | undefined;
  studentName?: string | undefined;
  examType?: string | undefined;
  session?: string | undefined;
  centerName?: string | null | undefined;
  centerCode?: string | null | undefined;
  issueDate?: string | undefined;
  reissueCount?: number | undefined;
}
