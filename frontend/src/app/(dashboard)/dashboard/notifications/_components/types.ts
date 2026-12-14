import { ApiClientError } from '@/lib/api-client';

export type NotificationTab = 'wallet' | 'templates' | 'logs';

export interface WalletSummary {
  walletId: string;
  balancePoisha: number;
  currency: string;
  lowBalanceThresholdPoisha: number;
}

export interface WalletLedgerEntry {
  id: string;
  type: 'TOPUP' | 'CREDIT' | 'DEBIT' | 'REFUND' | 'ADJUSTMENT' | 'RESERVATION_RELEASE';
  amountPoisha: number;
  balanceAfterPoisha?: number;
  description: string;
  referenceId?: string | null;
  createdAt: string;
}

export type SmsTopupPaymentMethod = 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';
export type SmsTopupRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SmsTopupRequestItem {
  id: string;
  tenantId: string;
  requestedBy: string;
  amountPoisha: number;
  paymentMethod: SmsTopupPaymentMethod;
  transactionId: string;
  senderNumberMasked: string | null;
  hasPaymentProof?: boolean;
  proofMimeType?: string | null;
  proofSizeBytes?: number | null;
  note: string | null;
  status: SmsTopupRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SmsTopupProofUrlResponse {
  url: string;
  expiresInSeconds: number;
  mimeType: string;
  sizeBytes: number | null;
  provider: 'r2' | 'local';
}

export interface SmsTemplateItem {
  id: string;
  code: string;
  title?: string | null;
  language: string;
  channel: string;
  version: number;
  body: string;
  allowedVariables: string[];
}

export interface NotificationLogItem {
  id: string;
  channel: string;
  recipientMasked: string;
  segmentCount: number;
  encoding?: string;
  costPoisha?: number;
  provider?: string;
  status: string;
  errorMessage?: string | null;
  createdAt: string;
}

export const NOTIFICATIONS_BASE = '/api/v1/notifications';
export const WALLET_ENDPOINT = '/api/v1/notifications/wallet';
export const TOPUP_REQUESTS_ENDPOINT = '/api/v1/notifications/wallet/topup-requests?limit=20';
export const LEDGER_ENDPOINT = '/api/v1/notifications/wallet/ledger?limit=20';
export const TEMPLATES_ENDPOINT = '/api/v1/notifications/templates';
export const LOGS_ENDPOINT = '/api/v1/notifications/logs?limit=50';

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export function extractErrorMessage(
  err: unknown,
  fallback: string,
): { message: string; requestId: string | null } {
  if (err instanceof ApiClientError) {
    return {
      message: err.userMessage || err.message || fallback,
      requestId: err.requestId ?? null,
    };
  }
  if (err instanceof Error && err.message) {
    return { message: err.message, requestId: null };
  }
  return { message: fallback, requestId: null };
}

/**
 * Calculates SMS segment count for GSM-7 (160/153) vs UCS-2 Unicode Bangla (70/67).
 */
export function calculateSmsSegments(text: string): {
  isUnicode: boolean;
  charCount: number;
  segmentsCount: number;
} {
  const isUnicode = Array.from(text).some((ch) => ch.charCodeAt(0) > 127);
  const charLimitSingle = isUnicode ? 70 : 160;
  const charLimitMulti = isUnicode ? 67 : 153;
  const charCount = text.length;
  const segmentsCount =
    charCount === 0 ? 0 : charCount <= charLimitSingle ? 1 : Math.ceil(charCount / charLimitMulti);
  return { isUnicode, charCount, segmentsCount };
}
