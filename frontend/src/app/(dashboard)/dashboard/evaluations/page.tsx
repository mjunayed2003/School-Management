'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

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
  name?: string;
  employeeId?: string;
  designation?: string;
}

interface PerformanceReviewItem {
  id: string;
  cycleId: string;
  status: string;
  overallScore?: number | null;
  overallRating?: string | null;
  recommendations?: string | null;
  cycle?: { title?: string };
  staffProfile?: { name?: string; employeeId?: string; designation?: string };
  reviewerProfile?: { name?: string; employeeId?: string };
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function EvaluationsDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'CYCLES' | 'REVIEWS'>('CYCLES');

  const [cycles, setCycles] = useState<PerformanceCycle[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileOption[]>([]);
  const [myReviews, setMyReviews] = useState<PerformanceReviewItem[]>([]);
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
  const today = new Date().toISOString().split('T')[0]!;
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0]!;
  });

  // Assign Reviewer Modal
  const [assignCycleId, setAssignCycleId] = useState<string | null>(null);
  const [staffProfileId, setStaffProfileId] = useState('');
  const [reviewerStaffProfileId, setReviewerStaffProfileId] = useState('');

  // Manager Review / Finalize Modal
  const [reviewingItem, setReviewingItem] = useState<PerformanceReviewItem | null>(null);
  const [reviewScore, setReviewScore] = useState('85');
  const [reviewRating, setReviewRating] = useState('EXCEEDS_EXPECTATIONS');
  const [reviewNotes, setReviewNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cyclesRes, staffRes, reviewsRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/hr/performance/cycles'),
        apiClient.get<unknown>('/api/v1/hr/staff?limit=100').catch(() => []),
        apiClient.get<unknown>('/api/v1/hr/performance/reviews/me').catch(() => []),
      ]);
      setCycles(unwrapArray<PerformanceCycle>(cyclesRes));
      const staff = unwrapArray<StaffProfileOption>(staffRes);
      setStaffList(staff);
      setMyReviews(unwrapArray<PerformanceReviewItem>(reviewsRes));

      if (staff.length > 0 && !staffProfileId) setStaffProfileId(staff[0]!.id);
      if (staff.length > 1 && !reviewerStaffProfileId) setReviewerStaffProfileId(staff[1]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff evaluations');
    } finally {
      setLoading(false);
    }
  }, [staffProfileId, reviewerStaffProfileId]);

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
      setError(err instanceof Error ? err.message : 'Failed to create evaluation cycle');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCycleStatus = async (cycleId: string, status: 'ACTIVE' | 'COMPLETED') => {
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
          : bi('Evaluation cycle marked completed!', 'মূল্যায়ন সাইকেল সম্পন্ন করা হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update cycle status');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCycleId || !staffProfileId || !reviewerStaffProfileId) return;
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
      setError(err instanceof Error ? err.message : 'Failed to assign review pair');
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
      setError(err instanceof Error ? err.message : 'Failed to submit manager review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/hr/performance/cycles" label="Staff Evaluations API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Teacher & Staff Performance Evaluations', 'শিক্ষক ও স্টাফ মূল্যায়ন ব্যবস্থাপনা')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Create evaluation cycles, assign reviewers to teachers & staff, and record performance reviews.',
              'মূল্যায়ন সাইকেল তৈরি, শিক্ষক ও স্টাফদের রিভিউয়ার নির্ধারণ এবং পারফরম্যান্স মূল্যায়ন সংরক্ষণ করুন।',
            )}
          </p>
        </div>
        <Can permission="academic.manage">
          <Button variant="primary" onClick={() => setCreateModalOpen(true)}>
            {bi('+ Create New Evaluation Cycle', '+ নতুন মূল্যায়ন সাইকেল তৈরি করুন')}
          </Button>
        </Can>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === 'CYCLES' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('CYCLES')}
        >
          {bi(`Evaluation Cycles (${cycles.length})`, `মূল্যায়ন সাইকেল (${cycles.length})`)}
        </Button>
        <Button
          variant={activeTab === 'REVIEWS' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('REVIEWS')}
        >
          {bi(`My Assigned Reviews (${myReviews.length})`, `আমার মূল্যায়নসমূহ (${myReviews.length})`)}
        </Button>
      </div>

      {activeTab === 'CYCLES' ? (
        loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading evaluation cycles...', 'মূল্যায়ন সাইকেল লোড হচ্ছে...')}
          </div>
        ) : cycles.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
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
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        c.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.status === 'COMPLETED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {c.status}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-2">{c.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.cycleType} · {c.startDate.split('T')[0]} → {c.endDate.split('T')[0]}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">{bi('Assigned', 'নির্ধারিত')}</p>
                    <p className="text-lg font-bold text-slate-900">{c._count?.reviews ?? 0}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 justify-end">
                  <Can permission="academic.manage">
                    <Button size="sm" variant="outline" onClick={() => setAssignCycleId(c.id)}>
                      {bi('+ Assign Staff', '+ শিক্ষক/স্টাফ যুক্ত করুন')}
                    </Button>
                    {c.status === 'DRAFT' && (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={submitting}
                        onClick={() => void handleUpdateCycleStatus(c.id, 'ACTIVE')}
                      >
                        {bi('Activate', 'সক্রিয় করুন')}
                      </Button>
                    )}
                    {c.status === 'ACTIVE' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void handleUpdateCycleStatus(c.id, 'COMPLETED')}
                      >
                        {bi('Complete', 'সম্পন্ন করুন')}
                      </Button>
                    )}
                  </Can>
                </div>
              </div>
            ))}
          </div>
        )
      ) : myReviews.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi(
            'No reviews assigned to your account yet.',
            'আপনার অ্যাকাউন্টে এখনো কোনো মূল্যায়ন নির্ধারিত নেই।',
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
              <tr>
                <th className="py-3 px-4">{bi('Cycle', 'সাইকেল')}</th>
                <th className="py-3 px-4">{bi('Staff Member', 'শিক্ষক / স্টাফ')}</th>
                <th className="py-3 px-4">{bi('Score / Rating', 'স্কোর / রেটিং')}</th>
                <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myReviews.map((rev) => (
                <tr key={rev.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {rev.cycle?.title || rev.cycleId.slice(0, 8)}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">
                    {rev.staffProfile?.name || rev.staffProfile?.employeeId || 'Staff'}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono">
                    {rev.overallScore != null ? `${rev.overallScore}/100` : '—'}{' '}
                    {rev.overallRating ? `(${rev.overallRating})` : ''}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">{rev.status}</td>
                  <td className="py-3 px-4 text-right">
                    <Button size="sm" variant="outline" onClick={() => setReviewingItem(rev)}>
                      {bi('Submit Review', 'মূল্যায়ন দিন')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
              <Button type="button" variant="ghost" onClick={() => setCreateModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Create Cycle', 'সাইকেল তৈরি করুন')}
              </Button>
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
                  label: `${s.name || s.employeeId || 'Staff'}${s.designation ? ` (${s.designation})` : ''}`,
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
                  label: `${s.name || s.employeeId || 'Staff'}${s.designation ? ` (${s.designation})` : ''}`,
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setAssignCycleId(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Assigning...', 'নির্ধারণ হচ্ছে...')
                  : bi('Assign Pair', 'নির্ধারণ করুন')}
              </Button>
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
              <Button type="button" variant="ghost" onClick={() => setReviewingItem(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Review', 'মূল্যায়ন জমা দিন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
