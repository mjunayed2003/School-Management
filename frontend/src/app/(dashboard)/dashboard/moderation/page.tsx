'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  SettingsIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { ModerationQueueTab } from './_components/ModerationQueueTab';
import { ModerationReviewModal } from './_components/ModerationReviewModal';
import { ModerationSafetySettingsTab } from './_components/ModerationSafetySettingsTab';
import { ModerationSummaryCards } from './_components/ModerationSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  normalizeQueueResponse,
  type MessagingSafetyConfig,
  type ModerationBackendAction,
  type ModerationQueuePagination,
  type ModerationQueueSummary,
  type ModerationReportRecord,
  type ModerationReportStatus,
  type ModerationTab,
} from './_components/types';

export default function ModerationDashboardPage() {
  const { bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canModerate = hasPermission('messaging.moderate');

  const [activeTab, setActiveTab] = useState<ModerationTab>('queue');

  const [reports, setReports] = useState<ModerationReportRecord[]>([]);
  const [summary, setSummary] = useState<ModerationQueueSummary>({
    pending: 0,
    reviewed: 0,
    actionTaken: 0,
    dismissed: 0,
    total: 0,
  });
  const [pagination, setPagination] = useState<ModerationQueuePagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [statusFilter, setStatusFilter] = useState<ModerationReportStatus | 'ALL'>('PENDING');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [safetyConfig, setSafetyConfig] = useState<MessagingSafetyConfig | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ModerationReportRecord | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const showMessage = useCallback((type: 'success' | 'error', message: string) => {
    if (type === 'success') {
      setFeedback(message);
      setError(null);
    } else {
      setError(message);
      setFeedback(null);
    }
  }, []);

  const loadQueue = useCallback(async () => {
    if (!canModerate) {
      setLoadingQueue(false);
      return;
    }

    setLoadingQueue(true);
    try {
      const params = new URLSearchParams();
      params.set('status', statusFilter);
      params.set('page', String(page));
      params.set('limit', '20');
      if (appliedSearch) params.set('search', appliedSearch);

      const res = await apiClient.get<unknown>(
        `/api/v1/messaging/moderation/queue?${params.toString()}`,
      );
      const normalized = normalizeQueueResponse(res);
      setReports(normalized.items);
      setPagination(normalized.meta);
      setSummary(normalized.summary);
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to load moderation queue.', 'মডারেশন কিউ লোড ব্যর্থ হয়েছে।')),
      );
    } finally {
      setLoadingQueue(false);
    }
  }, [appliedSearch, bi, canModerate, errMsg, page, showMessage, statusFilter]);

  const loadConfig = useCallback(async () => {
    if (!canModerate) {
      setLoadingConfig(false);
      return;
    }

    setLoadingConfig(true);
    try {
      const cfg = await apiClient.get<MessagingSafetyConfig>('/api/v1/messaging/config');
      setSafetyConfig(cfg);
    } catch (err) {
      showMessage(
        'error',
        errMsg(
          err,
          bi('Failed to load messaging safety policy.', 'সুরক্ষা নীতিমালা লোড ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setLoadingConfig(false);
    }
  }, [bi, canModerate, errMsg, showMessage]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleStatusFilterChange = (nextStatus: ModerationReportStatus | 'ALL') => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleConfirmAction = async (payload: {
    reportId: string;
    action: ModerationBackendAction;
    notes: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/messaging/moderation/reports/${payload.reportId}/review`, {
        status: 'ACTION_TAKEN',
        actionTaken: payload.action,
        ...(payload.notes.trim() ? { notes: payload.notes.trim() } : {}),
      });
      setReviewTarget(null);
      showMessage(
        'success',
        bi(
          'Moderation action recorded and enforced in audit log.',
          'মডারেশন ব্যবস্থা কার্যকর করা হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে।',
        ),
      );
      await loadQueue();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to submit moderation action.', 'মডারেশন ব্যবস্থা গ্রহণ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismissReport = async (reportId: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/messaging/moderation/reports/${reportId}/review`, {
        status: 'DISMISSED',
        actionTaken: 'NONE',
      });
      showMessage(
        'success',
        bi('Report dismissed and message cleared.', 'রিপোর্টটি খারিজ এবং বার্তাটি অনুমোদন করা হয়েছে।'),
      );
      await loadQueue();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to dismiss report.', 'রিপোর্ট খারিজ করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSafetyConfig = async (payload: MessagingSafetyConfig) => {
    setSubmitting(true);
    try {
      const updated = await apiClient.put<MessagingSafetyConfig>(
        '/api/v1/messaging/config',
        payload,
      );
      setSafetyConfig(updated);
      showMessage(
        'success',
        bi(
          'Institutional messaging safety policy updated.',
          'প্রতিষ্ঠানের মেসেজিং সুরক্ষা নীতিমালা হালনাগাদ করা হয়েছে।',
        ),
      );
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update messaging policy.', 'নীতিমালা হালনাগাদ করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      permission="messaging.moderate"
      fallback={
        <div className={`${CARD_CLASS} p-10 text-center space-y-3`}>
          <div className="w-12 h-12 mx-auto bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <LockIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {bi('Moderation Access Restricted', 'মডারেশন প্রবেশাধিকার সংরক্ষিত')}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have permission (messaging.moderate) to inspect reported messages or update safety settings.',
              'রিপোর্টকৃত বার্তা পর্যালোচনা বা সুরক্ষা নীতি পরিবর্তন করার অনুমতি আপনার নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* PeopleDesk Page Header */}
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Message Moderation & Safety Queue', 'বার্তা মডারেশন ও সুরক্ষা কিউ')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Review abuse-filtered and user-reported messages with strict audit logging and tenant safety policies.',
                  'অটো-ফিল্টার ও ব্যবহারকারীর রিপোর্টকৃত বার্তা পর্যালোচনা করুন এবং প্রতিষ্ঠানের মেসেজিং সুরক্ষা নীতি পরিচালনা করুন।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingQueue || loadingConfig}
            onClick={() => {
              clearApiCache('/api/v1/messaging');
              void loadQueue();
              void loadConfig();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh Queue', 'রিফ্রেশ করুন')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <ModerationSummaryCards
          summary={summary}
          profanityFilterEnabled={safetyConfig?.profanityFilterEnabled}
          bi={bi}
        />

        {/* Inline Feedback / Error Alerts */}
        {feedback && (
          <div
            role="status"
            className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label={bi('Dismiss notice', 'বিজ্ঞপ্তি সরান')}
              className="p-0.5 hover:opacity-75 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs font-medium text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label={bi('Dismiss error', 'ত্রুটি সরান')}
              className="p-0.5 hover:opacity-75 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="border-b border-slate-200 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'queue'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            {bi('Reported Queue', 'রিপোর্ট কিউ')}
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-white border border-slate-200 text-slate-700">
              {summary.pending}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'settings'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <SettingsIcon className="w-4 h-4" />
            {bi('Safety & Quiet Hours', 'সুরক্ষা ও নীরব সময়')}
          </button>
        </div>

        {/* Active Tab Content */}
        {activeTab === 'queue' ? (
          <ModerationQueueTab
            reports={reports}
            loading={loadingQueue}
            statusFilter={statusFilter}
            onStatusFilterChange={handleStatusFilterChange}
            searchInput={searchInput}
            onSearchInputChange={setSearchInput}
            onSearchSubmit={handleSearchSubmit}
            pagination={pagination}
            onPageChange={setPage}
            onOpenReview={setReviewTarget}
            onDismissReport={handleDismissReport}
            submitting={submitting}
            bi={bi}
          />
        ) : (
          <ModerationSafetySettingsTab
            config={safetyConfig}
            loading={loadingConfig}
            submitting={submitting}
            onSave={handleSaveSafetyConfig}
            bi={bi}
          />
        )}

        {/* Action Decision Modal */}
        <ModerationReviewModal
          report={reviewTarget}
          submitting={submitting}
          onClose={() => setReviewTarget(null)}
          onConfirm={handleConfirmAction}
          bi={bi}
        />
      </div>
    </Can>
  );
}
