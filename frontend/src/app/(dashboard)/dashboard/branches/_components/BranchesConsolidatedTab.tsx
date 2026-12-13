'use client';

import React from 'react';
import { formatDigits } from '@/lib/i18n/formatters';
import { AlertTriangleIcon } from '@/components/ui/icons';
import { CARD_CLASS, type ConsolidatedMetrics } from './types';

interface BranchesConsolidatedTabProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  loading: boolean;
  error: string | null;
  data: ConsolidatedMetrics | null;
}

export function BranchesConsolidatedTab({
  locale,
  bi,
  loading,
  error,
  data,
}: BranchesConsolidatedTabProps) {
  return (
    <div className="space-y-6" data-testid="consolidated-dashboard-section">
      {error ? (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <div className={`${CARD_CLASS} p-8 text-center text-slate-500 text-sm`}>
          {bi(
            'Calculating consolidated dashboard and branch comparison metrics...',
            'সমন্বিত ড্যাশবোর্ড ও ব্রাঞ্চ তুলনামূলক মেট্রিক্স হিসাব করা হচ্ছে...',
          )}
        </div>
      ) : !data ? (
        <div className={`${CARD_CLASS} p-8 text-center text-slate-500 text-sm`}>
          {bi('No data available.', 'তথ্য উপলব্ধ নয়।')}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`${CARD_CLASS} border-l-4 border-l-[#2E7D32] p-4`}>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {bi('Total Campuses', 'মোট ক্যাম্পাস')}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {formatDigits(data.totalBranches, locale)}
              </div>
              <div className="text-xs text-[#2E7D32] mt-1 font-medium">
                {bi('Data isolation active across all branches', 'সকল শাখায় ডেটা আইসোলেশন সক্রিয়')}
              </div>
            </div>

            <div className={`${CARD_CLASS} border-l-4 border-l-slate-700 p-4`}>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {bi('Total Students', 'মোট শিক্ষার্থী')}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {formatDigits(data.totalStudents, locale)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {bi(
                  `Total Sections: ${formatDigits(data.totalSections, locale)}`,
                  `মোট সেকশন: ${formatDigits(data.totalSections, locale)}`,
                )}
              </div>
            </div>

            <div className={`${CARD_CLASS} border-l-4 border-l-blue-600 p-4`}>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {bi('Total Teachers & Staff', 'মোট শিক্ষক ও স্টাফ')}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {formatDigits(data.totalTeachers, locale)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {bi('Assigned per campus', 'ক্যাম্পাস-ভিত্তিক নিয়োগপ্রাপ্ত')}
              </div>
            </div>

            <div className={`${CARD_CLASS} border-l-4 border-l-emerald-600 p-4`}>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {bi('Total Fees Collected (BDT)', 'মোট ফি আদায় (BDT)')}
              </div>
              <div className="text-2xl font-bold text-[#2E7D32] mt-2 tabular-nums">
                ৳{formatDigits(Math.round(data.totalCollectedMinor / 100), locale)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {bi(
                  `Total Invoiced: ৳${formatDigits(Math.round(data.totalInvoicedMinor / 100), locale)}`,
                  `মোট ইনভয়েস: ৳${formatDigits(Math.round(data.totalInvoicedMinor / 100), locale)}`,
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={`${CARD_CLASS} p-5 space-y-4`}>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="font-bold text-slate-900 text-sm">
                  {bi('Campus-Wise Student Distribution', 'ক্যাম্পাস-ভিত্তিক শিক্ষার্থী বন্টন')}
                </h2>
                <span className="text-xs text-slate-500 font-mono">
                  {bi('Comparison Chart', 'তুলনামূলক চার্ট')}
                </span>
              </div>

              <div
                className="space-y-3"
                role="region"
                aria-label={bi('Student distribution chart', 'শিক্ষার্থী বন্টন চার্ট')}
              >
                {data.branchBreakdown.map((b) => {
                  const pct =
                    data.totalStudents > 0
                      ? Math.round((b.studentCount / data.totalStudents) * 100)
                      : 0;
                  return (
                    <div key={b.branchId} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span className="truncate">
                          {locale === 'bn' ? b.nameBn : b.nameEn || b.nameBn} ({b.code})
                        </span>
                        <span className="font-mono">
                          {bi(
                            `${formatDigits(b.studentCount, locale)} students (${formatDigits(pct, locale)}%)`,
                            `${formatDigits(b.studentCount, locale)} জন (${formatDigits(pct, locale)}%)`,
                          )}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-3 overflow-hidden">
                        <div
                          className="bg-[#2E7D32] h-3 transition-all duration-500"
                          style={{ width: `${Math.max(4, pct)}%` }}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={`${CARD_CLASS} p-5 space-y-4`}>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="font-bold text-slate-900 text-sm">
                  {bi('Campus-Wise Fee Collection Rate', 'ক্যাম্পাস-ভিত্তিক ফি আদায় হার')}
                </h2>
                <span className="text-xs text-slate-500 font-mono">
                  {bi('Collection %', 'আদায় শতকরা')}
                </span>
              </div>

              <div
                className="space-y-3"
                role="region"
                aria-label={bi('Fee collection rate chart', 'ফি আদায় হার চার্ট')}
              >
                {data.branchBreakdown.map((b) => {
                  const rate =
                    b.invoicedMinor > 0
                      ? Math.min(100, Math.round((b.collectedMinor / b.invoicedMinor) * 100))
                      : 100;
                  return (
                    <div key={b.branchId} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span className="truncate">
                          {locale === 'bn' ? b.nameBn : b.nameEn || b.nameBn} ({b.code})
                        </span>
                        <span className="font-mono text-[#2E7D32] font-bold">
                          {bi(
                            `Collected: ${formatDigits(rate, locale)}%`,
                            `আদায়: ${formatDigits(rate, locale)}%`,
                          )}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-3 overflow-hidden">
                        <div
                          className={`h-3 transition-all duration-500 ${
                            rate >= 80 ? 'bg-[#2E7D32]' : rate >= 50 ? 'bg-amber-500' : 'bg-red-600'
                          }`}
                          style={{ width: `${Math.max(4, rate)}%` }}
                          aria-valuenow={rate}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>
                          {bi(
                            `Collected: ৳${formatDigits(Math.round(b.collectedMinor / 100), locale)}`,
                            `আদায়: ৳${formatDigits(Math.round(b.collectedMinor / 100), locale)}`,
                          )}
                        </span>
                        <span>
                          {bi(
                            `Due: ৳${formatDigits(Math.max(0, Math.round((b.invoicedMinor - b.collectedMinor) / 100)), locale)}`,
                            `বকেয়া: ৳${formatDigits(Math.max(0, Math.round((b.invoicedMinor - b.collectedMinor) / 100)), locale)}`,
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
