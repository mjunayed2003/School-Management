'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import type { BlacklistItem, DailyVisitorReport, VisitorLogItem } from './types';

interface VisitorsSummaryCardsProps {
  loading: boolean;
  visitors: VisitorLogItem[];
  totalVisitors: number;
  blacklist: BlacklistItem[];
  dailyReport: DailyVisitorReport | null;
  bi: (en: string, bn: string) => string;
}

export function VisitorsSummaryCards({
  loading,
  visitors,
  totalVisitors,
  blacklist,
  dailyReport,
  bi,
}: VisitorsSummaryCardsProps) {
  const preRegisteredCount = visitors.filter((v) => v.status === 'PRE_REGISTERED').length;
  const checkedInCount =
    dailyReport?.currentlyOnCampusCount ?? visitors.filter((v) => v.status === 'CHECKED_IN').length;
  const checkedOutCount =
    dailyReport?.checkedOutCount ?? visitors.filter((v) => v.status === 'CHECKED_OUT').length;
  const overstayCount = dailyReport?.overstayVisitors.length ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Pre-Registered', 'পূর্ব-নিবন্ধিত')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${preRegisteredCount} (${totalVisitors})`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Awaiting gate check-in / total logs', 'প্রবেশের অপেক্ষায় / মোট রেকর্ড')}
        </p>
      </div>

      <div className="bg-white border border-[#2E7D32]/30 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{bi('Currently on Campus', 'বর্তমানে ভেতরে')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : checkedInCount} {bi('visitors', 'জন')}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Active gate badges issued', 'সক্রিয় গেট ব্যাজধারী')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Checked Out', 'প্রস্থান করেছে')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : checkedOutCount} {bi('visitors', 'জন')}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Completed visits recorded', 'সম্পন্ন হওয়া সাক্ষাৎ')}
        </p>
      </div>

      <div
        className={`border rounded-none p-4 ${
          blacklist.length > 0 || overstayCount > 0
            ? 'bg-rose-50 border-rose-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{bi('Blacklisted & Overstays', 'কালোতালিকা ও ওভারস্টে')}</span>
          <AlertTriangleIcon
            className={`w-4 h-4 ${
              blacklist.length > 0 || overstayCount > 0 ? 'text-rose-600' : 'text-[#2E7D32]'
            }`}
          />
        </div>
        <p
          className={`text-xl font-bold mt-1.5 ${
            blacklist.length > 0 || overstayCount > 0 ? 'text-rose-800' : 'text-[#2E7D32]'
          }`}
        >
          {loading ? '...' : `${blacklist.length} / ${overstayCount}`}
        </p>
        <p className="text-[11px] text-slate-600 mt-1">
          {bi('Blocked entries / >8h stays', 'ব্লক করা ব্যক্তি / ৮ ঘণ্টার বেশি অবস্থান')}
        </p>
      </div>
    </div>
  );
}
