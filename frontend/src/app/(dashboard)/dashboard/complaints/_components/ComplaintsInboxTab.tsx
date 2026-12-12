'use client';

import React from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, LockIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  CATEGORY_OPTIONS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDateTime,
  getComplaintNotes,
  isSlaOverdue,
  type BiHelper,
  type ComplaintPriority,
  type ComplaintStatus,
  type ComplaintsPagination,
  type StaffComplaintItem,
} from './types';

interface Props {
  complaints: StaffComplaintItem[];
  loading: boolean;
  filterStatus: string;
  onStatusChange: (value: string) => void;
  filterCategory: string;
  onCategoryChange: (value: string) => void;
  filterPriority: string;
  onPriorityChange: (value: string) => void;
  filterType: string;
  onTypeChange: (value: string) => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  pagination: ComplaintsPagination;
  onPageChange: (page: number) => void;
  onOpenInvestigate: (item: StaffComplaintItem) => void;
  bi: BiHelper;
}

const STATUS_TABS: Array<{ value: string; en: string; bn: string }> = [
  { value: 'ALL', en: 'All', bn: 'সকল' },
  { value: 'OPEN', en: 'Open', bn: 'খোলা' },
  { value: 'IN_PROGRESS', en: 'In Progress', bn: 'তদন্তাধীন' },
  { value: 'RESOLVED', en: 'Resolved', bn: 'নিষ্পত্তিকৃত' },
  { value: 'CLOSED', en: 'Closed', bn: 'বন্ধ' },
];

export function ComplaintsInboxTab({
  complaints,
  loading,
  filterStatus,
  onStatusChange,
  filterCategory,
  onCategoryChange,
  filterPriority,
  onPriorityChange,
  filterType,
  onTypeChange,
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  pagination,
  onPageChange,
  onOpenInvestigate,
  bi,
}: Props) {
  const priorityBadgeClass = (p: ComplaintPriority) => {
    switch (p) {
      case 'URGENT':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'HIGH':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'MEDIUM':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const statusBadgeClass = (s: ComplaintStatus) => {
    switch (s) {
      case 'OPEN':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'IN_PROGRESS':
        return 'bg-slate-100 text-slate-800 border-slate-300';
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Tabs & Filters */}
      <div className={`${CARD_CLASS} p-4 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label={bi('Status Filter', 'অবস্থা ফিল্টার')}
          >
            {STATUS_TABS.map((tab) => {
              const active = filterStatus === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onStatusChange(tab.value)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {bi(tab.en, tab.bn)}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-slate-500">
            {bi(
              `Showing ${complaints.length} of ${pagination.total}`,
              `মোট ${pagination.total} টির মধ্যে ${complaints.length} টি`,
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Category', 'ক্যাটাগরি')}
            </label>
            <select
              value={filterCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="ALL">{bi('All Categories', 'সকল ক্যাটাগরি')}</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Priority', 'অগ্রাধিকার')}
            </label>
            <select
              value={filterPriority}
              onChange={(e) => onPriorityChange(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="ALL">{bi('All Priorities', 'সকল অগ্রাধিকার')}</option>
              <option value="URGENT">URGENT</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Type', 'ধরন')}
            </label>
            <select
              value={filterType}
              onChange={(e) => onTypeChange(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="ALL">{bi('All Types', 'সকল ধরন')}</option>
              <option value="COMPLAINT">COMPLAINT</option>
              <option value="SUGGESTION">SUGGESTION</option>
              <option value="INQUIRY">INQUIRY</option>
            </select>
          </div>

          <form onSubmit={onSearchSubmit} className="flex gap-2">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder={bi('Search title or CMP code...', 'শিরোনাম বা কোড খুঁজুন...')}
              className={INPUT_CLASS}
            />
            <button type="submit" className={PRIMARY_BTN_CLASS}>
              {bi('Search', 'খুঁজুন')}
            </button>
          </form>
        </div>
      </div>

      {/* Complaints List */}
      {loading ? (
        <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500`}>
          {bi('Loading complaints inbox...', 'অভিযোগ ইনবক্স লোড হচ্ছে...')}
        </div>
      ) : complaints.length === 0 ? (
        <div className={`${CARD_CLASS} p-10 text-center space-y-2`}>
          <div className="w-10 h-10 mx-auto bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {bi('No complaints or suggestions found', 'কোনো অভিযোগ বা পরামর্শ পাওয়া যায়নি')}
          </p>
          <p className="text-xs text-slate-500">
            {bi(
              'Try adjusting the status, category, or search filters.',
              'ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((cmp) => {
            const overdue = isSlaOverdue(cmp);
            const notesCount = getComplaintNotes(cmp).length;
            const dueIso = cmp.dueDate || cmp.slaDueAt;
            const submitterLabel = cmp.isAnonymous
              ? bi('Anonymous (Protected)', 'বেনামী (পরিচয় গোপন)')
              : cmp.submitterName ||
                cmp.submitter?.fullName ||
                bi('Authenticated User', 'নিবন্ধিত ব্যবহারকারী');

            return (
              <div
                key={cmp.id}
                data-testid={`complaint-card-${cmp.id}`}
                className={`${CARD_CLASS} overflow-hidden`}
              >
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${priorityBadgeClass(cmp.priority)}`}
                    >
                      {cmp.priority}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${statusBadgeClass(cmp.status)}`}
                    >
                      {cmp.status}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 rounded-none">
                      {cmp.category}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-mono border border-slate-200 bg-white text-slate-600 rounded-none">
                      {cmp.trackingCode}
                    </span>
                    {overdue && (
                      <span className="px-2 py-0.5 text-[11px] font-bold border border-rose-300 bg-rose-50 text-rose-800 rounded-none inline-flex items-center gap-1">
                        <AlertTriangleIcon className="w-3 h-3" />
                        {bi('SLA Overdue', 'সময়সীমা অতিক্রান্ত')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatDhakaDateTime(cmp.createdAt)}
                  </span>
                </div>

                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <h3 className="text-base font-bold text-slate-900">{cmp.title}</h3>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap break-words">
                      {cmp.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        {cmp.isAnonymous && <LockIcon className="w-3 h-3 text-slate-500" />}
                        <strong className="text-slate-700">
                          {bi('Submitter:', 'জমাদানকারী:')}
                        </strong>{' '}
                        {submitterLabel}
                      </span>
                      {cmp.assignedRole && (
                        <span>
                          <strong className="text-slate-700">
                            {bi('Assigned:', 'দায়িত্বপ্রাপ্ত:')}
                          </strong>{' '}
                          {cmp.assignedUserName || cmp.assignedRole}
                        </span>
                      )}
                      {dueIso && (
                        <span
                          className={overdue ? 'text-rose-700 font-semibold' : 'text-slate-500'}
                        >
                          <strong className={overdue ? 'text-rose-800' : 'text-slate-700'}>
                            {bi('SLA Due:', 'এসএলএ সময়সীমা:')}
                          </strong>{' '}
                          {formatDhakaDateTime(dueIso)}
                        </span>
                      )}
                      {notesCount > 0 && (
                        <span className="text-amber-800 font-medium">
                          {notesCount} {bi('internal note(s)', 'টি অভ্যন্তরীণ নোট')}
                        </span>
                      )}
                    </div>
                  </div>

                  <Can permission="complaint.manage">
                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigate(cmp)}
                        className={OUTLINE_BTN_CLASS}
                      >
                        {bi('Investigate & Resolve', 'তদন্ত ও নিষ্পত্তি')}
                      </button>
                    </div>
                  </Can>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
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
