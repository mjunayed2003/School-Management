'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '../../../../components/auth/can';
import { Button, Modal } from '../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface ModerationReportItem {
  id: string;
  conversationId: string;
  messageId: string;
  senderName: string;
  senderRole: 'GUARDIAN' | 'TEACHER' | 'STUDENT';
  reportedByName: string;
  reportedByRole: 'GUARDIAN' | 'TEACHER' | 'SYSTEM';
  reason: string;
  previewSnippet: string;
  reportedAt: string;
  status: 'PENDING' | 'DISMISSED' | 'ACTION_TAKEN';
  actionTaken?: string;
}

type ResolutionActionType = 'DISMISS' | 'DELETE_MESSAGE' | 'WARN_USER' | 'BLOCK_USER';

export default function ModerationQueueStaffPage() {
  const { bi } = useDashboardI18n();

  const defaultReports = useMemo<ModerationReportItem[]>(
    () => [
      {
        id: 'rep-01',
        conversationId: 'conv-101',
        messageId: 'msg-501',
        senderName: bi('Md. Rafiqul Alam (Guardian)', 'মো. রফিকুল আলম (অভিভাবক)'),
        senderRole: 'GUARDIAN',
        reportedByName: bi(
          'Automated Profanity & Abuse Filter',
          'স্বয়ংক্রিয় অপশব্দ ও গালিগালাজ ফিল্টার (Automated)',
        ),
        reportedByRole: 'SYSTEM',
        reason: 'AUTOMATED_PROFANITY_FILTER: offensive language & verbal abuse',
        previewSnippet: bi(
          '*** [Filtered offensive words] You are not worthy of being a teacher...',
          '*** [ফিল্টারকৃত আপত্তিকর শব্দাবলি] আপনি কোনো শিক্ষক হওয়ার যোগ্য নন...',
        ),
        reportedAt: bi('2026-11-18 20:45', '২০২৬-১১-১৮ ২০:৪৫'),
        status: 'PENDING',
      },
      {
        id: 'rep-02',
        conversationId: 'conv-102',
        messageId: 'msg-502',
        senderName: bi('Kamrul Hasan (Guardian)', 'কামরুল হাসান (অভিভাবক)'),
        senderRole: 'GUARDIAN',
        reportedByName: bi('Mrs. Nahida Sultana (Teacher)', 'মিসেস নাহিদা সুলতানা (শিক্ষিকা)'),
        reportedByRole: 'TEACHER',
        reason: bi(
          'Sending discourteous and threatening messages',
          'অসৌজন্যমূলক ও হুমকি প্রদর্শনকারী বার্তা প্রেরণ',
        ),
        previewSnippet: bi(
          'Threatening to come to school if phone call at 12 AM is not answered...',
          'রাত ১২টার সময় কল না ধরলে বিদ্যালয়ে এসে দেখে নেওয়ার হুমকি...',
        ),
        reportedAt: bi('2026-11-17 15:20', '২০২৬-১১-১৭ ১৫:২০'),
        status: 'PENDING',
      },
    ],
    [bi],
  );

  const [reportResolutions, setReportResolutions] = useState<
    Record<
      string,
      { status: 'DISMISSED' | 'ACTION_TAKEN'; action: ResolutionActionType; remarks: string }
    >
  >({});

  const reports = useMemo<ModerationReportItem[]>(
    () =>
      defaultReports.map((r) => {
        const res = reportResolutions[r.id];
        if (!res) return r;
        let actionLabel = bi('Report dismissed', 'রিপোর্ট খারিজ করা হয়েছে');
        if (res.action === 'DELETE_MESSAGE') {
          actionLabel = bi('Message deleted', 'বার্তা মুছে ফেলা হয়েছে');
        } else if (res.action === 'WARN_USER') {
          actionLabel = bi('Warning sent to user', 'ব্যবহারকারীকে সতর্কবার্তা প্রেরণ করা হয়েছে');
        } else if (res.action === 'BLOCK_USER') {
          actionLabel = bi(
            'User messaging temporarily suspended',
            'ব্যবহারকারীর মেসেজিং সুবিধা সাময়িক স্থগিত',
          );
        }
        return {
          ...r,
          status: res.status,
          actionTaken: `${actionLabel}: ${res.remarks || bi('Appropriate action taken', 'যথাযথ ব্যবস্থা গৃহীত')}`,
        };
      }),
    [defaultReports, reportResolutions, bi],
  );

  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const activeReport = useMemo(
    () => reports.find((r) => r.id === activeReportId) ?? null,
    [reports, activeReportId],
  );
  const [resolutionAction, setResolutionAction] = useState<ResolutionActionType>('DISMISS');
  const [moderatorRemarks, setModeratorRemarks] = useState('');

  const handleApplyResolution = () => {
    if (!activeReport) return;

    setReportResolutions((prev) => ({
      ...prev,
      [activeReport.id]: {
        status: resolutionAction === 'DISMISS' ? 'DISMISSED' : 'ACTION_TAKEN',
        action: resolutionAction,
        remarks: moderatorRemarks,
      },
    }));

    setActiveReportId(null);
    setModeratorRemarks('');
  };

  const pendingCount = reports.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/messaging/moderation/queue"
        label="Message Moderation Queue API"
      />
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {bi(
            'Message Moderation & Safety Queue',
            'বার্তা মডারেশন কিউ (Message Moderation & Safety Queue)',
          )}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {bi(
            'Review reported guardian-teacher messages and uphold institutional discipline',
            'অভিভাবক-শিক্ষক বার্তায় রিপোর্টকৃত বিষয়াবলি পর্যালোচনা ও প্রশাসনিক শৃঙ্খলা রক্ষা',
          )}
        </p>
      </div>

      {/* Sensitive Access Notice */}
      <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span>⚠️</span>
          <span>
            <strong>{bi('Privacy & Audit Protection:', 'গোপনীয়তা ও অডিট সুরক্ষা:')}</strong>{' '}
            {bi(
              'Administrative access to private guardian-teacher messages is permitted strictly based on specific reports, and every action is permanently recorded in the audit log.',
              'অভিভাবক-শিক্ষক ব্যক্তিগত বার্তায় প্রশাসনিক প্রবেশাধিকার শুধুমাত্র সুনির্দিষ্ট রিপোর্টের ভিত্তিতে অনুমোদিত এবং প্রতিটি পদক্ষেপ অডিট লগে স্থায়ীভাবে সংরক্ষিত হয়।',
            )}
          </span>
        </div>
        <span className="font-bold uppercase text-[11px] bg-amber-200/60 px-2 py-0.5 rounded">
          AUDITED ACCESS
        </span>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-400 font-semibold uppercase">
            {bi('Pending Reports', 'অমীমাংসিত রিপোর্ট')}
          </span>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {bi(`${pendingCount} items`, `${pendingCount} টি`)}
          </div>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-400 font-semibold uppercase">
            {bi('Resolved Reports', 'নিষ্পত্তিকৃত রিপোর্ট')}
          </span>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {bi(
              `${reports.filter((r) => r.status !== 'PENDING').length} items`,
              `${reports.filter((r) => r.status !== 'PENDING').length} টি`,
            )}
          </div>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-400 font-semibold uppercase">
            {bi('Automated Filtering', 'স্বয়ংক্রিয় ফিল্টারিং')}
          </span>
          <div className="text-2xl font-extrabold text-indigo-600 mt-1">
            {bi('Active (Bangla & English)', 'সক্রিয় (বাংলা ও ইংরেজি)')}
          </div>
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            {bi('Reported Messages & Profanity Flags', 'রিপোর্ট ও অপশব্দ ফ্ল্যাগ তালিকা')}
          </h2>
          <span className="text-xs text-slate-400">
            {bi(`Total: ${reports.length}`, `সর্বমোট: ${reports.length} টি`)}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {reports.map((report) => (
            <div
              key={report.id}
              className="p-5 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      report.status === 'PENDING'
                        ? 'bg-rose-50 text-rose-700'
                        : report.status === 'ACTION_TAKEN'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {report.status === 'PENDING'
                      ? bi('Pending', 'অমীমাংসিত (Pending)')
                      : report.status === 'ACTION_TAKEN'
                        ? bi('Action Taken', 'ব্যবস্থা গৃহীত')
                        : bi('Dismissed', 'খারিজকৃত')}
                  </span>
                  <span className="text-slate-400">• {report.reportedAt}</span>
                  <span className="font-semibold text-slate-700">
                    {bi('Reporter:', 'রিপোর্টার:')} {report.reportedByName}
                  </span>
                </div>

                <div className="text-sm font-bold text-slate-900">
                  {bi('Reported Sender:', 'অভিযুক্ত প্রেরক:')} {report.senderName} ({report.senderRole}
                  )
                </div>

                <div className="text-rose-600 font-medium bg-rose-50/50 p-2 rounded-lg border border-rose-100">
                  {bi('Reason:', 'কারণ:')} {report.reason}
                </div>

                <div className="text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  {bi('Snippet:', 'স্নsnippet:')} "{report.previewSnippet}"
                </div>

                {report.actionTaken && (
                  <div className="text-emerald-700 font-semibold mt-1">
                    {bi('✓ Action:', '✓ পদক্ষেপ:')} {report.actionTaken}
                  </div>
                )}
              </div>

              {report.status === 'PENDING' && (
                <div className="shrink-0 flex sm:flex-col gap-2">
                  <Can permission="message.moderate">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setActiveReportId(report.id);
                        setResolutionAction('DELETE_MESSAGE');
                      }}
                    >
                      {bi('Take Action', 'পদক্ষেপ নিন')}
                    </Button>
                  </Can>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Action Modal */}
      {activeReport && (
        <Modal
          isOpen={Boolean(activeReport)}
          onClose={() => setActiveReportId(null)}
          title={bi('Moderation Action & Resolution', 'মডারেশন পদক্ষেপ ও ব্যবস্থা গ্রহণ')}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl space-y-1">
              <div>
                {bi('Reported User:', 'অভিযুক্ত:')} <strong>{activeReport.senderName}</strong>
              </div>
              <div className="text-rose-600">
                {bi('Reason:', 'কারণ:')} {activeReport.reason}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-2">
                {bi('What action would you like to take?', 'কী পদক্ষেপ নিতে চান?')}
              </label>
              <div className="space-y-2">
                {[
                  {
                    id: 'DELETE_MESSAGE',
                    label: bi(
                      'Delete Offensive Message',
                      'বার্তা মুছে ফেলুন (Delete Offensive Message)',
                    ),
                  },
                  {
                    id: 'WARN_USER',
                    label: bi(
                      'Issue Official Warning to User',
                      'ব্যবহারকারীকে আনুষ্ঠানিক সতর্কবার্তা পাঠান (Issue Warning)',
                    ),
                  },
                  {
                    id: 'BLOCK_USER',
                    label: bi(
                      'Block User from Messaging',
                      'ব্যবহারকারীকে মেসেজিং সুবিধা থেকে ব্লক করুন (Block Sender)',
                    ),
                  },
                  {
                    id: 'DISMISS',
                    label: bi(
                      'False Report: Dismiss Without Action',
                      'মিথ্যা রিপোর্ট: কোনো ব্যবস্থা ছাড়াই খারিজ করুন (Dismiss Report)',
                    ),
                  },
                ].map((act) => (
                  <label
                    key={act.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="radio"
                      name="modAction"
                      checked={resolutionAction === act.id}
                      onChange={() => setResolutionAction(act.id as ResolutionActionType)}
                      className="text-brand-primary"
                    />
                    <span className="font-semibold text-slate-800">{act.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {bi('Moderator Decision Remarks', 'মডারেটরের সিদ্ধান্তের বিবরণ / মন্তব্য')}
              </label>
              <textarea
                value={moderatorRemarks}
                onChange={(e) => setModeratorRemarks(e.target.value)}
                placeholder={bi(
                  'Reason for administrative decision and instructions...',
                  'প্রশাসনিক সিদ্ধান্তের কারণ ও নির্দেশনাবলি...',
                )}
                rows={3}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:ring-1 focus:ring-brand-primary"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setActiveReportId(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="button" onClick={handleApplyResolution}>
                {bi('Finalize Action', 'পদক্ষেপ চূড়ান্ত করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
