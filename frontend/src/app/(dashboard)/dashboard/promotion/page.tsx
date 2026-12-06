'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type PromotionDecision = 'PROMOTE' | 'REPEAT' | 'GRADUATE' | 'HOLD';

interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string;
  levelId?: string;
}

interface PromotionCandidate {
  studentId: string;
  studentName: string;
  studentCode?: string;
  currentRoll: string | number;
  proposedAction: PromotionDecision;
  finalAction: PromotionDecision;
  attendancePercentage?: number | undefined;
  gpa?: number | null;
  unpaidDuesMinorUnits?: number;
  overrideReason?: string | null;
}

interface CommittedBatch {
  id: string;
  batchNumber?: string;
  promotedCount: number;
  repeatedCount: number;
  status: string;
  committedAt: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function PromotionWizardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'wizard' | 'history'>('wizard');

  // Live Academic Metadata
  const [years, setYears] = useState<AcademicOption[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [sections, setSections] = useState<AcademicOption[]>([]);

  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');
  const [fromLevelId, setFromLevelId] = useState('');
  const [fromSectionId, setFromSectionId] = useState('');
  const [sectionRule, setSectionRule] = useState<'KEEP_SECTION' | 'MERGE' | 'BALANCED'>(
    'KEEP_SECTION',
  );

  // Live Batch Preview & Candidates (NO hardcoded dummy rows)
  const [batchId, setBatchId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<PromotionCandidate[]>([]);
  const [historyBatches, setHistoryBatches] = useState<CommittedBatch[]>([]);

  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Override Modal State
  const [overrideTarget, setOverrideTarget] = useState<PromotionCandidate | null>(null);
  const [overrideDecision, setOverrideDecision] = useState<PromotionDecision>('PROMOTE');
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

  const loadMetadata = useCallback(async () => {
    setLoading(true);
    try {
      const [yRes, lRes, sRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/academic-structure/years'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/sections'),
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
    } finally {
      setLoading(false);
    }
  }, [fromYearId, toYearId, fromLevelId]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  const filteredSections = sections.filter((s) => !fromLevelId || s.levelId === fromLevelId);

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
      const rawItems = Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.candidates)
          ? res.candidates
          : [];

      const mapped: PromotionCandidate[] = rawItems.map((item, idx) => {
        const stu = (item.student as Record<string, unknown> | undefined) ?? {};
        const action = String(
          item.finalAction ?? item.proposedAction ?? item.action ?? 'PROMOTE',
        ) as PromotionDecision;
        return {
          studentId: String(item.studentId ?? stu.id ?? idx),
          studentName: String(item.studentName ?? stu.nameEn ?? stu.nameBn ?? `Student ${idx + 1}`),
          studentCode: String(item.studentCode ?? stu.studentCode ?? ''),
          currentRoll: String(item.currentRoll ?? item.rollNumber ?? idx + 1),
          proposedAction: String(item.proposedAction ?? action) as PromotionDecision,
          finalAction: action,
          attendancePercentage:
            typeof item.attendancePercentage === 'number' ? item.attendancePercentage : undefined,
          gpa: typeof item.gpa === 'number' ? item.gpa : null,
          unpaidDuesMinorUnits:
            typeof item.unpaidDuesMinorUnits === 'number' ? item.unpaidDuesMinorUnits : 0,
          overrideReason: typeof item.overrideReason === 'string' ? item.overrideReason : null,
        };
      });
      setCandidates(mapped);
      if (mapped.length === 0) {
        showMessage(
          'error',
          bi(
            'No enrolled students found for the selected class/year.',
            'নির্বাচিত শ্রেণি ও শিক্ষাবর্ষে কোনো শিক্ষার্থী পাওয়া যায়নি।',
          ),
        );
      }
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to generate promotion preview.', 'প্রমোশন প্রিভিউ তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  // Manual Override via PATCH /api/v1/promotion/batches/:id/override
  const handleSaveOverride = async () => {
    if (!overrideTarget || overrideReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      if (batchId) {
        await apiClient.patch(`/api/v1/promotion/batches/${batchId}/override`, {
          studentId: overrideTarget.studentId,
          action: overrideDecision,
          reason: overrideReason.trim(),
        });
      }
      setCandidates((prev) =>
        prev.map((c) =>
          c.studentId === overrideTarget.studentId
            ? { ...c, finalAction: overrideDecision, overrideReason: overrideReason.trim() }
            : c,
        ),
      );
      setOverrideTarget(null);
      setOverrideReason('');
      showMessage('success', bi('Decision override saved.', 'ওভাররাইড সিদ্ধান্ত সংরক্ষিত হয়েছে।'));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save override.', 'ওভাররাইড সংরক্ষণ ব্যর্থ হয়েছে।'),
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
      const promotedCount = candidates.filter((c) => c.finalAction === 'PROMOTE').length;
      const repeatedCount = candidates.filter((c) => c.finalAction === 'REPEAT').length;
      setHistoryBatches((prev) => [
        {
          id: batchId,
          promotedCount,
          repeatedCount,
          status: 'COMMITTED',
          committedAt: new Date().toISOString().split('T')[0] ?? '',
        },
        ...prev,
      ]);
      setIsCommitOpen(false);
      showMessage(
        'success',
        bi('Batch promotion committed successfully!', 'ব্যাচ প্রমোশন সফলভাবে সম্পন্ন হয়েছে!'),
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to commit promotion batch.', 'ব্যাচ প্রমোশন ব্যর্থ হয়েছে।'),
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
      setHistoryBatches((prev) =>
        prev.map((b) => (b.id === rollbackBatchId ? { ...b, status: 'ROLLED_BACK' } : b)),
      );
      setRollbackBatchId(null);
      setRollbackReason('');
      showMessage(
        'success',
        bi('Batch rolled back successfully.', 'ব্যাচ সফলভাবে রোলব্যাক করা হয়েছে।'),
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to rollback batch.', 'রোলব্যাক ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      permission="promotion.run"
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to run Student Promotion.',
            'প্রমোশন পরিচালনার অনুমতি নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge
          endpoint="/api/v1/academic-structure/levels"
          label="Academic Levels & Promotion API"
        />

        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi(
                'Student Promotion & Year-End Transition (Promotion Wizard)',
                'শিক্ষার্থী প্রমোশন ও পরবর্তী বর্ষে স্থানান্তর (Promotion Wizard)',
              )}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Generate live promotion proposals from annual results & attendance, apply overrides, and commit atomically.',
                'বার্ষিক ফলাফল ও উপস্থিতির ভিত্তিতে লাইভ প্রমোশন প্রিভিউ তৈরি, ওভাররাইড এবং ব্যাচ প্রমোশন সম্পন্ন করুন।',
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={activeTab === 'wizard' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('wizard')}
            >
              {bi('Promotion Wizard', 'প্রমোশন উইজার্ড')}
            </Button>
            <Button
              variant={activeTab === 'history' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('history')}
            >
              {bi(
                `Committed Batches (${historyBatches.length})`,
                `পূর্ববর্তী ব্যাচ (${historyBatches.length})`,
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        {activeTab === 'wizard' && (
          <div className="space-y-6">
            {/* Step 1: Parameters */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('1. Promotion Parameters & Target Selection', '১. প্রমোশন প্যারামিটার নির্বাচন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <Select
                  label={bi('Current Academic Year *', 'বর্তমান শিক্ষাবর্ষ *')}
                  value={fromYearId}
                  onChange={(e) => setFromYearId(e.target.value)}
                  options={
                    years.length === 0
                      ? [{ label: bi('No academic years', 'শিক্ষাবর্ষ নেই'), value: '' }]
                      : years.map((y) => ({ label: y.name, value: y.id }))
                  }
                />
                <Select
                  label={bi('Target Academic Year *', 'পরবর্তী শিক্ষাবর্ষ *')}
                  value={toYearId}
                  onChange={(e) => setToYearId(e.target.value)}
                  options={
                    years.length === 0
                      ? [{ label: bi('No academic years', 'শিক্ষাবর্ষ নেই'), value: '' }]
                      : years.map((y) => ({ label: y.name, value: y.id }))
                  }
                />
                <Select
                  label={bi('Class (Level) *', 'শ্রেণি (Level) *')}
                  value={fromLevelId}
                  onChange={(e) => {
                    setFromLevelId(e.target.value);
                    setFromSectionId('');
                  }}
                  options={
                    levels.length === 0
                      ? [{ label: bi('No classes', 'কোনো শ্রেণি নেই'), value: '' }]
                      : levels.map((l) => ({ label: l.name, value: l.id }))
                  }
                />
                <Select
                  label={bi('Section (Optional)', 'শাখা (ঐচ্ছিক)')}
                  value={fromSectionId}
                  onChange={(e) => setFromSectionId(e.target.value)}
                  options={[
                    { label: bi('All Sections', 'সকল শাখা'), value: '' },
                    ...filteredSections.map((s) => ({ label: s.name, value: s.id })),
                  ]}
                />
                <Select
                  label={bi('Section Assignment Rule', 'শাখা নির্ধারণ নীতি')}
                  value={sectionRule}
                  onChange={(e) => setSectionRule(e.target.value as typeof sectionRule)}
                  options={[
                    { label: bi('Keep Same Section', 'পূর্বের শাখা বহাল'), value: 'KEEP_SECTION' },
                    { label: bi('Balanced Distribution', 'সমবণ্টন (Balanced)'), value: 'BALANCED' },
                    { label: bi('Merge Sections', 'একীভূত (Merge)'), value: 'MERGE' },
                  ]}
                />
              </div>
              <Button
                type="button"
                variant="primary"
                isLoading={previewLoading}
                disabled={loading || !fromYearId || !toYearId || !fromLevelId}
                onClick={() => void handleGeneratePreview()}
              >
                {bi('Generate Live Promotion Preview', 'লাইভ প্রমোশন প্রিভিউ তৈরি করুন')}
              </Button>
            </div>

            {/* Step 2: Candidates Preview */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {bi(
                      '2. Student-Wise Promotion Preview & Override List',
                      '২. শিক্ষার্থীভিত্তিক প্রমোশন প্রিভিউ ও ওভাররাইড তালিকা',
                    )}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {bi(
                      `Total students: ${candidates.length}. Click 'Override' to adjust any decision with a reason.`,
                      `মোট শিক্ষার্থী: ${candidates.length}। যেকোনো সিদ্ধান্ত পরিবর্তনের জন্য 'ওভাররাইড' ক্লিক করুন।`,
                    )}
                  </p>
                </div>
                {candidates.length > 0 && batchId && (
                  <Button type="button" variant="primary" onClick={() => setIsCommitOpen(true)}>
                    {bi('Commit Batch Promotion', 'ব্যাচ প্রমোশন চূড়ান্ত করুন')}
                  </Button>
                )}
              </div>

              {candidates.length === 0 ? (
                <p className="text-xs text-slate-500 py-10 text-center border border-dashed border-slate-200 rounded-xl">
                  {bi(
                    'Select Academic Years and Class above, then click "Generate Live Promotion Preview".',
                    'উপরে শিক্ষাবর্ষ ও শ্রেণি নির্বাচন করে "লাইভ প্রমোশন প্রিভিউ তৈরি করুন" বাটনে ক্লিক করুন।',
                  )}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Current Roll', 'বর্তমান রোল')}</th>
                        <th className="py-2.5 px-3">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Attendance', 'উপস্থিতি')}</th>
                        <th className="py-2.5 px-3">{bi('Proposed', 'প্রস্তাবিত')}</th>
                        <th className="py-2.5 px-3">{bi('Final Decision', 'চূড়ান্ত সিদ্ধান্ত')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {candidates.map((c) => (
                        <tr key={c.studentId}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{c.currentRoll}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {c.studentName}
                          </td>
                          <td className="py-2.5 px-3">
                            {c.attendancePercentage !== undefined
                              ? `${c.attendancePercentage}%`
                              : '-'}
                          </td>
                          <td className="py-2.5 px-3">{c.proposedAction}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {c.finalAction}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setOverrideTarget(c);
                                setOverrideDecision(c.finalAction);
                                setOverrideReason(c.overrideReason ?? '');
                              }}
                              className="text-xs font-semibold text-indigo-700 hover:underline"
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

        {activeTab === 'history' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Committed Promotion Batches & Rollback', 'সম্পন্ন প্রমোশন ব্যাচ ও রোলব্যাক')}
            </h2>
            {historyBatches.length === 0 ? (
              <p className="text-xs text-slate-500">
                {bi(
                  'No promotion batches committed in this session yet.',
                  'এখনও কোনো প্রমোশন ব্যাচ সম্পন্ন হয়নি।',
                )}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {historyBatches.map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono font-semibold text-slate-900">{b.id}</p>
                      <p className="text-slate-500">
                        {b.committedAt} • {bi('Promoted', 'প্রমোটেড')}: {b.promotedCount} •{' '}
                        {bi('Repeated', 'পুনরাবৃত্তি')}: {b.repeatedCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {b.status}
                      </span>
                      {b.status === 'COMMITTED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRollbackBatchId(b.id)}
                        >
                          {bi('Rollback', 'রোলব্যাক')}
                        </Button>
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
                {bi('Student:', 'শিক্ষার্থী:')} <strong>{overrideTarget.studentName}</strong>
              </p>
              <Select
                label={bi('New Decision *', 'নতুন সিদ্ধান্ত *')}
                value={overrideDecision}
                onChange={(e) => setOverrideDecision(e.target.value as PromotionDecision)}
                options={[
                  { label: bi('Promote', 'প্রমোশন (Promote)'), value: 'PROMOTE' },
                  {
                    label: bi('Repeat Same Class', 'একই শ্রেণিতে পুনরাবৃত্তি (Repeat)'),
                    value: 'REPEAT',
                  },
                  { label: bi('Graduate / Alumni', 'গ্র্যাজুয়েট (Graduate)'), value: 'GRADUATE' },
                  { label: bi('Hold', 'স্থগিত (Hold)'), value: 'HOLD' },
                ]}
              />
              <Input
                label={bi('Specific Reason for Override *', 'ওভাররাইডের সুনির্দিষ্ট কারণ *')}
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
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Commit Confirm Dialog */}
        <ConfirmDialog
          isOpen={isCommitOpen}
          title={bi('Confirm Batch Promotion Commit', 'প্রমোশন ব্যাচ চূড়ান্ত নিশ্চিতকরণ')}
          message={bi(
            `Are you sure you want to commit promotion for ${candidates.length} student(s)?`,
            `আপনি কি নিশ্চিতভাবে ${candidates.length} জন শিক্ষার্থীর প্রমোশন কার্যকর করতে চান?`,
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
                  variant="primary"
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
