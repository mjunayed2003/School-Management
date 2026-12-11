'use client';

import React, { useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { formatBdt, type StockTakingReport } from './types';

interface LibraryRulesTabProps {
  dailyFineBdt: string;
  gracePeriodDays: string;
  lostFeeBdt: string;
  stockReport: StockTakingReport | null;
  submitting: boolean;
  onSaveFineRules: (payload: {
    dailyFineMinorUnits: number;
    gracePeriodDays: number;
    lostProcessingFeeMinorUnits: number;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function LibraryRulesTab({
  dailyFineBdt,
  gracePeriodDays,
  lostFeeBdt,
  stockReport,
  submitting,
  onSaveFineRules,
  bi,
}: LibraryRulesTabProps) {
  const [fineInput, setFineInput] = useState(dailyFineBdt);
  const [graceInput, setGraceInput] = useState(gracePeriodDays);
  const [lostInput, setLostInput] = useState(lostFeeBdt);

  useEffect(() => {
    setFineInput(dailyFineBdt);
  }, [dailyFineBdt]);

  useEffect(() => {
    setGraceInput(gracePeriodDays);
  }, [gracePeriodDays]);

  useEffect(() => {
    setLostInput(lostFeeBdt);
  }, [lostFeeBdt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveFineRules({
      dailyFineMinorUnits: Math.max(0, Math.round((Number(fineInput) || 0) * 100)),
      gracePeriodDays: Math.max(0, Math.round(Number(graceInput) || 0)),
      lostProcessingFeeMinorUnits: Math.max(0, Math.round((Number(lostInput) || 0) * 100)),
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
      >
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Library Late Fine & Lost Book Rules', 'বিলম্ব জরিমানা ও হারানো বইয়ের নিয়ম')}
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {bi(
              'Configure automatic daily overdue penalties, grace days, and lost-book processing fees.',
              'দৈনিক বিলম্ব জরিমানা, ছাড়ের দিন এবং হারানো বইয়ের প্রসেসিং ফি নির্ধারণ করুন।',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Daily Late Fine (BDT)', 'দৈনিক বিলম্ব জরিমানা (টাকা)')}
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              required
              value={fineInput}
              onChange={(e) => setFineInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Grace Period (Days)', 'ছাড়ের দিন (Grace Period)')}
            </label>
            <input
              type="number"
              min="0"
              required
              value={graceInput}
              onChange={(e) => setGraceInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Lost Book Processing Fee (BDT)', 'হারানো বইয়ের প্রসেসিং ফি (টাকা)')}
            </label>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={lostInput}
              onChange={(e) => setLostInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <Can anyPermissions={['library.manage']}>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Fine Rules', 'নিয়ম সংরক্ষণ করুন')}
          </button>
        </Can>
      </form>

      {/* Live Stock-Taking Report from /api/v1/library/reports/stock-taking */}
      {stockReport && (
        <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Stock-Taking & Category Inventory Summary', 'মজুদ ও বিভাগভিত্তিক কপি রিপোর্ট')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Live inventory breakdown directly from the library database.',
                  'ডাটাবেস থেকে প্রাপ্ত সরাসরি বই ও কপি পরিসংখ্যান।',
                )}
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#2E7D32]">
              {bi('Pending Fines:', 'মোট বকেয়া জরিমানা:')}{' '}
              {formatBdt(stockReport.totalPendingFinesMinorUnits)}
            </span>
          </div>

          {stockReport.copiesByCategory.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No categories stocked yet.', 'এখনো কোনো বিভাগে কপি যুক্ত হয়নি।')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold">{bi('Category', 'বিভাগ')}</th>
                    <th className="py-2 px-3 font-semibold text-right">
                      {bi('Total Copies', 'মোট কপি')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockReport.copiesByCategory.map((row) => (
                    <tr key={row.categoryName}>
                      <td className="py-2 px-3 font-medium text-slate-800">{row.categoryName}</td>
                      <td className="py-2 px-3 font-mono text-right font-semibold text-slate-900">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
