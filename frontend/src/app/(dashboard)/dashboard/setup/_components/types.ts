export type SetupTab = 'academic' | 'templates' | 'grading' | 'fees' | 'branding';
export type TemplateCode = 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'KG' | 'POLYTECHNIC';

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface Level {
  id: string;
  name: string;
  nameBn?: string;
  nameEn?: string;
  code: string;
  sectionsCount: number;
}

export interface SectionItem {
  id: string;
  name: string;
  capacity: number;
  levelId: string;
  academicYearId: string;
  shiftId: string;
  shift?: { id: string; name: string };
  level?: { id: string; name: string };
}

export interface ShiftItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

export interface Subject {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  maxMarks: number;
  levelIds?: string[];
}

export interface GradeScaleRow {
  id?: string;
  minPercentage: number;
  maxPercentage: number;
  letter: string;
  gradePoint: number;
  isFail: boolean;
  description?: string | null;
}

export interface GradeScaleRecord {
  id: string;
  name: string;
  scaleType: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE' | 'CUSTOM';
  isDefault: boolean;
  rows: GradeScaleRow[];
}

export interface GradingPolicyRecord {
  id: string;
  gradeScaleId: string;
  name: string;
  code: string;
  version: number;
  isLocked: boolean;
  isDefault: boolean;
  description?: string | null;
  passMarkPercentage: number;
  componentPassRequired: boolean;
  failAnySubjectFailsAll: boolean;
  roundingRule: string;
  decimalPlaces: number;
  gradeScale?: GradeScaleRecord;
}

export interface GradePresetSummary {
  key: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE';
  name: string;
  scaleType: string;
  rowCount: number;
}

export interface DbFeeHead {
  id: string;
  name: string;
  nameBn?: string | null;
  nameEn?: string | null;
  code: string;
  type: string;
  frequency: string;
  isRefundable?: boolean;
  description?: string | null;
}

export interface DbFeePlanItem {
  id: string;
  feePlanId: string;
  feeHeadId: string;
  levelId?: string | null;
  amount: string | number;
  feeHead?: DbFeeHead;
  level?: { id: string; name: string; nameBn?: string; code: string };
}

export interface DbFeePlan {
  id: string;
  name: string;
  code: string;
  academicYearId: string;
  isDefault: boolean;
  isLocked: boolean;
  items?: DbFeePlanItem[];
}

export interface BrandingFormState {
  institutionNameBn: string;
  institutionNameEn: string;
  primaryColor: string;
  accentColor: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  eiin: string;
  logoUrl: string | null;
}

export interface PlanUpgradeRequestItem {
  id: string;
  requestedType: TemplateCode;
  requestedPlan: string;
  reason?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote?: string | null;
  createdAt: string;
}

export interface TemplatePreviewData {
  institutionType: string;
  levels?: Array<{ code: string; name: string; nameBn?: string }>;
  subjects?: Array<{ code: string; nameEn?: string; nameBn?: string; name?: string }>;
  shifts?: Array<{ name: string; startTime: string; endTime: string }>;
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
  'px-3 py-1.5 rounded-none border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center gap-1';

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

export function getLevelDisplayName(
  lvl: Pick<Level, 'name' | 'nameBn' | 'nameEn'>,
  locale: string,
): string {
  return locale === 'bn' ? lvl.nameBn || lvl.name : lvl.nameEn || lvl.name;
}

export function getSubjectDisplayName(
  sub: Pick<Subject, 'nameBn' | 'nameEn'>,
  locale: string,
): string {
  return locale === 'bn' ? sub.nameBn || sub.nameEn : sub.nameEn || sub.nameBn;
}
