'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';

interface AttendanceDay {
  day: number;
  dateStr: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | 'HOLIDAY';
}

export default function PortalAttendancePage() {
  const { activeChild } = usePortalChild();
  const [selectedMonth, setSelectedMonth] = useState('2026-11');

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  // Scoped mock attendance data per child
  const isSecondChild = activeChild.id === 'child-2';

  // Stats calculation
  const totalDays = 26;
  const presentDays = isSecondChild ? 25 : 23;
  const absentDays = isSecondChild ? 0 : 2;
  const lateDays = isSecondChild ? 1 : 1;
  const leaveDays = 0;

  // 30 days mock calendar grid for November 2026
  const calendarDays: AttendanceDay[] = Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    // Fridays (6, 13, 20, 27) are weekly holidays
    const isFriday = [6, 13, 20, 27].includes(day);
    if (isFriday) {
      return { day, dateStr: `2026-11-${String(day).padStart(2, '0')}`, status: 'HOLIDAY' };
    }
    if (!isSecondChild && (day === 3 || day === 17)) {
      return { day, dateStr: `2026-11-${String(day).padStart(2, '0')}`, status: 'ABSENT' };
    }
    if (day === 11) {
      return { day, dateStr: `2026-11-${String(day).padStart(2, '0')}`, status: 'LATE' };
    }
    return { day, dateStr: `2026-11-${String(day).padStart(2, '0')}`, status: 'PRESENT' };
  });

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

        {/* Month Selector */}
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xs min-h-[40px]"
        >
          <option value="2026-11">নভেম্বর ২০২৬ (November 2026)</option>
          <option value="2026-10">অক্টোবর ২০২৬ (October 2026)</option>
        </select>
      </div>

      {/* Percentage & Summary Metrics Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">চলতি মাসের গড় উপস্থিতি</span>
            <p className="text-2xl sm:text-3xl font-mono font-bold text-brand-primary mt-0.5">
              {activeChild.attendancePercentage}%
            </p>
          </div>
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-sm border-2 border-emerald-500">
            {activeChild.attendancePercentage >= 90 ? 'খুব ভালো' : 'সন্তোষজনক'}
          </div>
        </div>

        {/* Breakdown Badges */}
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

      {/* Monthly Calendar View (Asia/Dhaka) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">নভেম্বর ২০২৬ উপস্থিতি দিনলিপি</h2>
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

        {/* Days Grid */}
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
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <span>{d.day}</span>
                <span className="text-[8px] uppercase tracking-tighter mt-0.5 font-sans">
                  {isPresent ? 'উপস্থিত' : isAbsent ? 'অনুপস্থিত' : isLate ? 'বিলম্ব' : 'ছুটি'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
