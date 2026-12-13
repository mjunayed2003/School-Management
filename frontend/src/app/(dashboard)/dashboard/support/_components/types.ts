import { ApiClientError } from '@/lib/api-client';

export type TicketCategory =
  'BILLING' | 'TECHNICAL' | 'ACCOUNT' | 'ACADEMICS' | 'FEATURE_REQUEST' | 'OTHER';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';

export interface TicketMessage {
  id: string;
  senderUserId?: string;
  senderType: 'TENANT_USER' | 'PLATFORM_SUPPORT' | 'SYSTEM';
  content: string;
  createdAt: string;
}

export interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  description?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  relatedModule?: string | null;
  slaTargetFirstResponseAt?: string | null;
  slaTargetResolutionAt?: string | null;
  slaFirstResponseBreached?: boolean;
  slaResolutionBreached?: boolean;
  createdAt: string;
  updatedAt: string;
  satisfactionRating?: number | null;
  messages?: TicketMessage[];
}

export interface TicketListResponse {
  items?: TicketItem[];
  data?: TicketItem[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const SECTION_HEADER_CLASS =
  'px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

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

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
