'use client';

import React from 'react';
import { LockIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  formatDhakaDate,
  getSeverityBadgeClass,
  type BiHelper,
  type DisciplineIncidentSummary,
  type DisciplinePaginationMeta,
} from './types';

interface Props {
  incidents: DisciplineIncidentSummary[];
  meta: DisciplinePaginationMeta;
  loading: boolean;
  detailLoading: boolean;
  severityFilter: string;
  searchQuery: string;
  onSeverityChange: (severity: string) => void;
  onSearchChange: (q: string) => void;
  onPageChange: (page: number) => void;
  onOpenDetail: (id: string) => Promise<void>;
  bi: BiHelper;
}

export function DisciplineRegisterTab({
  incidents,
  meta,
  loading,
  detailLoading,
  severityFilter,
  searchQuery,
  onSeverityChange,
  onSearchChange,
  onPageChange,
  onOpenDetail,
  bi,
}: Props) {
  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Recorded Incidents Register', 'নথিভুক্ত ঘটনা রেজিস্টার')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Descriptions and internal staff notes are encrypted at rest; opening a record writes an immutable welfare access log.',
              'বিবরণ ও অভ্যন্তরীণ নোট এনক্রিপ্ট করা থাকে; প্রতিটি বিস্তারিত দর্শন ওয়েলফেয়ার অ্যাক্সেস লগে সংরক্ষিত হয়।',
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="w-full sm:w-56">
            <label
              htmlFor="discipline-search"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Search Ref, Title or Student', 'রেফারেন্স, বিষয় বা শিক্ষার্থী')}
            </label>
            <input
              id="discipline-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={bi('DISC-2026... or student name', 'DISC-2026... বা নাম')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="w-full sm:w-48">
            <label
              htmlFor="discipline-severity-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Filter by Severity', 'তীব্রতা অনুযায়ী ফিল্টার')}
            </label>
            <select
              id="discipline-severity-filter"
              value={severityFilter}
              onChange={(e) => onSeverityChange(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="ALL">{bi('All Severities', 'সকল তীব্রতা (All)')}</option>
              <option value="CRITICAL">{bi('Critical', 'জরুরি (CRITICAL)')}</option>
              <option value="HIGH">{bi('High', 'উচ্চ (HIGH)')}</option>
              <option value="MEDIUM">{bi('Medium', 'মাঝারি (MEDIUM)')}</option>
              <option value="LOW">{bi('Low', 'সাধারণ (LOW)')}</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">
          {bi('Loading discipline records...', 'শৃঙ্খলাভঙ্গ রেকর্ড লোড হচ্ছে...')}
        </div>
      ) : incidents.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 text-sm text-slate-500">
          {bi(
            'No matching discipline incidents found for your authorized scope.',
            'আপনার অনুমোদিত তালিকায় কোনো শৃঙ্খলাভঙ্গ ঘটনা পাওয়া যায়নি।',
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-3">{bi('Reference No.', 'রেফারেন্স নং')}</th>
                <th className="py-3 px-3">{bi('Date', 'তারিখ')}</th>
                <th className="py-3 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                <th className="py-3 px-3">{bi('Incident Title', 'ঘটনার শিরোনাম')}</th>
                <th className="py-3 px-3">{bi('Severity', 'তীব্রতা')}</th>
                <th className="py-3 px-3">{bi('Reported By', 'রিপোর্টকারী')}</th>
                <th className="py-3 px-3">{bi('Guardian Notice', 'অভিভাবক নোটিশ')}</th>
                <th className="py-3 px-3 text-right">{bi('Details', 'বিস্তারিত')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-[#2E7D32]">
                    {inc.incidentNumber}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600">
                    {formatDhakaDate(inc.incidentDate)}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {inc.studentName || '—'}
                  </td>
                  <td className="py-3 px-3 max-w-[240px] truncate text-slate-700" title={inc.title}>
                    {inc.title}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-none border text-[11px] font-bold ${getSeverityBadgeClass(inc.severity)}`}
                    >
                      {inc.severity}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{inc.reportedByName || '—'}</td>
                  <td className="py-3 px-3">
                    {inc.notifyGuardian ? (
                      <span className="text-[#2E7D32] font-semibold">
                        {bi('Notified', 'অবহিত')}
                      </span>
                    ) : (
                      <span className="text-slate-500">{bi('Internal Only', 'অভ্যন্তরীণ')}</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      disabled={detailLoading}
                      onClick={() => void onOpenDetail(inc.id)}
                      className={`${OUTLINE_BTN_CLASS} py-1 px-2.5 text-[11px]`}
                    >
                      <LockIcon className="w-3 h-3 text-[#2E7D32]" />
                      {bi('Inspect', 'বিস্তারিত')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs text-slate-600">
          <span>
            {bi(
              `Page ${meta.page} of ${meta.totalPages} (${meta.totalItems} records)`,
              `পৃষ্ঠা ${meta.page} / ${meta.totalPages} (মোট ${meta.totalItems} টি)`,
            )}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.page <= 1 || loading}
              onClick={() => onPageChange(meta.page - 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Previous', 'পূর্ববর্তী')}
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => onPageChange(meta.page + 1)}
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
