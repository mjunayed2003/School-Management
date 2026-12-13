'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getDhakaMonthIso } from '@/lib/i18n/formatters';
import {
  PeopleDeskAttendanceCalendar,
  type CalendarAttendanceRecord,
  type CalendarHolidayItem,
  type CalendarSummaryCounts,
} from '@/components/attendance/peopledesk-attendance-calendar';

interface StudentCalendarApiResponse {
  student: {
    id: string;
    name: string;
    nameBn: string;
    sectionId: string | null;
    rollNumber: string | null;
  };
  range: { month: string; from: string; to: string };
  weeklyOffDays: string[];
  holidays: CalendarHolidayItem[];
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

export default function PortalAttendancePage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [selectedMonth, setSelectedMonth] = useState(() => getDhakaMonthIso());
  const [calendarData, setCalendarData] = useState<StudentCalendarApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCalendar = useCallback(async () => {
    if (!activeChild) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.get<StudentCalendarApiResponse>(
        `/api/v1/attendance/students/calendar?studentId=${encodeURIComponent(activeChild.id)}&month=${encodeURIComponent(selectedMonth)}`,
      );
      setCalendarData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'উপস্থিতি ক্যালেন্ডার লোড করতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeChild, selectedMonth]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  if (isChildLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।</div>;
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            শিক্ষার্থী উপস্থিতি ক্যালেন্ডার
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold text-[#2E7D32]">{activeChild.nameBn}</span> (
            {activeChild.level})
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF7EE] border border-emerald-200/80 text-[#2E7D32] text-xs font-semibold self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32]" />
          মাসিক উপস্থিতির হার: {calendarData?.summary.attendancePercentage ?? 0}%
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}

      <PeopleDeskAttendanceCalendar
        mode="student"
        titleEn={`${activeChild.nameEn || activeChild.nameBn} — Attendance Calendar`}
        titleBn={`${activeChild.nameBn} — উপস্থিতি ক্যালেন্ডার`}
        subtitle={`${activeChild.level}`}
        month={selectedMonth}
        onMonthChange={setSelectedMonth}
        weeklyOffDays={calendarData?.weeklyOffDays ?? ['FRIDAY', 'SATURDAY']}
        holidays={calendarData?.holidays ?? []}
        summary={calendarData?.summary ?? EMPTY_SUMMARY}
        records={calendarData?.records ?? []}
        isLoading={isLoading}
        editable={false}
      />
    </div>
  );
}
