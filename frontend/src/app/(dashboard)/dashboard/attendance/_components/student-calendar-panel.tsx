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
} from '@/components/attendance/peopledesk-attendance-calendar';

interface StudentOption {
  id: string;
  nameEn: string;
  nameBn?: string;
  currentRollNumber?: string | null;
}

interface StudentCalendarResponse {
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

export function StudentCalendarPanel() {
  const { bi, locale } = useDashboardI18n();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [calendarData, setCalendarData] = useState<StudentCalendarResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    try {
      const res = await apiClient.get<{ data?: StudentOption[] } | StudentOption[]>(
        '/api/v1/students?limit=100',
      );
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setStudents(list);
      if (list.length > 0) {
        setSelectedStudentId((prev) => prev || list[0]!.id);
      }
    } catch {
      // ignore if restricted
    }
  }, []);

  const loadStudentCalendar = useCallback(async () => {
    if (!selectedStudentId) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.get<StudentCalendarResponse>(
        `/api/v1/attendance/students/calendar?studentId=${encodeURIComponent(selectedStudentId)}&month=${encodeURIComponent(month)}`,
      );
      setCalendarData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load student attendance calendar.', 'শিক্ষার্থীর ক্যালেন্ডার লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedStudentId, month, bi]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    void loadStudentCalendar();
  }, [loadStudentCalendar]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
          >
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.nameEn}
                {st.nameBn ? ` (${st.nameBn})` : ''}
                {st.currentRollNumber ? ` — Roll ${st.currentRollNumber}` : ''}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => void loadStudentCalendar()}
          className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
        >
          {bi('Refresh Calendar', 'রিফ্রেশ')}
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-sm">
          {successMsg}
        </div>
      )}

      {calendarData ? (
        <PeopleDeskAttendanceCalendar
          mode="student"
          titleEn={`${calendarData.student.name} — Student Attendance Calendar`}
          titleBn={`${calendarData.student.nameBn || calendarData.student.name} — শিক্ষার্থী উপস্থিতি ক্যালেন্ডার`}
          subtitle={
            calendarData.student.rollNumber
              ? bi(
                  `Roll #${calendarData.student.rollNumber}`,
                  `রোল নং ${formatDigits(calendarData.student.rollNumber, locale)}`,
                )
              : undefined
          }
          month={month}
          onMonthChange={setMonth}
          weeklyOffDays={calendarData.weeklyOffDays}
          holidays={calendarData.holidays}
          summary={calendarData.summary}
          records={calendarData.records}
          isLoading={isLoading}
          editable
          isSaving={isSaving}
          onSaveDay={async (payload) => {
            setIsSaving(true);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              await apiClient.post('/api/v1/attendance/students/day', {
                studentId: calendarData.student.id,
                date: payload.date,
                status: payload.status === 'ON_LEAVE' ? 'LEAVE' : payload.status,
                ...(payload.remarks ? { remarks: payload.remarks } : {}),
              });
              setSuccessMsg(
                bi(
                  `Saved attendance for ${payload.date}.`,
                  `${payload.date} তারিখের উপস্থিতি সংরক্ষিত হয়েছে।`,
                ),
              );
              await loadStudentCalendar();
            } catch (err) {
              setErrorMsg(
                err instanceof ApiClientError
                  ? err.message
                  : bi('Failed to update attendance.', 'উপস্থিতি আপডেট করা যায়নি।'),
              );
            } finally {
              setIsSaving(false);
            }
          }}
          onGrantLeave={async (payload) => {
            setIsSaving(true);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const res = await apiClient.post<{ daysGranted: number }>(
                '/api/v1/attendance/students/leave-grant',
                {
                  studentId: calendarData.student.id,
                  startDate: payload.startDate,
                  endDate: payload.endDate,
                  status: payload.status === 'HOLIDAY' ? 'HOLIDAY' : 'LEAVE',
                  ...(payload.reason ? { reason: payload.reason } : {}),
                },
              );
              setSuccessMsg(
                bi(
                  `Granted ${res.daysGranted} day(s) of student leave/holiday.`,
                  `${formatDigits(res.daysGranted, locale)} দিনের ছুটি সফলভাবে যুক্ত হয়েছে।`,
                ),
              );
              await loadStudentCalendar();
            } catch (err) {
              setErrorMsg(
                err instanceof ApiClientError
                  ? err.message
                  : bi('Failed to grant student leave.', 'ছুটি প্রদান করা যায়নি।'),
              );
            } finally {
              setIsSaving(false);
            }
          }}
          onSwapDay={async (payload) => {
            setIsSaving(true);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              await apiClient.post('/api/v1/attendance/students/swap-day', {
                studentId: calendarData.student.id,
                sourceDate: payload.sourceDate,
                targetDate: payload.targetDate,
                sourceNewStatus:
                  payload.sourceNewStatus === 'ON_LEAVE' ? 'LEAVE' : payload.sourceNewStatus,
                targetNewStatus:
                  payload.targetNewStatus === 'ON_LEAVE' ? 'LEAVE' : payload.targetNewStatus,
                ...(payload.reason ? { reason: payload.reason } : {}),
              });
              setSuccessMsg(
                bi(
                  `Swapped ${payload.sourceDate} ↔ ${payload.targetDate} successfully.`,
                  `${payload.sourceDate} ↔ ${payload.targetDate} সফলভাবে সোয়াপ করা হয়েছে।`,
                ),
              );
              await loadStudentCalendar();
            } catch (err) {
              setErrorMsg(
                err instanceof ApiClientError
                  ? err.message
                  : bi('Failed to swap student days.', 'তারিখ সোয়াপ করা যায়নি।'),
              );
            } finally {
              setIsSaving(false);
            }
          }}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          {isLoading
            ? bi('Loading student calendar...', 'শিক্ষার্থীর ক্যালেন্ডার লোড হচ্ছে...')
            : bi(
                'Select a student to view their attendance calendar.',
                'ক্যালেন্ডার দেখতে একজন শিক্ষার্থী নির্বাচন করুন।',
              )}
        </div>
      )}
    </div>
  );
}
