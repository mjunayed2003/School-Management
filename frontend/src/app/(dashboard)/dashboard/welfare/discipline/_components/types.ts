import { getDhakaDateIso } from '@/lib/i18n/formatters';
export type DisciplineSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IncidentType =
  | 'BULLYING'
  | 'DISRUPTION'
  | 'ACADEMIC_DISHONESTY'
  | 'FIGHTING'
  | 'VANDALISM'
  | 'SUBSTANCE'
  | 'ATTENDANCE_BREACH'
  | 'INSUBORDINATION'
  | 'HARASSMENT'
  | 'OTHER';

export type DisciplineTab = 'register' | 'entry';

export interface DisciplineIncidentSummary {
  id: string;
  incidentNumber: string;
  studentId: string;
  studentName?: string;
  incidentDate: string;
  incidentType: IncidentType;
  severity: DisciplineSeverity;
  title: string;
  actionTaken?: string | null;
  followUp?: string | null;
  reportedById?: string;
  reportedByName?: string;
  notifyGuardian: boolean;
  createdAt?: string;
}

export interface DisciplineIncidentDetail extends DisciplineIncidentSummary {
  description: string;
  internalNotes?: string | null;
}

export interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

export interface DisciplinePaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export type BiHelper = (en: string, bn: string) => string;

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 border border-slate-300 rounded-none text-sm bg-white text-slate-900 focus:outline-none focus:border-[#2E7D32]';
export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5';
export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5';
export const DANGER_BTN_CLASS =
  'px-4 py-2 rounded-none bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5';

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export function normalizeIncidentsResponse(
  res: unknown,
  fallbackLimit = 20,
): { data: DisciplineIncidentSummary[]; meta: DisciplinePaginationMeta } {
  const data = extractArray<DisciplineIncidentSummary>(res);
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    const meta = rec.meta as Partial<DisciplinePaginationMeta> | undefined;
    const total =
      typeof meta?.totalItems === 'number'
        ? meta.totalItems
        : typeof rec.total === 'number'
          ? rec.total
          : data.length;
    const page = typeof meta?.page === 'number' ? meta.page : 1;
    const limit = typeof meta?.limit === 'number' ? meta.limit : fallbackLimit;
    return {
      data,
      meta: {
        page,
        limit,
        totalItems: total,
        totalPages:
          typeof meta?.totalPages === 'number'
            ? meta.totalPages
            : Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
  return {
    data,
    meta: { page: 1, limit: fallbackLimit, totalItems: data.length, totalPages: 1 },
  };
}

export function getSeverityBadgeClass(severity: DisciplineSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-rose-700 text-white border-rose-800';
    case 'HIGH':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25';
  }
}

export function todayInDhakaIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return getDhakaDateIso();
  }
}

export function formatDhakaDate(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return iso.slice(0, 10);
  }
}
