'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { ComplaintCreateModal } from './_components/ComplaintCreateModal';
import { ComplaintInvestigateModal } from './_components/ComplaintInvestigateModal';
import { ComplaintsInboxTab } from './_components/ComplaintsInboxTab';
import { ComplaintsSummaryCards } from './_components/ComplaintsSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  normalizeComplaintsResponse,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
  type ComplaintType,
  type ComplaintsPagination,
  type ComplaintsSummary,
  type StaffComplaintItem,
} from './_components/types';

export default function ComplaintsStaffInboxPage() {
  const { bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('complaint.manage');

  const [complaints, setComplaints] = useState<StaffComplaintItem[]>([]);
  const [summary, setSummary] = useState<ComplaintsSummary>({
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    overdue: 0,
    total: 0,
  });
  const [pagination, setPagination] = useState<ComplaintsPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  // Filters & search
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterType, setFilterType] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [activeComplaint, setActiveComplaint] = useState<StaffComplaintItem | null>(null);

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

  const loadComplaints = useCallback(async () => {
    if (!canManage) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
      });
      if (filterStatus !== 'ALL') params.set('status', filterStatus);
      if (filterCategory !== 'ALL') params.set('category', filterCategory);
      if (filterPriority !== 'ALL') params.set('priority', filterPriority);
      if (filterType !== 'ALL') params.set('type', filterType);
      if (appliedSearch) params.set('search', appliedSearch);

      const res = await apiClient.get<unknown>(`/api/v1/complaints?${params.toString()}`);
      const normalized = normalizeComplaintsResponse(res);
      setComplaints(normalized.items);
      setPagination(normalized.meta);
      setSummary(normalized.summary);
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to load complaints inbox.', 'অভিযোগ ইনবক্স লোড ব্যর্থ হয়েছে।')),
      );
    } finally {
      setLoading(false);
    }
  }, [
    appliedSearch,
    bi,
    canManage,
    errMsg,
    filterCategory,
    filterPriority,
    filterStatus,
    filterType,
    page,
    showMessage,
  ]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const handleOpenInvestigate = async (item: StaffComplaintItem) => {
    setError(null);
    try {
      const detail = await apiClient.get<StaffComplaintItem>(
        `/api/v1/complaints/${encodeURIComponent(item.id)}`,
      );
      setActiveComplaint(detail);
    } catch {
      setActiveComplaint(item);
    }
  };

  const handleCreateComplaint = async (payload: {
    title: string;
    description: string;
    category: ComplaintCategory;
    type: ComplaintType;
    priority: ComplaintPriority;
    isAnonymous: boolean;
  }) => {
    setSubmitting(true);
    try {
      const created = await apiClient.post<{ trackingCode?: string }>(
        '/api/v1/complaints',
        payload,
      );
      setCreateOpen(false);
      showMessage(
        'success',
        bi(
          `Complaint submitted! Tracking Code: ${created?.trackingCode ?? 'CREATED'}`,
          `অভিযোগ জমা হয়েছে! ট্র্যাকিং কোড: ${created?.trackingCode ?? 'CREATED'}`,
        ),
      );
      await loadComplaints();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to submit complaint.', 'অভিযোগ জমা দিতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddInternalNote = async (complaintId: string, note: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/complaints/${encodeURIComponent(complaintId)}/notes`, {
        note,
        isInternal: true,
      });
      showMessage(
        'success',
        bi('Internal investigation note added.', 'অভ্যন্তরীণ তদন্ত নোট যুক্ত হয়েছে।'),
      );
      const refreshed = await apiClient.get<StaffComplaintItem>(
        `/api/v1/complaints/${encodeURIComponent(complaintId)}`,
      );
      setActiveComplaint(refreshed);
      await loadComplaints();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to add internal note.', 'অভ্যন্তরীণ নোট যুক্ত করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (payload: {
    complaintId: string;
    status: ComplaintStatus;
    assignedRole: string;
    resolutionSummary: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/complaints/${encodeURIComponent(payload.complaintId)}/status`, {
        status: payload.status,
        assignedRole: payload.assignedRole,
        ...(payload.resolutionSummary.trim()
          ? { resolutionSummary: payload.resolutionSummary.trim() }
          : {}),
      });
      setActiveComplaint(null);
      showMessage(
        'success',
        bi('Complaint status updated successfully!', 'অভিযোগের অবস্থা সফলভাবে আপডেট হয়েছে!'),
      );
      await loadComplaints();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update complaint status.', 'অভিযোগের অবস্থা আপডেট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      permission="complaint.manage"
      fallback={
        <div className={`${CARD_CLASS} p-10 text-center space-y-3`}>
          <div className="w-12 h-12 mx-auto bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <LockIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {bi('Complaints Inbox Restricted', 'অভিযোগ ইনবক্স প্রবেশাধিকার সংরক্ষিত')}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have permission (complaint.manage) to triage or investigate institutional complaints.',
              'অভিযোগ তদন্ত বা নিষ্পত্তি করার অনুমতি আপনার নেই।',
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
              <FileTextIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Complaints & Suggestions Inbox', 'অভিযোগ ও পরামর্শ ইনবক্স')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'SLA deadline tracking, confidential internal investigation notes, role routing, and whistleblower protection.',
                  'এসএলএ সময়সীমা ট্র্যাকিং, গোপনীয় অভ্যন্তরীণ তদন্ত নোট এবং নিষ্পত্তি জবাবদিহিতা।',
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                clearApiCache('/api/v1/complaints');
                void loadComplaints();
              }}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
            <button type="button" onClick={() => setCreateOpen(true)} className={PRIMARY_BTN_CLASS}>
              {bi('+ Log Complaint / Suggestion', '+ নতুন অভিযোগ / পরামর্শ')}
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <ComplaintsSummaryCards summary={summary} bi={bi} />

        {/* Alerts */}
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

        {/* Inbox Filter + List */}
        <ComplaintsInboxTab
          complaints={complaints}
          loading={loading}
          filterStatus={filterStatus}
          onStatusChange={(v) => {
            setFilterStatus(v);
            setPage(1);
          }}
          filterCategory={filterCategory}
          onCategoryChange={(v) => {
            setFilterCategory(v);
            setPage(1);
          }}
          filterPriority={filterPriority}
          onPriorityChange={(v) => {
            setFilterPriority(v);
            setPage(1);
          }}
          filterType={filterType}
          onTypeChange={(v) => {
            setFilterType(v);
            setPage(1);
          }}
          searchInput={searchInput}
          onSearchInputChange={setSearchInput}
          onSearchSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(searchInput.trim());
          }}
          pagination={pagination}
          onPageChange={setPage}
          onOpenInvestigate={(item) => void handleOpenInvestigate(item)}
          bi={bi}
        />

        {/* Create Complaint Modal */}
        <ComplaintCreateModal
          isOpen={createOpen}
          submitting={submitting}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreateComplaint}
          bi={bi}
        />

        {/* Investigate & Resolve Modal */}
        <ComplaintInvestigateModal
          complaint={activeComplaint}
          submitting={submitting}
          onClose={() => setActiveComplaint(null)}
          onAddNote={handleAddInternalNote}
          onUpdateStatus={handleUpdateStatus}
          bi={bi}
        />
      </div>
    </Can>
  );
}
