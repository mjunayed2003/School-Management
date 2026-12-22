'use client';

import React from 'react';
import { formatPoishaToBdt, type SubscriptionRow } from './types';

interface SubscriptionsMetricsProps {
  subscriptions: SubscriptionRow[];
}

export function SubscriptionsMetrics({ subscriptions }: SubscriptionsMetricsProps) {
  let activeCount = 0;
  let trialCount = 0;
  let pastDueCount = 0;
  let suspendedCount = 0;
  let estimatedMrrPoisha = 0;

  for (const sub of subscriptions) {
    if (sub.status === 'ACTIVE') {
      activeCount += 1;
      estimatedMrrPoisha += sub.monthlyAmountPoisha;
    } else if (sub.status === 'TRIAL') {
      trialCount += 1;
    } else if (sub.status === 'PAST_DUE') {
      pastDueCount += 1;
    } else if (sub.status === 'SUSPENDED') {
      suspendedCount += 1;
    }
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col justify-between">
        <div className="space-y-1">
          <div className="w-12 h-1 bg-blue-600 rounded-full mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">সক্রিয় সাবস্ক্রিপশন</span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
              Active
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
            {activeCount.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-400 font-medium">
            আনুমানিক MRR: ৳ {formatPoishaToBdt(estimatedMrrPoisha)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col justify-between">
        <div className="space-y-1">
          <div className="w-12 h-1 bg-sky-500 rounded-full mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">ট্রায়াল চলমান</span>
            <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200/70 px-2 py-0.5 rounded-full">
              Trial
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
            {trialCount.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-400 font-medium">১৪ দিনের মূল্যায়ন পর্ব</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col justify-between">
        <div className="space-y-1">
          <div className="w-12 h-1 bg-amber-500 rounded-full mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">বিল বিলম্বিত</span>
            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-full">
              Past Due
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
            {pastDueCount.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-400 font-medium">ডানিং নোটিশ প্রক্রিয়াধীন</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col justify-between">
        <div className="space-y-1">
          <div className="w-12 h-1 bg-rose-500 rounded-full mb-3" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">স্থগিত (Suspended)</span>
            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200/70 px-2 py-0.5 rounded-full">
              Blocked
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
            {suspendedCount.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-400 font-medium">লগইন ও ব্যবহার ব্লকড</p>
        </div>
      </div>
    </div>
  );
}
