'use client';

import React from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon } from '@/components/ui/icons';
import {
  formatTimeShort,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type DailyVisitorReport,
} from './types';

interface VisitorsReportsTabProps {
  reportDate: string;
  onReportDateChange: (val: string) => void;
  onRefreshReport: () => void;
  dailyReport: DailyVisitorReport | null;
  submitting: boolean;
  onCheckOut: (visitorId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function VisitorsReportsTab({
  reportDate,
  onReportDateChange,
  onRefreshReport,
  dailyReport,
  submitting,
  onCheckOut,
  bi,
}: VisitorsReportsTabProps) {
  return (
    <div className="space-y-6">
      {/* Report Date Header */}
      <div className="bg-white p-5 rounded-none border border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Daily Gate Summary & Overstay Monitor', 'দৈনিক গেট সারসংক্ষেপ ও ওভারস্টে পর্যবেক্ষণ')}
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {bi(
              'Tracks daily gate entries, exits, denied attempts, and visitors inside >8 hours.',
              'দৈনিক প্রবেশ, প্রস্থান, নিষিদ্ধ প্রচেষ্টা এবং ৮ ঘণ্টার বেশি ভেতরে থাকা দর্শনার্থীদের পর্যবেক্ষণ।',
            )}
          </p>
        </div>

        <div className="flex items-end gap-2">
          <div>
            <label
              htmlFor="visitor-report-date"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Report Date', 'রিপোর্টের তারিখ')}
            </label>
            <input
              id="visitor-report-date"
              type="date"
              value={reportDate}
              onChange={(e) => onReportDateChange(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <button type="button" onClick={onRefreshReport} className={PRIMARY_BTN_CLASS}>
            {bi('Load Report', 'রিপোর্ট দেখুন')}
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <p className="text-xs text-slate-500">{bi('Total Visitors (Date)', 'মোট দর্শনার্থী')}</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {dailyReport?.totalVisitorsToday ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#2E7D32]/30 rounded-none p-4">
          <p className="text-xs text-[#2E7D32]">{bi('Currently Inside', 'বর্তমানে ভেতরে')}</p>
          <p className="text-xl font-bold text-[#2E7D32] mt-1">
            {dailyReport?.currentlyOnCampusCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <p className="text-xs text-slate-500">{bi('Checked Out', 'প্রস্থান সম্পন্ন')}</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {dailyReport?.checkedOutCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-rose-200 rounded-none p-4">
          <p className="text-xs text-rose-700">{bi('Denied (Blacklisted)', 'প্রবেশ নিষিদ্ধ')}</p>
          <p className="text-xl font-bold text-rose-800 mt-1">{dailyReport?.deniedCount ?? 0}</p>
        </div>
      </div>

      {/* Overstay Visitors (>8 hours) */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {bi(
              `Overstay Alerts (>8h without Check-Out) (${dailyReport?.overstayVisitors.length ?? 0})`,
              `ওভারস্টে সতর্কতা (>৮ ঘণ্টা প্রস্থানবিহীন) (${dailyReport?.overstayVisitors.length ?? 0})`,
            )}
          </h3>
        </div>

        {!dailyReport || dailyReport.overstayVisitors.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi(
              'No overstaying visitors detected at the gate.',
              'বর্তমানে কোনো ওভারস্টে দর্শনার্থী নেই।',
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-amber-50 text-amber-900 border-b border-amber-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Visitor', 'দর্শনার্থী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Badge', 'ব্যাজ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Host / Dept', 'হোস্ট / বিভাগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Checked In', 'প্রবেশের সময়')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dailyReport.overstayVisitors.map((v) => (
                  <tr key={v.id} className="hover:bg-amber-50/40">
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{v.visitorName}</p>
                      <p className="text-[11px] font-mono text-slate-600">{v.phone}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">
                      {v.badgeNumber || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {[v.hostName, v.hostDepartment].filter(Boolean).join(' • ') || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{formatTimeShort(v.checkedInAt)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['visitor.log']}>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void onCheckOut(v.id)}
                          className={OUTLINE_BTN_CLASS}
                        >
                          {bi('Force Check-Out', 'প্রস্থান করান')}
                        </button>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
