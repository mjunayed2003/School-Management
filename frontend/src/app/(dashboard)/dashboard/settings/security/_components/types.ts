import { ApiClientError } from '@/lib/api-client';

export interface SessionInfoItem {
  id: string;
  deviceInfo?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  lastUsedAt?: string | null;
  isCurrent: boolean;
}

export interface TwoFactorEnrollmentResponse {
  success?: boolean;
  secret: string;
  otpauthUri: string;
  qrCodeDataUrl: string;
  recoveryCodes: string[];
}

export const CHANGE_PASSWORD_ENDPOINT = '/api/v1/auth/change-password';
export const TWO_FA_ENROLL_ENDPOINT = '/api/v1/auth/2fa/enroll';
export const TWO_FA_CONFIRM_ENDPOINT = '/api/v1/auth/2fa/confirm';
export const TWO_FA_DISABLE_ENDPOINT = '/api/v1/auth/2fa/disable';
export const SESSIONS_ENDPOINT = '/api/v1/auth/sessions';
export const LOGOUT_ALL_ENDPOINT = '/api/v1/auth/logout-all';
export const AUTH_ME_ENDPOINT = '/api/v1/auth/me';

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const DANGER_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.userMessage || err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
