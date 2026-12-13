import { ApiClientError } from '@/lib/api-client';

export interface WebhookEndpointItem {
  id: string;
  url: string;
  description?: string | null;
  events: string[];
  isActive: boolean;
  isSandbox?: boolean;
  failureCount: number;
  createdAt: string;
}

export interface WebhookDeliveryItem {
  id: string;
  endpointId: string;
  endpoint?: { url: string } | null;
  eventType: string;
  status: 'DELIVERED' | 'SUCCESS' | 'FAILED' | 'PENDING' | 'RETRYING' | 'DEAD_LETTER';
  statusCode?: number | null;
  requestDurationMs?: number | null;
  attemptNumber: number;
  createdAt: string;
  payload?: unknown;
  errorMessage?: string | null;
}

export const REQUIRED_PERMISSION = 'webhook.manage';
export const WEBHOOKS_ENDPOINT = '/api/v1/integrations/webhooks';
export const DELIVERIES_ENDPOINT = '/api/v1/integrations/webhooks/deliveries';
export const DEFAULT_EVENTS = ['student.created', 'payment.received'];

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

// Must stay in sync with backend WEBHOOK_EVENTS (integrations-api.constants.ts).
export const AVAILABLE_EVENTS = [
  {
    id: 'student.created',
    labelBn: 'নতুন শিক্ষার্থী ভর্তি (student.created)',
    labelEn: 'New Student Admission (student.created)',
  },
  {
    id: 'payment.received',
    labelBn: 'ফি পেমেন্ট গ্রহণ (payment.received)',
    labelEn: 'Fee Payment Received (payment.received)',
  },
  {
    id: 'result.published',
    labelBn: 'ফলাফল প্রকাশ (result.published)',
    labelEn: 'Results Published (result.published)',
  },
  {
    id: 'attendance.absent',
    labelBn: 'অনুপস্থিতি রেকর্ড (attendance.absent)',
    labelEn: 'Absence Recorded (attendance.absent)',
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

/** Client-side pre-check for public HTTPS webhook URLs (server enforces full DNS-pinned SSRF). */
export function validateWebhookUrl(
  rawUrl: string,
  bi: (en: string, bn: string) => string,
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) {
    return bi(
      'Webhook endpoint must use a secure HTTPS URL.',
      'ওয়েবহুক এন্ডপয়েন্ট অবশ্যই সুরক্ষিত HTTPS হতে হবে।',
    );
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('169.254') ||
    lower.includes('[::1]')
  ) {
    return bi(
      'Loopback, localhost, or cloud metadata addresses are not allowed (SSRF Blocked).',
      'লুপব্যাক, লোকালহোস্ট বা ক্লাউড মেটাডাটা ঠিকানা অনুমোদিত নয় (SSRF Blocked)।',
    );
  }
  return null;
}
