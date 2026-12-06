'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

type ComplaintCategory =
  | 'ACADEMIC'
  | 'FACILITY'
  | 'TRANSPORT'
  | 'DISCIPLINE'
  | 'FINANCIAL'
  | 'BULLYING'
  | 'HARASSMENT'
  | 'OTHER';

type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
type ComplaintPriority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
type ComplaintType = 'COMPLAINT' | 'SUGGESTION' | 'INQUIRY';

interface InternalNote {
  id: string;
  note: string;
  createdAt: string;
  author?: { fullName?: string };
  authorName?: string;
}

interface StaffComplaintItem {
  id: string;
  trackingCode: string;
  type: ComplaintType;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  isAnonymous: boolean;
  status: ComplaintStatus;
  slaDueAt?: string | null;
  dueDate?: string | null;
  createdAt: string;
  resolutionSummary?: string | null;
  submitter?: { fullName?: string; role?: string } | null;
  internalNotes?: InternalNote[];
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

export default function ComplaintsStaffInboxPage() {
  const { bi } = useDashboardI18n();
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const [complaints, setComplaints] = useState<StaffComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New Complaint Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<ComplaintCategory>('FACILITY');
  const [newType, setNewType] = useState<ComplaintType>('COMPLAINT');
  const [newPriority, setNewPriority] = useState<ComplaintPriority>('MEDIUM');
  const [newAnonymous, setNewAnonymous] = useState(false);

  // Investigate & Resolve Modal
  const [activeComplaint, setActiveComplaint] = useState<StaffComplaintItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('IN_PROGRESS');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [internalNoteInput, setInternalNoteInput] = useState('');

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (filterCategory !== 'ALL') params.set('category', filterCategory);
      if (filterStatus !== 'ALL') params.set('status', filterStatus);

      const res = await apiClient.get<unknown>(`/api/v1/complaints?${params.toString()}`);
      setComplaints(unwrapArray<StaffComplaintItem>(res));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaints inbox');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, filterStatus]);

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
      setNextStatus(detail.status);
      setResolutionSummary(detail.resolutionSummary ?? '');
      setInternalNoteInput('');
    } catch {
      setActiveComplaint(item);
      setNextStatus(item.status);
      setResolutionSummary(item.resolutionSummary ?? '');
      setInternalNoteInput('');
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<{ trackingCode?: string }>('/api/v1/complaints', {
        title: newTitle.trim(),
        description: newDesc.trim(),
        category: newCategory,
        type: newType,
        priority: newPriority,
        isAnonymous: newAnonymous,
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewAnonymous(false);
      setFeedback(
        bi(
          `Complaint submitted! Tracking Code: ${created?.trackingCode ?? 'CREATED'}`,
          `অভিযোগ জমা হয়েছে! ট্র্যাকিং কোড: ${created?.trackingCode ?? 'CREATED'}`,
        ),
      );
      await loadComplaints();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit complaint');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddInternalNote = async () => {
    if (!activeComplaint || !internalNoteInput.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/v1/complaints/${encodeURIComponent(activeComplaint.id)}/notes`, {
        note: internalNoteInput.trim(),
        isInternal: true,
      });
      setInternalNoteInput('');
      setFeedback(bi('Internal investigation note added.', 'অভ্যন্তরীণ তদন্ত নোট যুক্ত হয়েছে।'));
      await handleOpenInvestigate(activeComplaint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add internal note');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeComplaint) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.put(`/api/v1/complaints/${encodeURIComponent(activeComplaint.id)}/status`, {
        status: nextStatus,
        ...(resolutionSummary.trim() ? { resolutionSummary: resolutionSummary.trim() } : {}),
      });
      setActiveComplaint(null);
      setFeedback(
        bi('Complaint status updated successfully!', 'অভিযোগের অবস্থা সফলভাবে আপডেট হয়েছে!'),
      );
      await loadComplaints();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update complaint status');
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityBadge = (p: ComplaintPriority) => {
    switch (p) {
      case 'URGENT':
        return 'bg-rose-100 text-rose-800';
      case 'HIGH':
        return 'bg-amber-100 text-amber-800';
      case 'MEDIUM':
        return 'bg-sky-100 text-sky-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/complaints" label="Complaints & Grievance API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Complaints & Suggestions Inbox', 'অভিযোগ ও পরামর্শ ইনবক্স')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'SLA-based deadline tracking, confidential internal investigation notes, and resolution accountability.',
              'এসএলএ সময়সীমা ট্র্যাকিং, গোপনীয় অভ্যন্তরীণ তদন্ত নোট এবং নিষ্পত্তি জবাবদিহিতা।',
            )}
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          {bi('+ Log Complaint / Suggestion', '+ নতুন অভিযোগ / পরামর্শ')}
        </Button>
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

      {/* Filters */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full sm:max-w-lg">
          <Select
            label={bi('Category', 'ক্যাটাগরি')}
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            options={[
              { label: bi('All Categories', 'সকল ক্যাটাগরি'), value: 'ALL' },
              { label: 'ACADEMIC', value: 'ACADEMIC' },
              { label: 'FACILITY', value: 'FACILITY' },
              { label: 'TRANSPORT', value: 'TRANSPORT' },
              { label: 'DISCIPLINE', value: 'DISCIPLINE' },
              { label: 'FINANCIAL', value: 'FINANCIAL' },
              { label: 'BULLYING', value: 'BULLYING' },
              { label: 'HARASSMENT', value: 'HARASSMENT' },
              { label: 'OTHER', value: 'OTHER' },
            ]}
          />
          <Select
            label={bi('Status', 'অবস্থা')}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            options={[
              { label: bi('All Statuses', 'সকল অবস্থা'), value: 'ALL' },
              { label: 'OPEN', value: 'OPEN' },
              { label: 'IN_PROGRESS', value: 'IN_PROGRESS' },
              { label: 'RESOLVED', value: 'RESOLVED' },
              { label: 'CLOSED', value: 'CLOSED' },
            ]}
          />
        </div>
        <p className="text-xs text-slate-500 font-medium">
          {bi(
            `Total Complaints/Suggestions: ${complaints.length}`,
            `মোট অভিযোগ/পরামর্শ: ${complaints.length}`,
          )}
        </p>
      </div>

      {/* List */}
      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi('Loading complaints inbox...', 'অভিযোগ ইনবক্স লোড হচ্ছে...')}
        </div>
      ) : complaints.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi(
            'No complaints or suggestions recorded yet.',
            'এখনো কোনো অভিযোগ বা পরামর্শ জমা পড়েনি।',
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((cmp) => (
            <div
              key={cmp.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full ${getPriorityBadge(cmp.priority)}`}
                  >
                    {cmp.priority}
                  </span>
                  <span className="font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {cmp.status}
                  </span>
                  <span className="font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                    {cmp.category}
                  </span>
                  <span className="font-mono text-slate-500">
                    {bi('Tracking:', 'ট্র্যাকিং:')} {cmp.trackingCode}
                  </span>
                  <span className="text-slate-400">{(cmp.createdAt || '').split('T')[0]}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{cmp.title}</h3>
                <p className="text-xs text-slate-600">{cmp.description}</p>

                <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                  <span>
                    {bi('Submitter:', 'জমাদানকারী:')}{' '}
                    <strong>
                      {cmp.isAnonymous
                        ? bi('Anonymous', 'বেনামী (Anonymous)')
                        : cmp.submitter?.fullName || bi('Authenticated User', 'নিবন্ধিত ব্যবহারকারী')}
                    </strong>
                  </span>
                  {(cmp.slaDueAt || cmp.dueDate) && (
                    <span className="text-rose-600 font-medium">
                      SLA Due: {(cmp.slaDueAt || cmp.dueDate || '').split('T')[0]}
                    </span>
                  )}
                </div>
              </div>

              <Can permission="complaint.manage">
                <Button size="sm" variant="outline" onClick={() => void handleOpenInvestigate(cmp)}>
                  {bi('Investigate & Resolve →', 'তদন্ত ও নিষ্পত্তি →')}
                </Button>
              </Can>
            </div>
          ))}
        </div>
      )}

      {/* Submit Complaint Modal */}
      {createOpen && (
        <Modal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          title={bi('Log Complaint or Suggestion', 'নতুন অভিযোগ বা পরামর্শ জমা দিন')}
        >
          <form onSubmit={(e) => void handleCreateComplaint(e)} className="space-y-4">
            <Input
              label={bi('Subject / Title *', 'বিষয় / শিরোনাম *')}
              placeholder={bi('e.g., Broken classroom fan in Room 204', 'যেমন: রুম ২০৪-এর ফ্যান নষ্ট')}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                label={bi('Type', 'ধরন')}
                value={newType}
                onChange={(e) => setNewType(e.target.value as ComplaintType)}
                options={[
                  { label: 'COMPLAINT', value: 'COMPLAINT' },
                  { label: 'SUGGESTION', value: 'SUGGESTION' },
                  { label: 'INQUIRY', value: 'INQUIRY' },
                ]}
              />
              <Select
                label={bi('Category', 'ক্যাটাগরি')}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ComplaintCategory)}
                options={[
                  { label: 'FACILITY', value: 'FACILITY' },
                  { label: 'ACADEMIC', value: 'ACADEMIC' },
                  { label: 'TRANSPORT', value: 'TRANSPORT' },
                  { label: 'DISCIPLINE', value: 'DISCIPLINE' },
                  { label: 'FINANCIAL', value: 'FINANCIAL' },
                  { label: 'BULLYING', value: 'BULLYING' },
                  { label: 'HARASSMENT', value: 'HARASSMENT' },
                  { label: 'OTHER', value: 'OTHER' },
                ]}
              />
              <Select
                label={bi('Priority', 'অগ্রাধিকার')}
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as ComplaintPriority)}
                options={[
                  { label: 'LOW', value: 'LOW' },
                  { label: 'MEDIUM', value: 'MEDIUM' },
                  { label: 'HIGH', value: 'HIGH' },
                  { label: 'URGENT', value: 'URGENT' },
                ]}
              />
            </div>
            <Textarea
              label={bi('Detailed Description *', 'বিস্তারিত বিবরণ *')}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={4}
              required
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newAnonymous}
                onChange={(e) => setNewAnonymous(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi('Submit Anonymously (identity stripped)', 'বেনামীভাবে জমা দিন')}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? bi('Submitting...', 'জমা হচ্ছে...') : bi('Submit', 'জমা দিন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Investigate & Resolve Modal */}
      {activeComplaint && (
        <Modal
          isOpen={!!activeComplaint}
          onClose={() => setActiveComplaint(null)}
          title={`${bi('Investigate:', 'তদন্ত:')} ${activeComplaint.trackingCode}`}
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">{activeComplaint.title}</p>
              <p className="text-slate-600">{activeComplaint.description}</p>
            </div>

            {/* Internal Notes */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-amber-900 uppercase">
                {bi('🔒 Internal Staff Notes (Hidden from Submitter)', '🔒 অভ্যন্তরীণ তদন্ত নোট')}
              </h4>
              {(activeComplaint.internalNotes ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  {bi('No internal notes added yet.', 'এখনো কোনো অভ্যন্তরীণ নোট যোগ করা হয়নি।')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {activeComplaint.internalNotes!.map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs"
                    >
                      <p className="text-amber-950">{n.note}</p>
                      <p className="text-[11px] text-amber-700 mt-0.5">
                        {n.author?.fullName || n.authorName || 'Staff'} ·{' '}
                        {(n.createdAt || '').split('T')[0]}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Input
                  label={bi('Add Internal Note', 'নতুন অভ্যন্তরীণ নোট')}
                  placeholder={bi('Investigation update...', 'তদন্তের অগ্রগতি লিখুন...')}
                  value={internalNoteInput}
                  onChange={(e) => setInternalNoteInput(e.target.value)}
                />
                <div className="self-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={submitting || !internalNoteInput.trim()}
                    onClick={() => void handleAddInternalNote()}
                  >
                    {bi('Add', 'যোগ')}
                  </Button>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleUpdateStatus(e)}
              className="space-y-3 pt-3 border-t border-slate-100"
            >
              <Select
                label={bi('Update Status *', 'অবস্থা আপডেট করুন *')}
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                options={[
                  { label: 'OPEN', value: 'OPEN' },
                  { label: 'IN_PROGRESS', value: 'IN_PROGRESS' },
                  { label: 'RESOLVED', value: 'RESOLVED' },
                  { label: 'CLOSED', value: 'CLOSED' },
                ]}
              />
              <Textarea
                label={bi('Resolution Summary (Visible to Submitter)', 'নিষ্পত্তির সারাংশ')}
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                rows={2}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setActiveComplaint(null)}>
                  {bi('Close', 'বন্ধ করুন')}
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting
                    ? bi('Updating...', 'আপডেট হচ্ছে...')
                    : bi('Update Status', 'অবস্থা সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
