'use client';

import React from 'react';
import { CheckCircleIcon, FileTextIcon, LockIcon, ShieldCheckIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  isPendingDraft,
  type AiDraftRecord,
  type AiUsageSummary,
  type BiHelper,
} from './types';

interface Props {
  drafts: AiDraftRecord[];
  usage: AiUsageSummary | null;
  canAdmin: boolean;
  bi: BiHelper;
}

export function AiSummaryCards({ drafts, usage, canAdmin, bi }: Props) {
  const pendingCount = drafts.filter((d) => isPendingDraft(d.status)).length;
  const approvedCount = drafts.filter((d) => d.status === 'APPROVED').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Pending Review', 'অনুমোদনের অপেক্ষায়')}
          </p>
          <p data-testid="ai-pending-count" className="mt-1 text-2xl font-bold text-[#2E7D32]">
            {pendingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Human review required first', 'শিক্ষক যাচাইয়ের পর যুক্ত হয়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Approved Drafts', 'অনুমোদিত খসড়া')}
          </p>
          <p data-testid="ai-approved-count" className="mt-1 text-2xl font-bold text-slate-900">
            {approvedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi(`${drafts.length} total drafts loaded`, `মোট ${drafts.length}টি খসড়া`)}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Outbound Protection', 'সুরক্ষা ব্যবস্থা')}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">PiiGuard Active</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Zero student PII leaves campus', 'ব্যক্তিগত তথ্য ব্লক করা হয়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <LockIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {canAdmin ? bi('Monthly Spend', 'মাসিক এআই খরচ') : bi('Draft Mode', 'খসড়া মোড')}
          </p>
          <p
            data-testid="ai-usage-summary"
            className="mt-1 text-lg font-bold text-slate-900 font-mono"
          >
            {canAdmin && usage
              ? `$${(usage.totalCostUsdCents / 100).toFixed(2)} / $${(usage.monthlyCostCapUsdCents / 100).toFixed(2)}`
              : 'Draft Only'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {canAdmin && usage
              ? bi(`${usage.totalTokens} tokens used`, `${usage.totalTokens} টোকেন ব্যবহৃত`)
              : bi('XML prompt injection defense', 'প্রম্পট ইনজেকশন সুরক্ষিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
