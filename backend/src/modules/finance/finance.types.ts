export type InvoiceStatus =
  'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED' | 'OVERDUE';

export type PaymentMethod =
  'CASH' | 'BANK_TRANSFER' | 'BKASH_MANUAL' | 'NAGAD_MANUAL' | 'CARD' | 'OTHER';

export type PaymentStatus = 'PAID' | 'REVERSED';

export type LedgerEntryType =
  'INVOICE_CHARGE' | 'PAYMENT' | 'DISCOUNT_WAIVER' | 'LATE_FINE' | 'REFUND' | 'REVERSAL';

export type LedgerDirection = 'DEBIT' | 'CREDIT';

export type AdjustmentType = 'DISCOUNT_WAIVER' | 'REFUND';

export type AdjustmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface InvoiceLineItem {
  id?: string | undefined;
  feeHeadId: string;
  feeHeadName: string;
  grossAmountPoisha: bigint;
  discountAmountPoisha: bigint;
  fineAmountPoisha: bigint;
  netAmountPoisha: bigint;
  paidAmountPoisha?: bigint | undefined;
}

export interface InvoiceSummary {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  studentId: string;
  academicYearId: string;
  feePlanId: string;
  feePlanVersion: number;
  period: string;
  title: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  totalGrossPoisha: bigint;
  totalDiscountPoisha: bigint;
  totalFinePoisha: bigint;
  totalNetPoisha: bigint;
  paidAmountPoisha: bigint;
  dueAmountPoisha: bigint;
  status: InvoiceStatus;
  lines: InvoiceLineItem[];
  createdAt: string;
}

export interface InvoiceResponse {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  studentId: string;
  academicYearId: string;
  feePlanId: string;
  feePlanVersion: number;
  period: string;
  title: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  totalGrossPoisha: string;
  totalDiscountPoisha: string;
  totalFinePoisha: string;
  totalNetPoisha: string;
  paidAmountPoisha: string;
  remainingDuePoisha: string;
  status: InvoiceStatus;
  lines: {
    id?: string | undefined;
    feeHeadId: string;
    feeHeadName: string;
    grossAmountPoisha: string;
    discountAmountPoisha: string;
    fineAmountPoisha: string;
    netAmountPoisha: string;
  }[];
  payments?: {
    id: string;
    receiptNumber: string;
    amountPoisha: string;
    paidAt: string;
    method: string;
  }[];
  createdAt: string;
}

export interface InvoiceGenerationPreview {
  studentId: string;
  studentCode: string;
  studentName: string;
  feePlanId: string;
  feePlanCode: string;
  feePlanVersion: number;
  period: string;
  grossAmountPoisha: bigint;
  discountAmountPoisha: bigint;
  fineAmountPoisha: bigint;
  netAmountPoisha: bigint;
  itemCount: number;
  willCreate: boolean;
  skipReason?: string | undefined;
}

export interface BulkInvoiceResult {
  generatedCount: number;
  skippedCount: number;
  totalGrossPoisha: bigint;
  totalNetPoisha: bigint;
  invoices: {
    id: string;
    invoiceNumber: string;
    studentId: string;
    totalNetPoisha: bigint;
  }[];
}

export interface PaymentAllocationInput {
  invoiceId: string;
  amountPoisha: bigint | string;
}

export interface CollectPaymentDto {
  studentId: string;
  amountPoisha: bigint | string;
  method: PaymentMethod;
  paidAt?: Date | string | undefined;
  transactionRef?: string | null | undefined;
  bankName?: string | null | undefined;
  branchName?: string | null | undefined;
  chequeNumber?: string | null | undefined;
  idempotencyKey?: string | null | undefined;
  notes?: string | null | undefined;
  allocations: PaymentAllocationInput[];
}

export interface PaymentAllocationResponse {
  id: string;
  invoiceId: string;
  amountPoisha: string;
}

export interface PaymentResponse {
  id: string;
  receiptNumber: string;
  studentId: string;
  amountPoisha: string;
  method: PaymentMethod;
  status: string;
  paidAt: string;
  receivedById: string;
  transactionRef?: string | null | undefined;
  bankName?: string | null | undefined;
  branchName?: string | null | undefined;
  chequeNumber?: string | null | undefined;
  idempotencyKey?: string | null | undefined;
  notes?: string | null | undefined;
  allocations: PaymentAllocationResponse[];
  createdAt: string;
}

export interface CreateAdjustmentRequestDto {
  invoiceId: string;
  paymentId?: string | null | undefined;
  type: AdjustmentType;
  amountPoisha: bigint | string;
  reason: string;
}

export interface ReviewAdjustmentDto {
  status: 'APPROVED' | 'REJECTED';
  reviewNote?: string | null | undefined;
}

export interface AdjustmentRequestResponse {
  id: string;
  invoiceId: string;
  invoiceNumber?: string | null | undefined;
  studentName?: string | null | undefined;
  studentCode?: string | null | undefined;
  paymentId?: string | null | undefined;
  type: AdjustmentType;
  amountPoisha: string;
  status: AdjustmentStatus;
  reason: string;
  requestedById: string;
  reviewedById?: string | null | undefined;
  reviewNote?: string | null | undefined;
  createdAt: string;
  reviewedAt?: string | null | undefined;
}

export interface CloseCashBookDto {
  closingDate: string;
  accountantId?: string | undefined;
  notes?: string | null | undefined;
}

export interface CashBookClosingResponse {
  id: string;
  accountantId: string;
  closingDate: string;
  isClosed: boolean;
  closedAt?: string | null | undefined;
  auditedById?: string | null | undefined;
  totalCashPoisha: string;
  totalBankPoisha: string;
  totalDigitalPoisha: string;
  totalCollectedPoisha: string;
  transactionCount: number;
  notes?: string | null | undefined;
  createdAt: string;
}

export interface StudentBalanceSummary {
  studentId: string;
  totalDebitsPoisha: bigint;
  totalCreditsPoisha: bigint;
  currentBalancePoisha: bigint; // positive = student owes money
  unpaidInvoiceCount: number;
}

export interface DueListQueryDto {
  studentId?: string | undefined;
  academicYearId?: string | undefined;
  levelId?: string | undefined;
  sectionId?: string | undefined;
  period?: string | undefined;
  overdueOnly?: boolean | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface DueReportItem {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  levelName: string;
  sectionName?: string | null | undefined;
  rollNumber: string;
  period: string;
  dueDate: string;
  totalAmountPoisha: string;
  paidAmountPoisha: string;
  remainingDuePoisha: string;
  status: string;
}

export interface DefaulterQueryDto {
  academicYearId?: string | undefined;
  levelId?: string | undefined;
  daysOverdueThreshold?: number | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface DefaulterReportItem {
  studentId: string;
  studentCode: string;
  studentName: string;
  levelName: string;
  sectionName?: string | null | undefined;
  rollNumber: string;
  overdueInvoiceCount: number;
  totalOverduePoisha: string;
  daysOverdue: number;
}

export interface DailyCollectionQueryDto {
  date?: string | undefined;
  accountantId?: string | undefined;
}

export interface DailyCollectionReportResponse {
  date: string;
  totalCollectedPoisha: string;
  totalTransactions: number;
  isDayClosed: boolean;
  byMethod: {
    CASH: string;
    BANK_TRANSFER: string;
    BKASH_MANUAL: string;
    NAGAD_MANUAL: string;
    CARD: string;
    OTHER: string;
  };
  byAccountant: {
    accountantId: string;
    totalCollectedPoisha: string;
    transactionCount: number;
  }[];
}
