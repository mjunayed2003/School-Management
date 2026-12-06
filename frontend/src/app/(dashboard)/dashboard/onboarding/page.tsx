'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { apiClient } from '@/lib/api-client';
import { useBranding } from '@/lib/branding/branding-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type OnboardingStepKey =
  | 'BRANDING'
  | 'ACADEMIC_TEMPLATE'
  | 'GRADING_SYSTEM'
  | 'FEE_STRUCTURE'
  | 'DATA_IMPORT'
  | 'SMS_WALLET'
  | 'TEST_NOTIFICATION'
  | 'GO_LIVE_REVIEW';

type MigrationEntityType = 'STUDENTS' | 'TEACHERS' | 'GUARDIANS';

interface ChecklistStepState {
  step: OnboardingStepKey;
  titleEn: string;
  titleBn: string;
  isCompleted: boolean;
  data?: Record<string, unknown>;
}

interface OnboardingChecklistResponse {
  id: string;
  currentStep: OnboardingStepKey;
  status: string;
  completedSteps: OnboardingStepKey[];
  stepData?: Record<string, Record<string, unknown>>;
  progressPercentage: number;
  submittedForReviewAt?: string | null;
  steps: ChecklistStepState[];
}

interface SmsWalletResponse {
  balancePoisha: number;
  currency: string;
}

interface TemplateColumnDef {
  key: string;
  labelEn: string;
  labelBn: string;
  required: boolean;
  sampleValue: string;
}

interface TemplateDefinitionResponse {
  entityType: MigrationEntityType;
  fileName: string;
  columns: TemplateColumnDef[];
  sampleRows: Record<string, string>[];
}

interface DryRunResponse {
  batchId: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{ rowNumber: number; field: string; message: string }>;
}

const STEP_ORDER: OnboardingStepKey[] = [
  'BRANDING',
  'ACADEMIC_TEMPLATE',
  'GRADING_SYSTEM',
  'FEE_STRUCTURE',
  'DATA_IMPORT',
  'SMS_WALLET',
  'TEST_NOTIFICATION',
  'GO_LIVE_REVIEW',
];

const DEFAULT_STUDENT_MAPPING: Array<{ headerEn: string; headerBn: string; targetField: string }> =
  [
    { headerEn: 'Student Name (Bangla)', headerBn: 'নাম (বাংলা)', targetField: 'name_bn' },
    { headerEn: 'Student Name (English)', headerBn: 'নাম (ইংরেজি)', targetField: 'name_en' },
    { headerEn: 'Student Code / Roll', headerBn: 'স্টুডেন্ট কোড / রোল', targetField: 'student_code' },
    { headerEn: 'Gender (MALE/FEMALE/OTHER)', headerBn: 'লিঙ্গ', targetField: 'gender' },
    { headerEn: 'Date of Birth (YYYY-MM-DD)', headerBn: 'জন্ম তারিখ', targetField: 'date_of_birth' },
    { headerEn: 'Guardian Mobile', headerBn: 'অভিভাবকের মোবাইল', targetField: 'guardian_phone' },
  ];

function parseSimpleCsv(text: string): Record<string, string>[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    return row;
  });
}

export default function TenantOnboardingWizardPage() {
  const { locale, bi } = useDashboardI18n();
  const { branding } = useBranding();
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const [checklist, setChecklist] = useState<OnboardingChecklistResponse | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // Step 1: Branding
  const [brandingTitle, setBrandingTitle] = useState('');
  const [brandingShortName, setBrandingShortName] = useState('');
  const [brandingPrimaryColor, setBrandingPrimaryColor] = useState('#0f766e');

  // Step 2: Academic Template
  const [selectedTemplate, setSelectedTemplate] = useState('SCHOOL');

  // Step 5: Legacy Data Migration
  const [migrationEntityType, setMigrationEntityType] = useState<MigrationEntityType>('STUDENTS');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [dryRunReport, setDryRunReport] = useState<DryRunResponse | null>(null);
  const [importCommittedBatchId, setImportCommittedBatchId] = useState<string | null>(null);

  // Step 6: SMS Wallet
  const [walletBalancePoisha, setWalletBalancePoisha] = useState<number | null>(null);

  // Step 7: Test Notification
  const [testMobile, setTestMobile] = useState('');
  const [testNotificationSent, setTestNotificationSent] = useState(false);

  // Step 8: Go-Live
  const [goLiveNotes, setGoLiveNotes] = useState('');

  const loadOnboardingState = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [checklistRes, walletRes] = await Promise.allSettled([
        apiClient.get<OnboardingChecklistResponse>('/api/v1/onboarding/checklist'),
        apiClient.get<SmsWalletResponse>('/api/v1/notifications/wallet'),
      ]);

      if (checklistRes.status === 'fulfilled') {
        const data = checklistRes.value;
        setChecklist(data);
        const stepIdx = STEP_ORDER.indexOf(data.currentStep);
        if (stepIdx >= 0) {
          setCurrentStep(stepIdx + 1);
        }
        const savedBranding = data.stepData?.BRANDING;
        setBrandingTitle(
          (typeof savedBranding?.institutionName === 'string' && savedBranding.institutionName) ||
            branding.name ||
            '',
        );
        setBrandingShortName(
          (typeof savedBranding?.shortName === 'string' && savedBranding.shortName) ||
            branding.shortName ||
            '',
        );
        setBrandingPrimaryColor(
          (typeof savedBranding?.primaryColor === 'string' && savedBranding.primaryColor) ||
            branding.colors.primary ||
            '#0f766e',
        );
      } else {
        setErrorMessage(
          checklistRes.reason instanceof Error
            ? checklistRes.reason.message
            : bi('Failed to load onboarding checklist.', 'অনবোর্ডিং চেকলিস্ট লোড করতে ব্যর্থ হয়েছে।'),
        );
      }

      if (walletRes.status === 'fulfilled') {
        setWalletBalancePoisha(walletRes.value.balancePoisha);
      }
    } finally {
      setIsLoading(false);
    }
  }, [bi, branding.name, branding.shortName, branding.colors.primary]);

  useEffect(() => {
    void loadOnboardingState();
  }, [loadOnboardingState]);

  const completedSet = new Set(checklist?.completedSteps ?? []);
  const goLiveRequested =
    checklist?.status === 'SUBMITTED_FOR_REVIEW' ||
    checklist?.status === 'APPROVED' ||
    Boolean(checklist?.submittedForReviewAt);

  const steps = [
    {
      num: 1,
      key: 'BRANDING' as OnboardingStepKey,
      title: bi('Branding & Logo', 'ব্র্যান্ডিং ও লোগো'),
    },
    {
      num: 2,
      key: 'ACADEMIC_TEMPLATE' as OnboardingStepKey,
      title: bi('Academic Template', 'একাডেমিক টেমপ্লেট'),
    },
    {
      num: 3,
      key: 'GRADING_SYSTEM' as OnboardingStepKey,
      title: bi('Grading Policy', 'গ্রেডিং পলিসি'),
    },
    {
      num: 4,
      key: 'FEE_STRUCTURE' as OnboardingStepKey,
      title: bi('Fee Structure', 'ফি স্ট্রাকচার'),
    },
    {
      num: 5,
      key: 'DATA_IMPORT' as OnboardingStepKey,
      title: bi('Legacy Data Migration', 'লেগ্যাসি ডাটা মাইগ্রেশন'),
    },
    {
      num: 6,
      key: 'SMS_WALLET' as OnboardingStepKey,
      title: bi('SMS Wallet Recharge', 'এসএমএস ওয়ালেট রিচার্জ'),
    },
    {
      num: 7,
      key: 'TEST_NOTIFICATION' as OnboardingStepKey,
      title: bi('Test Notification', 'টেস্ট নোটিফিকেশন'),
    },
    {
      num: 8,
      key: 'GO_LIVE_REVIEW' as OnboardingStepKey,
      title: bi('Go-Live Review', 'গো-লাইভ রিভিউ'),
    },
  ];

  const saveStep = async (
    step: OnboardingStepKey,
    data: Record<string, unknown>,
    nextStepNum: number,
  ) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updated = await apiClient.put<OnboardingChecklistResponse>('/api/v1/onboarding/step', {
        step,
        data,
        markCompleted: true,
      });
      setChecklist(updated);
      setCurrentStep(nextStepNum);
      setNotification(
        bi('Step progress saved successfully.', 'ধাপের অগ্রগতি সফলভাবে সংরক্ষিত হয়েছে।'),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to save onboarding step.', 'অনবোর্ডিং ধাপ সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyTemplate = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/template/apply', {
        institutionType: selectedTemplate,
      });
      await loadOnboardingState();
      setCurrentStep(3);
      setNotification(
        bi(
          `Academic template (${selectedTemplate}) applied successfully.`,
          `একাডেমিক টেমপ্লেট (${selectedTemplate}) সফলভাবে প্রয়োগ করা হয়েছে।`,
        ),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to apply academic template.', 'একাডেমিক টেমপ্লেট প্রয়োগ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadTemplate = async (lang: 'bn' | 'en') => {
    setErrorMessage(null);
    try {
      const tpl = await apiClient.get<TemplateDefinitionResponse>(
        `/api/v1/onboarding/migration/template?entityType=${migrationEntityType}&lang=${lang}`,
      );
      const headers = tpl.columns.map((c) => c.key);
      const sampleCsvRows = (tpl.sampleRows ?? []).map((row) =>
        headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','),
      );
      const csvContent = '\uFEFF' + [headers.join(','), ...sampleCsvRows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${migrationEntityType.toLowerCase()}-template-${lang}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setNotification(
        bi(
          `Downloaded ${migrationEntityType} migration CSV template (${lang === 'bn' ? 'Bangla' : 'English'}).`,
          `${migrationEntityType} মাইগ্রেশন সিএসভি টেমপ্লেট (${lang === 'bn' ? 'বাংলা' : 'English'}) ডাউনলোড হয়েছে।`,
        ),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi(
              'Failed to download migration template.',
              'মাইগ্রেশন টেমপ্লেট ডাউনলোড করতে ব্যর্থ হয়েছে।',
            ),
      );
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const text = await file.text();
    const rows = parseSimpleCsv(text);
    setParsedRows(rows);
    setDryRunReport(null);
    setImportCommittedBatchId(null);
    setNotification(
      bi(
        `Loaded ${rows.length} rows from "${file.name}". Click "Run Dry-Run" to validate.`,
        `"${file.name}" থেকে ${rows.length}টি সারি লোড করা হয়েছে। যাচাই করতে "ড্রাই-রান চালান" ক্লিক করুন।`,
      ),
    );
  };

  const handleRunDryRun = async () => {
    if (!uploadedFileName || parsedRows.length === 0) {
      setErrorMessage(
        bi(
          'Please upload a CSV file with at least one data row first.',
          'অনুগ্রহ করে প্রথমে কমপক্ষে একটি সারিযুক্ত সিএসভি ফাইল আপলোড করুন।',
        ),
      );
      return;
    }
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const firstRowKeys = Object.keys(parsedRows[0] ?? {});
      const columnMapping: Record<string, string> = {};
      firstRowKeys.forEach((k) => {
        columnMapping[k] = k;
      });
      const result = await apiClient.post<DryRunResponse>('/api/v1/onboarding/migration/dry-run', {
        entityType: migrationEntityType,
        fileName: uploadedFileName,
        columnMapping,
        rows: parsedRows,
      });
      setDryRunReport(result);
      setNotification(
        bi(
          `Dry-run completed: ${result.validRows} valid, ${result.invalidRows} errors.`,
          `ড্রাই-রান সম্পন্ন: ${result.validRows}টি বৈধ, ${result.invalidRows}টি ভুল।`,
        ),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Dry-run validation failed.', 'ড্রাই-রান যাচাইকরণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCommitImport = async () => {
    if (!dryRunReport?.batchId) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/migration/commit', {
        batchId: dryRunReport.batchId,
      });
      setImportCommittedBatchId(dryRunReport.batchId);
      setNotification(
        bi(
          `Migration batch committed successfully (${dryRunReport.validRows} rows).`,
          `মাইগ্রেশন ব্যাচ সফলভাবে ইমপোর্ট হয়েছে (${dryRunReport.validRows}টি সারি)।`,
        ),
      );
      await loadOnboardingState();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to commit migration batch.', 'মাইগ্রেশন ব্যাচ ইমপোর্ট করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRollbackImport = async () => {
    if (!importCommittedBatchId) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/migration/rollback', {
        batchId: importCommittedBatchId,
        reason: 'Admin requested rollback during onboarding wizard',
      });
      setImportCommittedBatchId(null);
      setNotification(
        bi(
          'Imported batch data has been rolled back successfully.',
          'ইমপোর্টকৃত ব্যাচ ডাটা সফলভাবে রোলব্যাক করা হয়েছে।',
        ),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to rollback migration batch.', 'মাইগ্রেশন ব্যাচ রোলব্যাক করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTestNotification = async () => {
    if (!testMobile.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/test-notification', {
        channel: 'SMS',
        recipientPhone: testMobile.trim(),
      });
      setTestNotificationSent(true);
      setNotification(
        bi(
          `Test SMS sent successfully to ${testMobile.trim()}.`,
          `টেস্ট এসএমএস সফলভাবে ${testMobile.trim()} নম্বরে প্রেরণ করা হয়েছে।`,
        ),
      );
      await loadOnboardingState();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to send test SMS.', 'টেস্ট এসএমএস পাঠাতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitGoLive = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/go-live/submit', {
        ...(goLiveNotes.trim() ? { notes: goLiveNotes.trim() } : {}),
      });
      setNotification(
        bi(
          'Go-Live review request has been submitted to the Platform Super Admin.',
          'গো-লাইভ রিভিউ অনুরোধ প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে।',
        ),
      );
      await loadOnboardingState();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to submit Go-Live request.', 'গো-লাইভ অনুরোধ দাখিল করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/onboarding/checklist" label="Onboarding Checklist API" />

      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Onboarding Wizard & Setup Guide', 'অনবোর্ডিং উইজার্ড ও সেটআপ গাইড')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Initial configuration, legacy data migration, and Go-Live preparation for your institution',
              'আপনার প্রতিষ্ঠানের প্রাথমিক কনফিগারেশন, লেগ্যাসি ডাটা মাইগ্রেশন ও গো-লাইভ প্রস্তুতি',
            )}
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-500">{bi('Current Step:', 'চলতি ধাপ:')}</span>
          <span className="px-2.5 py-0.5 rounded-full font-bold bg-brand-primary/10 text-brand-primary">
            {bi(`Step ${currentStep} / 8`, `ধাপ ${currentStep} / ৮`)}
          </span>
          {checklist && (
            <span className="px-2.5 py-0.5 rounded-full font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {checklist.progressPercentage}%
            </span>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 hover:text-rose-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {notification && (
        <div
          data-testid="onboarding-notification"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between"
        >
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Wizard Step Progression Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="flex items-center space-x-2 min-w-[700px]">
          {steps.map((st) => {
            const isCompleted = completedSet.has(st.key);
            const isCurrent = st.num === currentStep;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setCurrentStep(st.num)}
                className={`flex-1 p-2 rounded-xl text-xs flex items-center space-x-2 border transition-colors ${
                  isCurrent
                    ? 'bg-brand-primary/10 border-brand-primary text-brand-primary font-bold shadow-xs'
                    : isCompleted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-brand-primary text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? '✓' : st.num}
                </span>
                <span className="truncate">{st.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Contents */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        {isLoading && (
          <p className="text-xs text-slate-500 mb-4">
            {bi('Syncing onboarding checklist...', 'অনবোর্ডিং চেকলিস্ট সিঙ্ক হচ্ছে...')}
          </p>
        )}

        {/* Step 1: Branding */}
        {currentStep === 1 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('1. Branding & Identity', '১. ব্র্যান্ডিং ও পরিচয়')}
            </h3>
            <Input
              id="brandName"
              label={bi('Full Institution Name', 'প্রতিষ্ঠানের পূর্ণ নাম')}
              value={brandingTitle}
              onChange={(e) => setBrandingTitle(e.target.value)}
              placeholder={bi('Enter institution name', 'প্রতিষ্ঠানের নাম লিখুন')}
            />
            <Input
              id="shortName"
              label={bi('Short Name / Code', 'সংক্ষিপ্ত নাম / কোড')}
              value={brandingShortName}
              onChange={(e) => setBrandingShortName(e.target.value)}
              placeholder="e.g. SCMP"
            />
            <div>
              <label
                htmlFor="brandColorHex"
                className="block text-slate-700 text-xs font-medium mb-1"
              >
                {bi('Primary Brand Color (Hex Code)', 'প্রধান ব্র্যান্ড কালার (Hex Code)')}
              </label>
              <div className="flex items-center space-x-3">
                <input
                  type="color"
                  value={brandingPrimaryColor}
                  onChange={(e) => setBrandingPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                />
                <Input
                  id="brandColorHex"
                  value={brandingPrimaryColor}
                  onChange={(e) => setBrandingPrimaryColor(e.target.value)}
                  className="w-32 font-mono text-xs"
                />
              </div>
            </div>
            <div className="pt-4 flex justify-end">
              <Button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void saveStep(
                    'BRANDING',
                    {
                      institutionName: brandingTitle.trim(),
                      shortName: brandingShortName.trim(),
                      primaryColor: brandingPrimaryColor,
                    },
                    2,
                  )
                }
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {isSaving
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save & Next Step', 'সংরক্ষণ ও পরবর্তী ধাপ')}{' '}
                &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Academic Template */}
        {currentStep === 2 && (
          <div className="space-y-4 max-w-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi(
                '2. Standard Academic Structure Template',
                '২. স্ট্যান্ডার্ড একাডেমিক কাঠামো টেমপ্লেট',
              )}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Apply pre-configured classes, groups, and section structures tailored to your institution type in 1 click:',
                'আপনার প্রতিষ্ঠানের ধরন অনুযায়ী প্রাক-নির্ধারিত ক্লাস, গ্রুপ ও শাখা কাঠামো ১-ক্লিকে প্রয়োগ করুন:',
              )}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  id: 'SCHOOL',
                  label: bi('School Curriculum (Class 1 - 10)', 'স্কুল কারিকুলাম (১ম - ১০ম শ্রেণি)'),
                  count: bi('10 Classes, Science/Humanities', '১০টি শ্রেণি, বিজ্ঞান/মানবিক'),
                },
                {
                  id: 'MADRASA',
                  label: bi(
                    'Madrasa & Hifz (Ebtedayee - Dakhil)',
                    'মাদ্রাসা ও হিফজ (ইবতেদায়ী - দাখিল)',
                  ),
                  count: bi('Arabic, Hifzul Quran', 'আরবি, হিফজুল কুরআন'),
                },
                {
                  id: 'COLLEGE',
                  label: bi('College Structure (XI - XII)', 'কলেজ কাঠামো (একাদশ - দ্বাদশ)'),
                  count: bi(
                    'Science, Humanities, Business Studies',
                    'বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা',
                  ),
                },
                {
                  id: 'POLYTECHNIC',
                  label: bi('Polytechnic (1st - 8th Semester)', 'পলিটেকনিক (১ম - ৮ম পর্ব)'),
                  count: bi('Civil, Computer, Electrical', 'সিভিল, কম্পিউটার, ইলেকট্রিক্যাল'),
                },
              ].map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTemplate(t.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedTemplate === t.id
                      ? 'bg-brand-primary/5 border-brand-primary shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-bold text-xs text-slate-900 block">{t.label}</span>
                  <span className="text-[11px] text-slate-500 block mt-1">{t.count}</span>
                </div>
              ))}
            </div>

            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(1)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => void handleApplyTemplate()}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {isSaving
                  ? bi('Applying...', 'প্রয়োগ হচ্ছে...')
                  : bi('Apply Template & Next Step', 'টেমপ্লেট প্রয়োগ ও পরবর্তী ধাপ')}{' '}
                &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Grading Policy */}
        {currentStep === 3 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('3. Grading & Pass-Fail Policy', '৩. গ্রেডিং ও পাস-ফেল নীতিমালা')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Confirm your national grading scale (A+, A, A-, B, C, D, F) or customize grading rules under Academic Setup.',
                'শিক্ষা বোর্ড বা মাদরাসা শিক্ষা বোর্ডের জাতীয় গ্রেডিং স্কেল (A+, A, A-, B, C, D, F) নিশ্চিত করুন অথবা একাডেমিক সেটআপ থেকে কাস্টমাইজ করুন।',
              )}
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>{bi('80% - 100%:', '৮০% - ১০০%:')}</span>
                <span className="font-bold font-mono text-emerald-600">
                  {bi('A+ (5.00)', 'A+ (৫.০০)')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{bi('70% - 79%:', '৭০% - ৭৯%:')}</span>
                <span className="font-bold font-mono text-emerald-600">
                  {bi('A (4.00)', 'A (৪.০০)')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{bi('Below 33%:', '৩৩% এর নিচে:')}</span>
                <span className="font-bold font-mono text-rose-600">
                  {bi('F (0.00 - Fail)', 'F (০.০০ - ফেল)')}
                </span>
              </div>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(2)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => void saveStep('GRADING_SYSTEM', { policy: 'NATIONAL_BD_GPA_5' }, 4)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Save & Next Step', 'সংরক্ষণ ও পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Fee Structure */}
        {currentStep === 4 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('4. Monthly Tuition & Exam Fee Structure', '৪. মাসিক ফি ও পরীক্ষার ফি কাঠামো')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Configure your institution fee heads, tuition plans, and late-fee rules in the Finance & Fees module.',
                'ফিন্যান্স ও ফি মডিউল থেকে আপনার প্রতিষ্ঠানের ফি হেড, টিউশন প্ল্যান ও বিলম্ব ফি নীতিমালা সেটআপ করুন।',
              )}
            </p>
            <div>
              <Link
                href="/dashboard/finance"
                className="inline-flex items-center text-xs font-semibold text-brand-primary hover:underline"
              >
                {bi('Open Finance & Fee Setup →', 'ফিন্যান্স ও ফি সেটআপ খুলুন →')}
              </Link>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(3)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => void saveStep('FEE_STRUCTURE', { configured: true }, 5)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Mark Complete & Next Step', 'সম্পন্ন করুন ও পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 5: Legacy Data Migration Tool */}
        {currentStep === 5 && (
          <div className="space-y-6 max-w-3xl" data-testid="onboarding-step-migration">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bi('5. Legacy Data Migration Tool (CSV)', '৫. লেগ্যাসি ডাটা মাইগ্রেশন টুল (CSV)')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Safely import students, teachers, and guardians from legacy software or CSV sheets with dry-run validation.',
                  'ড্রাই-রান যাচাইকরণসহ পূর্বতন সফটওয়্যার বা সিএসভি শিট থেকে শিক্ষার্থী, শিক্ষক ও অভিভাবক নিরাপদভাবে ইমপোর্ট করুন।',
                )}
              </p>
            </div>

            {/* Entity Type & Template Download */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div>
                <label
                  htmlFor="migrationEntity"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  {bi('Data Type to Import', 'ইমপোর্টের ডাটার ধরন')}
                </label>
                <select
                  id="migrationEntity"
                  value={migrationEntityType}
                  onChange={(e) => {
                    setMigrationEntityType(e.target.value as MigrationEntityType);
                    setDryRunReport(null);
                    setParsedRows([]);
                    setUploadedFileName(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                >
                  <option value="STUDENTS">{bi('Students', 'শিক্ষার্থী (Students)')}</option>
                  <option value="TEACHERS">
                    {bi('Teachers & Staff', 'শিক্ষক ও কর্মচারী (Teachers)')}
                  </option>
                  <option value="GUARDIANS">{bi('Guardians', 'অভিভাবক (Guardians)')}</option>
                </select>
              </div>

              <span className="text-xs font-semibold text-slate-800 block">
                {bi(
                  'Step 1: Download Standard CSV Template',
                  'ধাপ ১: স্ট্যান্ডার্ড সিএসভি টেমপ্লেট সংগ্রহ করুন',
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleDownloadTemplate('bn')}
                  className="text-xs border-slate-300"
                >
                  {bi('📥 Bangla CSV Template (.csv)', '📥 বাংলা সিএসভি টেমপ্লেট (.csv)')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleDownloadTemplate('en')}
                  className="text-xs border-slate-300"
                >
                  📥 English CSV Template (.csv)
                </Button>
              </div>

              <div className="pt-2">
                <label
                  htmlFor="migrationCsvFile"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  {bi('Upload Filled CSV File', 'পূরণকৃত সিএসভি ফাইল আপলোড করুন')}
                </label>
                <Input
                  id="migrationCsvFile"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void handleCsvFileUpload(e)}
                  className="text-xs"
                />
                {uploadedFileName && (
                  <p className="text-[11px] text-emerald-700 mt-1 font-mono">
                    {uploadedFileName} ({parsedRows.length} {bi('rows', 'সারি')})
                  </p>
                )}
              </div>
            </div>

            {/* Column Mapping Reference */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-slate-800 block">
                {bi(
                  'Step 2: Column Mapping (Column Mapping UI)',
                  'ধাপ ২: কলাম ম্যাপিং (Column Mapping UI)',
                )}
              </span>
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-600 text-[11px]">
                    <tr>
                      <th className="p-2.5">{bi('CSV Column Label', 'সিএসভি কলাম লেবেল')}</th>
                      <th className="p-2.5">{bi('Mapping Arrow', 'ম্যাপিং তীর')}</th>
                      <th className="p-2.5">
                        {bi('Smart Campus Database Field', 'স্মার্ট ক্যাম্পাস ডাটাবেজ ফিল্ড')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {DEFAULT_STUDENT_MAPPING.map((row) => (
                      <tr key={row.targetField}>
                        <td className="p-2.5 font-medium text-slate-800">
                          {locale === 'bn' ? row.headerBn : row.headerEn}
                        </td>
                        <td className="p-2.5 text-slate-400 font-mono">&rarr;</td>
                        <td className="p-2.5 font-mono text-brand-primary font-semibold">
                          {row.targetField}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Dry Run & Error Report */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {bi(
                    'Step 3: Dry-Run Report (Dry-Run Validation Report)',
                    'ধাপ ৩: ড্রাই-রান রিপোর্ট (Dry-Run Validation Report)',
                  )}
                </span>
                {dryRunReport ? (
                  <div className="flex space-x-2">
                    <span className="text-emerald-700 font-semibold font-mono">
                      {bi(`Valid: ${dryRunReport.validRows}`, `বৈধ: ${dryRunReport.validRows} টি`)}
                    </span>
                    <span className="text-rose-600 font-semibold font-mono">
                      {bi(
                        `Errors: ${dryRunReport.invalidRows}`,
                        `ভুল: ${dryRunReport.invalidRows} টি`,
                      )}
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    {bi(
                      'Upload a CSV file and click Run Dry-Run',
                      'একটি সিএসভি ফাইল আপলোড করে ড্রাই-রান চালান',
                    )}
                  </span>
                )}
              </div>

              {dryRunReport && dryRunReport.errors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-1 text-[11px] text-rose-800 max-h-40 overflow-y-auto">
                  {dryRunReport.errors.map((err, idx) => (
                    <p key={idx}>
                      &bull; Row {err.rowNumber} ({err.field}): {err.message}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Execution & Rollback Window */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(4)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>

              <div className="flex flex-wrap gap-2">
                {!importCommittedBatchId ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSaving || parsedRows.length === 0}
                      onClick={() => void handleRunDryRun()}
                      className="text-xs border-indigo-300 text-brand-primary hover:bg-brand-primary/5"
                    >
                      {bi('Run Dry-Run', 'ড্রাই-রান চালান')}
                    </Button>
                    <Button
                      type="button"
                      disabled={isSaving || !dryRunReport || dryRunReport.validRows === 0}
                      onClick={() => void handleCommitImport()}
                      className="bg-brand-primary text-white text-xs font-semibold"
                      data-testid="commit-import-btn"
                    >
                      {bi('Confirm & Commit Import', 'ইমপোর্ট নিশ্চিত করুন (Commit Import)')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSaving}
                      onClick={() => void saveStep('DATA_IMPORT', { skipped: true }, 6)}
                      className="text-xs border-slate-300"
                    >
                      {bi('Skip / Next Step', 'এগিয়ে যান')} &rarr;
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSaving}
                      onClick={() => void handleRollbackImport()}
                      className="text-rose-600 border-rose-300 hover:bg-rose-50 text-xs"
                    >
                      {bi('Rollback Last Batch', 'সর্বশেষ ব্যাচ রোলব্যাক করুন')}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setCurrentStep(6)}
                      className="bg-brand-primary text-white text-xs font-semibold"
                    >
                      {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 6: SMS Wallet */}
        {currentStep === 6 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('6. SMS Wallet Recharge & Masking', '৬. এসএমএস ওয়ালেট রিচার্জ ও মাস্কিং')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Add SMS balance to send urgent notices, attendance alerts, and exam results to guardians and teachers.',
                'অভিভাবক ও শিক্ষকদের জরুরি নোটিশ, হাজিরা এবং পরীক্ষার ফলাফল প্রেরণের জন্য এসএমএস ব্যালেন্স যুক্ত করুন।',
              )}
            </p>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span>{bi('Current Live Wallet Balance:', 'বর্তমান লাইভ ওয়ালেট ব্যালেন্স:')}</span>
                <span className="font-bold text-emerald-600 font-mono">
                  {walletBalancePoisha !== null
                    ? `৳ ${(walletBalancePoisha / 100).toLocaleString(dateLocale, {
                        minimumFractionDigits: 2,
                      })}`
                    : '—'}
                </span>
              </div>
              <div className="pt-1">
                <Link
                  href="/dashboard/notifications"
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  {bi('Manage SMS Wallet & Top-up →', 'এসএমএস ওয়ালেট ও রিচার্জ পরিচালনা →')}
                </Link>
              </div>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(5)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void saveStep('SMS_WALLET', { walletBalancePoisha: walletBalancePoisha ?? 0 }, 7)
                }
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Save & Next Step', 'সংরক্ষণ ও পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 7: Test Notification */}
        {currentStep === 7 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('7. Verify Test Notification Delivery', '৭. টেস্ট নোটিফিকেশন ডেলিভারি যাচাই')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Send a test SMS to a Bangladeshi mobile number to verify that the notification channel is active:',
                'সিস্টেম নোটিফিকেশন চ্যানেল সক্রিয় রয়েছে কিনা তা নিশ্চিত করতে একটি পরীক্ষামূলক এসএমএস প্রেরণ করুন:',
              )}
            </p>
            <Input
              id="testMobile"
              label={bi(
                'Test Mobile Number (Bangladeshi 11-digit)',
                'পরীক্ষামূলক মোবাইল নম্বর (১১ সংখ্যার)',
              )}
              type="tel"
              value={testMobile}
              onChange={(e) => setTestMobile(e.target.value)}
              placeholder="017XXXXXXXX"
              className="text-xs font-mono"
            />
            {testNotificationSent && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
                {bi(
                  '✓ Test notification request recorded successfully.',
                  '✓ টেস্ট নোটিফিকেশন অনুরোধ সফলভাবে সম্পন্ন হয়েছে।',
                )}
              </div>
            )}
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(6)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <div className="space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving || !testMobile.trim()}
                  onClick={() => void handleSendTestNotification()}
                  className="text-xs border-indigo-300 text-brand-primary"
                >
                  {bi('Send Test SMS', 'টেস্ট এসএমএস পাঠান')}
                </Button>
                <Button
                  type="button"
                  onClick={() => setCurrentStep(8)}
                  className="bg-brand-primary text-white text-xs font-semibold"
                >
                  {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 8: Go-Live Review */}
        {currentStep === 8 && (
          <div className="space-y-4 max-w-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('8. Go-Live Review & Activation Request', '৮. গো-লাইভ রিভিউ ও সক্রিয়করণ অনুরোধ')}
            </h3>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <span className="font-bold text-slate-800 block">
                {bi('Live Onboarding Checklist Status:', 'লাইভ অনবোর্ডিং চেকলিস্ট অবস্থা:')}
              </span>
              {steps.slice(0, 7).map((st) => {
                const done = completedSet.has(st.key);
                return (
                  <p key={st.key} className={done ? 'text-emerald-700' : 'text-slate-500'}>
                    {done ? '✓' : '○'} {st.title}
                  </p>
                );
              })}
            </div>

            {goLiveRequested ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs space-y-1">
                <span className="font-bold block">
                  {bi('✓ Go-Live review submitted!', '✓ গো-লাইভ রিভিউ অনুরোধ জমা দেওয়া হয়েছে!')}
                </span>
                <p>
                  {bi(
                    'Your request has been submitted to the Platform Super Admin. Once approved, your institution will go live.',
                    'আপনার অনুরোধটি প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে। অনুমোদন সম্পন্ন হলে আপনার প্রতিষ্ঠান লাইভ হবে।',
                  )}
                </p>
              </div>
            ) : (
              <>
                <Input
                  id="goLiveNotes"
                  label={bi(
                    'Notes for Platform Admin (Optional)',
                    'প্ল্যাটফর্ম অ্যাডমিনের জন্য নোট (ঐচ্ছিক)',
                  )}
                  value={goLiveNotes}
                  onChange={(e) => setGoLiveNotes(e.target.value)}
                  placeholder={bi(
                    'Any remarks before going live...',
                    'লাইভ হওয়ার আগে কোনো মন্তব্য...',
                  )}
                  className="text-xs"
                />
                <div className="pt-4 flex justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentStep(7)}
                    className="text-xs border-slate-300"
                  >
                    &larr; {bi('Previous', 'পূর্ববর্তী')}
                  </Button>
                  <Button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSubmitGoLive()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {isSaving
                      ? bi('Submitting...', 'দাখিল হচ্ছে...')
                      : bi('Submit Go-Live Request', 'গো-লাইভ অনুরোধ দাখিল করুন')}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
