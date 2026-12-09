'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import {
  PeopleDeskAttendanceCalendar,
  type CalendarAttendanceRecord,
  type CalendarHolidayItem,
  type CalendarSummaryCounts,
} from './peopledesk-attendance-calendar';

interface MyAttendanceResponse {
  staff: {
    userId: string;
    teacherId: string | null;
    name: string;
    nameBn: string | null;
    email: string | null;
    role: string;
    designation: string;
  };
  range: {
    from: string;
    to: string;
  };
  shift?: {
    shiftName: string;
    startTime: string;
    endTime: string;
    weeklyOffDays: string[];
    useInstitutionOffDays: boolean;
    isCustom: boolean;
  };
  weeklyOffDays?: string[];
  holidays?: CalendarHolidayItem[];
  summary: CalendarSummaryCounts;
  records: CalendarAttendanceRecord[];
}

const EMPTY_SUMMARY: CalendarSummaryCounts = {
  presentDays: 0,
  lateDays: 0,
  onLeaveDays: 0,
  absentDays: 0,
  halfDayDays: 0,
  holidayDays: 0,
  totalMarkedDays: 0,
  attendancePercentage: 0,
};

export function MyStaffAttendanceView({ compact = false }: { compact?: boolean } = {}) {
  const { bi, locale } = useDashboardI18n();
  const [month, setMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMyAttendance = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.get<MyAttendanceResponse>(
        `/api/v1/attendance/staff/me?month=${encodeURIComponent(month)}`,
      );
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load your attendance records.', 'আপনার উপস্থিতির রেকর্ড লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [month, bi]);

  useEffect(() => {
    void loadMyAttendance();
  }, [loadMyAttendance]);

  const todayDisplay = new Date().toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Dhaka',
  });

  const formatTime12h = (hhmm: string) => {
    const [hRaw, mRaw] = hhmm.split(':').map(Number);
    const h = hRaw ?? 9;
    const m = mRaw ?? 0;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  };

  const effectiveOffDays = data?.weeklyOffDays ?? ['FRIDAY', 'SATURDAY'];
  const weeklyOffDisplay =
    effectiveOffDays.length > 0
      ? effectiveOffDays.map((d) => d.slice(0, 3)).join(' – ')
      : bi('None', 'নেই');
  const shiftTimeDisplay = data?.shift
    ? `${formatTime12h(data.shift.startTime)} – ${formatTime12h(data.shift.endTime)}`
    : bi('09:00 AM – 04:00 PM', 'সকাল ৯:০০ – বিকাল ৪:০০');

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                {bi('Hello, ', 'স্বাগতম, ')}
                <span className="text-[#2E7D32]">
                  {data?.staff?.name || bi('Staff Member', 'স্টাফ সদস্য')}
                </span>
                {bi(', Welcome Back!', '!')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5" suppressHydrationWarning>
                {todayDisplay}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF7EE] border border-emerald-200/80 text-[#2E7D32] text-xs font-semibold self-start sm:self-auto">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32]" />
              {bi('Principal-Verified Manual Record', 'অধ্যক্ষ-নিয়ন্ত্রিত ম্যানুয়াল রেকর্ড')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {data?.shift?.isCustom
                      ? data.shift.shiftName
                      : bi('Institution Schedule', 'প্রতিষ্ঠানের সময়সূচি')}
                  </p>
                  <p className="text-sm font-bold text-slate-900">{shiftTimeDisplay}</p>
                </div>
              </div>
              <div className="text-right border-l border-slate-200 pl-4">
                <p className="text-[11px] text-slate-500">{bi('Weekly Off', 'সাপ্তাহিক ছুটি')}</p>
                <p className="text-xs font-semibold text-slate-800">{weeklyOffDisplay}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-medium">
                    {bi('Designation & Role', 'পদবি ও ভূমিকা')}
                  </p>
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {data?.staff?.designation || '—'} ({data?.staff?.role || 'STAFF'})
                  </p>
                </div>
              </div>
              <div className="text-right border-l border-slate-200 pl-4 shrink-0">
                <p className="text-[11px] text-slate-500">{bi('Monthly Rate', 'মাসিক হার')}</p>
                <p className="text-sm font-bold text-[#2E7D32]">
                  {data ? formatDigits(`${data.summary.attendancePercentage}%`, locale) : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}

      <PeopleDeskAttendanceCalendar
        mode="staff"
        titleEn="My Attendance Calendar"
        titleBn="আমার উপস্থিতি ক্যালেন্ডার"
        subtitle={
          data?.staff
            ? `${data.staff.name} · ${data.staff.designation} (${data.staff.role})`
            : bi(
                'Click any date to inspect Present, Late, Leave, Absent, and Offday details',
                'যেকোনো তারিখে ক্লিক করে উপস্থিতি, বিলম্ব, ছুটি ও অফডে দেখুন',
              )
        }
        month={month}
        onMonthChange={setMonth}
        weeklyOffDays={data?.weeklyOffDays ?? ['FRIDAY', 'SATURDAY']}
        holidays={data?.holidays ?? []}
        summary={data?.summary ?? EMPTY_SUMMARY}
        records={data?.records ?? []}
        isLoading={isLoading}
        editable={false}
      />
    </div>
  );
}
