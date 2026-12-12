export type ComplaintCategory =
  | 'ACADEMIC'
  | 'FACILITY'
  | 'TRANSPORT'
  | 'DISCIPLINE'
  | 'FINANCIAL'
  | 'BULLYING'
  | 'HARASSMENT'
  | 'INFRASTRUCTURE'
  | 'CANTEEN'
  | 'SAFETY'
  | 'OTHER';

export type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type ComplaintPriority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ComplaintType = 'COMPLAINT' | 'SUGGESTION' | 'INQUIRY';

export type ComplaintAssignedRole =
  | 'PRINCIPAL'
  | 'VICE_PRINCIPAL'
  | 'HEADMASTER'
  | 'ADMIN'
  | 'DISCIPLINE_COMMITTEE'
  | 'ACCOUNTANT'
  | 'STAFF';

export interface ComplaintNoteItem {
  id: string;
  note: string;
  createdAt: string;
  isInternal?: boolean;
  author?: { fullName?: string };
  authorName?: string | null;
}

export interface StaffComplaintItem {
  id: string;
  trackingCode: string;
  type: ComplaintType;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  isAnonymous: boolean;
  status: ComplaintStatus;
  assignedRole?: string;
  assignedUserId?: string | null;
  assignedUserName?: string | null;
  slaDueAt?: string | null;
  dueDate?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  resolutionSummary?: string | null;
  submitterName?: string | null;
  submitterRole?: string | null;
  submitter?: { fullName?: string; role?: string } | null;
  notes?: ComplaintNoteItem[];
  internalNotes?: ComplaintNoteItem[];
}

export interface ComplaintsSummary {
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
  overdue: number;
  total: number;
}

export interface ComplaintsPagination {
  page: number;
  limit: number;
  total: number;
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

export const CATEGORY_OPTIONS: ComplaintCategory[] = [
  'ACADEMIC',
  'FACILITY',
  'TRANSPORT',
  'DISCIPLINE',
  'FINANCIAL',
  'BULLYING',
  'HARASSMENT',
  'INFRASTRUCTURE',
  'CANTEEN',
  'SAFETY',
  'OTHER',
];

export const ASSIGNED_ROLE_OPTIONS: ComplaintAssignedRole[] = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'DISCIPLINE_COMMITTEE',
  'ACCOUNTANT',
  'STAFF',
];

export function formatDhakaDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSlaOverdue(item: StaffComplaintItem): boolean {
  if (item.status === 'RESOLVED' || item.status === 'CLOSED') return false;
  const due = item.dueDate || item.slaDueAt;
  if (!due) return false;
  const dueTime = new Date(due).getTime();
  return !Number.isNaN(dueTime) && dueTime < Date.now();
}

export function getComplaintNotes(item: StaffComplaintItem | null): ComplaintNoteItem[] {
  if (!item) return [];
  if (Array.isArray(item.notes) && item.notes.length > 0) return item.notes;
  if (Array.isArray(item.internalNotes)) return item.internalNotes;
  return [];
}

export function normalizeComplaintsResponse(raw: unknown): {
  items: StaffComplaintItem[];
  meta: ComplaintsPagination;
  summary: ComplaintsSummary;
} {
  const computeFromItems = (items: StaffComplaintItem[]): ComplaintsSummary => {
    const now = Date.now();
    let open = 0;
    let inProgress = 0;
    let resolved = 0;
    let closed = 0;
    let overdue = 0;

    for (const c of items) {
      if (c.status === 'OPEN') open += 1;
      else if (c.status === 'IN_PROGRESS') inProgress += 1;
      else if (c.status === 'RESOLVED') resolved += 1;
      else if (c.status === 'CLOSED') closed += 1;

      const due = c.dueDate || c.slaDueAt;
      if (
        due &&
        c.status !== 'RESOLVED' &&
        c.status !== 'CLOSED' &&
        new Date(due).getTime() < now
      ) {
        overdue += 1;
      }
    }

    return { open, inProgress, resolved, closed, overdue, total: items.length };
  };

  if (Array.isArray(raw)) {
    const items = raw as StaffComplaintItem[];
    return {
      items,
      meta: { page: 1, limit: Math.max(20, items.length), total: items.length, totalPages: 1 },
      summary: computeFromItems(items),
    };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const items = Array.isArray(obj.data)
      ? (obj.data as StaffComplaintItem[])
      : Array.isArray(obj.items)
        ? (obj.items as StaffComplaintItem[])
        : [];
    const metaRaw = (obj.meta ?? {}) as Record<string, unknown>;
    const fallbackSummary = computeFromItems(items);
    const summaryRaw = (obj.summary ?? {}) as Record<string, unknown>;

    const total = Number(metaRaw.total ?? obj.total ?? items.length);
    const limit = Math.max(1, Number(metaRaw.limit ?? 20));
    const page = Math.max(1, Number(metaRaw.page ?? 1));
    const totalPages = Math.max(1, Number(metaRaw.totalPages ?? Math.ceil(total / limit)));

    return {
      items,
      meta: { page, limit, total, totalPages },
      summary: {
        open: Number(summaryRaw.open ?? fallbackSummary.open),
        inProgress: Number(summaryRaw.inProgress ?? fallbackSummary.inProgress),
        resolved: Number(summaryRaw.resolved ?? fallbackSummary.resolved),
        closed: Number(summaryRaw.closed ?? fallbackSummary.closed),
        overdue: Number(summaryRaw.overdue ?? fallbackSummary.overdue),
        total: Number(summaryRaw.total ?? total),
      },
    };
  }

  return {
    items: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    summary: { open: 0, inProgress: 0, resolved: 0, closed: 0, overdue: 0, total: 0 },
  };
}
