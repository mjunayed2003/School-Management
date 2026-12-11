export type FinanceTab = 'collection' | 'invoicing' | 'duelist' | 'maker-checker' | 'cashbook';
export type BackendPaymentMethod =
  'CASH' | 'BANK_TRANSFER' | 'BKASH_MANUAL' | 'NAGAD_MANUAL' | 'CARD' | 'OTHER';

export interface StudentOption {
  id: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  roll?: string | number | null | undefined;
}

export interface UnpaidInvoiceItem {
  id: string;
  invoiceNo: string;
  period: string;
  dueDate?: string | undefined;
  totalPoisha: number;
  paidPoisha: number;
  balancePoisha: number;
  status: string;
}

export interface DueListItem {
  id: string;
  invoiceId: string;
  invoiceNo: string;
  studentId: string;
  studentName: string;
  period: string;
  dueDate: string;
  overdueDays: number;
  duePoisha: number;
  status: string;
}

export interface PendingAdjustmentItem {
  id: string;
  type: 'DISCOUNT_WAIVER' | 'REFUND' | string;
  invoiceId?: string | undefined;
  invoiceNumber?: string | undefined;
  studentName: string;
  studentCode?: string | undefined;
  amountPoisha: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: string;
}

export interface AcademicYearOption {
  id: string;
  name: string;
  isActive?: boolean;
  status?: string;
}

export interface FeePlanOption {
  id: string;
  name: string;
  nameBn?: string;
}

export interface InvoicePreviewStudentRow {
  studentId: string;
  studentCode: string;
  studentName: string;
  netAmountPoisha: string | number;
  willCreate: boolean;
  skipReason?: string | undefined;
}

export interface CashBookSummaryData {
  date: string;
  totalCashPoisha: number;
  totalBankPoisha: number;
  totalMobilePoisha: number;
  totalCollectedPoisha: number;
  transactionCount: number;
  isClosed: boolean;
}

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toIntegerPoisha(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) return Number(raw.trim());
  return 0;
}

export function formatTakaFromPoisha(poisha: number, numberLocale: string): string {
  const safe = Number.isFinite(poisha) ? Math.trunc(poisha) : 0;
  const taka = Math.floor(safe / 100);
  const rem = Math.abs(safe % 100);
  if (rem === 0) {
    return `৳ ${taka.toLocaleString(numberLocale)}`;
  }
  return `৳ ${taka.toLocaleString(numberLocale)}.${String(rem).padStart(2, '0')}`;
}
