import { ApiClientError } from '@/lib/api-client';

export interface BranchItem {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  address?: Record<string, unknown> | null;
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | string;
  isDefault: boolean;
  headUserId?: string | null;
  createdAt?: string;
}

export interface ConsolidatedMetrics {
  calculatedAt: string;
  totalBranches: number;
  totalStudents: number;
  totalSections: number;
  totalTeachers: number;
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  branchBreakdown: Array<{
    branchId: string;
    code: string;
    nameBn: string;
    nameEn: string;
    isDefault: boolean;
    studentCount: number;
    sectionCount: number;
    teacherCount: number;
    invoicedMinor: number;
    collectedMinor: number;
  }>;
}

export interface TransferRecord {
  id: string;
  studentId: string;
  fromBranchId: string;
  toBranchId: string;
  fromBranchName?: string;
  toBranchName?: string;
  reason: string;
  duesCarriedOverMinor?: number;
  carriedOverDuesMinorUnits?: number;
  transferredAt: string;
  transferredBy?: string | { id?: string; fullName?: string; email?: string };
  student?: { id: string; studentCode?: string; nameEn?: string; nameBn?: string };
  fromBranch?: { id: string; nameEn?: string; nameBn?: string; code?: string };
  toBranch?: { id: string; nameEn?: string; nameBn?: string; code?: string };
}

export type BranchesTab = 'list' | 'consolidated' | 'transfer' | 'history';

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const SECTION_HEADER_CLASS =
  'px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const DANGER_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

const DHAKA_DT_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTimeDhaka(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return DHAKA_DT_FMT.format(parsed);
}

export function normalizeArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
