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
    <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
          <span>📢</span>
          <span>{bi('Recent Notices', 'সাম্প্রতিক নোটিশসমূহ')}</span>
        </h2>
        <Link
          href="/dashboard/notices"
          className="text-xs font-semibold text-amber-800 hover:underline"
        >
          {bi('Manage Notices', 'সকল নোটিশ দেখুন')} &rarr;
        </Link>
      </div>
      {notices.length === 0 ? (
        <p className="text-xs text-slate-500">
          {bi('No notices published yet.', 'এখনও কোনো নোটিশ প্রকাশিত হয়নি।')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {notices.map((n) => (
            <li key={n.id} className="py-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800 truncate pr-4">{n.title}</span>
              <span className="text-slate-400 shrink-0">
                {n.publishedAt || n.createdAt
                  ? new Date(n.publishedAt || n.createdAt!).toLocaleDateString(
                      locale === 'bn' ? 'bn-BD' : 'en-US',
                      { timeZone: 'Asia/Dhaka' },
                    )
                  : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
