'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

interface AttendanceGroupOverview {
  totalMarked: number;
  eligibleCount: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  halfDayCount: number;
  holidayCount: number;
  attendancePercentage: number;
  presentPercentage: number;
  absentPercentage: number;
  latePercentage: number;
  leavePercentage: number;
  halfDayPercentage: number;
}

interface InstitutionAttendanceOverviewResponse {
  scope: 'today' | 'month';
  label: string;
  date: string;
  month: string;
  teachers: AttendanceGroupOverview;
  students: AttendanceGroupOverview;
}

const EMPTY_GROUP: AttendanceGroupOverview = {
  totalMarked: 0,
  eligibleCount: 0,
  presentCount: 0,
  absentCount: 0,
  lateCount: 0,
  leaveCount: 0,
  halfDayCount: 0,
  holidayCount: 0,
  attendancePercentage: 0,
  presentPercentage: 0,
  absentPercentage: 0,
  latePercentage: 0,
  leavePercentage: 0,
  halfDayPercentage: 0,
};

function AttendanceGroupCard({
  titleEn,
  titleBn,
  subtitleEn,
  subtitleBn,
  stats,
  isLoading,
}: {
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  stats: AttendanceGroupOverview;
  isLoading: boolean;
}) {
  const { bi, locale } = useDashboardI18n();
  const fmt = (val: number | string) => formatDigits(String(val), locale);

  const metrics = [
    {
      key: 'present',
      label: bi('Present', 'উপস্থিত'),
      count: stats.presentCount,
      pct: stats.presentPercentage,
      accent: 'border-l-[#2E7D32] bg-[#EDF7EE]/60',
      text: 'text-[#2E7D32]',
    },
    {
      key: 'absent',
      label: bi('Absent', 'অনুপস্থিত'),
      count: stats.absentCount,
      pct: stats.absentPercentage,
      accent: 'border-l-rose-600 bg-rose-50/70',
      text: 'text-rose-700',
    },
    {
      key: 'late',
      label: bi('Late', 'দেরি'),
      count: stats.lateCount,
      pct: stats.latePercentage,
      accent: 'border-l-amber-500 bg-amber-50/70',
      text: 'text-amber-700',
    },
    {
      key: 'leave',
      label: bi('Leave', 'ছুটি'),
      count: stats.leaveCount,
      pct: stats.leavePercentage,
      accent: 'border-l-violet-600 bg-violet-50/70',
      text: 'text-violet-700',
    },
    {
      key: 'halfday',
      label: bi('Half Day', 'হাফ ডে'),
      count: stats.halfDayCount,
      pct: stats.halfDayPercentage,
      accent: 'border-l-sky-600 bg-sky-50/70',
      text: 'text-sky-700',
    },
  ];

  const barTotal = stats.eligibleCount > 0 ? stats.eligibleCount : 1;
  const widthPct = (n: number) =>
    stats.eligibleCount > 0 ? `${Math.min(100, Math.round((n / barTotal) * 1000) / 10)}%` : '0%';

  return (
    <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between gap-4">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{bi(titleEn, titleBn)}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">{bi(subtitleEn, subtitleBn)}</p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-extrabold text-[#2E7D32] leading-none">
            {isLoading ? '…' : `${fmt(stats.attendancePercentage)}%`}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
            {bi('Attendance Rate', 'উপস্থিতির হার')}
          </div>
        </div>
      </div>

      {/* Stacked Breakdown Progress Bar */}
      <div>
        <div className="h-2.5 w-full bg-slate-100 overflow-hidden flex">
          <div
            style={{ width: widthPct(stats.presentCount) }}
            className="bg-[#2E7D32] transition-all"
            title={`${bi('Present', 'উপস্থিত')}: ${stats.presentPercentage}%`}
          />
          <div
            style={{ width: widthPct(stats.lateCount) }}
            className="bg-amber-500 transition-all"
            title={`${bi('Late', 'দেরি')}: ${stats.latePercentage}%`}
          />
          <div
            style={{ width: widthPct(stats.halfDayCount) }}
            className="bg-sky-500 transition-all"
            title={`${bi('Half Day', 'হাফ ডে')}: ${stats.halfDayPercentage}%`}
          />
          <div
            style={{ width: widthPct(stats.leaveCount) }}
            className="bg-violet-500 transition-all"
            title={`${bi('Leave', 'ছুটি')}: ${stats.leavePercentage}%`}
          />
          <div
            style={{ width: widthPct(stats.absentCount) }}
            className="bg-rose-500 transition-all"
            title={`${bi('Absent', 'অনুপস্থিত')}: ${stats.absentPercentage}%`}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {bi('Total Marked', 'মোট রেকর্ড')}:{' '}
            <strong className="text-slate-800">{fmt(stats.totalMarked)}</strong>
          </span>
          <span>
            {bi('Absent Rate', 'অনুপস্থিতির হার')}:{' '}
            <strong className="text-rose-700">{fmt(stats.absentPercentage)}%</strong>
          </span>
        </div>
      </div>

      {/* 5-Status Breakdown Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {metrics.map((m) => (
          <div
            key={m.key}
            className={`border border-slate-200/80 border-l-[3px] px-2.5 py-2 ${m.accent}`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 truncate">
              {m.label}
            </div>
            <div className={`text-base font-extrabold mt-0.5 leading-tight ${m.text}`}>
              {isLoading ? '–' : fmt(m.count)}
            </div>
            <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
              {isLoading ? '–' : `${fmt(m.pct)}%`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardAttendanceSummary() {
  const { bi } = useDashboardI18n();
  const [scope, setScope] = useState<'today' | 'month'>('month');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<InstitutionAttendanceOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    if (process.env.NODE_ENV === 'test') return;
    setIsLoading(true);
    try {
      const qs =
        scope === 'today'
          ? `scope=today&date=${encodeURIComponent(date)}`
          : `scope=month&month=${encodeURIComponent(month)}`;
      const res = await apiClient.get<InstitutionAttendanceOverviewResponse>(
        `/api/v1/attendance/reports/overview?${qs}`,
      );
      setData(res);
    } catch {
      // Keep zero fallback on network/permission error
    } finally {
      setIsLoading(false);
    }
  }, [scope, date, month]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <section className="space-y-4">
      {/* Header Strip */}
      <div className="bg-white border border-slate-200/90 px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {bi('Attendance Overview (Teachers & Students)', 'উপস্থিতির সারাংশ (শিক্ষক ও শিক্ষার্থী)')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Live attendance percentage, absent, late, leave, and half-day breakdown across staff and students.',
              'শিক্ষক ও শিক্ষার্থীদের উপস্থিতি %, অনুপস্থিত, দেরি, ছুটি এবং হাফ-ডে হিসাব এক নজরে দেখুন।',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Toggle */}
          <div className="inline-flex border border-slate-300 bg-white">
            <button
              type="button"
              onClick={() => setScope('today')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                scope === 'today'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE]'
              }`}
            >
              {bi('Today', 'আজ')}
            </button>
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                scope === 'month'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE]'
              }`}
            >
              {bi('This Month', 'এই মাস')}
            </button>
          </div>

          {scope === 'today' ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label={bi('Select date', 'তারিখ নির্বাচন করুন')}
              className="px-2.5 py-1.5 text-xs border border-slate-300 bg-white text-slate-800"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label={bi('Select month', 'মাস নির্বাচন করুন')}
              className="px-2.5 py-1.5 text-xs border border-slate-300 bg-white text-slate-800"
            />
          )}

          <Link
            href="/dashboard/attendance-calendar"
            className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors"
          >
            {bi('Attendance Center →', 'উপস্থিতি ক্যালেন্ডার →')}
          </Link>
        </div>
      </div>

      {/* Two Cards: Teachers & Staff + Students */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AttendanceGroupCard
          titleEn="Teachers & Staff Attendance"
          titleBn="শিক্ষক ও স্টাফ উপস্থিতি"
          subtitleEn="Teachers, Accountants & Librarians"
          subtitleBn="শিক্ষক, হিসাবরক্ষক ও গ্রন্থাগারিক"
          stats={data?.teachers ?? EMPTY_GROUP}
          isLoading={isLoading}
        />
        <AttendanceGroupCard
          titleEn="Students Attendance"
          titleBn="শিক্ষার্থী উপস্থিতি"
          subtitleEn="All Classes & Sections (Daily)"
          subtitleBn="সকল শ্রেণি ও শাখা (দৈনিক)"
          stats={data?.students ?? EMPTY_GROUP}
          isLoading={isLoading}
        />
      </div>
    </section>
  );
}
