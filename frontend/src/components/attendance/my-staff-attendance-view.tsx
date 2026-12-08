'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

type StaffAttendanceStatus = 'PRESENT' | 'LATE' | 'ON_LEAVE' | 'ABSENT' | 'HALF_DAY' | 'HOLIDAY';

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
    statusFilter: StaffAttendanceStatus | null;
  };
  summary: {
    presentDays: number;
    lateDays: number;
    onLeaveDays: number;
    absentDays: number;
    halfDayDays: number;
    holidayDays: number;
    totalMarkedDays: number;
    attendancePercentage: number;
  };
  records: Array<{
    id: string;
    date: string;
    status: StaffAttendanceStatus;
    checkInTime: string | null;
    checkOutTime: string | null;
    remarks: string | null;
    markMethod: string;
    updatedAt: string;
  }>;
}

const STATUS_BADGES: Record<StaffAttendanceStatus, { en: string; bn: string; classes: string }> = {
  PRESENT: {
    en: 'Present',
    bn: 'উপস্থিত',
    classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  LATE: {
    en: 'Late',
    bn: 'বিলম্ব (Late)',
    classes: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  ON_LEAVE: {
    en: 'On Leave',
    bn: 'ছুটি (Leave)',
    classes: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  ABSENT: {
    en: 'Absent',
    bn: 'অনুপস্থিত',
    classes: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  HALF_DAY: {
    en: 'Half Day',
    bn: 'অর্ধদিবস',
    classes: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  HOLIDAY: {
    en: 'Holiday',
    bn: 'সরকারি ছুটি',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function MyStaffAttendanceView() {
  const { bi, locale } = useDashboardI18n();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [month, setMonth] = useState<string>(currentMonth);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMyAttendance = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ month });
      if (statusFilter !== 'ALL') {
        qs.set('status', statusFilter);
      }
      const res = await apiClient.get<MyAttendanceResponse>(
        `/api/v1/attendance/staff/me?${qs.toString()}`,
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
  }, [month, statusFilter, bi]);

  useEffect(() => {
    void loadMyAttendance();
  }, [loadMyAttendance]);

  const formatWeekday = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
      weekday: 'long',
      timeZone: 'UTC',
    });
  };

  const formatDhakaTime = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Dhaka',
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            {bi('My Attendance Record', 'আমার উপস্থিতির রেকর্ড')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'View your daily Present, Late, Leave, and Absent history recorded manually by the Principal.',
              'অধ্যক্ষের ম্যানুয়ালভাবে গৃহীত আপনার দৈনিক উপস্থিতি, বিলম্ব, ছুটি ও অনুপস্থিতির তালিকা দেখুন।',
            )}
          </p>
          {data?.staff && (
            <div className="mt-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">{data.staff.name}</span>
              {data.staff.nameBn ? ` (${data.staff.nameBn})` : ''} · {data.staff.designation} (
              {data.staff.role})
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Month', 'মাস')}
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Status', 'স্ট্যাটাস')}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="ALL">{bi('All Statuses', 'সকল স্ট্যাটাস')}</option>
              <option value="PRESENT">{bi('Present', 'উপস্থিত')}</option>
              <option value="LATE">{bi('Late', 'বিলম্ব (Late)')}</option>
              <option value="ON_LEAVE">{bi('On Leave', 'ছুটি (Leave)')}</option>
              <option value="ABSENT">{bi('Absent', 'অনুপস্থিত')}</option>
              <option value="HALF_DAY">{bi('Half Day', 'অর্ধদিবস')}</option>
            </select>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}

      {/* Summary KPI Cards */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-emerald-700">{bi('Present', 'উপস্থিত')}</div>
            <div className="text-2xl font-bold text-emerald-900 mt-1">
              {formatDigits(data.summary.presentDays, locale)}
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-amber-700">{bi('Late', 'বিলম্ব')}</div>
            <div className="text-2xl font-bold text-amber-900 mt-1">
              {formatDigits(data.summary.lateDays, locale)}
            </div>
          </div>
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-sky-700">{bi('On Leave', 'ছুটি')}</div>
            <div className="text-2xl font-bold text-sky-900 mt-1">
              {formatDigits(data.summary.onLeaveDays, locale)}
            </div>
          </div>
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-rose-700">{bi('Absent', 'অনুপস্থিত')}</div>
            <div className="text-2xl font-bold text-rose-900 mt-1">
              {formatDigits(data.summary.absentDays, locale)}
            </div>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-3.5">
            <div className="text-xs font-medium text-purple-700">{bi('Half Day', 'অর্ধদিবস')}</div>
            <div className="text-2xl font-bold text-purple-900 mt-1">
              {formatDigits(data.summary.halfDayDays, locale)}
            </div>
          </div>
          <div className="bg-slate-900 text-white rounded-xl p-3.5">
            <div className="text-xs font-medium text-slate-300">
              {bi('Attendance %', 'উপস্থিতির হার')}
            </div>
            <div className="text-2xl font-bold mt-1">
              {formatDigits(`${data.summary.attendancePercentage}%`, locale)}
            </div>
          </div>
        </div>
      )}

      {/* Chronological Day-by-Day Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {bi('Loading attendance history...', 'উপস্থিতির তালিকা লোড হচ্ছে...')}
          </div>
        ) : !data || data.records.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {bi(
              'No attendance records found for this month.',
              'এই মাসের জন্য কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">{bi('Date', 'তারিখ')}</th>
                  <th className="px-4 py-3 font-semibold">{bi('Day', 'বার')}</th>
                  <th className="px-4 py-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="px-4 py-3 font-semibold">{bi('Check In', 'আগমন')}</th>
                  <th className="px-4 py-3 font-semibold">{bi('Check Out', 'প্রস্থান')}</th>
                  <th className="px-4 py-3 font-semibold">{bi('Remarks', 'মন্তব্য')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.records.map((rec) => {
                  const badge = STATUS_BADGES[rec.status] ?? STATUS_BADGES.PRESENT;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {formatDigits(rec.date, locale)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatWeekday(rec.date)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full border ${badge.classes}`}
                        >
                          {bi(badge.en, badge.bn)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDhakaTime(rec.checkInTime)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDhakaTime(rec.checkOutTime)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{rec.remarks || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
