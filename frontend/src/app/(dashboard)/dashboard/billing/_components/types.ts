export interface TenantInvoiceLine {
  id?: string;
  description: string;
  descriptionBn?: string | null;
  quantity: number;
  unitPricePoisha: number;
  totalAmountPoisha: number;
}

export interface TenantInvoice {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  issueDate?: string;
  dueDate: string;
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID' | 'UNCOLLECTIBLE';
  currency?: string;
  totalNetAmountPoisha: number;
  paidAmountPoisha: number;
  dueAmountPoisha: number;
  lines: TenantInvoiceLine[];
}

export interface TenantSubscriptionData {
  id: string;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED';
  billingCycle: 'MONTHLY' | 'ANNUAL';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt?: string | null;
  dunningStage?: string;
  planVersion?: {
    id: string;
    version: number;
    perStudentMonthlyPoisha: number;
    minimumMonthlyFeePoisha: number;
    plan?: {
      id: string;
      tier: string;
      name: string;
      nameBn?: string | null;
    };
  };
  scheduledPlanVersion?: {
    id: string;
    version: number;
    plan?: {
      name: string;
      nameBn?: string | null;
    };
  } | null;
}

export interface SmsWalletData {
  walletId: string;
  balancePoisha: number;
  currency: string;
  lowBalanceThresholdPoisha: number;
}

export interface LedgerEntry {
  id: string;
  entryType: string;
  debitPoisha: number;
  creditPoisha: number;
  balanceAfterPoisha: number;
  reason: string;
  createdAt: string;
}

export interface AvailablePlan {
  id: string;
  tier: string;
  name: string;
  nameBn?: string | null;
  versions?: Array<{
    id: string;
    version: number;
    perStudentMonthlyPoisha: number;
    minimumMonthlyFeePoisha: number;
    isGrandfathered: boolean;
  }>;
}

export type ManualPaymentMethod = 'MANUAL_BANK_TRANSFER' | 'MANUAL_BKASH';

export function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function extractTotal(res: unknown): number | null {
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (typeof obj.total === 'number') return obj.total;
    if (obj.meta && typeof obj.meta === 'object') {
      const meta = obj.meta as Record<string, unknown>;
      if (typeof meta.total === 'number') return meta.total;
    }
    if (Array.isArray(obj.data)) return obj.data.length;
  }
  if (Array.isArray(res)) return res.length;
  return null;
}

export function formatBdtPoisha(poisha: number, dateLocale: string): string {
  return (poisha / 100).toLocaleString(dateLocale, { minimumFractionDigits: 2 });
}
