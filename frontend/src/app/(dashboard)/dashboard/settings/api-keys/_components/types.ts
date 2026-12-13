import { ApiClientError } from '@/lib/api-client';

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  isSandbox: boolean;
  rateLimitRpm: number;
  createdAt: string;
  lastUsedAt?: string | null;
  lastUsedIp?: string | null;
  revokedAt?: string | null;
  expiresAt?: string | null;
}

export interface ApiKeyCreatedResponse extends ApiKeyItem {
  apiKey: string;
}

export interface ApiKeyRotatedResponse {
  id: string;
  name: string;
  keyPrefix: string;
  newApiKey: string;
}

export const REQUIRED_PERMISSION = 'apikey.manage';
export const API_KEYS_ENDPOINT = '/api/v1/integrations/api-keys';
export const DEFAULT_SCOPES = ['attendance:write', 'students:read'];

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

// Must stay in sync with backend API_KEY_SCOPES (integrations-api.constants.ts).
export const AVAILABLE_SCOPES = [
  {
    id: 'students:read',
    labelBn: 'শিক্ষার্থী তথ্য পঠন (students:read)',
    labelEn: 'Read Student Data (students:read)',
  },
  {
    id: 'students:write',
    labelBn: 'শিক্ষার্থী তথ্য লিখন (students:write)',
    labelEn: 'Write Student Data (students:write)',
  },
  {
    id: 'attendance:read',
    labelBn: 'উপস্থিতি রেকর্ড পঠন (attendance:read)',
    labelEn: 'Read Attendance Records (attendance:read)',
  },
  {
    id: 'attendance:write',
    labelBn: 'হাজিরা রেকর্ড সংরক্ষণ (attendance:write)',
    labelEn: 'Write Attendance Records (attendance:write)',
  },
  {
    id: 'fees:read',
    labelBn: 'ফি ও ইনভয়েস পঠন (fees:read)',
    labelEn: 'Read Fees & Invoices (fees:read)',
  },
  {
    id: 'fees:write',
    labelBn: 'ফি কালেকশন লিখন (fees:write)',
    labelEn: 'Write Fee Collection (fees:write)',
  },
  {
    id: 'exams:read',
    labelBn: 'পরীক্ষা ও ফলাফল পঠন (exams:read)',
    labelEn: 'Read Exams & Results (exams:read)',
  },
  {
    id: 'exams:write',
    labelBn: 'পরীক্ষা ও ফলাফল লিখন (exams:write)',
    labelEn: 'Write Exams & Results (exams:write)',
  },
  {
    id: 'branches:read',
    labelBn: 'ক্যাম্পাস ও শাখা তথ্য (branches:read)',
    labelEn: 'Read Campus & Branch Info (branches:read)',
  },
];

export function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.userMessage || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** Splits a comma-separated IP/CIDR list into trimmed, non-empty entries. */
export function parseIpAllowlist(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
