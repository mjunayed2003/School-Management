'use client';

import React from 'react';
import Link from 'next/link';
import { Can } from '@/components/auth/can';
import { CheckIcon, PhoneIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { formatBdtPoisha, type SmsWalletData, type TenantSubscriptionData } from './types';

interface BillingSummaryCardsProps {
  subscription: TenantSubscriptionData | null;
  wallet: SmsWalletData | null;
  activeStudentCount: number | null;
  locale: 'en' | 'bn';
  dateLocale: string;
  bi: (en: string, bn: string) => string;
}

export function BillingSummaryCards({
  subscription,
  wallet,
  activeStudentCount,
  locale,
  dateLocale,
  bi,
}: BillingSummaryCardsProps) {
  const planDisplayName = subscription?.planVersion?.plan
    ? locale === 'bn' && subscription.planVersion.plan.nameBn
      ? subscription.planVersion.plan.nameBn
      : subscription.planVersion.plan.name
    : bi('No Active Plan Assigned', 'কোনো সক্রিয় প্ল্যান নির্ধারিত নেই');

  const billingCycleLabel = subscription
    ? subscription.billingCycle === 'ANNUAL'
      ? bi('Annual', 'বার্ষিক (Annual)')
      : bi('Monthly', 'মাসিক (Monthly)')
    : '—';

  const periodDateValue =
    subscription?.status === 'TRIAL' && subscription.trialEndsAt
      ? subscription.trialEndsAt
      : subscription?.currentPeriodEnd;

  const periodDateLabel = periodDateValue
    ? new Date(periodDateValue).toLocaleDateString(dateLocale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—';

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="p-5 bg-white rounded-none border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            {bi('Current Subscription', 'বর্তমান সাবস্ক্রিপশন')}
          </span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">
          {planDisplayName}{' '}
          {subscription?.planVersion?.version != null && (
            <span className="text-xs font-normal text-slate-500 font-mono">
              v{subscription.planVersion.version}
            </span>
          )}
        </h3>
        <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
          <div className="flex justify-between">
            <span className="text-slate-400">{bi('Billing Cycle:', 'বিলিং চক্র:')}</span>
            <span className="font-semibold text-slate-800">{billingCycleLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">
              {subscription?.status === 'TRIAL' && subscription.trialEndsAt
                ? bi('Trial Ends:', 'ট্রায়াল শেষ:')
                : bi('Next Renewal:', 'পরবর্তী নবায়ন:')}
            </span>
            <span className="font-semibold text-slate-800 font-mono">{periodDateLabel}</span>
          </div>
          {subscription?.scheduledPlanVersion?.plan && (
            <div className="flex justify-between text-amber-700">
              <span>{bi('Scheduled Next:', 'পরবর্তী নির্ধারিত:')}</span>
              <span className="font-semibold">
                {locale === 'bn' && subscription.scheduledPlanVersion.plan.nameBn
                  ? subscription.scheduledPlanVersion.plan.nameBn
                  : subscription.scheduledPlanVersion.plan.name}
              </span>
            </div>
          )}
          {subscription?.planVersion && (
            <div className="flex justify-between">
              <span className="text-slate-400">{bi('Minimum Monthly:', 'সর্বনিম্ন মাসিক:')}</span>
              <span className="font-semibold text-slate-800 font-mono">
                BDT {formatBdtPoisha(subscription.planVersion.minimumMonthlyFeePoisha, dateLocale)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="p-5 bg-white rounded-none border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            {bi('Active Metered Students', 'সক্রিয় মিটারড শিক্ষার্থী')}
          </span>
          <CheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <div className="flex items-baseline space-x-1.5">
          <span className="text-2xl font-bold text-[#2E7D32] font-mono">
            {activeStudentCount !== null ? activeStudentCount.toLocaleString(dateLocale) : '—'}
          </span>
          <span className="text-xs text-slate-400">
            {bi('enrolled students', 'নিবন্ধিত শিক্ষার্থী')}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
          {subscription?.planVersion ? (
            <span>
              {bi('Rate:', 'হার:')}{' '}
              <strong className="font-mono text-slate-700">
                BDT {formatBdtPoisha(subscription.planVersion.perStudentMonthlyPoisha, dateLocale)}
              </strong>{' '}
              {bi('/ student / month', '/ শিক্ষার্থী / মাস')}
            </span>
          ) : (
            bi(
              'Student count fetched live from institution directory',
              'প্রতিষ্ঠানের তালিকা থেকে সরাসরি শিক্ষার্থী সংখ্যা গণনা করা হয়েছে',
            )
          )}
        </div>
      </div>

      <div className="p-5 bg-white rounded-none border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            {bi('SMS Wallet Balance', 'এসএমএস ওয়ালেট ব্যালেন্স')}
          </span>
          <PhoneIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-2xl font-bold text-[#2E7D32] font-mono">
          {wallet ? `BDT ${formatBdtPoisha(wallet.balancePoisha, dateLocale)}` : '—'}
        </p>
        <div className="pt-1">
          <Can anyPermissions={['billing.pay', 'invoice.read']}>
            <Link
              href="/dashboard/notifications"
              className="inline-flex items-center justify-center w-full text-xs h-8 rounded-none border border-slate-300 text-slate-700 hover:bg-[#EDF7EE] hover:border-[#2E7D32]/30 hover:text-[#2E7D32] font-medium transition-colors"
            >
              {bi('Manage SMS Wallet & Top-up', 'এসএমএস ওয়ালেট পরিচালনা')}
            </Link>
          </Can>
        </div>
      </div>
    </div>
  );
}
