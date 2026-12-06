'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface ModerationReportRecord {
  id: string;
  conversationId?: string;
  messageId?: string;
  reason: string;
  details?: string | null;
  status: 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';
  actionTaken?: string | null;
  notes?: string | null;
  createdAt?: string;
  reporter?: { fullName?: string; role?: string };
  message?: {
    content?: string;
    sender?: { fullName?: string; role?: string };
  };
}

type BackendAction = 'NONE' | 'MESSAGE_DELETED' | 'USER_WARNED' | 'USER_BLOCKED';

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function ModerationQueueStaffPage() {
  const { bi } = useDashboardI18n();

  const [reports, setReports] = useState<ModerationReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<ModerationReportRecord | null>(null);
  const [actionTaken, setActionTaken] = useState<BackendAction>('NONE');
  const [moderatorNotes, setModeratorNotes] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<unknown>('/api/v1/messaging/moderation/queue');
      setReports(unwrapArray<ModerationReportRecord>(res));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load moderation queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const pendingCount = reports.filter((r) => r.status === 'PENDING').length;
  const resolvedCount = reports.filter((r) => r.status !== 'PENDING').length;

  const handleApplyResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const status = actionTaken === 'NONE' ? 'DISMISSED' : 'ACTION_TAKEN';
      await apiClient.post(
        `/api/v1/messaging/moderation/reports/${encodeURIComponent(activeReport.id)}/review`,
        {
          status,
          actionTaken,
          ...(moderatorNotes.trim() ? { notes: moderatorNotes.trim() } : {}),
        },
      );
      setActiveReport(null);
      setModeratorNotes('');
      setActionTaken('NONE');
      setFeedback(
        bi(
          'Moderation decision recorded in the audit log!',
          'মডারেশন সিদ্ধান্ত অডিট লগে সংরক্ষিত হয়েছে!',
        ),
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit moderation review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/messaging/moderation/queue"
        label="Message Moderation Queue API"
      />

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {bi('Message Moderation & Safety Queue', 'মেসেজ মডারেশন ও নিরাপত্তা কিউ')}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {bi(
            'Review reported guardian-teacher messages and uphold institutional discipline.',
            'রিপোর্টকৃত অভিভাবক-শিক্ষক বার্তা পর্যালোচনা করুন এবং প্রতিষ্ঠানের শৃঙ্খলা বজায় রাখুন।',
          )}
        </p>
      </div>

      {/* Audit Protection Banner */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
        <p>
          ⚠️ <strong>{bi('Privacy & Audit Protection:', 'গোপনীয়তা ও অডিট সুরক্ষা:')}</strong>{' '}
          {bi(
            'Administrative access to private guardian-teacher messages is permitted strictly based on specific reports, and every action is permanently recorded in the audit log.',
            'ব্যক্তিগত অভিভাবক-শিক্ষক বার্তায় প্রশাসনিক প্রবেশাধিকার কেবল নির্দিষ্ট রিপোর্টের ভিত্তিতে অনুমোদিত এবং প্রতিটি পদক্ষেপ অডিট লগে স্থায়ীভাবে রেকর্ড থাকে।',
          )}
        </p>
        <span className="px-2.5 py-1 rounded bg-amber-200 text-amber-950 font-bold text-[11px] whitespace-nowrap">
          AUDITED ACCESS
        </span>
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            {bi('Pending Reports', 'অপেক্ষমাণ রিপোর্ট')}
          </p>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            {pendingCount} {bi('items', 'টি')}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            {bi('Resolved Reports', 'নিষ্পত্তিকৃত রিপোর্ট')}
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {resolvedCount} {bi('items', 'টি')}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            {bi('Automated Filtering', 'স্বয়ংক্রিয় ফিল্টার')}
          </p>
          <p className="text-xl font-bold text-indigo-600 mt-1">
            {bi('Active (Bangla & English)', 'সক্রিয় (বাংলা ও ইংরেজি)')}
          </p>
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex justify-between items-center">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Reported Messages & Profanity Flags', 'রিপোর্টকৃত বার্তা ও অপশব্দ ফ্ল্যাগ')}
          </h2>
          <span className="text-xs text-slate-500">
            {bi(`Total: ${reports.length}`, `মোট: ${reports.length}`)}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi('Loading moderation queue...', 'মডারেশন কিউ লোড হচ্ছে...')}
          </div>
        ) : reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi(
              'No reported messages in the moderation queue. Everything is clean!',
              'মডারেশন কিউতে কোনো রিপোর্টকৃত বার্তা নেই। সবকিছু নিরাপদ আছে!',
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span
                      className={`font-bold px-2.5 py-0.5 rounded-full ${
                        rep.status === 'PENDING'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {rep.status}
                    </span>
                    <span className="text-slate-400 font-mono">
                      {rep.createdAt ? new Date(rep.createdAt).toLocaleString() : ''}
                    </span>
                    <span className="text-slate-600">
                      {bi('Reporter:', 'রিপোর্টকারী:')}{' '}
                      <strong>
                        {rep.reporter?.fullName || bi('Automated Filter', 'স্বয়ংক্রিয় ফিল্টার')}
                      </strong>
                    </span>
                  </div>

                  <p className="text-sm font-bold text-slate-900">
                    {bi('Reported Sender:', 'অভিযুক্ত প্রেরক:')}{' '}
                    {rep.message?.sender?.fullName || bi('User', 'ব্যবহারকারী')}
                  </p>

                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>{bi('Reason:', 'কারণ:')}</strong> {rep.reason}
                    {rep.details ? ` — ${rep.details}` : ''}
                  </div>

                  {rep.message?.content && (
                    <p className="text-xs italic text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      {bi('Message:', 'বার্তা:')} &ldquo;{rep.message.content}&rdquo;
                    </p>
                  )}

                  {rep.actionTaken && (
                    <p className="text-xs text-emerald-700 font-medium">
                      ✅ {bi('Action Taken:', 'গৃহীত ব্যবস্থা:')} {rep.actionTaken}
                      {rep.notes ? ` (${rep.notes})` : ''}
                    </p>
                  )}
                </div>

                {rep.status === 'PENDING' && (
                  <Can permission="messaging.moderate">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setActiveReport(rep);
                        setActionTaken('NONE');
                        setModeratorNotes('');
                      }}
                    >
                      {bi('Take Action', 'ব্যবস্থা নিন')}
                    </Button>
                  </Can>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resolution Modal */}
      {activeReport && (
        <Modal
          isOpen={!!activeReport}
          onClose={() => setActiveReport(null)}
          title={bi('Review Reported Message', 'রিপোর্টকৃত বার্তা পর্যালোচনা')}
        >
          <form onSubmit={(e) => void handleApplyResolution(e)} className="space-y-4">
            <Select
              label={bi('Moderation Action *', 'মডারেশন পদক্ষেপ *')}
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value as BackendAction)}
              options={[
                {
                  label: bi('Dismiss Report (No Action)', 'রিপোর্ট খারিজ করুন (NONE)'),
                  value: 'NONE',
                },
                {
                  label: bi('Delete Offending Message', 'আপত্তিকর বার্তা মুছে ফেলুন'),
                  value: 'MESSAGE_DELETED',
                },
                {
                  label: bi('Issue Warning to Sender', 'প্রেরককে সতর্কবার্তা দিন'),
                  value: 'USER_WARNED',
                },
                {
                  label: bi('Block Sender Messaging', 'প্রেরকের মেসেজিং ব্লক করুন'),
                  value: 'USER_BLOCKED',
                },
              ]}
            />
            <Textarea
              label={bi('Moderator Remarks (Audit Log)', 'মডারেটর মন্তব্য (অডিট লগ)')}
              placeholder={bi('Document reason for this decision...', 'সিদ্ধান্তের কারণ লিখুন...')}
              value={moderatorNotes}
              onChange={(e) => setModeratorNotes(e.target.value)}
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setActiveReport(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Applying...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Confirm Decision', 'সিদ্ধান্ত নিশ্চিত করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
