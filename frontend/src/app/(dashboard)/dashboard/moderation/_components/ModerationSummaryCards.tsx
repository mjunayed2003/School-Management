'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type ModerationQueueSummary } from './types';

interface Props {
  summary: ModerationQueueSummary;
  profanityFilterEnabled?: boolean | undefined;
  bi: BiHelper;
}

export function ModerationSummaryCards({ summary, profanityFilterEnabled, bi }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Pending Reports', 'অপেক্ষমাণ রিপোর্ট')}
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700" data-testid="summary-pending-count">
            {summary.pending}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Awaiting moderator review', 'পর্যালোচনার অপেক্ষায়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Action Taken', 'ব্যবস্থা গৃহীত')}
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700" data-testid="summary-action-count">
            {summary.actionTaken}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Deleted, warned, or blocked', 'মুছে ফেলা বা ব্লক করা')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Cleared / Dismissed', 'খারিজ / অনুমোদিত')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-[#2E7D32]"
            data-testid="summary-dismissed-count"
          >
            {summary.dismissed + summary.reviewed}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Marked safe after check', 'যাচাই শেষে নিরাপদ')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Abuse Engine & Total', 'অটো ফিল্টার ও মোট')}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="summary-total-count">
            {summary.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {profanityFilterEnabled === false
              ? bi('Filter paused', 'ফিল্টার বন্ধ')
              : bi('Bilingual filter active', 'দ্বিভাষিক ফিল্টার সক্রিয়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
