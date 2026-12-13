export type HealthTab = 'emergency' | 'editor' | 'requests';

export interface StudentDirectoryItem {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
  rollNumber?: string | number | null;
  bloodGroup?: string | null;
}

export interface EmergencyHealthSummary {
  studentId: string;
  studentName?: string;
  allergies: string | null;
  bloodGroup: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
}

export interface FullHealthRecordForm {
  studentId: string;
  studentName: string;
  bloodGroup: string;
  allergies: string;
  chronicConditions: string;
  medications: string;
  vaccinationRecords: string;
  disabilitiesSpecialNeeds: string;
  doctorInfo: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
}

export interface HealthRequestItem {
  id: string;
  studentId: string;
  studentName: string;
  requestedByName: string;
  proposedChanges: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes?: string | null;
  createdAt: string;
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

export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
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
