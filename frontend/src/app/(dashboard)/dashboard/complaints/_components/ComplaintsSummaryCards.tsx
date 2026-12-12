'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type ComplaintsSummary } from './types';

interface Props {
  summary: ComplaintsSummary;
  bi: BiHelper;
}

export function ComplaintsSummaryCards({ summary, bi }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Open Tickets', 'খোলা অভিযোগ')}
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700" data-testid="complaints-open-count">
            {summary.open}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Awaiting triage', 'প্রাথমিক যাচাইয়ের অপেক্ষায়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('In Progress', 'তদন্তাধীন')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-slate-900"
            data-testid="complaints-progress-count"
          >
            {summary.inProgress}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Active investigation', 'কার্যক্রম চলমান')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Overdue SLA', 'সময়সীমা অতিক্রান্ত')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-rose-700"
            data-testid="complaints-overdue-count"
          >
            {summary.overdue}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Past target deadline', 'নির্ধারিত এসএলএ পেরিয়ে গেছে')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Resolved & Closed', 'নিষ্পত্তি ও বন্ধ')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-[#2E7D32]"
            data-testid="complaints-resolved-count"
          >
            {summary.resolved + summary.closed}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Out of', 'মোট')} {summary.total} {bi('total', 'টির মধ্যে')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
