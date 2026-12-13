export interface RiskFactor {
  factor: string;
  explanation?: string | undefined;
  descriptionBn?: string | undefined;
  descriptionEn?: string | undefined;
  score?: number | undefined;
  impactScore?: number | undefined;
  weight?: number | undefined;
}

export interface RiskSnapshot {
  studentId: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  overallRiskScore?: number | undefined;
  overallScore?: number | undefined;
  score?: number | undefined;
  factors: RiskFactor[];
  calculatedAt?: string | undefined;
  lastCalculatedAt?: string | undefined;
}

export interface StudentDirectoryItem {
  id: string;
  studentCode?: string | undefined;
  nameEn?: string | undefined;
  nameBn?: string | undefined;
  currentLevelId?: string | null | undefined;
  currentSectionId?: string | null | undefined;
}

export interface LevelOption {
  id: string;
  name?: string | undefined;
  nameEn?: string | undefined;
  nameBn?: string | undefined;
  sections?: { id: string; name: string }[] | undefined;
}

export interface SectionOption {
  id: string;
  name: string;
  levelId?: string | undefined;
}

export interface ClassAnalyticsSummary {
  classLevelId: string;
  sectionId?: string | null | undefined;
  totalStudents: number;
  highRiskStudentCount: number;
  mediumRiskStudentCount: number;
  lowRiskStudentCount: number;
  weakTopics?: Array<{
    topic: string;
    totalQuestions: number;
    avgDifficultyIndex: number;
    recommendation: string;
  }>;
}

export type BiHelper = (en: string, bn: string) => string;

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 border border-slate-300 rounded-none text-sm bg-white text-slate-900 focus:outline-none focus:border-[#2E7D32]';
export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5';
export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5';

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export function resolveRiskScore(snap?: RiskSnapshot | null): number {
  if (!snap) return 0;
  return snap.overallRiskScore ?? snap.overallScore ?? snap.score ?? 0;
}

export function getRiskBadgeClass(level: 'LOW' | 'MEDIUM' | 'HIGH'): string {
  switch (level) {
    case 'HIGH':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25';
  }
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
