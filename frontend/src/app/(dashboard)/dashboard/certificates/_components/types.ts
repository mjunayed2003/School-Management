export type CertificatesTab = 'queue' | 'issued' | 'templates';

export type CertificateTypeCode =
  | 'TRANSFER_CERTIFICATE'
  | 'TESTIMONIAL'
  | 'CHARACTER_CERTIFICATE'
  | 'BONAFIDE'
  | 'STUDY_CERTIFICATE';

export interface CertificateRecord {
  id: string;
  certificateNumber?: string | null;
  verificationCode?: string | null;
  typeCode: string;
  status: string;
  reason?: string | null;
  revocationReason?: string | null;
  isDuplicate?: boolean;
  duplicateCount?: number;
  createdAt?: string;
  approvedAt?: string | null;
  issuedAt?: string | null;
  revokedAt?: string | null;
  requestedById?: string | null;
  student?: { nameEn?: string; nameBn?: string; studentCode?: string } | null;
  studentId?: string;
}

export interface StudentOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

export interface CertificateTemplateData {
  id?: string;
  typeCode: CertificateTypeCode;
  titleBn: string;
  titleEn: string;
  bodyTemplateBn: string;
  bodyTemplateEn: string;
  requireDuesCleared: boolean;
  isDefault: boolean;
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

export const CERTIFICATE_TYPE_LABELS: Array<{ code: CertificateTypeCode; en: string; bn: string }> =
  [
    { code: 'TESTIMONIAL', en: 'Testimonial', bn: 'প্রশংসাপত্র (Testimonial)' },
    { code: 'TRANSFER_CERTIFICATE', en: 'Transfer Certificate (TC)', bn: 'ছাড়পত্র (TC)' },
    { code: 'CHARACTER_CERTIFICATE', en: 'Character Certificate', bn: 'চরিত্রগত সনদপত্র' },
    { code: 'BONAFIDE', en: 'Bonafide Certificate', bn: 'বোনাফাইড সনদপত্র' },
    { code: 'STUDY_CERTIFICATE', en: 'Study Certificate', bn: 'অধ্যয়ন সনদপত্র' },
  ];

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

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
