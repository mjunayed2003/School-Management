import { ApiClientError } from '@/lib/api-client';
import { formatDigits } from '@/lib/i18n/formatters';
import type { Locale } from '@/lib/i18n/types';

export interface PeriodItem {
  id: string;
  shiftId?: string;
  periodNumber: number;
  name: string;
  startTime: string;
  endTime: string;
  isBreak?: boolean;
}

export interface ShiftOption {
  id: string;
  name: string;
  startTime?: string;
  endTime?: string;
  operatingDays?: string[];
  periods?: PeriodItem[];
}

export interface RoomOption {
  id: string;
  name: string;
  code: string;
  capacity: number;
  roomType: 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'WORKSHOP' | string;
  building?: string | null;
  floor?: string | null;
}

export interface TimetableSlot {
  id: string;
  dayOfWeek: string;
  periodId?: string;
  periodNumber?: number;
  period?: {
    id?: string;
    periodNumber?: number;
    name?: string;
    startTime?: string;
    endTime?: string;
    isBreak?: boolean;
  };
  sectionId?: string;
  section?: { id?: string; name?: string } | null;
  subjectId?: string;
  subject?: {
    id?: string;
    name?: string | null;
    nameEn?: string | null;
    nameBn?: string | null;
  } | null;
  subjectName?: string | null;
  teacherId?: string;
  teacher?: {
    id?: string;
    nameEn?: string | null;
    nameBn?: string | null;
    designation?: string | null;
  } | null;
  roomId?: string;
  room?: { id?: string; name?: string; code?: string; roomType?: string } | null;
  isLab?: boolean;
}

export interface TimetableRecord {
  id: string;
  title?: string;
  name?: string;
  versionNumber?: number;
  status: string;
  academicYearId?: string;
  shiftId?: string;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  shift?: ShiftOption | null;
  slots?: TimetableSlot[];
}

export interface AcademicYearOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export interface LevelOption {
  id: string;
  name: string;
  nameBn?: string | null;
}

export interface SectionOption {
  id: string;
  name: string;
  levelId: string;
}

export interface SubjectOption {
  id: string;
  code?: string;
  name?: string | null;
  nameEn?: string | null;
  nameBn?: string | null;
}

export interface TeacherOption {
  id: string;
  nameEn?: string | null;
  nameBn?: string | null;
  fullName?: string | null;
  designation?: string | null;
}

export interface TeachingLoadItem {
  id: string;
  academicYearId: string;
  levelId: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  weeklyPeriodsRequired: number;
  consecutivePeriodsRequired: number;
  requiresLabRoom: boolean;
  preferredRoomId?: string | null;
}

export interface TeacherAvailabilityItem {
  id: string;
  teacherId: string;
  dayOfWeek: string;
  periodId?: string | null;
  isAvailable: boolean;
  reason?: string | null;
}

export interface SuggestedSubstituteItem {
  teacherId: string;
  nameEn: string;
  nameBn: string;
  designation: string;
  phone: string;
  isSameSubject: boolean;
}

export interface AssignedSubstituteItem {
  id: string;
  timetableSlotId: string;
  date: string;
  reason: string;
  status: string;
  period?: { periodNumber?: number; name?: string; startTime?: string; endTime?: string } | null;
  slot?: { dayOfWeek?: string; subjectName?: string } | null;
  originalTeacher?: { nameEn?: string; nameBn?: string | null } | null;
  substituteTeacher?: { nameEn?: string; nameBn?: string | null } | null;
  section?: { name?: string } | null;
}

export const WEEK_DAYS = [
  { key: 'SUNDAY', en: 'Sunday (SUN)', bn: 'রবিবার (SUN)' },
  { key: 'MONDAY', en: 'Monday (MON)', bn: 'সোমবার (MON)' },
  { key: 'TUESDAY', en: 'Tuesday (TUE)', bn: 'মঙ্গলবার (TUE)' },
  { key: 'WEDNESDAY', en: 'Wednesday (WED)', bn: 'বুধবার (WED)' },
  { key: 'THURSDAY', en: 'Thursday (THU)', bn: 'বৃহস্পতিবার (THU)' },
  { key: 'FRIDAY', en: 'Friday (FRI)', bn: 'শুক্রবার (FRI)' },
  { key: 'SATURDAY', en: 'Saturday (SAT)', bn: 'শনিবার (SAT)' },
] as const;

export function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message || fallback;
  }
  return fallback;
}

export function getBilingualLabel(
  obj:
    | {
        nameBn?: string | null;
        nameEn?: string | null;
        name?: string | null;
        fullName?: string | null;
      }
    | undefined
    | null,
  locale: Locale,
  fallback = '',
): string {
  if (!obj) return fallback;
  if (locale === 'bn') {
    return obj.nameBn || obj.name || obj.nameEn || obj.fullName || fallback;
  }
  return obj.nameEn || obj.name || obj.nameBn || obj.fullName || fallback;
}

export function getDayLabel(dayKey: string, locale: Locale): string {
  const upper = (dayKey || '').toUpperCase();
  const found = WEEK_DAYS.find((d) => d.key === upper);
  if (!found) return dayKey;
  return locale === 'bn' ? found.bn : found.en;
}

export function formatDhakaDate(iso: string, locale: Locale): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    const text = dt.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
    return formatDigits(text, locale);
  } catch {
    return iso;
  }
}
