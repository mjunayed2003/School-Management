'use client';

import React, { useEffect, useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';

interface AttendanceRecordApi {
  id?: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | 'HOLIDAY';
}

interface HolidayApi {
  date: string;
  name?: string;
}

interface AttendanceDay {
  day: number;
  dateStr: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | 'HOLIDAY' | 'UNMARKED';
}

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getRecentMonths(count = 6): Array<{ value: string; label: string }> {
  const months: Array<{ value: string; label: string }> = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
    months.push({ value, label });
  }
  return months;
}

export default function PortalAttendancePage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [records, setRecords] = useState<AttendanceRecordApi[]>([]);
  const [holidays, setHolidays] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);

  const monthOptions = getRecentMonths(6);

  useEffect(() => {
    if (!activeChild) return;
    let active = true;

    async function loadAttendance() {
      setIsLoading(true);
      const [yearStr, monthStr] = selectedMonth.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const startDate = `${selectedMonth}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;

      try {
        const [recRes, holRes] = await Promise.all([
          apiClient
            .get<AttendanceRecordApi[] | { data?: AttendanceRecordApi[] }>(
              `/api/v1/attendance/students/records?studentId=${encodeURIComponent(activeChild!.id)}&startDate=${startDate}&endDate=${endDate}`,
            )
            .catch(() => []),
          apiClient
            .get<HolidayApi[] | { data?: HolidayApi[] }>(
              `/api/v1/attendance/holidays?startDate=${startDate}&endDate=${endDate}`,
            )
            .catch(() => []),
        ]);

        if (!active) return;
        const recList = Array.isArray(recRes)
          ? recRes
          : Array.isArray(recRes?.data)
            ? recRes.data
            : [];
        const holList = Array.isArray(holRes)
          ? holRes
          : Array.isArray(holRes?.data)
            ? holRes.data
            : [];
        setRecords(recList);
        setHolidays(new Set(holList.map((h) => h.date.slice(0, 10))));
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadAttendance();
    return () => {
      active = false;
    };
  }, [activeChild, selectedMonth]);

  if (isChildLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const daysInMonth = new Date(year, month, 0).getDate();

  const recordByDate = new Map<string, AttendanceRecordApi['status']>();
  for (const r of records) {
    if (r.date) recordByDate.set(r.date.slice(0, 10), r.status);
  }

  const calendarDays: AttendanceDay[] = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
    const dayOfWeek = new Date(year, month - 1, day).getDay();
    const recorded = recordByDate.get(dateStr);
    if (recorded) return { day, dateStr, status: recorded };
    if (holidays.has(dateStr) || dayOfWeek === 5) {
      return { day, dateStr, status: 'HOLIDAY' };
    }
    return { day, dateStr, status: 'UNMARKED' };
  });

  const presentDays = records.filter((r) => r.status === 'PRESENT').length;
  const absentDays = records.filter((r) => r.status === 'ABSENT').length;
  const lateDays = records.filter((r) => r.status === 'LATE').length;
  const leaveDays = records.filter((r) => r.status === 'LEAVE').length;
  const totalMarked = presentDays + absentDays + lateDays + leaveDays;
  const attendancePct =
    totalMarked > 0 ? Math.round(((presentDays + lateDays) / totalMarked) * 1000) / 10 : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            উপস্থিতি বিবরণী ও ক্যালেন্ডার
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold text-slate-800">{activeChild.nameBn}</span> (
            {activeChild.level})
          </p>
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xs min-h-[40px]"
        >
          {monthOptions.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Percentage & Summary Metrics Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">নির্বাচিত মাসের গড় উপস্থিতি</span>
            <p className="text-2xl sm:text-3xl font-mono font-bold text-brand-primary mt-0.5">
              {isLoading ? '...' : `${attendancePct}%`}
            </p>
          </div>
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border-2 border-emerald-500 text-center px-1">
            {totalMarked === 0 ? 'তথ্য নেই' : attendancePct >= 90 ? 'খুব ভালো' : 'সন্তোষজনক'}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-center text-xs">
          <div className="p-2 bg-emerald-50 text-emerald-900 rounded-xl">
            <span className="text-[10px] block text-emerald-700">উপস্থিত</span>
            <span className="text-base font-bold font-mono">{presentDays} দিন</span>
          </div>
          <div className="p-2 bg-rose-50 text-rose-900 rounded-xl">
            <span className="text-[10px] block text-rose-700">অনুপস্থিত</span>
            <span className="text-base font-bold font-mono">{absentDays} দিন</span>
          </div>
          <div className="p-2 bg-amber-50 text-amber-900 rounded-xl">
            <span className="text-[10px] block text-amber-700">বিলম্বিত</span>
            <span className="text-base font-bold font-mono">{lateDays} দিন</span>
          </div>
          <div className="p-2 bg-blue-50 text-blue-900 rounded-xl">
            <span className="text-[10px] block text-blue-700">অনুমোদিত ছুটি</span>
            <span className="text-base font-bold font-mono">{leaveDays} দিন</span>
          </div>
        </div>
      </div>

      {/* Monthly Calendar View */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">মাসিক উপস্থিতি দিনলিপি</h2>
          <div className="flex items-center space-x-2 rtl:space-x-reverse text-[10px] text-slate-500">
            <span className="inline-flex items-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1"></span>উপস্থিত
            </span>
            <span className="inline-flex items-center">
              <span className="w-2 h-2 rounded-full bg-rose-500 mr-1"></span>অনুপস্থিত
            </span>
            <span className="inline-flex items-center">
              <span className="w-2 h-2 rounded-full bg-slate-300 mr-1"></span>ছুটি
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-xs">
          {['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র'].map((d, i) => (
            <div key={i} className="py-1 text-[11px] font-bold text-slate-400">
              {d}
            </div>
          ))}

          {calendarDays.map((d) => {
            const isPresent = d.status === 'PRESENT';
            const isAbsent = d.status === 'ABSENT';
            const isLate = d.status === 'LATE';
            const isLeave = d.status === 'LEAVE';
            const isHoliday = d.status === 'HOLIDAY';

            return (
              <div
                key={d.day}
                className={`py-2.5 sm:py-3 rounded-xl flex flex-col items-center justify-center border text-xs font-mono font-bold transition-all ${
                  isPresent
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : isAbsent
                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                      : isLate
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : isLeave
                          ? 'bg-blue-50 border-blue-200 text-blue-950'
                          : isHoliday
                            ? 'bg-slate-50 border-slate-200 text-slate-400'
                            : 'bg-white border-slate-100 text-slate-400'
                }`}
              >
                <span>{d.day}</span>
                <span className="text-[8px] uppercase tracking-tighter mt-0.5 font-sans">
                  {isPresent
                    ? 'উপস্থিত'
                    : isAbsent
                      ? 'অনুপস্থিত'
                      : isLate
                        ? 'বিলম্ব'
                        : isLeave
                          ? 'ছুটি (অনু)'
                          : isHoliday
                            ? 'ছুটি'
                            : '-'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
