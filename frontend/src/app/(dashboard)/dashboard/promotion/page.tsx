'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { CheckCircleIcon, SettingsIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

type PromotionAction = 'PROMOTE' | 'REPEAT' | 'TRANSFER_OUT' | 'PASS_OUT';
type SectionAssignmentRule = 'KEEP_SECTION' | 'MERIT_ORDER' | 'ALPHABETICAL';
type UnpaidDuesAction = 'ALLOW_WITH_WARNING' | 'BLOCK';

interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string;
  levelId?: string;
}

interface PromotionCandidate {
  studentId: string;
  studentNameEn: string;
  studentNameBn: string;
  studentCode?: string;
  currentRoll: string;
  proposedAction: PromotionAction;
  finalAction: PromotionAction;
  attendancePercentage?: number | undefined;
  gpa?: number | null;
  dueAmountPoisha: number;
  hasUnpaidDuesWarning?: boolean;
  overrideReason?: string | null;
}

interface PromotionBatchHistoryItem {
  id: string;
  batchNumber?: string;
  status: string;
  totalStudents: number;
  promotedCount: number;
  repeatedCount: number;
  passedOutCount?: number;
  transferredCount?: number;
  committedAt?: string | null;
  createdAt?: string;
  fromAcademicYear?: { id: string; name: string };
  toAcademicYear?: { id: string; name: string };
  fromLevel?: { id: string; name: string; nameBn?: string | null };
}

interface PromotionRuleData {
  id?: string;
  fromLevelId: string;
  toLevelId: string | null;
  minAttendancePercentage: number;
  requirePassingResult: boolean;
  unpaidDuesAction: UnpaidDuesAction;
  sectionAssignmentRule: SectionAssignmentRule;
  rollbackWindowDays: number;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.batches)) return obj.batches as T[];
  }
  return [];
}

export default function PromotionWizardPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'wizard' | 'history'>('wizard');

  // Live Academic Metadata
  const [years, setYears] = useState<AcademicOption[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [sections, setSections] = useState<AcademicOption[]>([]);

  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');
  const [fromLevelId, setFromLevelId] = useState('');
  const [fromSectionId, setFromSectionId] = useState('');
  const [sectionRule, setSectionRule] = useState<SectionAssignmentRule>('KEEP_SECTION');

  // Promotion Rule State (per fromLevelId)
  const [showRuleConfig, setShowRuleConfig] = useState(false);
  const [ruleToLevelId, setRuleToLevelId] = useState('');
  const [ruleMinAttendance, setRuleMinAttendance] = useState('75');
  const [ruleRequirePass, setRuleRequirePass] = useState(true);
  const [ruleUnpaidDues, setRuleUnpaidDues] = useState<UnpaidDuesAction>('ALLOW_WITH_WARNING');
  const [hasSavedRule, setHasSavedRule] = useState(false);
  const [savingRule, setSavingRule] = useState(false);

  // Live Batch Preview & Candidates
  const [batchId, setBatchId] = useState<string | null>(null);
  const [batchNumber, setBatchNumber] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<PromotionCandidate[]>([]);
  const [historyBatches, setHistoryBatches] = useState<PromotionBatchHistoryItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Override Modal State
  const [overrideTarget, setOverrideTarget] = useState<PromotionCandidate | null>(null);
  const [overrideDecision, setOverrideDecision] = useState<PromotionAction>('PROMOTE');
  const [overrideReason, setOverrideReason] = useState('');

  // Commit Confirm Dialog
  const [isCommitOpen, setIsCommitOpen] = useState(false);

  // Rollback Modal
  const [rollbackBatchId, setRollbackBatchId] = useState<string | null>(null);
  const [rollbackReason, setRollbackReason] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadBatches = useCallback(async () => {
    try {
      const res = await apiClient.get<unknown>('/api/v1/promotion/batches');
      setHistoryBatches(extractArray<PromotionBatchHistoryItem>(res));
    } catch {
      // ignore background errors
    }
  }, []);

  const loadMetadata = useCallback(async () => {
    setLoading(true);
    try {
      const [yRes, lRes, sRes, bRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/academic-structure/years'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/sections'),
        apiClient.get<unknown>('/api/v1/promotion/batches'),
      ]);

      if (yRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(yRes.value);
        setYears(list);
        if (list.length > 0 && !fromYearId) setFromYearId(list[0]!.id);
        if (list.length > 1 && !toYearId) setToYearId(list[1]!.id);
        else if (list.length === 1 && !toYearId) setToYearId(list[0]!.id);
      }
      if (lRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(lRes.value);
        setLevels(list);
        if (list.length > 0 && !fromLevelId) setFromLevelId(list[0]!.id);
      }
      if (sRes.status === 'fulfilled') {
        setSections(extractArray<AcademicOption>(sRes.value));
      }
      if (bRes.status === 'fulfilled') {
        setHistoryBatches(extractArray<PromotionBatchHistoryItem>(bRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [fromYearId, toYearId, fromLevelId]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  // Load saved promotion rule whenever fromLevelId changes
  useEffect(() => {
    if (!fromLevelId) return;
    let active = true;
    async function loadRule() {
      try {
        const rule = await apiClient.get<PromotionRuleData | null>(
          `/api/v1/promotion/rules/${fromLevelId}`,
        );
        if (!active) return;
        if (rule && rule.fromLevelId) {
          setHasSavedRule(true);
          setRuleToLevelId(rule.toLevelId ?? '');
          setRuleMinAttendance(String(rule.minAttendancePercentage ?? 75));
          setRuleRequirePass(Boolean(rule.requirePassingResult));
          setRuleUnpaidDues(rule.unpaidDuesAction ?? 'ALLOW_WITH_WARNING');
          setSectionRule(rule.sectionAssignmentRule ?? 'KEEP_SECTION');
        } else {
          setHasSavedRule(false);
          const idx = levels.findIndex((l) => l.id === fromLevelId);
          setRuleToLevelId(idx >= 0 && levels[idx + 1] ? levels[idx + 1]!.id : '');
          setRuleMinAttendance('75');
          setRuleRequirePass(true);
          setRuleUnpaidDues('ALLOW_WITH_WARNING');
        }
      } catch {
        if (!active) return;
        setHasSavedRule(false);
      }
    }
    void loadRule();
    return () => {
      active = false;
    };
  }, [fromLevelId, levels]);

  const filteredSections = sections.filter((s) => !fromLevelId || s.levelId === fromLevelId);

  // Save Promotion Rule via POST /api/v1/promotion/rules
  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromLevelId) return;
    setSavingRule(true);
    try {
      await apiClient.post('/api/v1/promotion/rules', {
        fromLevelId,
        toLevelId: ruleToLevelId || null,
        minAttendancePercentage: Number(ruleMinAttendance) || 75,
        requirePassingResult: ruleRequirePass,
        unpaidDuesAction: ruleUnpaidDues,
        sectionAssignmentRule: sectionRule,
        rollbackWindowDays: 7,
        isActive: true,
      });
      setHasSavedRule(true);
      setShowRuleConfig(false);
      showMessage(
        'success',
        bi(
          'Promotion rule saved for selected class.',
          'নির্বাচিত শ্রেণির প্রমোশন নীতি সংরক্ষিত হয়েছে।',
        ),
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save promotion rule.', 'প্রমোশন নীতি সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setSavingRule(false);
    }
  };

  // Generate Live Promotion Preview via POST /api/v1/promotion/preview
  const handleGeneratePreview = async () => {
    if (!fromYearId || !toYearId || !fromLevelId) return;
    setPreviewLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiClient.post<{
        batchId?: string;
        id?: string;
        batchNumber?: string;
        proposals?: Array<Record<string, unknown>>;
        items?: Array<Record<string, unknown>>;
        candidates?: Array<Record<string, unknown>>;
      }>('/api/v1/promotion/preview', {
        fromAcademicYearId: fromYearId,
        toAcademicYearId: toYearId,
        fromLevelId,
        ...(fromSectionId ? { fromSectionId } : {}),
        sectionAssignmentRule: sectionRule,
      });

      const resolvedBatchId = res?.batchId ?? res?.id ?? null;
      setBatchId(resolvedBatchId);
      setBatchNumber(res?.batchNumber ?? null);

      const rawItems = Array.isArray(res?.proposals)
        ? res.proposals
        : Array.isArray(res?.items)
          ? res.items
          : Array.isArray(res?.candidates)
            ? res.candidates
            : [];

      const mapped: PromotionCandidate[] = rawItems.map((item, idx) => {
        const stu = (item.student as Record<string, unknown> | undefined) ?? {};
        const action = String(
          item.finalAction ?? item.proposedAction ?? item.action ?? 'PROMOTE',
        ) as PromotionAction;
        return {
          studentId: String(item.studentId ?? stu.id ?? idx),
          studentNameEn: String(
            item.nameEn ?? item.studentName ?? stu.nameEn ?? stu.nameBn ?? `Student ${idx + 1}`,
          ),
          studentNameBn: String(
            item.nameBn ?? item.studentName ?? stu.nameBn ?? stu.nameEn ?? `শিক্ষার্থী ${idx + 1}`,
          ),
          studentCode: String(item.studentCode ?? stu.studentCode ?? ''),
          currentRoll: String(
            item.fromRollNumber ?? item.currentRoll ?? item.rollNumber ?? idx + 1,
          ),
          proposedAction: String(item.proposedAction ?? action) as PromotionAction,
          finalAction: action,
          attendancePercentage:
            typeof item.attendancePercentage === 'number' ? item.attendancePercentage : undefined,
          gpa: typeof item.examGpa === 'number' ? Number((item.examGpa / 100).toFixed(2)) : null,
          dueAmountPoisha: Number(item.dueAmountPoisha ?? 0),
          hasUnpaidDuesWarning: Boolean(item.hasUnpaidDuesWarning),
          overrideReason: typeof item.overrideReason === 'string' ? item.overrideReason : null,
        };
      });
      setCandidates(mapped);
      void loadBatches();
      if (mapped.length === 0) {
        showMessage(
          'error',
          bi(
            'No enrolled students found for the selected class and academic year.',
            'নির্বাচিত শ্রেণি ও শিক্ষাবর্ষে কোনো শিক্ষার্থী পাওয়া যায়নি।',
          ),
        );
      }
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to generate promotion preview.', 'প্রমোশন প্রিভিউ তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  // Manual Override via PATCH /api/v1/promotion/batches/:id/override
  const handleSaveOverride = async () => {
    if (!overrideTarget || !batchId || overrideReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/promotion/batches/${batchId}/override`, {
        studentId: overrideTarget.studentId,
        action: overrideDecision,
        reason: overrideReason.trim(),
      });
      setCandidates((prev) =>
        prev.map((c) =>
          c.studentId === overrideTarget.studentId
            ? { ...c, finalAction: overrideDecision, overrideReason: overrideReason.trim() }
            : c,
        ),
      );
      setOverrideTarget(null);
      setOverrideReason('');
      showMessage('success', bi('Decision override saved.', 'ওভাররাইড সিদ্ধান্ত সংরক্ষিত হয়েছে।'));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save override.', 'ওভাররাইড সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Commit Batch via POST /api/v1/promotion/batches/commit
  const handleCommitBatch = async () => {
    if (!batchId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/promotion/batches/commit', { batchId });
      setIsCommitOpen(false);
      showMessage(
        'success',
        bi('Batch promotion committed successfully.', 'ব্যাচ প্রমোশন সফলভাবে সম্পন্ন হয়েছে।'),
      );
      await loadBatches();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to commit promotion batch.', 'ব্যাচ প্রমোশন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Rollback Batch via POST /api/v1/promotion/batches/rollback
  const handleRollbackBatch = async () => {
    if (!rollbackBatchId || rollbackReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/promotion/batches/rollback', {
        batchId: rollbackBatchId,
        reason: rollbackReason.trim(),
      });
      setRollbackBatchId(null);
      setRollbackReason('');
      showMessage(
        'success',
        bi('Batch rolled back successfully.', 'ব্যাচ সফলভাবে রোলব্যাক করা হয়েছে।'),
      );
      await loadBatches();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to rollback batch.', 'রোলব্যাক ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderActionBadge = (action: PromotionAction) => {
    const styles: Record<PromotionAction, string> = {
      PROMOTE: 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200',
      REPEAT: 'bg-amber-50 text-amber-800 border-amber-200',
      PASS_OUT: 'bg-sky-50 text-sky-800 border-sky-200',
      TRANSFER_OUT: 'bg-rose-50 text-rose-700 border-rose-200',
    };
    const labels: Record<PromotionAction, string> = {
      PROMOTE: bi('Promote', 'প্রমোশন'),
      REPEAT: bi('Repeat', 'পুনরাবৃত্তি'),
      PASS_OUT: bi('Pass Out', 'উত্তীর্ণ / সমাপ্ত'),
      TRANSFER_OUT: bi('Transfer Out', 'স্থানান্তর'),
    };
    return (
      <span
        className={`inline-block px-2 py-0.5 text-[11px] font-semibold border ${styles[action]}`}
      >
        {labels[action]}
      </span>
    );
  };

  return (
    <Can
      permission="promotion.run"
      fallback={
        <div className="p-5 bg-white border border-slate-200 text-xs text-rose-700">
          {bi(
            'You do not have permission to run Student Promotion.',
            'প্রমোশন পরিচালনার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-5 max-w-7xl mx-auto">
        {/* Clean Header Card (PeopleDesk Green) */}
        <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Student Promotion Wizard', 'শিক্ষার্থী প্রমোশন উইজার্ড')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {bi(
                'Configure class rules, preview year-end promotions from results & attendance, and commit batches.',
                'শ্রেণির নীতিমালা নির্ধারণ, ফলাফল ও উপস্থিতি অনুযায়ী প্রিভিউ এবং ব্যাচ প্রমোশন সম্পন্ন করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadMetadata()}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Boxed Navigation Tabs */}
        <div className="bg-white border border-slate-200/90 p-2 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'wizard', label: bi('Promotion Wizard', 'প্রমোশন উইজার্ড') },
              {
                id: 'history',
                label: bi(
                  `Batches History (${formatDigits(historyBatches.length, locale)})`,
                  `ব্যাচ ইতিহাস (${formatDigits(historyBatches.length, locale)})`,
                ),
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label={bi('Dismiss', 'বন্ধ করুন')}
              className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {success && (
          <div className="p-3.5 bg-[#EDF7EE] border border-emerald-200 text-xs text-[#2E7D32] font-medium flex items-center justify-between gap-2">
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              aria-label={bi('Dismiss', 'বন্ধ করুন')}
              className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: PROMOTION WIZARD */}
        {/* ========================================================================= */}
        {activeTab === 'wizard' && (
          <div className="space-y-5">
            {/* Step 1: Parameters + Inline Rule Setup */}
            <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('1. Promotion Parameters', '১. প্রমোশন প্যারামিটার নির্বাচন')}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowRuleConfig((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] cursor-pointer"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  <span>
                    {showRuleConfig
                      ? bi('Hide Class Rule', 'নীতি লুকান')
                      : hasSavedRule
                        ? bi('Edit Class Rule', 'শ্রেণির নীতি পরিবর্তন')
                        : bi('Configure Class Rule', 'শ্রেণির নীতি সেটআপ')}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <Select
                  label={bi('Current Year *', 'বর্তমান শিক্ষাবর্ষ *')}
                  value={fromYearId}
                  onChange={(e) => setFromYearId(e.target.value)}
                  options={
                    years.length === 0
                      ? [{ label: bi('No academic years', 'শিক্ষাবর্ষ নেই'), value: '' }]
                      : years.map((y) => ({ label: y.name, value: y.id }))
                  }
                />
                <Select
                  label={bi('Target Year *', 'পরবর্তী শিক্ষাবর্ষ *')}
                  value={toYearId}
                  onChange={(e) => setToYearId(e.target.value)}
                  options={
                    years.length === 0
                      ? [{ label: bi('No academic years', 'শিক্ষাবর্ষ নেই'), value: '' }]
                      : years.map((y) => ({ label: y.name, value: y.id }))
                  }
                />
                <Select
                  label={bi('Class / Level *', 'শ্রেণি *')}
                  value={fromLevelId}
                  onChange={(e) => {
                    setFromLevelId(e.target.value);
                    setFromSectionId('');
                  }}
                  options={
                    levels.length === 0
                      ? [{ label: bi('No classes', 'কোনো শ্রেণি নেই'), value: '' }]
                      : levels.map((l) => ({
                          label: locale === 'bn' ? l.nameBn || l.name : l.name,
                          value: l.id,
                        }))
                  }
                />
                <Select
                  label={bi('Section (Optional)', 'সেকশন (ঐচ্ছিক)')}
                  value={fromSectionId}
                  onChange={(e) => setFromSectionId(e.target.value)}
                  options={[
                    { label: bi('All Sections', 'সকল সেকশন'), value: '' },
                    ...filteredSections.map((s) => ({ label: s.name, value: s.id })),
                  ]}
                />
                <Select
                  label={bi('Roll Ordering Rule', 'রোল নির্ধারণ নীতি')}
                  value={sectionRule}
                  onChange={(e) => setSectionRule(e.target.value as SectionAssignmentRule)}
                  options={[
                    { label: bi('Keep Same Order', 'পূর্বের রোল ক্রম'), value: 'KEEP_SECTION' },
                    { label: bi('By Merit / GPA', 'মেধাক্রম অনুযায়ী'), value: 'MERIT_ORDER' },
                    { label: bi('Alphabetical', 'বর্ণানুক্রমিক'), value: 'ALPHABETICAL' },
                  ]}
                />
              </div>

              {/* Inline Class Promotion Rule Panel */}
              {showRuleConfig && (
                <form
                  onSubmit={handleSaveRule}
                  className="p-4 bg-[#EDF7EE]/50 border border-emerald-200 space-y-3"
                >
                  <p className="text-xs font-bold text-[#2E7D32]">
                    {bi(
                      'Class Promotion Rule (Target Next Class & Criteria)',
                      'শ্রেণির প্রমোশন নীতিমালা (পরবর্তী শ্রেণি ও শর্তাবলী)',
                    )}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <Select
                      label={bi('Promote To Class', 'পরবর্তী শ্রেণি')}
                      value={ruleToLevelId}
                      onChange={(e) => setRuleToLevelId(e.target.value)}
                      options={[
                        {
                          label: bi('Final Class (Pass Out)', 'শেষ শ্রেণি (উত্তীর্ণ / Pass Out)'),
                          value: '',
                        },
                        ...levels
                          .filter((l) => l.id !== fromLevelId)
                          .map((l) => ({
                            label: locale === 'bn' ? l.nameBn || l.name : l.name,
                            value: l.id,
                          })),
                      ]}
                    />
                    <Input
                      label={bi('Min Attendance (%)', 'ন্যূনতম উপস্থিতি (%)')}
                      type="number"
                      min="0"
                      max="100"
                      value={ruleMinAttendance}
                      onChange={(e) => setRuleMinAttendance(e.target.value)}
                    />
                    <Select
                      label={bi('Unpaid Dues Policy', 'বকেয়া ফি নীতি')}
                      value={ruleUnpaidDues}
                      onChange={(e) => setRuleUnpaidDues(e.target.value as UnpaidDuesAction)}
                      options={[
                        {
                          label: bi('Allow with Warning', 'সতর্কতাসহ অনুমতি'),
                          value: 'ALLOW_WITH_WARNING',
                        },
                        { label: bi('Block Promotion', 'প্রমোশন স্থগিত রাখুন'), value: 'BLOCK' },
                      ]}
                    />
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 pt-5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleRequirePass}
                        onChange={(e) => setRuleRequirePass(e.target.checked)}
                        className="accent-[#2E7D32]"
                      />
                      <span>{bi('Require Passing Result', 'পরীক্ষায় পাশ বাধ্যতামূলক')}</span>
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRuleConfig(false)}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white text-slate-700 cursor-pointer"
                    >
                      {bi('Cancel', 'বাতিল')}
                    </button>
                    <button
                      type="submit"
                      disabled={savingRule}
                      className="px-4 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingRule
                        ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                        : bi('Save Rule', 'নীতি সংরক্ষণ')}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={loading || previewLoading || !fromYearId || !toYearId || !fromLevelId}
                  onClick={() => void handleGeneratePreview()}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {previewLoading
                    ? bi('Generating Preview...', 'প্রিভিউ তৈরি হচ্ছে...')
                    : bi('Generate Promotion Preview', 'প্রমোশন প্রিভিউ তৈরি করুন')}
                </button>
                {!hasSavedRule && fromLevelId && (
                  <span className="text-[11px] text-amber-700 font-medium">
                    {bi(
                      'Tip: Configure Class Rule above to set the target next class.',
                      'টিপস: পরবর্তী শ্রেণি নির্ধারণ করতে উপরে "শ্রেণির নীতি সেটআপ" ব্যবহার করুন।',
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Step 2: Candidates Preview */}
            <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {bi('2. Promotion Preview & Overrides', '২. শিক্ষার্থী প্রমোশন প্রিভিউ ও ওভাররাইড')}
                    {batchNumber ? ` (${batchNumber})` : ''}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {bi(
                      `Total candidates: ${formatDigits(candidates.length, locale)}. Click Override to adjust any decision.`,
                      `মোট শিক্ষার্থী: ${formatDigits(candidates.length, locale)}। যেকোনো সিদ্ধান্ত পরিবর্তনে ওভাররাইড ক্লিক করুন।`,
                    )}
                  </p>
                </div>
                {candidates.length > 0 && batchId && (
                  <button
                    type="button"
                    onClick={() => setIsCommitOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
                  >
                    <CheckCircleIcon className="w-4 h-4" />
                    <span>{bi('Commit Batch Promotion', 'ব্যাচ প্রমোশন চূড়ান্ত করুন')}</span>
                  </button>
                )}
              </div>

              {candidates.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center border border-dashed border-slate-200">
                  {bi(
                    'Select Academic Years and Class above, then click "Generate Promotion Preview".',
                    'উপরে শিক্ষাবর্ষ ও শ্রেণি নির্বাচন করে "প্রমোশন প্রিভিউ তৈরি করুন" ক্লিক করুন।',
                  )}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">{bi('Roll', 'রোল')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('Student', 'শিক্ষার্থী')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('Attendance', 'উপস্থিতি')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('GPA', 'জিপিএ')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('Dues', 'বকেয়া')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('Decision', 'সিদ্ধান্ত')}</th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          {bi('Action', 'কার্যক্রম')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {candidates.map((c) => (
                        <tr key={c.studentId} className="hover:bg-[#EDF7EE]/40">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                            {c.currentRoll}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 block">
                              {locale === 'bn' ? c.studentNameBn : c.studentNameEn}
                            </span>
                            {c.studentCode && (
                              <span className="text-[11px] font-mono text-slate-400">
                                {c.studentCode}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {c.attendancePercentage !== undefined
                              ? `${formatDigits(c.attendancePercentage.toFixed(1), locale)}%`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {c.gpa !== null && c.gpa !== undefined
                              ? formatDigits(c.gpa.toFixed(2), locale)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {c.dueAmountPoisha > 0 ? (
                              <span className="text-rose-600 font-semibold">
                                ৳ {formatDigits(Math.round(c.dueAmountPoisha / 100), locale)}
                              </span>
                            ) : (
                              <span className="text-slate-400">৳ 0</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {renderActionBadge(c.finalAction)}
                            {c.overrideReason && (
                              <span className="block text-[10px] text-slate-500 mt-0.5 truncate max-w-[160px]">
                                {c.overrideReason}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setOverrideTarget(c);
                                setOverrideDecision(c.finalAction);
                                setOverrideReason(c.overrideReason ?? '');
                              }}
                              className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] font-semibold text-xs cursor-pointer"
                            >
                              {bi('Override', 'ওভাররাইড')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: PERSISTED BATCHES HISTORY FROM DB */}
        {/* ========================================================================= */}
        {activeTab === 'history' && (
          <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              {bi('Promotion Batches & Rollback', 'প্রমোশন ব্যাচ ইতিহাস ও রোলব্যাক')}
            </h2>

            {historyBatches.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {bi('No promotion batches found in database.', 'এখনও কোনো প্রমোশন ব্যাচ তৈরি হয়নি।')}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {historyBatches.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono font-bold text-slate-900">
                        {b.batchNumber || b.id}
                        {b.fromLevel && (
                          <span className="font-sans font-semibold text-slate-600 ml-2">
                            ·{' '}
                            {locale === 'bn'
                              ? b.fromLevel.nameBn || b.fromLevel.name
                              : b.fromLevel.name}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {b.fromAcademicYear?.name && b.toAcademicYear?.name
                          ? `${b.fromAcademicYear.name} → ${b.toAcademicYear.name} · `
                          : ''}
                        {bi('Promoted', 'প্রমোটেড')}: {formatDigits(b.promotedCount, locale)} ·{' '}
                        {bi('Repeated', 'পুনরাবৃত্তি')}: {formatDigits(b.repeatedCount, locale)} ·{' '}
                        {bi('Total', 'মোট')}: {formatDigits(b.totalStudents, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold border ${
                          b.status === 'COMMITTED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200'
                            : b.status === 'ROLLED_BACK'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {b.status}
                      </span>
                      {b.status === 'COMMITTED' && (
                        <button
                          type="button"
                          onClick={() => setRollbackBatchId(b.id)}
                          className="px-3 py-1 border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs cursor-pointer"
                        >
                          {bi('Rollback', 'রোলব্যাক')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Override Modal */}
        {overrideTarget && (
          <Modal
            isOpen={Boolean(overrideTarget)}
            onClose={() => setOverrideTarget(null)}
            title={bi('Override Promotion Decision', 'সিদ্ধান্ত ওভাররাইড করুন')}
          >
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                {bi('Student:', 'শিক্ষার্থী:')}{' '}
                <strong className="text-slate-900">
                  {locale === 'bn' ? overrideTarget.studentNameBn : overrideTarget.studentNameEn}
                </strong>
              </p>
              <Select
                label={bi('New Decision *', 'নতুন সিদ্ধান্ত *')}
                value={overrideDecision}
                onChange={(e) => setOverrideDecision(e.target.value as PromotionAction)}
                options={[
                  { label: bi('Promote to Next Class', 'পরবর্তী শ্রেণিতে প্রমোশন'), value: 'PROMOTE' },
                  { label: bi('Repeat Same Class', 'একই শ্রেণিতে পুনরাবৃত্তি'), value: 'REPEAT' },
                  { label: bi('Pass Out / Graduate', 'উত্তীর্ণ / সমাপ্ত'), value: 'PASS_OUT' },
                  { label: bi('Transfer Out', 'স্থানান্তর'), value: 'TRANSFER_OUT' },
                ]}
              />
              <Input
                label={bi('Reason for Override *', 'ওভাররাইডের কারণ *')}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder={bi('Minimum 5 characters...', 'কমপক্ষে ৫ অক্ষর লিখুন...')}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOverrideTarget(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button
                  variant="primary"
                  isLoading={submitting}
                  disabled={overrideReason.trim().length < 5}
                  onClick={() => void handleSaveOverride()}
                >
                  {bi('Save', 'সংরক্ষণ')}
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Commit Confirm Dialog */}
        <ConfirmDialog
          isOpen={isCommitOpen}
          title={bi('Confirm Batch Promotion', 'ব্যাচ প্রমোশন নিশ্চিতকরণ')}
          message={bi(
            `Are you sure you want to commit promotion for ${candidates.length} student(s)?`,
            `আপনি কি নিশ্চিতভাবে ${formatDigits(candidates.length, locale)} জন শিক্ষার্থীর প্রমোশন কার্যকর করতে চান?`,
          )}
          confirmLabel={bi('Yes, Commit Promotion', 'হ্যাঁ, প্রমোশন কার্যকর করুন')}
          cancelLabel={bi('Cancel', 'বাতিল')}
          onCancel={() => setIsCommitOpen(false)}
          onConfirm={() => void handleCommitBatch()}
        />

        {/* Rollback Modal */}
        {rollbackBatchId && (
          <Modal
            isOpen={Boolean(rollbackBatchId)}
            onClose={() => setRollbackBatchId(null)}
            title={bi('Rollback Promotion Batch', 'প্রমোশন ব্যাচ রোলব্যাক')}
          >
            <div className="space-y-4">
              <Input
                label={bi('Reason for Rollback *', 'রোলব্যাকের কারণ *')}
                value={rollbackReason}
                onChange={(e) => setRollbackReason(e.target.value)}
                placeholder={bi('Minimum 5 characters...', 'কমপক্ষে ৫ অক্ষর লিখুন...')}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRollbackBatchId(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button
                  variant="danger"
                  isLoading={submitting}
                  disabled={rollbackReason.trim().length < 5}
                  onClick={() => void handleRollbackBatch()}
                >
                  {bi('Confirm Rollback', 'রোলব্যাক নিশ্চিত করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Can>
  );
}
