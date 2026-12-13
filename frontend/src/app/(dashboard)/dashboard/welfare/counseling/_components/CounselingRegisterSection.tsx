'use client';

import React from 'react';
import { LockIcon, ShieldCheckIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  type BiHelper,
  type CounselingPaginationMeta,
  type CounselingSessionSummary,
} from './types';

interface Props {
  sessions: CounselingSessionSummary[];
  meta: CounselingPaginationMeta;
  loading: boolean;
  detailLoadingId: string | null;
  isCounselor: boolean;
  canBreakGlass: boolean;
  breakGlassActive: boolean;
  breakGlassStudentId: string | null;
  searchQuery: string;
  sessionTypeFilter: string;
  onSearchChange: (q: string) => void;
  onSessionTypeFilterChange: (t: string) => void;
  onPageChange: (page: number) => void;
  onOpenNotes: (sessionId: string) => Promise<void>;
  bi: BiHelper;
}

export function CounselingRegisterSection({
  sessions,
  meta,
  loading,
  detailLoadingId,
  isCounselor,
  canBreakGlass,
  breakGlassActive,
  breakGlassStudentId,
  searchQuery,
  sessionTypeFilter,
  onSearchChange,
  onSessionTypeFilterChange,
  onPageChange,
  onOpenNotes,
  bi,
}: Props) {
  const canReadNotes = (session: CounselingSessionSummary) => {
    if (isCounselor) return true;
    return breakGlassActive && breakGlassStudentId === session.studentId;
  };

  return (
    <div className="space-y-4">
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Counseling Session Register', 'কাউন্সেলিং সেশন রেজিস্টার')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isCounselor
                ? bi(
                    'Counselor Dashboard: All notes and action plans remain strictly under your custody.',
                    'কাউন্সেলর ড্যাশবোর্ড: সকল নোটস ও কার্যপরিকল্পনা আপনার দায়িত্বে সংরক্ষিত।',
                  )
                : bi(
                    'Privacy Protection Mode: Counseling notes are locked by default from teachers and executive leadership.',
                    'গোপনীয়তা সুরক্ষা মোড: সাধারণ শিক্ষক ও অধ্যক্ষের নিকট থেকে সেশন নোটস পূর্বনির্ধারিতভাবে সুরক্ষিত ও লক করা থাকে।',
                  )}
            </p>
          </div>

          {!isCounselor && !breakGlassActive ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none border border-slate-300 bg-slate-100 text-xs font-semibold text-slate-700">
              <LockIcon className="w-3.5 h-3.5" />
              {bi('🔒 Protected', '🔒 সুরক্ষিত')}
            </span>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="w-full sm:w-52">
                <label
                  htmlFor="counseling-search"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  {bi('Search Session or Student', 'সেশন বা শিক্ষার্থী')}
                </label>
                <input
                  id="counseling-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={bi('Session # or student...', 'সেশন নং বা নাম...')}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="w-full sm:w-44">
                <label
                  htmlFor="counseling-type-filter"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  {bi('Session Type', 'সেশনের ধরন')}
                </label>
                <select
                  id="counseling-type-filter"
                  value={sessionTypeFilter}
                  onChange={(e) => onSessionTypeFilterChange(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="ALL">{bi('All Types', 'সকল ধরন')}</option>
                  <option value="INDIVIDUAL">{bi('Individual', 'ব্যক্তিগত (INDIVIDUAL)')}</option>
                  <option value="ACADEMIC">{bi('Academic', 'একাডেমিক (ACADEMIC)')}</option>
                  <option value="BEHAVIORAL">{bi('Behavioral', 'আচরণগত (BEHAVIORAL)')}</option>
                  <option value="TRAUMA">{bi('Trauma Support', 'ট্রমা সহায়তা (TRAUMA)')}</option>
                  <option value="CRISIS">{bi('Crisis Intervention', 'সংকটকালীন (CRISIS)')}</option>
                  <option value="FAMILY">{bi('Family', 'পারিবারিক (FAMILY)')}</option>
                  <option value="CAREER">{bi('Career', 'ক্যারিয়ার (CAREER)')}</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            {bi('Loading counseling sessions...', 'কাউন্সেলিং সেশন লোড হচ্ছে...')}
          </div>
        ) : !isCounselor && !breakGlassActive ? (
          <div className="py-12 px-4 text-center border border-dashed border-slate-200 space-y-2">
            <LockIcon className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-800">
              {bi('🔒 Protected Counseling Vault', '🔒 সুরক্ষিত কাউন্সেলিং ভল্ট')}
            </p>
            <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
              {canBreakGlass
                ? bi(
                    'Session records are locked by default. Click "Request Emergency Break-Glass" with a written safety justification and time window to review a student’s counseling records.',
                    'সেশন রেকর্ডসমূহ পূর্বনির্ধারিতভাবে লক করা আছে। জরুরি নিরাপত্তা পরিস্থিতিতে লিখিত কারণ দিয়ে "জরুরি ব্রেক-গ্লাস অনুরোধ" ব্যবহার করুন।',
                  )
                : bi(
                    '🔒 Protected: Only assigned school counselors can view or open counseling session records.',
                    '🔒 সুরক্ষিত: শুধুমাত্র দায়িত্বপ্রাপ্ত কাউন্সেলররা কাউন্সেলিং সেশন দেখতে পারবেন।',
                  )}
            </p>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 text-sm text-slate-500">
            {bi('No counseling sessions recorded yet.', 'এখনো কোনো কাউন্সেলিং সেশন নথিভুক্ত হয়নি।')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-3">{bi('Session No.', 'সেশন নং')}</th>
                  <th className="py-3 px-3">{bi('Date', 'তারিখ')}</th>
                  <th className="py-3 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                  <th className="py-3 px-3">{bi('Session Type', 'ধরন')}</th>
                  <th className="py-3 px-3">{bi('Counselor', 'কাউন্সেলর')}</th>
                  <th className="py-3 px-3">{bi('Guardian Summary', 'অভিভাবক সারসংক্ষেপ')}</th>
                  <th className="py-3 px-3 text-right">{bi('Notes Access', 'নোটস অ্যাক্সেস')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {sessions.map((s) => {
                  const hasAccess = canReadNotes(s);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#2E7D32]">
                        {s.sessionNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">
                        {formatDhakaDate(s.sessionDate)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{s.studentName}</td>
                      <td className="py-3 px-3">
                        <span className="inline-flex px-2 py-0.5 rounded-none border border-purple-200 bg-purple-50 text-[11px] font-bold text-purple-800">
                          {s.sessionType}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{s.counselorName}</td>
                      <td className="py-3 px-3">
                        {s.isSharedWithGuardian ? (
                          <span className="text-[#2E7D32] font-semibold">
                            {bi('Published Summary', 'প্রকাশিত সারসংক্ষেপ')}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            {bi('Completely Private', 'সম্পূর্ণ অপ্রকাশিত')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {hasAccess ? (
                          <button
                            type="button"
                            disabled={detailLoadingId === s.id}
                            onClick={() => void onOpenNotes(s.id)}
                            className={`${PRIMARY_BTN_CLASS} py-1 px-3 text-[11px]`}
                          >
                            {detailLoadingId === s.id
                              ? bi('Decrypting...', 'ডিক্রিপ্ট হচ্ছে...')
                              : bi('Read Notes 🔓', 'নোট পড়ুন 🔓')}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">
                            {bi('🔒 Protected', '🔒 সুরক্ষিত')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(isCounselor || breakGlassActive) && meta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs text-slate-600">
            <span>
              {bi(
                `Page ${meta.page} of ${meta.totalPages} (${meta.totalItems} sessions)`,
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

      {!isCounselor && !breakGlassActive && (
        <div className={`${CARD_CLASS} p-5 flex items-start gap-3 bg-slate-50`}>
          <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              {bi(
                'Counseling Note Privacy Protection Guarantee',
                'কাউন্সেলিং নোটের গোপনীয়তা সুরক্ষা নিশ্চয়তা',
              )}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                "To safeguard students' mental health confidentiality, general staff and executive leadership cannot read counseling notes directly. Only emergency break-glass access with written justification and expiration reveals authorized records.",
                "শিক্ষার্থীদের মানসিক স্বাস্থ্য ও ব্যক্তিগত কাউন্সেলিং রেকর্ডের সর্বোচ্চ সুরক্ষা নিশ্চিত করতে অধ্যক্ষসহ সাধারণ স্টাফ সরাসরি নোট পড়তে পারেন না। জরুরি সুরক্ষায় শুধুমাত্র লিখিত কারণ ও সময়সীমাসহ 'ব্রেক-গ্লাস' প্রটোকল প্রযোজ্য।",
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
