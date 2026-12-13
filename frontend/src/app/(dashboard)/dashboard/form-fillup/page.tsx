'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { Can } from '@/components/auth/can';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { FormFillupAdmitTab } from './_components/FormFillupAdmitTab';
import { FormFillupExportTab } from './_components/FormFillupExportTab';
import { FormFillupReviewTab } from './_components/FormFillupReviewTab';
import {
  FormFillupSetupTab,
  type CreateCombinationPayload,
  type CreateWindowPayload,
} from './_components/FormFillupSetupTab';
import { FormFillupSummaryCards } from './_components/FormFillupSummaryCards';
import {
  OUTLINE_BTN_CLASS,
  errMessage,
  normalizeArray,
  type ExamFormFillup,
  type FormFillupTab,
  type FormFillupWindow,
  type SubjectCombination,
} from './_components/types';

const REQUIRED_ANY_PERMISSIONS = ['formfillup.review', 'formfillup.export', 'admitcard.issue'];

export default function FormFillupDashboardPage() {
  const { bi } = useDashboardI18n();
  const { hasAnyPermission } = useAuth();
  const canAccessModule = hasAnyPermission(REQUIRED_ANY_PERMISSIONS);

  const [tab, setTab] = useState<FormFillupTab>('review');
  const [windows, setWindows] = useState<FormFillupWindow[]>([]);
  const [forms, setForms] = useState<ExamFormFillup[]>([]);
  const [combinations, setCombinations] = useState<SubjectCombination[]>([]);
  const [loading, setLoading] = useState<boolean>(canAccessModule);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!canAccessModule) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [winRes, formsRes, combosRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/form-fillup/windows'),
        apiClient.get<unknown>('/api/v1/form-fillup/forms'),
        apiClient.get<unknown>('/api/v1/form-fillup/combinations'),
      ]);

      setWindows(normalizeArray<FormFillupWindow>(winRes));
      setForms(normalizeArray<ExamFormFillup>(formsRes));
      setCombinations(normalizeArray<SubjectCombination>(combosRes));
    } catch (err) {
      setError(
        errMessage(
          err,
          bi('Failed to load form fill-up records.', 'ফর্ম ফিলাপ তথ্য লোড করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [bi, canAccessModule]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    clearApiCache('/api/v1/form-fillup');
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleReviewForm = async (
    formId: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string,
  ) => {
    setSubmittingId(formId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/form-fillup/forms/${encodeURIComponent(formId)}/review`, {
        decision,
        ...(decision === 'REJECT' && rejectionReason ? { rejectionReason } : {}),
      });
      setFeedback(
        decision === 'APPROVE'
          ? bi('Form fill-up approved successfully.', 'ফর্ম ফিলাপ আবেদন সফলভাবে অনুমোদিত হয়েছে।')
          : bi('Form fill-up rejected and recorded.', 'ফর্ম ফিলাপ আবেদন বাতিল হিসেবে নথিভুক্ত হয়েছে।'),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(errMessage(err, bi('Review action failed.', 'অনুমোদন প্রক্রিয়া ব্যর্থ হয়েছে।')));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRecordPayment = async (formId: string, paymentReference: string) => {
    setSubmittingId(formId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/form-fillup/forms/${encodeURIComponent(formId)}/pay`, {
        paymentReference,
      });
      setFeedback(
        bi(
          'Exam fee payment recorded. Ready to issue admit card.',
          'পরীক্ষার ফি পরিশোধ রেকর্ড হয়েছে। এখন প্রবেশপত্র ইস্যু করা যাবে।',
        ),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(errMessage(err, bi('Failed to record payment.', 'ফি পরিশোধ সংরক্ষণে ব্যর্থ।')));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleIssueAdmitCard = async (
    formFillupId: string,
    centerName?: string,
    centerCode?: string,
  ) => {
    setSubmittingId(formFillupId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/form-fillup/admit-cards', {
        formFillupId,
        ...(centerName ? { centerName } : {}),
        ...(centerCode ? { centerCode } : {}),
      });
      setFeedback(
        bi('Verified admit card issued successfully.', 'ভেরিফায়েড প্রবেশপত্র সফলভাবে ইস্যু হয়েছে।'),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(errMessage(err, bi('Failed to issue admit card.', 'প্রবেশপত্র ইস্যু ব্যর্থ হয়েছে।')));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleReissueAdmitCard = async (admitCardId: string, reason: string) => {
    setSubmittingId(admitCardId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/form-fillup/admit-cards/${encodeURIComponent(admitCardId)}/reissue`,
        { reason },
      );
      setFeedback(
        bi(
          'Admit card reissued with rotated verification QR token.',
          'নতুন QR ভেরিফিকেশন টোকেনসহ প্রবেশপত্র পুনঃইস্যু সম্পন্ন হয়েছে।',
        ),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(errMessage(err, bi('Failed to reissue admit card.', 'প্রবেশপত্র পুনঃইস্যু ব্যর্থ হয়েছে।')));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCreateWindow = async (payload: CreateWindowPayload) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/form-fillup/windows', payload);
      setFeedback(
        bi('Form fill-up window created successfully.', 'নতুন ফর্ম ফিলাপ উইন্ডো সফলভাবে তৈরি হয়েছে।'),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(errMessage(err, bi('Failed to create window.', 'উইন্ডো তৈরি করতে ব্যর্থ হয়েছে।')));
      throw err;
    }
  };

  const handleCreateCombination = async (payload: CreateCombinationPayload) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/form-fillup/combinations', payload);
      setFeedback(
        bi(
          'Subject combination rule saved successfully.',
          'নতুন বিষয় গুচ্ছ নিয়ম সফলভাবে সংরক্ষিত হয়েছে।',
        ),
      );
      clearApiCache('/api/v1/form-fillup');
      await loadData();
    } catch (err) {
      setError(
        errMessage(
          err,
          bi('Failed to create subject combination.', 'বিষয় গুচ্ছ তৈরি করতে ব্যর্থ হয়েছে।'),
        ),
      );
      throw err;
    }
  };

  const handleExportBoardSubmission = async (windowId: string, format: 'CSV' | 'XLSX') => {
    setExporting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.get<string | { filename?: string; fileContent?: unknown }>(
        `/api/v1/form-fillup/export/board-submission?windowId=${encodeURIComponent(windowId)}&format=${encodeURIComponent(format)}`,
        { bypassCache: true },
      );

      if (typeof res === 'string') {
        const blob = new Blob([res], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Board_Submission_${windowId.slice(0, 8)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      setFeedback(
        bi(
          'Board submission exported cleanly and logged to the security audit trail.',
          'বোর্ড সাবমিশন এক্সপোর্ট ডাউনলোড ও অডিট লগে সংরক্ষিত হয়েছে।',
        ),
      );
    } catch (err) {
      setError(
        errMessage(err, bi('Failed to export board submission.', 'বোর্ড এক্সপোর্ট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setExporting(false);
    }
  };

  const tabs: Array<{ id: FormFillupTab; label: string }> = [
    { id: 'review', label: bi('Review & Eligibility', 'যাচাই ও অনুমোদন') },
    { id: 'admit', label: bi('Admit Card Issuance', 'প্রবেশপত্র ইস্যু ও প্রিন্ট') },
    { id: 'setup', label: bi('Windows & Subjects', 'উইন্ডো ও বিষয় গুচ্ছ') },
    { id: 'export', label: bi('Board Submission Export', 'বোর্ড সাবমিশন এক্সপোর্ট') },
  ];

  return (
    <Can
      anyPermissions={REQUIRED_ANY_PERMISSIONS}
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-8 text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Denied — Exam Form Fill-Up', 'প্রবেশাধিকার নেই — পরীক্ষার ফর্ম ফিলাপ')}
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bi(
              'You need staff form-fillup review, admit card, or board export permission to access this console.',
              'এই মডিউল ব্যবহারের জন্য ফর্ম ফিলাপ অনুমোদন, প্রবেশপত্র ইস্যু অথবা বোর্ড এক্সপোর্টের অনুমতি প্রয়োজন।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Exam Form Fill-Up & Board Operations', 'পরীক্ষার ফর্ম ফিলাপ ও বোর্ড কার্যক্রম')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Verify candidate eligibility, review applications, issue QR-verified admit cards, and export board records.',
                  'যোগ্যতা যাচাই, আবেদন অনুমোদন, QR-ভেরিফায়েড প্রবেশপত্র ইস্যু ও বোর্ড সাবমিশন এক্সপোর্ট ব্যবস্থাপনা।',
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || loading}
              className={OUTLINE_BTN_CLASS}
            >
              {refreshing ? bi('Refreshing...', 'রিফ্রেশ হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <FormFillupSummaryCards
          bi={bi}
          forms={forms}
          windows={windows}
          combinations={combinations}
        />

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 flex flex-wrap gap-1">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors rounded-none ${
                  active
                    ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Feedback / Error Banners */}
        {error ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        ) : null}

        {feedback ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs flex items-center gap-2 font-medium">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {/* Active Tab View */}
        {tab === 'review' ? (
          <FormFillupReviewTab
            bi={bi}
            loading={loading}
            forms={forms}
            windows={windows}
            submittingId={submittingId}
            onReviewForm={handleReviewForm}
            onRecordPayment={handleRecordPayment}
          />
        ) : null}

        {tab === 'admit' ? (
          <FormFillupAdmitTab
            bi={bi}
            loading={loading}
            forms={forms}
            submittingId={submittingId}
            onIssueAdmitCard={handleIssueAdmitCard}
            onReissueAdmitCard={handleReissueAdmitCard}
          />
        ) : null}

        {tab === 'setup' ? (
          <FormFillupSetupTab
            bi={bi}
            windows={windows}
            combinations={combinations}
            onCreateWindow={handleCreateWindow}
            onCreateCombination={handleCreateCombination}
          />
        ) : null}

        {tab === 'export' ? (
          <FormFillupExportTab
            bi={bi}
            windows={windows}
            exporting={exporting}
            onExportBoardSubmission={handleExportBoardSubmission}
          />
        ) : null}
      </div>
    </Can>
  );
}
