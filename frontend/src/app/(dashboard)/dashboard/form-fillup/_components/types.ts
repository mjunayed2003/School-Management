import { ApiClientError } from '@/lib/api-client';

export interface SubjectRuleItem {
  code: string;
  nameEn: string;
  nameBn: string;
}

export interface FormFillupWindow {
  id: string;
  title: string;
  examType: string;
  academicYearId?: string | null;
  startDate: string;
  endDate: string;
  lateFeeDeadline?: string | null;
  regularFeePoisha: string | number;
  lateFeePoisha?: string | number;
  minAttendancePercentage: string | number;
  requireDuesCleared: boolean;
  requirePriorPassed: boolean;
  isPublished: boolean;
}

export interface SubjectCombination {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  stream: string;
  compulsorySubjects: SubjectRuleItem[];
  electiveSubjects: SubjectRuleItem[];
  fourthSubjectOptions: SubjectRuleItem[];
  minElectives: number;
  maxElectives: number;
  requiresFourthSubject: boolean;
  isActive: boolean;
}

export interface AdmitCardRecord {
  id: string;
  admitCardNumber: string;
  centerName?: string | null;
  centerCode?: string | null;
  reissueCount: number;
  issuedAt?: string;
}

export interface ExamFormFillup {
  id: string;
  studentId: string;
  windowId: string;
  combinationId?: string | null;
  attendancePercentage?: number | string | null;
  duesCleared: boolean;
  priorResultsSatisfied?: boolean;
  feeAmountPoisha: string | number;
  lateFeeApplied: boolean;
  paymentStatus: 'UNPAID' | 'PAID' | string;
  paymentReference?: string | null;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'ADMIT_ISSUED' | string;
  rejectionReason?: string | null;
  remarks?: string | null;
  submittedAt?: string | null;
  createdAt?: string | null;
  window?: FormFillupWindow | null;
  combination?: SubjectCombination | null;
  admitCard?: AdmitCardRecord | null;
}

export type FormFillupTab = 'review' | 'admit' | 'setup' | 'export';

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

const DHAKA_DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatDateDhaka(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return DHAKA_DATE_FMT.format(parsed);
}

export function formatBdtFromPoisha(poisha: string | number | null | undefined): string {
  if (poisha === null || poisha === undefined) return '৳ 0';
  const num = typeof poisha === 'number' ? poisha : Number(poisha);
  if (!Number.isFinite(num)) return '৳ 0';
  const taka = Math.trunc(num / 100);
  const rem = Math.abs(Math.trunc(num % 100));
  return rem === 0
    ? `৳ ${taka.toLocaleString('en-US')}`
    : `৳ ${taka.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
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

export function errMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function getFormStatusBadge(status: string): {
  labelEn: string;
  labelBn: string;
  className: string;
} {
  switch (status.toUpperCase()) {
    case 'SUBMITTED':
      return {
        labelEn: 'Submitted',
        labelBn: 'জমাকৃত',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'APPROVED':
      return {
        labelEn: 'Approved',
        labelBn: 'অনুমোদিত',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      };
    case 'PAID':
      return {
        labelEn: 'Paid',
        labelBn: 'পরিশোধিত',
        className: 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30',
      };
    case 'ADMIT_ISSUED':
      return {
        labelEn: 'Admit Issued',
        labelBn: 'প্রবেশপত্র ইস্যু',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'REJECTED':
      return {
        labelEn: 'Rejected',
        labelBn: 'বাতিল',
        className: 'bg-red-50 text-red-800 border-red-200',
      };
    default:
      return {
        labelEn: status || 'Draft',
        labelBn: 'খসড়া',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}
