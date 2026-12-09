'use client';

import React from 'react';
import Link from 'next/link';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { DashboardNotice } from './types';

interface DashboardNoticesCardProps {
  notices: DashboardNotice[];
}

export function DashboardNoticesCard({ notices }: DashboardNoticesCardProps) {
  const { locale, bi } = useDashboardI18n();

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-slate-900">
          {bi('Notices & Alerts', 'নোটিশ ও আপডেট')}
        </h2>
        <Link
          href="/dashboard/notices"
          className="text-xs font-semibold text-[#2E7D32] hover:underline"
        >
          {bi('All', 'সব')}
        </Link>
      </div>
      {notices.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8">
          <p className="text-xs text-slate-400">
            {bi('No notices published yet.', 'এখনও কোনো নোটিশ প্রকাশিত হয়নি।')}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notices.map((n) => (
            <Link
              key={n.id}
              href="/dashboard/notices"
              className="block p-3.5 rounded-xl border border-slate-200/70 bg-slate-50/50 hover:bg-[#EDF7EE]/60 hover:border-emerald-200 transition-all"
            >
              <p className="text-xs font-semibold text-slate-900 line-clamp-2">{n.title}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                {n.publishedAt || n.createdAt
                  ? new Date(n.publishedAt || n.createdAt!).toLocaleDateString(
                      locale === 'bn' ? 'bn-BD' : 'en-US',
                      { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' },
                    )
                  : ''}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
