'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import {
  PeopleDeskAttendanceCalendar,
  type CalendarAttendanceRecord,
  type CalendarHolidayItem,
  type CalendarRecordStatus,
  type CalendarSummaryCounts,
} from '@/components/attendance/peopledesk-attendance-calendar';
import { MyStaffAttendanceView } from '@/components/attendance/my-staff-attendance-view';
import {
  AttendanceSetupPanel,
  formatTime12h,
} from '../attendance/_components/attendance-setup-panel';
import { DailyOperationsPanel } from '../attendance/_components/daily-operations-panel';
import { StudentCalendarPanel } from '../attendance/_components/student-calendar-panel';

export type HubTab =
  'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN' | 'STUDENT' | 'OPERATIONS' | 'SELF' | 'SETUP';

interface RosterMember {
  staffKey: string;
  userId: string | null;
  teacherId: string | null;
  name: string;
  nameBn: string | null;
  role: 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';
  designation: string;
}

interface StaffCalendarApi {
  staff: {
    userId: string | null;
    teacherId: string | null;
    name: string;
    nameBn: string | null;
    role: string;
    designation: string;
  };
  shift?: {
    shiftName: string;
    startTime: string;
    endTime: string;
    weeklyOffDays: string[];
    useInstitutionOffDays: boolean;
    isCustom: boolean;
  };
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

export function DashboardAttendanceHub({ initialTab }: { initialTab?: HubTab } = {}) {
  const { user } = useAuth();
  const { bi, locale } = useDashboardI18n();
  const role = (user?.role ?? '').toUpperCase();
  const isPrincipal =
    role === 'PRINCIPAL' ||
    role === 'HEADMASTER' ||
    role === 'ADMIN' ||
    role === 'SUPER_ADMIN' ||
    role === 'OWNER';
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';

  const defaultTab: HubTab =
    initialTab ?? (isPrincipal ? 'TEACHER' : isTeacher ? 'STUDENT' : 'SELF');
  const [activeTab, setActiveTab] = useState<HubTab>(defaultTab);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  useEffect(() => {
    if (
      !isPrincipal &&
      (activeTab === 'TEACHER' ||
        activeTab === 'ACCOUNTANT' ||
        activeTab === 'LIBRARIAN' ||
        activeTab === 'SETUP')
    ) {
      setActiveTab(isTeacher ? 'STUDENT' : 'SELF');
    }
  }, [isPrincipal, isTeacher, activeTab]);

  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [staffSearch, setStaffSearch] = useState<string>('');
  const [selectedStaffKey, setSelectedStaffKey] = useState<string>('');
  const [calendarData, setCalendarData] = useState<StaffCalendarApi | null>(null);

  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isStaffTab =
    activeTab === 'TEACHER' || activeTab === 'ACCOUNTANT' || activeTab === 'LIBRARIAN';

  const loadRoster = useCallback(async () => {
    if (!isStaffTab) return;
    setIsLoadingRoster(true);
    setErrorMsg(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await apiClient.get<{ staff?: RosterMember[] }>(
        `/api/v1/attendance/staff/roster?date=${encodeURIComponent(today)}&role=${activeTab}`,
      );
      const list = res?.staff ?? [];
      setRoster(list);
      if (list.length > 0) {
        setSelectedStaffKey(list[0]!.staffKey);
      } else {
        setSelectedStaffKey('');
        setCalendarData(null);
      }
    } catch {
      setRoster([]);
      setSelectedStaffKey('');
      setCalendarData(null);
    } finally {
      setIsLoadingRoster(false);
    }
  }, [activeTab, isStaffTab]);

  const loadCalendar = useCallback(async () => {
    if (!isStaffTab || !selectedStaffKey) return;
    const member = roster.find((m) => m.staffKey === selectedStaffKey);
    if (!member) return;
    setIsLoadingCalendar(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ month });
      if (member.userId) qs.set('userId', member.userId);
      else if (member.teacherId) qs.set('teacherId', member.teacherId);
      const data = await apiClient.get<StaffCalendarApi>(
        `/api/v1/attendance/staff/calendar?${qs.toString()}`,
      );
      setCalendarData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load attendance calendar.', 'উপস্থিতি ক্যালেন্ডার লোড করা যায়নি।'),
      );
    } finally {
      setIsLoadingCalendar(false);
    }
  }, [isStaffTab, selectedStaffKey, roster, month, bi]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const filteredRoster = roster.filter((m) => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return true;
    return [m.name, m.nameBn, m.userId, m.teacherId, m.designation, m.role]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  useEffect(() => {
    if (
      isStaffTab &&
      filteredRoster.length > 0 &&
      !filteredRoster.some((m) => m.staffKey === selectedStaffKey)
    ) {
      setSelectedStaffKey(filteredRoster[0]!.staffKey);
    }
  }, [isStaffTab, filteredRoster, selectedStaffKey]);

  const tabs: Array<{ id: HubTab; en: string; bn: string }> = [
    ...(isPrincipal
      ? [
          { id: 'TEACHER' as const, en: 'Teachers', bn: 'শিক্ষক' },
          { id: 'ACCOUNTANT' as const, en: 'Accountants', bn: 'হিসাবরক্ষক' },
          { id: 'LIBRARIAN' as const, en: 'Librarians', bn: 'গ্রন্থাগারিক' },
        ]
      : []),
    ...(isPrincipal || isTeacher
      ? [
          { id: 'STUDENT' as const, en: 'Students', bn: 'শিক্ষার্থী' },
          { id: 'OPERATIONS' as const, en: 'Roll Call, ID & QR', bn: 'রোল কল, আইডি ও QR' },
        ]
      : []),
    { id: 'SELF' as const, en: 'My Calendar', bn: 'আমার ক্যালেন্ডার' },
    ...(isPrincipal
      ? [{ id: 'SETUP' as const, en: 'Shifts, Offdays & Holidays', bn: 'শিফট, ছুটি ও হলিডে' }]
      : []),
  ];

  return (
    <div className="space-y-4">
      {/* Switcher Header */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {bi(
              'Attendance Calendar Center (Teachers, Accountants, Librarians & Students)',
              'উপস্থিতি ক্যালেন্ডার সেন্টার (শিক্ষক, হিসাবরক্ষক, গ্রন্থাগারিক ও শিক্ষার্থী)',
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Switch tabs to view any Teacher, Accountant, Librarian, or Student calendar, mark manual attendance, grant leave, or swap offdays.',
              'যেকোনো শিক্ষক, হিসাবরক্ষক, গ্রন্থাগারিক বা শিক্ষার্থীর ক্যালেন্ডার দেখুন, ম্যানুয়াল উপস্থিতি দিন, ছুটি দিন বা অফডে সোয়াপ করুন।',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
              }`}
            >
              {bi(tab.en, tab.bn)}
            </button>
          ))}
        </div>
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

      {/* Staff Tabs: Teacher / Accountant / Librarian */}
      {isStaffTab && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {bi('Search by Name, ID or Designation', 'নাম, আইডি বা পদবি দিয়ে খুঁজুন')}
              </label>
              <input
                type="search"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder={bi('Type name, ID or designation...', 'নাম, আইডি বা পদবি লিখুন...')}
                className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-[#2E7D32]"
              />
            </div>
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {activeTab === 'TEACHER'
                  ? bi('Select Teacher', 'শিক্ষক নির্বাচন করুন')
                  : activeTab === 'ACCOUNTANT'
                    ? bi('Select Accountant', 'হিসাবরক্ষক নির্বাচন করুন')
                    : bi('Select Librarian', 'গ্রন্থাগারিক নির্বাচন করুন')}
              </label>
              <select
                value={selectedStaffKey}
                onChange={(e) => setSelectedStaffKey(e.target.value)}
                disabled={isLoadingRoster || filteredRoster.length === 0}
                className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
              >
                {filteredRoster.length === 0 ? (
                  <option value="">
                    {isLoadingRoster
                      ? bi('Loading...', 'লোড হচ্ছে...')
                      : bi('No matching accounts found', 'মিলে যাওয়া কোনো অ্যাকাউন্ট পাওয়া যায়নি')}
                  </option>
                ) : (
                  filteredRoster.map((m) => (
                    <option key={m.staffKey} value={m.staffKey}>
                      {m.name}
                      {m.nameBn ? ` (${m.nameBn})` : ''} — {m.designation}
                    </option>
                  ))
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void loadCalendar()}
              disabled={!selectedStaffKey}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          {calendarData ? (
            <PeopleDeskAttendanceCalendar
              mode="staff"
              titleEn={`${calendarData.staff.name} — Attendance Calendar`}
              titleBn={`${calendarData.staff.nameBn || calendarData.staff.name} — উপস্থিতি ক্যালেন্ডার`}
              subtitle={`${calendarData.staff.designation} (${calendarData.staff.role})${
                calendarData.shift
                  ? ` · ${formatTime12h(calendarData.shift.startTime)}–${formatTime12h(calendarData.shift.endTime)} · ${bi('Off:', 'ছুটি:')} ${
                      calendarData.weeklyOffDays.length > 0
                        ? calendarData.weeklyOffDays.map((d) => d.slice(0, 3)).join(', ')
                        : bi('None', 'নেই')
                    }`
                  : ''
              }`}
              month={month}
              onMonthChange={setMonth}
              weeklyOffDays={calendarData.weeklyOffDays}
              holidays={calendarData.holidays}
              summary={calendarData.summary}
              records={calendarData.records}
              isLoading={isLoadingCalendar}
              editable
              isSaving={isSaving}
              onSaveDay={async (payload) => {
                setIsSaving(true);
                setErrorMsg(null);
                setSuccessMsg(null);
                try {
                  await apiClient.post('/api/v1/attendance/staff', {
                    ...(calendarData.staff.userId ? { userId: calendarData.staff.userId } : {}),
                    ...(calendarData.staff.teacherId
                      ? { teacherId: calendarData.staff.teacherId }
                      : {}),
                    date: payload.date,
                    status: payload.status === 'LEAVE' ? 'ON_LEAVE' : payload.status,
                    ...(payload.checkInTime ? { checkInTime: payload.checkInTime } : {}),
                    ...(payload.checkOutTime ? { checkOutTime: payload.checkOutTime } : {}),
                    ...(payload.remarks ? { remarks: payload.remarks } : {}),
                  });
                  setSuccessMsg(
                    bi(
                      `Saved manual attendance for ${payload.date}.`,
                      `${payload.date} তারিখের ম্যানুয়াল উপস্থিতি সংরক্ষিত হয়েছে।`,
                    ),
                  );
                  await loadCalendar();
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
                    '/api/v1/attendance/staff/leave-grant',
                    {
                      ...(calendarData.staff.userId ? { userId: calendarData.staff.userId } : {}),
                      ...(calendarData.staff.teacherId
                        ? { teacherId: calendarData.staff.teacherId }
                        : {}),
                      startDate: payload.startDate,
                      endDate: payload.endDate,
                      status: payload.status === 'HOLIDAY' ? 'HOLIDAY' : 'ON_LEAVE',
                      ...(payload.reason ? { reason: payload.reason } : {}),
                    },
                  );
                  setSuccessMsg(
                    bi(
                      `Granted ${res.daysGranted} day(s) of leave/offday.`,
                      `${formatDigits(res.daysGranted, locale)} দিনের ছুটি সফলভাবে যুক্ত হয়েছে।`,
                    ),
                  );
                  await loadCalendar();
                } catch (err) {
                  setErrorMsg(
                    err instanceof ApiClientError
                      ? err.message
                      : bi('Failed to grant leave.', 'ছুটি প্রদান করা যায়নি।'),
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
                  await apiClient.post('/api/v1/attendance/staff/swap-day', {
                    ...(calendarData.staff.userId ? { userId: calendarData.staff.userId } : {}),
                    ...(calendarData.staff.teacherId
                      ? { teacherId: calendarData.staff.teacherId }
                      : {}),
                    sourceDate: payload.sourceDate,
                    targetDate: payload.targetDate,
                    sourceNewStatus: (payload.sourceNewStatus === 'LEAVE'
                      ? 'ON_LEAVE'
                      : payload.sourceNewStatus) as CalendarRecordStatus,
                    targetNewStatus: (payload.targetNewStatus === 'LEAVE'
                      ? 'ON_LEAVE'
                      : payload.targetNewStatus) as CalendarRecordStatus,
                    ...(payload.reason ? { reason: payload.reason } : {}),
                  });
                  setSuccessMsg(
                    bi(
                      `Swapped ${payload.sourceDate} ↔ ${payload.targetDate} successfully.`,
                      `${payload.sourceDate} ↔ ${payload.targetDate} সফলভাবে সোয়াপ হয়েছে।`,
                    ),
                  );
                  await loadCalendar();
                } catch (err) {
                  setErrorMsg(
                    err instanceof ApiClientError
                      ? err.message
                      : bi('Failed to swap days.', 'তারিখ সোয়াপ করা যায়নি।'),
                  );
                } finally {
                  setIsSaving(false);
                }
              }}
            />
          ) : (
            <PeopleDeskAttendanceCalendar
              mode="staff"
              titleEn="Attendance Calendar"
              titleBn="উপস্থিতি ক্যালেন্ডার"
              subtitle={
                isLoadingRoster || isLoadingCalendar
                  ? bi('Loading attendance calendar...', 'উপস্থিতি ক্যালেন্ডার লোড হচ্ছে...')
                  : bi(
                      'Add an account with this role in Users & Audit Logs or People to start marking attendance.',
                      'এই পদবির একজন সদস্য যোগ করলে এখানে তার ক্যালেন্ডার দেখা যাবে।',
                    )
              }
              month={month}
              onMonthChange={setMonth}
              summary={EMPTY_SUMMARY}
              records={[]}
              isLoading={isLoadingRoster || isLoadingCalendar}
              editable={false}
            />
          )}
        </div>
      )}

      {/* Student Tab */}
      {activeTab === 'STUDENT' && <StudentCalendarPanel />}

      {/* Roll Call, ID Card Scan, Rotating QR, Leave Approvals & Daily Reports */}
      {activeTab === 'OPERATIONS' && <DailyOperationsPanel />}

      {/* Principal's Own Calendar Tab */}
      {activeTab === 'SELF' && <MyStaffAttendanceView compact />}

      {/* Principal's Shifts, Weekly Offdays & Holiday Setup Tab */}
      {activeTab === 'SETUP' && isPrincipal && (
        <AttendanceSetupPanel onSettingsUpdated={() => void loadCalendar()} />
      )}
    </div>
  );
}
