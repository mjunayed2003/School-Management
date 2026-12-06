'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, SafeHtml, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  targetType: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';
  targetRoles?: string[];
  status: string;
  isPinned?: boolean;
  isPublic?: boolean;
  sendSms?: boolean;
  publishedAt?: string | null;
  createdAt?: string;
  author?: { fullName?: string };
  authorName?: string;
}

interface LevelOption {
  id: string;
  name: string;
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

export default function NoticesStaffPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'LIST' | 'COMPOSE'>('LIST');

  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewingNotice, setViewingNotice] = useState<NoticeRecord | null>(null);

  // Composer Form State
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetType, setTargetType] = useState<'ALL' | 'ROLE' | 'LEVEL'>('ALL');
  const [targetRole, setTargetRole] = useState('GUARDIAN');
  const [targetLevelId, setTargetLevelId] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [sendSms, setSendSms] = useState(false);
  const [publishNow, setPublishNow] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [notRes, lvlRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/notices?limit=50'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
      ]);
      setNotices(unwrapArray<NoticeRecord>(notRes));
      const lvlList = unwrapArray<LevelOption>(lvlRes);
      setLevels(lvlList);
      if (lvlList.length > 0 && !targetLevelId) setTargetLevelId(lvlList[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notices');
    } finally {
      setLoading(false);
    }
  }, [targetLevelId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || !body.trim()) {
      setError(
        bi('Title (min 3 chars) and body are required.', 'শিরোনাম (কমপক্ষে ৩ অক্ষর) ও বিবরণ আবশ্যক।'),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        body: body.trim(),
        isRichText: false,
        targetType,
        isPinned,
        isPublic,
        sendSms,
        publishNow,
      };
      if (targetType === 'ROLE') payload.targetRoles = [targetRole];
      if (targetType === 'LEVEL' && targetLevelId) payload.targetLevelIds = [targetLevelId];

      await apiClient.post('/api/v1/notices', payload);
      setTitle('');
      setBody('');
      setIsPinned(false);
      setIsPublic(false);
      setSendSms(false);
      setActiveTab('LIST');
      setFeedback(
        publishNow
          ? bi('Notice published successfully!', 'নোটিশ সফলভাবে প্রকাশিত হয়েছে!')
          : bi('Notice saved as draft / pending approval.', 'নোটিশ খসড়া হিসেবে সংরক্ষিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create notice');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveNotice = async (id: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/notices/${encodeURIComponent(id)}/approve`, {
        approved: true,
      });
      setFeedback(bi('Notice approved and published!', 'নোটিশ অনুমোদিত ও প্রকাশিত হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve notice');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/notices" label="Notice Board API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Notice Board & Publishing', 'নোটিশ বোর্ড ও প্রকাশনা')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Publish institution-wide or class-targeted notices with pinning, public website sync, and approval workflow.',
              'প্রতিষ্ঠানব্যাপী বা শ্রেণিভিত্তিক নোটিশ প্রকাশ, পিন করা ও অনুমোদন ব্যবস্থাপনা।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'LIST' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('LIST')}
          >
            {bi(`All Notices (${notices.length})`, `সকল নোটিশ (${notices.length})`)}
          </Button>
          <Can permission="notice.publish">
            <Button
              variant={activeTab === 'COMPOSE' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('COMPOSE')}
            >
              {bi('+ Compose New Notice', '+ নতুন নোটিশ লিখুন')}
            </Button>
          </Can>
        </div>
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

      {activeTab === 'LIST' ? (
        loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading notices...', 'নোটিশ লোড হচ্ছে...')}
          </div>
        ) : notices.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi(
              'No notices published yet. Click "+ Compose New Notice" to publish the first notice.',
              'এখনো কোনো নোটিশ প্রকাশিত হয়নি। প্রথম নোটিশ দিতে "+ নতুন নোটিশ লিখুন" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notices.map((n) => (
              <div
                key={n.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          n.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {n.status}
                      </span>
                      {n.isPinned && (
                        <span className="text-xs font-bold text-rose-600">
                          📌 {bi('Pinned', 'পিন করা')}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      {(n.publishedAt || n.createdAt || '').split('T')[0]}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{n.title}</h3>
                  <p className="text-xs text-slate-500">
                    {bi('Audience:', 'প্রাপক:')} <strong>{n.targetType}</strong>
                    {n.sendSms ? ` · 📱 ${bi('SMS Enabled', 'এসএমএস চালু')}` : ''}
                  </p>
                  <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 line-clamp-3">
                    <SafeHtml html={n.body} />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">
                    {bi('Author:', 'লেখক:')}{' '}
                    {n.author?.fullName || n.authorName || bi('Administration', 'প্রশাসন')}
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setViewingNotice(n)}>
                      {bi('View Full', 'বিস্তারিত')}
                    </Button>
                    {n.status === 'PENDING_APPROVAL' && (
                      <Can permission="notice.approve">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={submitting}
                          onClick={() => void handleApproveNotice(n.id)}
                        >
                          {bi('Approve & Publish', 'অনুমোদন ও প্রকাশ')}
                        </Button>
                      </Can>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <form
          onSubmit={(e) => void handleCreateNotice(e)}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 max-w-3xl"
        >
          <h2 className="text-base font-bold text-slate-900">
            {bi('Compose New Notice', 'নতুন নোটিশ রচনা করুন')}
          </h2>

          <Input
            label={bi('Notice Title *', 'নোটিশের শিরোনাম *')}
            placeholder={bi(
              'e.g., Holiday Notice for Victory Day',
              'যেমন: বিজয় দিবস উপলক্ষে ছুটির নোটিশ',
            )}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            minLength={3}
            maxLength={200}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={bi('Target Audience *', 'প্রাপক নির্বাচন করুন *')}
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as 'ALL' | 'ROLE' | 'LEVEL')}
              options={[
                { label: bi('Entire Institution (ALL)', 'সমগ্র প্রতিষ্ঠান (ALL)'), value: 'ALL' },
                { label: bi('Specific Role (ROLE)', 'নির্দিষ্ট রোল (ROLE)'), value: 'ROLE' },
                { label: bi('Specific Class (LEVEL)', 'নির্দিষ্ট শ্রেণি (LEVEL)'), value: 'LEVEL' },
              ]}
            />
            {targetType === 'ROLE' && (
              <Select
                label={bi('Select Role', 'রোল নির্বাচন করুন')}
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                options={[
                  { label: 'GUARDIAN', value: 'GUARDIAN' },
                  { label: 'STUDENT', value: 'STUDENT' },
                  { label: 'TEACHER', value: 'TEACHER' },
                ]}
              />
            )}
            {targetType === 'LEVEL' && (
              <Select
                label={bi('Select Class / Level', 'শ্রেণি নির্বাচন করুন')}
                value={targetLevelId}
                onChange={(e) => setTargetLevelId(e.target.value)}
                options={[
                  { label: bi('-- Select Class --', '-- শ্রেণি --'), value: '' },
                  ...levels.map((l) => ({ value: l.id, label: l.name })),
                ]}
              />
            )}
          </div>

          <Textarea
            label={bi('Notice Body *', 'নোটিশের বিস্তারিত বিবরণ *')}
            placeholder={bi(
              'Write the complete notice message here...',
              'নোটিশের সম্পূর্ণ বিবরণ এখানে লিখুন...',
            )}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            required
          />

          <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi('Publish Immediately', 'তাৎক্ষণিক প্রকাশ করুন')}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi('Pin to Top', 'উপরে পিন করুন')}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi('Show on Public Website', 'পাবলিক ওয়েবসাইটে দেখান')}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sendSms}
                onChange={(e) => setSendSms(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi('Send SMS Alert', 'এসএমএস নোটিফিকেশন পাঠান')}
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="ghost" onClick={() => setActiveTab('LIST')}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? bi('Publishing...', 'প্রকাশ হচ্ছে...')
                : bi('Publish Notice', 'নোটিশ প্রকাশ করুন')}
            </Button>
          </div>
        </form>
      )}

      {/* Full Notice Modal */}
      {viewingNotice && (
        <Modal
          isOpen={!!viewingNotice}
          onClose={() => setViewingNotice(null)}
          title={viewingNotice.title}
        >
          <div className="space-y-4">
            <div className="text-xs text-slate-500 flex justify-between">
              <span>
                {bi('Audience:', 'প্রাপক:')} <strong>{viewingNotice.targetType}</strong>
              </span>
              <span>
                {(viewingNotice.publishedAt || viewingNotice.createdAt || '').split('T')[0]}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800">
              <SafeHtml html={viewingNotice.body} />
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setViewingNotice(null)}>
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
