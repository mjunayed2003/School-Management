'use client';

import React from 'react';
import { CheckCircleIcon, FileTextIcon, LockIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type CounselingSessionSummary } from './types';

interface Props {
  sessions: CounselingSessionSummary[];
  totalSessions: number;
  studentsCount: number;
  isCounselor: boolean;
  breakGlassActive: boolean;
  bi: BiHelper;
}

export function CounselingSummaryCards({
  sessions,
  totalSessions,
  studentsCount,
  isCounselor,
  breakGlassActive,
  bi,
}: Props) {
  const sharedGuardianCount = sessions.filter((s) => s.isSharedWithGuardian).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Authorized Sessions', 'অনুমোদিত সেশন')}
          </p>
          <p
            data-testid="counseling-total-count"
            className="mt-1 text-2xl font-bold text-[#2E7D32]"
          >
            {isCounselor || breakGlassActive ? totalSessions : '🔒'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isCounselor
              ? bi('Counselor custody', 'কাউন্সেলর তত্ত্বাবধানে')
              : breakGlassActive
                ? bi('Break-glass active window', 'ব্রেক-গ্লাস জরুরি সময়')
                : bi('Strict vault confidentiality', 'ভল্ট সুরক্ষিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Vault Status', 'ভল্ট অবস্থা')}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {isCounselor
              ? bi('Counselor Mode', 'কাউন্সেলর মোড')
              : breakGlassActive
                ? bi('Break-Glass Active', 'ব্রেক-গ্লাস সক্রিয়')
                : bi('Protected Lock', '🔒 সুরক্ষিত লক')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Zero cache on session notes', 'নোটস কখনো ক্যাশ হয় না')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <LockIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Shared Safe Summaries', 'অভিভাবকের জন্য সারসংক্ষেপ')}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {isCounselor || breakGlassActive ? sharedGuardianCount : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Private notes never shared', 'মূল সেশন নোট সম্পূর্ণ গোপন')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Roster Available', 'শিক্ষার্থী সংখ্যা')}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{studentsCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('AES-256-GCM field encryption', 'AES-256-GCM এনক্রিপ্টেড')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
