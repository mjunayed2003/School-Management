export type AiTab = 'questions' | 'lessons' | 'governance';

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type AiLanguage = 'BANGLA' | 'ENGLISH';
export type AiQuestionType = 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';

export interface AiQuestionOption {
  id: string;
  text: string;
}

export interface AiGeneratedQuestion {
  type?: string | undefined;
  difficulty?: string | undefined;
  questionText: string;
  options?: AiQuestionOption[] | undefined;
  answerKey?:
    | {
        correctOptionIds?: string[] | undefined;
        explanation?: string | null | undefined;
        sampleAnswer?: string | null | undefined;
      }
    | undefined;
  points?: number | undefined;
}

export interface AiLessonPlanContent {
  title?: string;
  topic?: string;
  targetLevel?: string;
  durationMinutes?: number;
  learningObjectives?: string[];
  starterActivity?: string;
  overview?: string;
  mainActivities?: Array<{
    phase?: string;
    durationMinutes?: number;
    description?: string;
  }>;
  plenary?: string;
  assessmentMethod?: string;
  requiredMaterials?: string[];
}

export interface AiDraftRecord {
  id: string;
  type: 'QUESTION' | 'LESSON_PLAN' | string;
  status: 'PENDING_REVIEW' | 'DRAFT' | 'APPROVED' | 'REJECTED' | string;
  title?: string;
  content: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface LevelOption {
  id: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
}

export interface SubjectOption {
  id: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
}

export interface AiUsageSummary {
  currentMonth: string;
  totalRequests: number;
  totalTokens: number;
  totalCostUsdCents: number;
  monthlyCostCapUsdCents: number;
  isAiEnabled: boolean;
}

export interface AiTenantSettings {
  isAiEnabled: boolean;
  isRiskIndicatorEnabled: boolean;
  monthlyCostCapUsdCents: number;
  rateLimitPerMinute: number;
}

export interface AiPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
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

export function normalizeDraftsResponse(
  res: unknown,
  fallbackLimit = 50,
): { items: AiDraftRecord[]; meta: AiPaginationMeta } {
  const items = extractArray<AiDraftRecord>(res);
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    const meta = rec.meta as (Partial<AiPaginationMeta> & { total?: number }) | undefined;
    const total =
      typeof meta?.totalItems === 'number'
        ? meta.totalItems
        : typeof meta?.total === 'number'
          ? meta.total
          : items.length;
    const page = typeof meta?.page === 'number' ? meta.page : 1;
    const limit = typeof meta?.limit === 'number' ? meta.limit : fallbackLimit;
    return {
      items,
      meta: {
        page,
        limit,
        totalItems: total,
        totalPages:
          typeof meta?.totalPages === 'number'
            ? Math.max(1, meta.totalPages)
            : Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
  return {
    items,
    meta: { page: 1, limit: fallbackLimit, totalItems: items.length, totalPages: 1 },
  };
}

export function containsPii(text: string): boolean {
  const bdPhone = /(?:\+?88)?01[3-9]\d{8}/;
  const email = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+\.[a-zA-Z]{2,10}/;
  const nidOrBrn = /\b\d{10,17}\b/;
  return bdPhone.test(text) || email.test(text) || nidOrBrn.test(text);
}

export function isPendingDraft(status: string): boolean {
  return status === 'PENDING_REVIEW' || status === 'DRAFT';
}

export function extractQuestionsFromDraft(draft: AiDraftRecord): AiGeneratedQuestion[] {
  const content = draft.content || {};
  if (Array.isArray(content.questions) && content.questions.length > 0) {
    return content.questions.map((item) => {
      const q = item as Record<string, unknown>;
      return {
        type: String(q.type ?? 'MCQ'),
        difficulty: String(q.difficulty ?? 'MEDIUM'),
        questionText: String(q.questionText ?? q.text ?? 'Draft Question'),
        options: Array.isArray(q.options) ? (q.options as AiQuestionOption[]) : undefined,
        answerKey:
          q.answerKey && typeof q.answerKey === 'object'
            ? (q.answerKey as AiGeneratedQuestion['answerKey'])
            : undefined,
        points: typeof q.points === 'number' ? q.points : 1,
      };
    });
  }

  return [
    {
      type: String(content.type ?? 'MCQ'),
      difficulty: String(content.difficulty ?? 'MEDIUM'),
      questionText: String(content.questionText ?? content.text ?? draft.title ?? 'Draft Question'),
      points: typeof content.points === 'number' ? content.points : 1,
    },
  ];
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
