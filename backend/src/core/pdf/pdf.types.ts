export interface PdfTenantHeader {
  nameBn: string;
  nameEn: string;
  nameAr?: string | null | undefined;
  address?: string | null | undefined;
  eiin?: string | null | undefined;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  logoBuffer?: Buffer | null | undefined;
}

export interface PdfStudentInfo {
  id: string;
  name: string;
  rollNo: string | number;
  levelName: string;
  sectionName?: string | null | undefined;
  sessionYear: string;
}

export interface PdfSubjectResult {
  subjectName: string;
  totalMarks: number;
  obtainedMarks: number;
  gradePoint: number;
  letterGrade: string;
  isFail?: boolean | undefined;
}

export interface PdfReportCardData {
  tenant: PdfTenantHeader;
  student: PdfStudentInfo;
  results: PdfSubjectResult[];
  overallGpa: number;
  meritPosition?: number | null | undefined;
  status: 'PASSED' | 'FAILED';
  verificationUrl: string;
  issueDate?: Date | string | undefined;
  locale?: 'bn' | 'en' | 'ar' | undefined;
}

export interface PdfReceiptItem {
  headName: string;
  amountPoisha: bigint | string | number;
}

export interface PdfReceiptData {
  tenant: PdfTenantHeader;
  receiptNumber: string;
  paymentDate: Date | string;
  student: PdfStudentInfo;
  paymentMethod: string;
  transactionReference?: string | null | undefined;
  items: PdfReceiptItem[];
  totalAmountPoisha: bigint | string | number;
  receivedBy: string;
  verificationUrl: string;
  locale?: 'bn' | 'en' | 'ar' | undefined;
}

export interface PdfGenerationOptions {
  timeoutMs?: number | undefined;
  maxSizeBytes?: number | undefined;
}
