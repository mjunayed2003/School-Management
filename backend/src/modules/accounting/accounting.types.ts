import type {
  AccountType,
  AccountNormalBalance,
  VoucherType,
  JournalStatus,
  AccountingSourceModule,
  PostingReviewStatus,
  BudgetOverspendPolicy,
} from '@prisma/client';

export {
  AccountType,
  AccountNormalBalance,
  VoucherType,
  JournalStatus,
  AccountingSourceModule,
  PostingReviewStatus,
  BudgetOverspendPolicy,
};

export interface AccountChartSummary {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  nameBn?: string | null;
  type: AccountType;
  category: string;
  parentId?: string | null;
  isHeader: boolean;
  isReconcilable: boolean;
  isActive: boolean;
  normalBalance: AccountNormalBalance;
  isDebitNormal?: boolean;
  balanceMinorUnits?: string;
  institutionTypes: string[];
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JournalLineItem {
  id?: string;
  accountId: string;
  accountCode?: string;
  accountName?: string;
  debitMinorUnits: string; // string representation of BigInt
  creditMinorUnits: string;
  description?: string;
  fundId?: string | null;
  department?: string | null;
  lineNumber: number;
}

export interface JournalEntryDetail {
  id: string;
  tenantId: string;
  voucherNumber: string;
  voucherType: VoucherType;
  entryDate: string; // YYYY-MM-DD
  description: string;
  status: JournalStatus;
  totalDebitMinorUnits: string;
  totalCreditMinorUnits: string;
  periodId: string;
  idempotencyKey?: string | null;
  sourceModule: AccountingSourceModule;
  sourceReference?: string | null;
  isAutoPosted: boolean;
  isReversal: boolean;
  reversedEntryId?: string | null;
  createdById: string;
  approvedById?: string | null;
  postedAt?: string | null;
  lines: JournalLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AccountingPeriodSummary {
  id: string;
  tenantId: string;
  fiscalYear: number;
  periodNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
  closedAt?: string | null;
  closedById?: string | null;
  isLocked: boolean;
}

export interface TrialBalanceReport {
  fiscalYear: number;
  asOfDate: string;
  accounts: Array<{
    code: string;
    name: string;
    type: AccountType;
    debitMinorUnits: string;
    creditMinorUnits: string;
  }>;
  totalDebitMinorUnits: string;
  totalCreditMinorUnits: string;
  isBalanced: boolean; // Must assert sum(debits) === sum(credits)
}

export interface IncomeStatementReport {
  fiscalYear: number;
  startDate: string;
  endDate: string;
  operatingRevenueMinorUnits: string;
  otherIncomeMinorUnits: string;
  totalIncomeMinorUnits: string;
  academicExpensesMinorUnits: string;
  administrativeExpensesMinorUnits: string;
  otherExpensesMinorUnits: string;
  totalExpensesMinorUnits: string;
  netProfitLossMinorUnits: string;
  breakdown: Array<{
    code: string;
    name: string;
    category: string;
    amountMinorUnits: string;
  }>;
}

export interface BalanceSheetReport {
  asOfDate: string;
  assets: Array<{ code: string; name: string; amountMinorUnits: string }>;
  totalAssetsMinorUnits: string;
  liabilities: Array<{ code: string; name: string; amountMinorUnits: string }>;
  totalLiabilitiesMinorUnits: string;
  equity: Array<{ code: string; name: string; amountMinorUnits: string }>;
  currentYearNetIncomeMinorUnits: string;
  totalEquityMinorUnits: string;
  totalLiabilitiesAndEquityMinorUnits: string;
  isTiedOut: boolean; // Assets === Liabilities + Equity
}

export interface CashBookEntry {
  voucherNumber: string;
  voucherType: VoucherType;
  entryDate: string;
  description: string;
  accountCode: string;
  accountName: string;
  debitMinorUnits: string;
  creditMinorUnits: string;
  runningBalanceMinorUnits: string;
}

export interface AccountLedgerReport {
  accountId: string;
  accountCode: string;
  accountName: string;
  startDate: string;
  endDate: string;
  openingBalanceMinorUnits: string;
  closingBalanceMinorUnits: string;
  entries: Array<{
    voucherNumber: string;
    voucherType: VoucherType;
    entryDate: string;
    description: string;
    debitMinorUnits: string;
    creditMinorUnits: string;
    runningBalanceMinorUnits: string;
  }>;
  totalCount: number;
}
