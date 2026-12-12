'use client';

import React from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  InfoIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDateTime,
  type BiHelper,
  type ModerationQueuePagination,
  type ModerationReportRecord,
  type ModerationReportStatus,
} from './types';

interface Props {
  reports: ModerationReportRecord[];
  loading: boolean;
  statusFilter: ModerationReportStatus | 'ALL';
  onStatusFilterChange: (status: ModerationReportStatus | 'ALL') => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  pagination: ModerationQueuePagination;
  onPageChange: (page: number) => void;
  onOpenReview: (report: ModerationReportRecord) => void;
  onDismissReport: (reportId: string) => void;
  submitting: boolean;
  bi: BiHelper;
}

const STATUS_FILTERS: Array<{ value: ModerationReportStatus | 'ALL'; en: string; bn: string }> = [
  { value: 'PENDING', en: 'Pending', bn: 'অপেক্ষমাণ' },
  { value: 'ACTION_TAKEN', en: 'Action Taken', bn: 'ব্যবস্থা গৃহীত' },
  { value: 'DISMISSED', en: 'Dismissed', bn: 'খারিজকৃত' },
  { value: 'REVIEWED', en: 'Reviewed', bn: 'পর্যালোচিত' },
  { value: 'ALL', en: 'All Reports', bn: 'সকল রিপোর্ট' },
];

export function ModerationQueueTab({
  reports,
  loading,
  statusFilter,
  onStatusFilterChange,
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  pagination,
  onPageChange,
  onOpenReview,
  onDismissReport,
  submitting,
  bi,
}: Props) {
  const statusBadgeClass = (status: ModerationReportStatus) => {
    switch (status) {
      case 'PENDING':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'ACTION_TAKEN':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'DISMISSED':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      default:
        return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/20';
    }
  };

  return (
    <div className="space-y-4">
      {/* Privacy & Audit Notice */}
      <div className="bg-[#EDF7EE] border border-[#2E7D32]/25 p-3.5 flex items-start gap-3">
        <InfoIcon className="w-4 h-4 text-[#2E7D32] mt-0.5 shrink-0" />
        <p className="text-xs text-slate-700 leading-relaxed">
          {bi(
            'Messages are encrypted at rest. Only formally reported or automated-filter flagged messages appear in this queue, and every review action is recorded in the append-only audit log.',
            'বার্তাগুলো ডেটাবেসে এনক্রিপ্ট করা অবস্থায় থাকে। শুধুমাত্র রিপোর্ট করা বা অটো-ফিল্টারে ধরা পড়া বার্তাগুলো এখানে প্রদর্শিত হয় এবং প্রতিটি পদক্ষেপ স্থায়ী অডিট লগে সংরক্ষিত হয়।',
          )}
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div
        className={`${CARD_CLASS} p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3`}
      >
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={bi('Status Filter', 'অবস্থা ফিল্টার')}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => onStatusFilterChange(f.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {bi(f.en, f.bn)}
              </button>
            );
          })}
        </div>

        <form onSubmit={onSearchSubmit} className="flex gap-2 w-full lg:w-auto lg:min-w-[320px]">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder={bi('Search reason, sender, or content...', 'কারণ, প্রেরক বা বার্তা খুঁজুন...')}
            className={INPUT_CLASS}
          />
          <button type="submit" className={PRIMARY_BTN_CLASS}>
            {bi('Search', 'খুঁজুন')}
          </button>
        </form>
      </div>

      {/* Queue Items */}
      {loading ? (
        <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500`}>
          {bi('Loading moderation queue...', 'মডারেশন কিউ লোড হচ্ছে...')}
        </div>
      ) : reports.length === 0 ? (
        <div className={`${CARD_CLASS} p-10 text-center space-y-2`}>
          <div className="w-10 h-10 mx-auto bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {bi('No moderation reports found', 'কোনো মডারেশন রিপোর্ট পাওয়া যায়নি')}
          </p>
          <p className="text-xs text-slate-500">
            {bi(
              'Reported or flagged communications matching this filter will appear here.',
              'এই ফিল্টারের সাথে মেলে এমন কোনো রিপোর্টকৃত বার্তা নেই।',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const messageText =
              report.message?.content ??
              report.messagePreview ??
              bi('Encrypted content', 'এনক্রিপ্ট করা বার্তা');
            const senderName =
              report.message?.sender?.fullName ||
              report.message?.senderUserId ||
              bi('Unknown', 'অজানা');
            const senderRole = report.message?.sender?.role;
            const reporterName =
              report.reporter?.fullName ||
              report.reporterName ||
              report.reportedByUserId ||
              bi('System / Reporter', 'সিস্টেম / রিপোর্টার');
            const reporterRole = report.reporter?.role;

            return (
              <div
                key={report.id}
                data-testid={`moderation-report-${report.id}`}
                className={`${CARD_CLASS} overflow-hidden`}
              >
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 text-[11px] font-bold border border-rose-200 bg-rose-50 text-rose-800 rounded-none inline-flex items-center gap-1">
                      <AlertTriangleIcon className="w-3 h-3" />
                      {report.reason}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${statusBadgeClass(report.status)}`}
                    >
                      {report.status}
                    </span>
                    {report.actionTaken && report.actionTaken !== 'NONE' && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 rounded-none">
                        {report.actionTaken}
                      </span>
                    )}
                    {report.message?.abuseFlags && report.message.abuseFlags.length > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-medium border border-amber-200 bg-amber-50 text-amber-800 rounded-none">
                        {bi('Matched:', 'শনাক্তকৃত:')} {report.message.abuseFlags.join(', ')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatDhakaDateTime(report.createdAt)}
                  </span>
                </div>

                <div className="p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="p-3 bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap break-words">
                      &ldquo;{messageText}&rdquo;
                    </div>

                    {report.details && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">
                          {bi('Report Details:', 'রিপোর্টের বিবরণ:')}
                        </span>{' '}
                        {report.details}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span>
                        <strong className="text-slate-700">{bi('Sender:', 'প্রেরক:')}</strong>{' '}
                        {senderName}
                        {senderRole ? ` (${senderRole})` : ''}
                      </span>
                      <span>
                        <strong className="text-slate-700">
                          {bi('Reported By:', 'রিপোর্টকারী:')}
                        </strong>{' '}
                        {reporterName}
                        {reporterRole ? ` (${reporterRole})` : ''}
                      </span>
                      {report.reviewedAt && (
                        <span>
                          <strong className="text-slate-700">
                            {bi('Reviewed At:', 'পর্যালোচনার সময়:')}
                          </strong>{' '}
                          {formatDhakaDateTime(report.reviewedAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {report.status === 'PENDING' && (
                    <Can permission="messaging.moderate">
                      <div className="flex flex-row lg:flex-col gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onOpenReview(report)}
                          className={PRIMARY_BTN_CLASS}
                        >
                          <ShieldCheckIcon className="w-3.5 h-3.5" />
                          {bi('Take Action', 'ব্যবস্থা নিন')}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onDismissReport(report.id)}
                          className={OUTLINE_BTN_CLASS}
                        >
                          {bi('Dismiss', 'খারিজ করুন')}
                        </button>
                      </div>
                    </Can>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {pagination.totalPages > 1 && (
        <div
          className={`${CARD_CLASS} px-4 py-3 flex items-center justify-between text-xs text-slate-600`}
        >
          <span>
            {bi('Page', 'পৃষ্ঠা')} {pagination.page} / {pagination.totalPages} ({pagination.total}{' '}
            {bi('total', 'টি মোট')})
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => onPageChange(pagination.page - 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Previous', 'পূর্ববর্তী')}
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => onPageChange(pagination.page + 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Next', 'পরবর্তী')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
