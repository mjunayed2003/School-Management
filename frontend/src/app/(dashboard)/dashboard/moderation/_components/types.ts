export type ModerationTab = 'queue' | 'settings';

export type ModerationReportStatus = 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';

export type ModerationBackendAction = 'NONE' | 'MESSAGE_DELETED' | 'USER_WARNED' | 'USER_BLOCKED';

export interface ModerationActorInfo {
  id?: string;
  fullName?: string;
  role?: string;
}

export interface ModerationMessageInfo {
  id?: string;
  content?: string;
  senderUserId?: string;
  moderationStatus?: string;
  isAbuseFlagged?: boolean;
  abuseFlags?: string[];
  deletedAt?: string | null;
  sender?: ModerationActorInfo;
}

export interface ModerationReportRecord {
  id: string;
  conversationId?: string;
  messageId?: string;
  reportedByUserId?: string;
  reporterName?: string;
  reporter?: ModerationActorInfo;
  reason: string;
  details?: string | null;
  status: ModerationReportStatus;
  reviewedById?: string | null;
  reviewer?: ModerationActorInfo;
  reviewedAt?: string | null;
  actionTaken?: string | null;
  messagePreview?: string;
  notes?: string | null;
  createdAt?: string;
  message?: ModerationMessageInfo;
}

export interface ModerationQueueSummary {
  pending: number;
  reviewed: number;
  actionTaken: number;
  dismissed: number;
  total: number;
}

export interface ModerationQueuePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MessagingSafetyConfig {
  id?: string;
  tenantId?: string;
  quietHoursEnabled: boolean;
  quietHoursStartUtc: string;
  quietHoursEndUtc: string;
  retentionDays: number;
  allowStudentMessaging: boolean;
  profanityFilterEnabled: boolean;
  customBlockedWords: string[];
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
  'px-4 py-2 rounded-none bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center gap-1.5';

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

export function normalizeQueueResponse(raw: unknown): {
  items: ModerationReportRecord[];
  meta: ModerationQueuePagination;
  summary: ModerationQueueSummary;
} {
  if (Array.isArray(raw)) {
    const items = raw as ModerationReportRecord[];
    const pending = items.filter((r) => r.status === 'PENDING').length;
    const actionTaken = items.filter((r) => r.status === 'ACTION_TAKEN').length;
    const dismissed = items.filter((r) => r.status === 'DISMISSED').length;
    const reviewed = items.filter((r) => r.status === 'REVIEWED').length;
    return {
      items,
      meta: { page: 1, limit: Math.max(20, items.length), total: items.length, totalPages: 1 },
      summary: { pending, actionTaken, dismissed, reviewed, total: items.length },
    };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const items = Array.isArray(obj.data) ? (obj.data as ModerationReportRecord[]) : [];
    const metaRaw = (obj.meta ?? {}) as Record<string, unknown>;
    const summaryRaw = (obj.summary ?? {}) as Record<string, unknown>;

    const pending = Number(
      summaryRaw.pending ?? items.filter((r) => r.status === 'PENDING').length,
    );
    const actionTaken = Number(
      summaryRaw.actionTaken ?? items.filter((r) => r.status === 'ACTION_TAKEN').length,
    );
    const dismissed = Number(
      summaryRaw.dismissed ?? items.filter((r) => r.status === 'DISMISSED').length,
    );
    const reviewed = Number(
      summaryRaw.reviewed ?? items.filter((r) => r.status === 'REVIEWED').length,
    );
    const total = Number(summaryRaw.total ?? metaRaw.total ?? items.length);

    return {
      items,
      meta: {
        page: Number(metaRaw.page ?? 1),
        limit: Number(metaRaw.limit ?? 20),
        total: Number(metaRaw.total ?? items.length),
        totalPages: Math.max(1, Number(metaRaw.totalPages ?? 1)),
      },
      summary: { pending, actionTaken, dismissed, reviewed, total },
    };
  }

  return {
    items: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    summary: { pending: 0, actionTaken: 0, dismissed: 0, reviewed: 0, total: 0 },
  };
}
