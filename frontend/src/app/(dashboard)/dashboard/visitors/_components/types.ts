export type VisitorTab = 'register' | 'reports' | 'blacklist';

export type VisitorStatusValue =
  'PRE_REGISTERED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'DENIED';

export type VisitorIdTypeValue =
  'NID' | 'PASSPORT' | 'DRIVING_LICENSE' | 'BIRTH_REGISTRATION' | 'OTHER';

export interface VisitorLogItem {
  id: string;
  visitorName: string;
  phone: string;
  idType?: VisitorIdTypeValue | string | null;
  maskedIdNumber?: string | null;
  purpose: string;
  hostUserId?: string;
  hostName?: string | null;
  hostDepartment?: string | null;
  scheduledArrival?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  badgeNumber?: string | null;
  status: VisitorStatusValue;
  hasPhotoConsent?: boolean;
  notes?: string | null;
  createdAt?: string;
}

export interface BlacklistItem {
  id: string;
  visitorName: string;
  phone?: string | null;
  reason: string;
  isActive?: boolean;
  createdAt?: string;
}

export interface DailyVisitorReport {
  date: string;
  totalVisitorsToday: number;
  currentlyOnCampusCount: number;
  checkedOutCount: number;
  deniedCount: number;
  overstayVisitors: VisitorLogItem[];
}

export interface VisitorBadgeDetail {
  badgeNumber: string;
  visitorName: string;
  purpose: string;
  hostName?: string | null;
  validDate: string;
  checkedInAt?: string | null;
  expiresAt: string;
  badgeToken: string;
}

export interface StaffOption {
  id: string;
  userId?: string | null;
  employeeId?: string;
  fullName?: string;
  name?: string;
  department?: string;
  metadata?: { fullName?: string } | null;
}

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function extractPaginated<T>(res: unknown): { items: T[]; total: number } {
  if (Array.isArray(res)) return { items: res as T[], total: res.length };
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    const items = Array.isArray(obj.data)
      ? (obj.data as T[])
      : Array.isArray(obj.items)
        ? (obj.items as T[])
        : [];
    const total = typeof obj.total === 'number' ? obj.total : items.length;
    return { items, total };
  }
  return { items: [], total: 0 };
}

export function formatTimeShort(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors';

export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors';

export const DANGER_BTN_CLASS =
  'px-3 py-1.5 rounded-none bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors';
