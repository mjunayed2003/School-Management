'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { formatBdt, type StockTakingReport } from './types';

interface LibrarySummaryCardsProps {
  loading: boolean;
  totalBooks: number;
  totalCategories: number;
  totalMembers: number;
  activeIssuedCount: number;
  stockReport: StockTakingReport | null;
  bi: (en: string, bn: string) => string;
}

export function LibrarySummaryCards({
  loading,
  totalBooks,
  totalCategories,
  totalMembers,
  activeIssuedCount,
  stockReport,
  bi,
}: LibrarySummaryCardsProps) {
  const titlesCount = stockReport?.totalBooks ?? totalBooks;
  const totalCopies = stockReport?.totalCopies ?? 0;
  const availableCopies = stockReport?.availableCopies ?? 0;
  const issuedCount = stockReport?.issuedCopies ?? activeIssuedCount;
  const overdueCount = stockReport?.overdueIssuesCount ?? 0;
  const pendingFines = stockReport?.totalPendingFinesMinorUnits ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Book Titles & Categories', 'মোট বই ও বিভাগ')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : titlesCount}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(`${totalCategories} categories registered`, `${totalCategories}টি বিভাগ নিবন্ধিত`)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Physical Copies Stock', 'মোট ও উপলব্ধ কপি')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : stockReport ? `${availableCopies} / ${totalCopies}` : availableCopies}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(
            stockReport
              ? `${stockReport.damagedCopies} damaged • ${stockReport.lostCopies} lost`
              : `${totalMembers} registered members`,
            stockReport
              ? `${stockReport.damagedCopies} নষ্ট • ${stockReport.lostCopies} হারানো`
              : `${totalMembers} নিবন্ধিত সদস্য`,
          )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Active Circulation', 'ইস্যু ও সদস্য')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : issuedCount}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(`${totalMembers} library members`, `${totalMembers} জন লাইব্রেরি সদস্য`)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Overdue & Pending Fines', 'মেয়াদোত্তীর্ণ ও জরিমানা')}</span>
          <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : formatBdt(pendingFines)}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(`${overdueCount} overdue loans`, `${overdueCount}টি মেয়াদোত্তীর্ণ ইস্যু`)}
        </p>
      </div>
    </div>
  );
}
