export type IdCardsTab = 'generator' | 'registry';
export type CardLayoutOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type CardCodeType = 'QR' | 'BARCODE';

export interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string;
  levelId?: string;
}

export interface LiveStudentCard {
  id: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  roll: string | number;
  className: string;
  sectionName: string;
  bloodGroup: string;
}

export interface IssuedIdCardRecord {
  id: string;
  cardNumber: string;
  cardHolderType: 'STUDENT' | 'TEACHER' | 'STAFF';
  holderType?: 'STUDENT' | 'TEACHER' | 'STAFF';
  studentId?: string | null;
  userId?: string | null;
  sectionId?: string | null;
  status: 'ACTIVE' | 'DEACTIVATED' | 'REPLACED' | 'EXPIRED' | string;
  deactivationReason?: string | null;
  issuedAt?: string | null;
  expiryDate?: string | null;
  createdAt?: string | null;
  student?: {
    studentCode?: string | null;
    nameBn?: string | null;
    nameEn?: string | null;
  } | null;
  user?: {
    fullName?: string | null;
  } | null;
}

export interface CardsPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export type BiHelper = (en: string, bn: string) => string;

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';
export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center gap-1.5';
export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center gap-1.5';
export const DANGER_BTN_CLASS =
  'px-3 py-1.5 rounded-none border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center gap-1.5';

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function normalizeCardsResponse(raw: unknown): {
  items: IssuedIdCardRecord[];
  meta: CardsPaginationMeta;
} {
  if (Array.isArray(raw)) {
    const items = raw as IssuedIdCardRecord[];
    return {
      items,
      meta: { page: 1, limit: Math.max(20, items.length), totalItems: items.length, totalPages: 1 },
    };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const items = Array.isArray(obj.data) ? (obj.data as IssuedIdCardRecord[]) : [];
    const metaRaw = (obj.meta ?? {}) as Record<string, unknown>;
    const totalItems = Number(metaRaw.totalItems ?? items.length);
    const limit = Math.max(1, Number(metaRaw.limit ?? 20));
    const page = Math.max(1, Number(metaRaw.page ?? 1));
    const totalPages = Math.max(1, Number(metaRaw.totalPages ?? Math.ceil(totalItems / limit)));
    return { items, meta: { page, limit, totalItems, totalPages } };
  }
  return { items: [], meta: { page: 1, limit: 20, totalItems: 0, totalPages: 1 } };
}

export function formatDhakaDate(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}
