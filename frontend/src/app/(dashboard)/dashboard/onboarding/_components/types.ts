import { ApiClientError } from '@/lib/api-client';

export type OnboardingStepKey =
  | 'BRANDING'
  | 'ACADEMIC_TEMPLATE'
  | 'GRADING_SYSTEM'
  | 'FEE_STRUCTURE'
  | 'DATA_IMPORT'
  | 'SMS_WALLET'
  | 'TEST_NOTIFICATION'
  | 'GO_LIVE_REVIEW';

export type MigrationEntityType =
  'STUDENTS' | 'TEACHERS' | 'GUARDIANS' | 'OPENING_FEES' | 'PREVIOUS_RESULTS';

export interface ChecklistStepState {
  step: OnboardingStepKey;
  titleEn: string;
  titleBn: string;
  isCompleted: boolean;
  data?: Record<string, unknown>;
}

export interface OnboardingChecklistResponse {
  id: string;
  currentStep: OnboardingStepKey;
  status:
    'IN_PROGRESS' | 'PENDING_APPROVAL' | 'SUBMITTED_FOR_REVIEW' | 'APPROVED' | 'REJECTED' | string;
  completedSteps: OnboardingStepKey[];
  stepData?: Record<string, Record<string, unknown>>;
  progressPercentage: number;
  submittedForReviewAt?: string | null;
  rejectionReason?: string | null;
  steps: ChecklistStepState[];
}

export interface SmsWalletResponse {
  balancePoisha: number;
  currency: string;
}

export interface TemplatePreviewResponse {
  name?: string;
  levels?: Array<{ name: string; code?: string; orderIndex?: number }>;
  shifts?: Array<{ name: string; startTime?: string; endTime?: string }>;
  streams?: string[];
}

export interface TemplateColumnDef {
  key: string;
  labelEn: string;
  labelBn: string;
  required: boolean;
  description?: string;
  sampleValue: string;
}

export interface TemplateDefinitionResponse {
  entityType: MigrationEntityType;
  fileName: string;
  columns: TemplateColumnDef[];
  sampleRows: Record<string, string>[];
}

export interface DryRunErrorItem {
  rowNumber: number;
  field: string;
  message?: string;
  messageEn?: string;
  messageBn?: string;
}

export interface DryRunResponse {
  batchId: string;
  totalRows: number;
  validRows: number;
  invalidRows?: number;
  errorRows?: number;
  passed?: boolean;
  errors: DryRunErrorItem[];
}

export const STEP_ORDER: OnboardingStepKey[] = [
  'BRANDING',
  'ACADEMIC_TEMPLATE',
  'GRADING_SYSTEM',
  'FEE_STRUCTURE',
  'DATA_IMPORT',
  'SMS_WALLET',
  'TEST_NOTIFICATION',
  'GO_LIVE_REVIEW',
];

export const DEFAULT_STUDENT_MAPPING: Array<{
  headerEn: string;
  headerBn: string;
  targetField: string;
  required?: boolean;
}> = [
  {
    headerEn: 'Student Name (Bangla)',
    headerBn: 'নাম (বাংলা)',
    targetField: 'name_bn',
    required: true,
  },
  {
    headerEn: 'Student Name (English)',
    headerBn: 'নাম (ইংরেজি)',
    targetField: 'name_en',
    required: true,
  },
  {
    headerEn: 'Student Code / Roll',
    headerBn: 'স্টুডেন্ট কোড / রোল',
    targetField: 'student_code',
    required: true,
  },
  {
    headerEn: 'Gender (MALE/FEMALE/OTHER)',
    headerBn: 'লিঙ্গ',
    targetField: 'gender',
    required: true,
  },
  {
    headerEn: 'Date of Birth (YYYY-MM-DD)',
    headerBn: 'জন্ম তারিখ',
    targetField: 'date_of_birth',
    required: true,
  },
  {
    headerEn: 'Guardian Mobile',
    headerBn: 'অভিভাবকের মোবাইল',
    targetField: 'guardian_phone',
    required: true,
  },
];

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const DANGER_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * RFC-4180 compliant CSV parser handling quoted commas and escaped quotes ("").
 */
export function parseCsvText(text: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const cleaned = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    records.push(currentRow);
  }

  if (records.length < 2) {
    return { headers: records[0] ?? [], rows: [] };
  }

  const headers = records[0]!;
  const rows = records.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = vals[idx] ?? '';
    });
    return obj;
  });

  return { headers, rows };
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
