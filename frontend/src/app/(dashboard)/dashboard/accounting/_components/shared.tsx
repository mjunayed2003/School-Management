import React from 'react';
import { AlertTriangleIcon, CheckCircleIcon } from '@/components/ui/icons';

export type AccountingTab =
  | 'voucher'
  | 'approval'
  | 'coa'
  | 'budgets'
  | 'reconciliation'
  | 'period'
  | 'reports'
  | 'funds'
  | 'donations'
  | 'scholarships';

export type FeedbackMessage = {
  type: 'success' | 'error';
  message: string;
} | null;

export interface AccountNode {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null | undefined;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
  category: string;
  isHeader: boolean;
  isReconcilable: boolean;
  isActive: boolean;
  normalBalance: 'DEBIT' | 'CREDIT';
  isDebitNormal: boolean;
  balanceMinorUnits: bigint;
}

export interface VoucherRecord {
  id: string;
  voucherNumber: string;
  voucherType: 'RECEIPT' | 'PAYMENT' | 'JOURNAL' | 'CONTRA';
  entryDate: string;
  description: string;
  status: 'DRAFT' | 'POSTED' | 'REVERSED';
  totalDebitMinorUnits: bigint;
  createdById: string;
  approvedById?: string | null | undefined;
  isReversal: boolean;
}

export interface PeriodRecord {
  id: string;
  fiscalYear: number;
  periodNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
  isLocked: boolean;
}

export interface BudgetRecord {
  id: string;
  department: string;
  fiscalYear: number;
  accountId: string;
  accountCode?: string | undefined;
  accountName: string;
  allocatedMinorUnits: bigint;
  utilizedMinorUnits: bigint;
  overspendAction: 'WARN' | 'BLOCK';
}

export interface BankStatementSummary {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  statementDate: string;
  openingBalanceMinorUnits: string;
  closingBalanceMinorUnits: string;
  fileName?: string | null | undefined;
  totalLines: number;
  reconciledLines: number;
  unreconciledLines: number;
}

export interface FundBalanceRecord {
  fundId: string;
  code: string;
  name: string;
  fundType: string;
  isRestricted: boolean;
  allowedPurpose: string;
  totalReceiptsMinorUnits: string;
  totalExpendituresMinorUnits: string;
  currentBalanceMinorUnits: string;
}

export interface DonorRecord {
  id: string;
  name: string;
  nameBn?: string | null | undefined;
  phone?: string | undefined;
}

export interface DonationReceiptRecord {
  id: string;
  receiptNumber: string;
  fundName?: string | undefined;
  donorName?: string | undefined;
  amountMinorUnits: string;
  donationDate: string;
  paymentMethod: string;
  isAnonymous: boolean;
}

export interface ScholarshipSchemeRecord {
  id: string;
  code: string;
  name: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: string;
  fundName?: string | null | undefined;
  maxBeneficiaries: number;
  isActive: boolean;
}

export interface ScholarshipApplicationRecord {
  id: string;
  schemeName?: string | undefined;
  studentId: string;
  applicationDate: string;
  status: 'APPLIED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'RENEWED';
  specialCategory?: string | null | undefined;
  reason?: string | null | undefined;
  approvedAmountMinorUnits?: string | null | undefined;
  totalDisbursedMinorUnits?: string | undefined;
}

export function parseBigIntMinor(val: string | number | bigint | undefined | null): bigint {
  if (typeof val === 'bigint') return val;
  if (typeof val === 'number') return BigInt(Math.round(val));
  if (typeof val === 'string' && /^-?\d+$/.test(val.trim())) return BigInt(val.trim());
  return 0n;
}

export function formatBdtFromMinor(
  minor: string | number | bigint | undefined | null,
  numberLocale: string,
): string {
  const num = Number(parseBigIntMinor(minor)) / 100;
  return num.toLocaleString(numberLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function sanitizeCsvCell(val: string): string {
  const trimmed = String(val ?? '').trim();
  const safe = ['=', '+', '-', '@', '\t', '\r'].some((p) => trimmed.startsWith(p))
    ? `'${trimmed}`
    : trimmed;
  return safe.includes(',') || safe.includes('"') || safe.includes('\n')
    ? `"${safe.replace(/"/g, '""')}"`
    : safe;
}

export function FeedbackBanner({ feedback }: { feedback: FeedbackMessage }) {
  if (!feedback) return null;
  return (
    <div
      role="alert"
      className={`p-3 rounded-none border text-xs font-medium flex items-center gap-2 ${
        feedback.type === 'error'
          ? 'bg-rose-50 border-rose-300 text-rose-900'
          : 'bg-[#EDF7EE] border-[#2E7D32]/30 text-[#2E7D32]'
      }`}
    >
      {feedback.type === 'error' ? (
        <AlertTriangleIcon className="w-4 h-4 shrink-0" />
      ) : (
        <CheckCircleIcon className="w-4 h-4 shrink-0" />
      )}
      <span>{feedback.message}</span>
    </div>
  );
}
