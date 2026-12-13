'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface PerformanceCycle {
  id: string;
  title: string;
  cycleType: 'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL';
  status: 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  startDate: string;
  endDate: string;
  selfReviewDeadline?: string | null;
  managerReviewDeadline?: string | null;
  _count?: { reviews?: number };
}

interface StaffProfileOption {
  id: string;
  name: string;
  employeeId: string;
  designation: string;
}

interface PerformanceReviewItem {
  id: string;
  cycleId: string;
  cycleTitle: string;
  employeeName: string;
  reviewerName: string;
  status: string;
  overallScore?: number | null;
  overallRating?: string | null;
  recommendations?: string | null;
  selfReview?: Record<string, unknown> | null;
  isMySelfReview?: boolean;
  canManagerReview?: boolean;
}

const REVIEW_STATUS_BADGE: Record<string, string> = {
  NOT_STARTED: 'bg-slate-100 text-slate-700 border-slate-300',
  SELF_REVIEW_SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-200',
  MANAGER_REVIEW_COMPLETED: 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]',
  FINALIZED: 'bg-[#2E7D32] text-white border-[#2E7D32]',
};

const CYCLE_STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  ACTIVE: 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]',
  COMPLETED: 'bg-slate-800 text-white border-slate-800',
  ARCHIVED: 'bg-slate-100 text-slate-500 border-slate-200',
};

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

function mapReviewItem(
  r: Record<string, unknown>,
  flags: { isMySelfReview?: boolean; canManagerReview?: boolean },
): PerformanceReviewItem {
  const cycleObj =
    r.cycle && typeof r.cycle === 'object' ? (r.cycle as Record<string, unknown>) : null;
  const staffObj =
    r.staffProfile && typeof r.staffProfile === 'object'
      ? (r.staffProfile as Record<string, unknown>)
      : null;
  const reviewerObj =
    r.reviewerProfile && typeof r.reviewerProfile === 'object'
      ? (r.reviewerProfile as Record<string, unknown>)
      : null;

  return {
    id: String(r.id ?? ''),
    cycleId: String(r.cycleId ?? ''),
    cycleTitle: String(r.cycleTitle ?? cycleObj?.title ?? String(r.cycleId ?? '').slice(0, 8)),
    employeeName: String(
      r.employeeName ?? staffObj?.name ?? staffObj?.employeeId ?? r.staffProfileId ?? 'Staff',
    ),
    reviewerName: String(
      r.reviewerName ??
        reviewerObj?.name ??
        reviewerObj?.employeeId ??
        r.reviewerStaffProfileId ??
        'Reviewer',
    ),
    status: String(r.status ?? 'NOT_STARTED'),
    overallScore: typeof r.overallScore === 'number' ? r.overallScore : null,
    overallRating: typeof r.overallRating === 'string' ? r.overallRating : null,
    recommendations: typeof r.recommendations === 'string' ? r.recommendations : null,
    selfReview:
      r.selfReview && typeof r.selfReview === 'object'
        ? (r.selfReview as Record<string, unknown>)
        : null,
    ...(flags.isMySelfReview ? { isMySelfReview: true } : {}),
    ...(flags.canManagerReview ? { canManagerReview: true } : {}),
  };
}

export default function EvaluationsDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'CYCLES' | 'REVIEWS'>('CYCLES');

  const [cycles, setCycles] = useState<PerformanceCycle[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileOption[]>([]);
  const [reviews, setReviews] = useState<PerformanceReviewItem[]>([]);
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Cycle Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [cycleType, setCycleType] = useState<'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL'>(
    'ANNUAL',
  );
  const today = getDhakaDateIso();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0] ?? '2026-12-31';
  });

  // Assign Reviewer Modal
  const [assignCycleId, setAssignCycleId] = useState<string | null>(null);
  const [staffProfileId, setStaffProfileId] = useState('');
  const [reviewerStaffProfileId, setReviewerStaffProfileId] = useState('');

  // Manager Review Modal
  const [reviewingItem, setReviewingItem] = useState<PerformanceReviewItem | null>(null);
  const [reviewScore, setReviewScore] = useState('85');
  const [reviewRating, setReviewRating] = useState('EXCEEDS_EXPECTATIONS');
  const [reviewNotes, setReviewNotes] = useState('');

  // Self Review Modal
  const [selfReviewItem, setSelfReviewItem] = useState<PerformanceReviewItem | null>(null);
  const [selfHighlights, setSelfHighlights] = useState('');
  const [selfGoals, setSelfGoals] = useState('');

  const formatError = useCallback(
    (err: unknown, fallbackEn: string, fallbackBn: string) =>
      err instanceof ApiClientError ? err.userMessage : bi(fallbackEn, fallbackBn),
    [bi],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cyclesRes, staffRes, allReviewsRes, myReviewsRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/hr/performance/cycles'),
        apiClient.get<unknown>('/api/v1/hr/staff?limit=100'),
        apiClient.get<unknown>('/api/v1/hr/performance/reviews'),
        apiClient.get<unknown>('/api/v1/hr/performance/reviews/me'),
      ]);

      if (cyclesRes.status === 'fulfilled') {
        setCycles(unwrapArray<PerformanceCycle>(cyclesRes.value));
      } else {
        setCycles([]);
        setError(
          formatError(
            cyclesRes.reason,
            'Failed to load evaluation cycles.',
            'মূল্যায়ন সাইকেল লোড ব্যর্থ হয়েছে।',
          ),
        );
      }

      if (staffRes.status === 'fulfilled') {
        const rawStaff = unwrapArray<Record<string, unknown>>(staffRes.value);
        const mappedStaff: StaffProfileOption[] = rawStaff.map((s) => {
          const meta = (s.metadata as Record<string, unknown> | null) ?? {};
          const resolvedName =
            typeof meta.fullName === 'string' && meta.fullName.trim()
              ? meta.fullName.trim()
              : typeof meta.name === 'string' && meta.name.trim()
                ? meta.name.trim()
                : typeof s.name === 'string' && s.name.trim()
                  ? s.name.trim()
                  : String(s.employeeId ?? 'Staff');
          return {
            id: String(s.id ?? ''),
            name: resolvedName,
            employeeId: String(s.employeeId ?? ''),
            designation: String(s.designation ?? ''),
          };
        });
        setStaffList(mappedStaff);
        setStaffProfileId((prev) => prev || (mappedStaff[0]?.id ?? ''));
        setReviewerStaffProfileId(
          (prev) => prev || (mappedStaff[1]?.id ?? mappedStaff[0]?.id ?? ''),
        );
      }

      const byId = new Map<string, PerformanceReviewItem>();

      if (myReviewsRes.status === 'fulfilled' && myReviewsRes.value) {
        const val = myReviewsRes.value as {
          asEmployee?: Record<string, unknown>[];
          asReviewer?: Record<string, unknown>[];
        };
        if (Array.isArray(myReviewsRes.value)) {
          for (const raw of unwrapArray<Record<string, unknown>>(myReviewsRes.value)) {
            const item = mapReviewItem(raw, { canManagerReview: true });
            if (item.id) byId.set(item.id, item);
          }
        } else {
          for (const raw of val.asEmployee ?? []) {
            const item = mapReviewItem(raw, { isMySelfReview: true });
            if (item.id) byId.set(item.id, item);
          }
          for (const raw of val.asReviewer ?? []) {
            const existing = byId.get(String(raw.id ?? ''));
            const item = mapReviewItem(raw, {
              ...(existing?.isMySelfReview ? { isMySelfReview: true } : {}),
              canManagerReview: true,
            });
            if (item.id) byId.set(item.id, item);
          }
        }
      }

      if (allReviewsRes.status === 'fulfilled') {
        for (const raw of unwrapArray<Record<string, unknown>>(allReviewsRes.value)) {
          const id = String(raw.id ?? '');
          const existing = byId.get(id);
          const item = mapReviewItem(raw, {
            ...(existing?.isMySelfReview ? { isMySelfReview: true } : {}),
            canManagerReview: true,
          });
          if (item.id) byId.set(item.id, item);
        }
      }

      setReviews(Array.from(byId.values()));
    } finally {
      setLoading(false);
    }
  }, [formatError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/hr/performance/cycles', {
        title: title.trim(),
        cycleType,
        startDate,
        endDate,
      });
      setCreateModalOpen(false);
      setTitle('');
      setFeedback(
        bi('Evaluation cycle created successfully!', 'মূল্যায়ন সাইকেল সফলভাবে তৈরি হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(
        formatError(err, 'Failed to create evaluation cycle.', 'মূল্যায়ন সাইকেল তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCycleStatus = async (
    cycleId: string,
    status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED',
  ) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.patch(`/api/v1/hr/performance/cycles/${encodeURIComponent(cycleId)}`, {
        status,
      });
      setFeedback(
        status === 'ACTIVE'
          ? bi('Evaluation cycle activated!', 'মূল্যায়ন সাইকেল সক্রিয় করা হয়েছে!')
          : status === 'COMPLETED'
            ? bi('Evaluation cycle marked completed!', 'মূল্যায়ন সাইকেল সম্পন্ন করা হয়েছে!')
            : bi('Evaluation cycle archived!', 'মূল্যায়ন সাইকেল আর্কাইভ করা হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(
        formatError(err, 'Failed to update cycle status.', 'সাইকেল স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCycleId || !staffProfileId || !reviewerStaffProfileId) return;
    if (staffProfileId === reviewerStaffProfileId) {
      setError(
        bi(
          'Employee and reviewer cannot be the same staff member.',
          'কর্মী এবং মূল্যায়নকারী একই ব্যক্তি হতে পারবেন না।',
        ),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/hr/performance/cycles/${encodeURIComponent(assignCycleId)}/assign`,
        {
          staffProfileId,
          reviewerStaffProfileId,
        },
      );
      setAssignCycleId(null);
      setFeedback(bi('Staff evaluation pair assigned!', 'শিক্ষক/স্টাফ মূল্যায়ন জুটি নির্ধারিত হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(formatError(err, 'Failed to assign review pair.', 'মূল্যায়ন জুটি নির্ধারণ ব্যর্থ হয়েছে।'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitSelfReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfReviewItem || !selfHighlights.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/hr/performance/reviews/${encodeURIComponent(selfReviewItem.id)}/self-review`,
        {
          selfReview: {
            achievements: selfHighlights.trim(),
            ...(selfGoals.trim() ? { nextCycleGoals: selfGoals.trim() } : {}),
          },
        },
      );
      setSelfReviewItem(null);
      setSelfHighlights('');
      setSelfGoals('');
      setFeedback(bi('Self-evaluation submitted!', 'স্ব-মূল্যায়ন জমা হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(formatError(err, 'Failed to submit self-review.', 'স্ব-মূল্যায়ন জমা ব্যর্থ হয়েছে।'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitManagerReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingItem) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/hr/performance/reviews/${encodeURIComponent(reviewingItem.id)}/manager-review`,
        {
          managerReview: { summary: reviewNotes.trim() || 'Reviewed' },
          overallScore: Math.min(100, Math.max(0, Number(reviewScore) || 0)),
          overallRating: reviewRating,
          ...(reviewNotes.trim() ? { recommendations: reviewNotes.trim() } : {}),
        },
      );
      setReviewingItem(null);
      setReviewNotes('');
      setFeedback(bi('Manager evaluation submitted!', 'ম্যানেজার মূল্যায়ন জমা হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(
        formatError(err, 'Failed to submit manager review.', 'ম্যানেজার মূল্যায়ন জমা ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalizeReview = async (rev: PerformanceReviewItem) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/hr/performance/reviews/${encodeURIComponent(rev.id)}/finalize`,
        {
          ...(rev.overallScore !== null && rev.overallScore !== undefined
            ? { overallScore: rev.overallScore }
            : {}),
          ...(rev.overallRating ? { overallRating: rev.overallRating } : {}),
          ...(rev.recommendations ? { recommendations: rev.recommendations } : {}),
        },
      );
      setFeedback(bi('Appraisal finalized and locked.', 'মূল্যায়ন চূড়ান্ত ও লক করা হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(formatError(err, 'Failed to finalize review.', 'মূল্যায়ন চূড়ান্ত করতে ব্যর্থ হয়েছে।'));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReviews = reviews.filter(
    (rev) => cycleFilter === 'ALL' || rev.cycleId === cycleFilter,
  );

  const activeCycleCount = cycles.filter((c) => c.status === 'ACTIVE').length;
  const finalizedCount = reviews.filter((r) => r.status === 'FINALIZED').length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header Card */}
      <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Teacher & Staff Performance Evaluations', 'শিক্ষক ও স্টাফ মূল্যায়ন ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Create evaluation cycles, assign reviewers to teachers & staff, record self/manager appraisals, and finalize ratings.',
                'মূল্যায়ন সাইকেল তৈরি, শিক্ষক ও স্টাফদের রিভিউয়ার নির্ধারণ এবং স্ব-মূল্যায়ন ও ম্যানেজার পারফরম্যান্স মূল্যায়ন সম্পন্ন করুন।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold">
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              <span>{bi('Privacy Scoped', 'গোপনীয়তা সুরক্ষিত')}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] rounded-none text-slate-700 cursor-pointer"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
            <Can anyPermissions={['academic.manage', 'hr.review.manage', 'hr.staff.manage']}>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none cursor-pointer"
              >
                {bi('+ Create New Evaluation Cycle', '+ নতুন মূল্যায়ন সাইকেল তৈরি করুন')}
              </button>
            </Can>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 border border-slate-200 bg-slate-50/70 rounded-none">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Total Cycles', 'মোট সাইকেল')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{cycles.length}</p>
          </div>
          <div className="p-3.5 border border-slate-200 bg-slate-50/70 rounded-none">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Active Cycles', 'সক্রিয় সাইকেল')}
            </span>
            <p className="text-2xl font-bold text-[#2E7D32] mt-0.5">{activeCycleCount}</p>
          </div>
          <div className="p-3.5 border border-slate-200 bg-slate-50/70 rounded-none">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Reviews / Finalized', 'রিভিউ / চূড়ান্ত')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reviews.length}{' '}
              <span className="text-sm font-semibold text-[#2E7D32]">({finalizedCount})</span>
            </p>
          </div>
        </div>

        {/* Boxed PeopleDesk Green Tabs */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('CYCLES')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'CYCLES'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#C8E6C9]'
            }`}
          >
            {bi(`Evaluation Cycles (${cycles.length})`, `মূল্যায়ন সাইকেল (${cycles.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('REVIEWS')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'REVIEWS'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#C8E6C9]'
            }`}
          >
            {bi(`Assigned Reviews (${reviews.length})`, `নির্ধারিত মূল্যায়নসমূহ (${reviews.length})`)}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] text-[#2E7D32] text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'CYCLES' ? (
        loading ? (
          <div className="bg-white p-10 rounded-none border border-slate-200 text-center text-xs text-slate-500">
            {bi('Loading evaluation cycles...', 'মূল্যায়ন সাইকেল লোড হচ্ছে...')}
          </div>
        ) : cycles.length === 0 ? (
          <div className="bg-white p-10 rounded-none border border-slate-200 text-center text-xs text-slate-500">
            {bi(
              'No evaluation cycles created yet. Click "+ Create New Evaluation Cycle" to start.',
              'এখনো কোনো মূল্যায়ন সাইকেল তৈরি হয়নি। শুরু করতে "+ নতুন মূল্যায়ন সাইকেল তৈরি করুন" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cycles.map((c) => (
              <div
                key={c.id}
                className="bg-white p-5 rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex text-[10px] font-bold px-2 py-0.5 rounded-none border ${
                        CYCLE_STATUS_BADGE[c.status] ??
                        'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {c.status}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-2">{c.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      {c.cycleType} · {c.startDate.split('T')[0]} → {c.endDate.split('T')[0]}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] uppercase font-bold text-slate-500">
                      {bi('Assigned', 'নির্ধারিত')}
                    </p>
                    <p className="text-xl font-bold text-[#2E7D32]">{c._count?.reviews ?? 0}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 justify-end">
                  <Can anyPermissions={['academic.manage', 'hr.review.manage', 'hr.staff.manage']}>
                    <button
                      type="button"
                      onClick={() => setAssignCycleId(c.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-none border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-slate-700 cursor-pointer"
                    >
                      {bi('+ Assign Staff', '+ শিক্ষক/স্টাফ যুক্ত করুন')}
                    </button>
                    {c.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleUpdateCycleStatus(c.id, 'ACTIVE')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Activate', 'সক্রিয় করুন')}
                      </button>
                    )}
                    {c.status === 'ACTIVE' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleUpdateCycleStatus(c.id, 'COMPLETED')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-none border border-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] text-[#2E7D32] hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Complete', 'সম্পন্ন করুন')}
                      </button>
                    )}
                    {c.status === 'COMPLETED' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleUpdateCycleStatus(c.id, 'ARCHIVED')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Archive', 'আর্কাইভ')}
                      </button>
                    )}
                  </Can>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="bg-white rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Performance Reviews & Appraisals', 'পারফরম্যান্স মূল্যায়ন তালিকা')}
            </h2>
            <select
              value={cycleFilter}
              onChange={(e) => setCycleFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-none bg-white"
            >
              <option value="ALL">{bi('All Cycles', 'সকল সাইকেল')}</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {filteredReviews.length === 0 ? (
            <div className="p-8 border border-dashed border-slate-200 rounded-none text-center text-xs text-slate-500">
              {bi(
                'No evaluations assigned yet for this filter.',
                'এই ফিল্টারে এখনো কোনো মূল্যায়ন নির্ধারিত নেই।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">{bi('Cycle', 'সাইকেল')}</th>
                    <th className="py-2.5 px-3">{bi('Staff Member', 'শিক্ষক / স্টাফ')}</th>
                    <th className="py-2.5 px-3">{bi('Reviewer', 'মূল্যায়নকারী')}</th>
                    <th className="py-2.5 px-3">{bi('Score / Rating', 'স্কোর / রেটিং')}</th>
                    <th className="py-2.5 px-3">{bi('Status', 'অবস্থা')}</th>
                    <th className="py-2.5 px-3 text-right">{bi('Actions', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReviews.map((rev) => (
                    <tr key={rev.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{rev.cycleTitle}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{rev.employeeName}</td>
                      <td className="py-2.5 px-3 text-slate-600">{rev.reviewerName}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {rev.overallScore != null ? `${rev.overallScore}/100` : '—'}{' '}
                        {rev.overallRating ? `(${rev.overallRating})` : ''}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-none border ${
                            REVIEW_STATUS_BADGE[rev.status] ??
                            'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {rev.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {rev.isMySelfReview && rev.status === 'NOT_STARTED' && (
                            <button
                              type="button"
                              onClick={() => setSelfReviewItem(rev)}
                              className="px-2.5 py-1 text-[11px] font-semibold border border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] hover:text-white rounded-none cursor-pointer"
                            >
                              {bi('Self Review', 'স্ব-মূল্যায়ন')}
                            </button>
                          )}
                          {rev.canManagerReview && rev.status !== 'FINALIZED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewScore(
                                  rev.overallScore != null ? String(rev.overallScore) : '85',
                                );
                                setReviewRating(rev.overallRating ?? 'EXCEEDS_EXPECTATIONS');
                                setReviewNotes(rev.recommendations ?? '');
                                setReviewingItem(rev);
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-[#EDF7EE] hover:text-[#2E7D32] rounded-none cursor-pointer"
                            >
                              {bi('Submit Review', 'মূল্যায়ন দিন')}
                            </button>
                          )}
                          <Can
                            anyPermissions={[
                              'academic.manage',
                              'hr.review.manage',
                              'hr.staff.manage',
                            ]}
                          >
                            {rev.status === 'MANAGER_REVIEW_COMPLETED' && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleFinalizeReview(rev)}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                              >
                                <CheckIcon className="w-3 h-3" />
                                <span>{bi('Finalize', 'চূড়ান্ত করুন')}</span>
                              </button>
                            )}
                          </Can>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Cycle Modal */}
      {createModalOpen && (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title={bi('Create New Evaluation Cycle', 'নতুন মূল্যায়ন সাইকেল তৈরি করুন')}
        >
          <form onSubmit={(e) => void handleCreateCycle(e)} className="space-y-4">
            <Input
              label={bi('Cycle Title *', 'সাইকেলের শিরোনাম *')}
              placeholder={bi(
                'e.g., Annual Teaching Quality Evaluation 2026',
                'যেমন: বার্ষিক শিক্ষণ মান মূল্যায়ন ২০২৬',
              )}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Select
              label={bi('Cycle Type *', 'সাইকেলের ধরন *')}
              value={cycleType}
              onChange={(e) =>
                setCycleType(e.target.value as 'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL')
              }
              options={[
                { label: 'ANNUAL', value: 'ANNUAL' },
                { label: 'MID_YEAR', value: 'MID_YEAR' },
                { label: 'PROBATION', value: 'PROBATION' },
                { label: 'SPECIAL', value: 'SPECIAL' },
              ]}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Start Date *', 'শুরুর তারিখ *')}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label={bi('End Date *', 'শেষ তারিখ *')}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Create Cycle', 'সাইকেল তৈরি করুন')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Assign Staff Review Pair Modal */}
      {assignCycleId && (
        <Modal
          isOpen={!!assignCycleId}
          onClose={() => setAssignCycleId(null)}
          title={bi('Assign Staff & Reviewer', 'শিক্ষক/স্টাফ ও রিভিউয়ার নির্ধারণ')}
        >
          <form onSubmit={(e) => void handleAssignPair(e)} className="space-y-4">
            <Select
              label={bi('Staff Member to Evaluate *', 'যাঁর মূল্যায়ন হবে *')}
              value={staffProfileId}
              onChange={(e) => setStaffProfileId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Staff --', '-- স্টাফ নির্বাচন করুন --'), value: '' },
                ...staffList.map((s) => ({
                  value: s.id,
                  label: `${s.name}${s.designation ? ` (${s.designation})` : ''}`,
                })),
              ]}
            />
            <Select
              label={bi('Reviewer / Evaluator *', 'মূল্যায়নকারী (Reviewer) *')}
              value={reviewerStaffProfileId}
              onChange={(e) => setReviewerStaffProfileId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Reviewer --', '-- রিভিউয়ার নির্বাচন করুন --'), value: '' },
                ...staffList.map((s) => ({
                  value: s.id,
                  label: `${s.name}${s.designation ? ` (${s.designation})` : ''}`,
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignCycleId(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Assigning...', 'নির্ধারণ হচ্ছে...')
                  : bi('Assign Pair', 'নির্ধারণ করুন')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Self Review Modal */}
      {selfReviewItem && (
        <Modal
          isOpen={!!selfReviewItem}
          onClose={() => setSelfReviewItem(null)}
          title={bi('Submit Self Appraisal', 'স্ব-মূল্যায়ন জমা দিন')}
        >
          <form onSubmit={(e) => void handleSubmitSelfReview(e)} className="space-y-4">
            <Textarea
              label={bi(
                'Key Achievements & Teaching Highlights *',
                'প্রধান অর্জন ও পাঠদান সারসংক্ষেপ *',
              )}
              value={selfHighlights}
              onChange={(e) => setSelfHighlights(e.target.value)}
              rows={3}
              required
            />
            <Textarea
              label={bi('Goals for Next Cycle (Optional)', 'আগামী সাইকেলের লক্ষ্য (ঐচ্ছিক)')}
              value={selfGoals}
              onChange={(e) => setSelfGoals(e.target.value)}
              rows={2}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelfReviewItem(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Self Review', 'স্ব-মূল্যায়ন জমা দিন')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Submit Manager Review Modal */}
      {reviewingItem && (
        <Modal
          isOpen={!!reviewingItem}
          onClose={() => setReviewingItem(null)}
          title={bi('Submit Manager Performance Review', 'ম্যানেজার পারফরম্যান্স মূল্যায়ন জমা দিন')}
        >
          <form onSubmit={(e) => void handleSubmitManagerReview(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Overall Score (0-100) *', 'মোট স্কোর (০-১০০) *')}
                type="number"
                min={0}
                max={100}
                value={reviewScore}
                onChange={(e) => setReviewScore(e.target.value)}
                required
              />
              <Select
                label={bi('Overall Rating *', 'সার্বিক রেটিং *')}
                value={reviewRating}
                onChange={(e) => setReviewRating(e.target.value)}
                options={[
                  { label: 'OUTSTANDING', value: 'OUTSTANDING' },
                  { label: 'EXCEEDS_EXPECTATIONS', value: 'EXCEEDS_EXPECTATIONS' },
                  { label: 'MEETS_EXPECTATIONS', value: 'MEETS_EXPECTATIONS' },
                  { label: 'NEEDS_IMPROVEMENT', value: 'NEEDS_IMPROVEMENT' },
                ]}
              />
            </div>
            <Textarea
              label={bi('Recommendations / Feedback', 'সুপারিশ / মন্তব্য')}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewingItem(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Review', 'মূল্যায়ন জমা দিন')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
