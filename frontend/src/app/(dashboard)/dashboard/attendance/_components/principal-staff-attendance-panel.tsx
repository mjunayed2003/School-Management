'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import {
  PeopleDeskAttendanceCalendar,
  type CalendarAttendanceRecord,
  type CalendarHolidayItem,
  type CalendarRecordStatus,
} from '@/components/attendance/peopledesk-attendance-calendar';

type StaffStatus = 'PRESENT' | 'LATE' | 'ON_LEAVE' | 'ABSENT' | 'HALF_DAY' | 'HOLIDAY';
type RoleFilter = 'ALL' | 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';
type PanelMode = 'daily' | 'calendar' | 'summary';

interface StaffCalendarResponse {
  staff: {
    userId: string | null;
    teacherId: string | null;
    name: string;
    nameBn: string | null;
    email: string | null;
    role: string;
    designation: string;
  };
  range: { from: string; to: string };
  weeklyOffDays: string[];
  holidays: CalendarHolidayItem[];
  summary: StaffAttendanceCounts;
  records: CalendarAttendanceRecord[];
}

interface StaffAttendanceCounts {
  presentDays: number;
  lateDays: number;
  onLeaveDays: number;
  absentDays: number;
  halfDayDays: number;
  holidayDays: number;
  totalMarkedDays: number;
  attendancePercentage: number;
}

interface RosterStaffItem {
  staffKey: string;
  userId: string | null;
  teacherId: string | null;
  name: string;
  nameBn: string | null;
  email: string | null;
  role: 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';
  rawRole: string;
  designation: string;
  record: {
    id: string;
    status: StaffStatus;
    checkInTime: string | null;
    checkOutTime: string | null;
    remarks: string | null;
    markMethod: string;
    updatedAt: string;
  } | null;
  monthSummary: StaffAttendanceCounts;
}

interface RosterResponse {
  date: string;
  month: string;
  roleFilter: RoleFilter;
  totals: {
    totalStaff: number;
    marked: number;
    unmarked: number;
    present: number;
    late: number;
    onLeave: number;
    absent: number;
    halfDay: number;
    holiday: number;
  };
  staff: RosterStaffItem[];
}

interface SummaryResponse {
  from: string;
  to: string;
  roleFilter: RoleFilter;
  totalStaff: number;
  overall: StaffAttendanceCounts;
  staff: Array<{
    staffKey: string;
    userId: string | null;
    teacherId: string | null;
    name: string;
    nameBn: string | null;
    email: string | null;
    role: 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';
    designation: string;
    summary: StaffAttendanceCounts;
  }>;
}

const ROLE_BADGE_CLASSES: Record<'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN', string> = {
  TEACHER: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  ACCOUNTANT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  LIBRARIAN: 'bg-amber-100 text-amber-800 border-amber-200',
};

const STATUS_BUTTONS: Array<{
  value: StaffStatus;
  labelEn: string;
  labelBn: string;
  activeClass: string;
}> = [
  {
    value: 'PRESENT',
    labelEn: 'Present',
    labelBn: 'উপস্থিত',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    value: 'LATE',
    labelEn: 'Late',
    labelBn: 'বিলম্ব',
    activeClass: 'bg-amber-500 text-white border-amber-500',
  },
  {
    value: 'ON_LEAVE',
    labelEn: 'Leave',
    labelBn: 'ছুটি',
    activeClass: 'bg-sky-600 text-white border-sky-600',
  },
  {
    value: 'ABSENT',
    labelEn: 'Absent',
    labelBn: 'অনুপস্থিত',
    activeClass: 'bg-rose-600 text-white border-rose-600',
  },
  {
    value: 'HALF_DAY',
    labelEn: 'Half Day',
    labelBn: 'অর্ধদিবস',
    activeClass: 'bg-purple-600 text-white border-purple-600',
  },
];

export function PrincipalStaffAttendancePanel() {
  const { bi, locale } = useDashboardI18n();
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [mode, setMode] = useState<PanelMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [roster, setRoster] = useState<RosterResponse | null>(null);
  const [summaryData, setSummaryData] = useState<SummaryResponse | null>(null);
  const [selectedStaffKey, setSelectedStaffKey] = useState<string>('');
  const [calendarData, setCalendarData] = useState<StaffCalendarResponse | null>(null);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, StaffStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadRoster = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.get<RosterResponse>(
        `/api/v1/attendance/staff/roster?date=${encodeURIComponent(selectedDate)}&role=${roleFilter}`,
      );
      setRoster(data);
      if (!selectedStaffKey && data.staff.length > 0) {
        setSelectedStaffKey(data.staff[0]!.staffKey);
      }
      const nextStatuses: Record<string, StaffStatus> = {};
      const nextRemarks: Record<string, string> = {};
      for (const s of data.staff) {
        if (s.record?.status) {
          nextStatuses[s.staffKey] = s.record.status;
        }
        nextRemarks[s.staffKey] = s.record?.remarks ?? '';
      }
      setDraftStatuses(nextStatuses);
      setDraftRemarks(nextRemarks);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load staff roster.', 'স্টাফ তালিকা লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate, roleFilter, selectedStaffKey, bi]);

  const loadStaffCalendar = useCallback(async () => {
    const member = roster?.staff.find((s) => s.staffKey === selectedStaffKey);
    if (!member) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ month: selectedMonth });
      if (member.userId) qs.set('userId', member.userId);
      else if (member.teacherId) qs.set('teacherId', member.teacherId);
      const data = await apiClient.get<StaffCalendarResponse>(
        `/api/v1/attendance/staff/calendar?${qs.toString()}`,
      );
      setCalendarData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load staff calendar.', 'স্টাফ ক্যালেন্ডার লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [roster?.staff, selectedStaffKey, selectedMonth, bi]);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.get<SummaryResponse>(
        `/api/v1/attendance/staff/summary?month=${encodeURIComponent(selectedMonth)}&role=${roleFilter}`,
      );
      setSummaryData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load staff attendance summary.', 'স্টাফ উপস্থিতি সারসংক্ষেপ লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, roleFilter, bi]);

  useEffect(() => {
    if (mode === 'daily') {
      void loadRoster();
    } else if (mode === 'summary') {
      void loadSummary();
    } else if (mode === 'calendar') {
      if (!roster) {
        void loadRoster();
      } else {
        void loadStaffCalendar();
      }
    }
  }, [mode, loadRoster, loadSummary, loadStaffCalendar, roster]);

  const handleMarkAllPresent = () => {
    if (!roster) return;
    const updated: Record<string, StaffStatus> = { ...draftStatuses };
    for (const s of roster.staff) {
      if (!updated[s.staffKey]) {
        updated[s.staffKey] = 'PRESENT';
      }
    }
    setDraftStatuses(updated);
  };

  const handleSaveBulk = async () => {
    if (!roster) return;
    const records = roster.staff
      .filter((s) => Boolean(draftStatuses[s.staffKey]))
      .map((s) => ({
        ...(s.userId ? { userId: s.userId } : {}),
        ...(s.teacherId ? { teacherId: s.teacherId } : {}),
        status: draftStatuses[s.staffKey]!,
        ...(draftRemarks[s.staffKey]?.trim() ? { remarks: draftRemarks[s.staffKey]!.trim() } : {}),
      }));

    if (records.length === 0) {
      setErrorMsg(
        bi(
          'Select a status for at least one staff member before saving.',
          'সংরক্ষণের আগে অন্তত একজন স্টাফের উপস্থিতি স্ট্যাটাস নির্বাচন করুন।',
        ),
      );
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.post<{ savedCount: number }>('/api/v1/attendance/staff/bulk', {
        date: selectedDate,
        records,
      });
      setSuccessMsg(
        bi(
          `Saved manual attendance for ${res.savedCount} staff members.`,
          `${formatDigits(res.savedCount, locale)} জন স্টাফের ম্যানুয়াল উপস্থিতি সংরক্ষিত হয়েছে।`,
        ),
      );
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to save staff attendance.', 'স্টাফ উপস্থিতি সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const roleLabel = (role: 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN') => {
    if (role === 'TEACHER') return bi('Teacher', 'শিক্ষক');
    if (role === 'ACCOUNTANT') return bi('Accountant', 'হিসাবরক্ষক');
    return bi('Librarian', 'গ্রন্থাগারিক');
  };

  const matchesStaffSearch = (item: {
    name: string;
    nameBn?: string | null;
    email?: string | null;
    userId?: string | null;
    teacherId?: string | null;
    role: string;
    designation: string;
  }) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      item.name,
      item.nameBn,
      item.email,
      item.userId,
      item.teacherId,
      item.role,
      item.designation,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  };

  const filteredRosterStaff = (roster?.staff ?? []).filter(matchesStaffSearch);
  const filteredSummaryStaff = (summaryData?.staff ?? []).filter(matchesStaffSearch);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {bi(
              'Principal-Only Staff Attendance (Teachers, Accountants & Librarians)',
              'অধ্যক্ষ-নিয়ন্ত্রিত স্টাফ উপস্থিতি (শিক্ষক, হিসাবরক্ষক ও গ্রন্থাগারিক)',
            )}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Manual attendance exclusively recorded by the Principal. Each staff member can view their own Present, Late, Leave, and Absent records in their account.',
              'শুধুমাত্র অধ্যক্ষ ম্যানুয়ালভাবে শিক্ষক, হিসাবরক্ষক ও গ্রন্থাগারিকের উপস্থিতি নিতে পারবেন। প্রত্যেকে নিজ অ্যাকাউন্টে নিজের উপস্থিতি, বিলম্ব ও ছুটির রেকর্ড দেখতে পারবেন।',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('daily')}
            className={`px-3 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
              mode === 'daily'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {bi('Daily Roll-Call', 'দৈনিক হাজিরা')}
          </button>
          <button
            type="button"
            onClick={() => setMode('calendar')}
            className={`px-3 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
              mode === 'calendar'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {bi('Calendar, Leave & Swap', 'ক্যালেন্ডার, ছুটি ও সোয়াপ')}
          </button>
          <button
            type="button"
            onClick={() => setMode('summary')}
            className={`px-3 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
              mode === 'summary'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {bi('Monthly Record (Days Count)', 'মাসিক উপস্থিতি রেকর্ড')}
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          {mode === 'daily' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {bi('Date', 'তারিখ')}
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {bi('Month', 'মাস')}
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Role Filter', 'পদবি ফিল্টার')}
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="ALL">{bi('All Staff', 'সকল স্টাফ')}</option>
              <option value="TEACHER">{bi('Teachers', 'শিক্ষক')}</option>
              <option value="ACCOUNTANT">{bi('Accountants', 'হিসাবরক্ষক')}</option>
              <option value="LIBRARIAN">{bi('Librarians', 'গ্রন্থাগারিক')}</option>
            </select>
          </div>

          <div className="min-w-[220px] flex-1">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Search by Name, ID or Role', 'নাম, আইডি বা পদবি দিয়ে খুঁজুন')}
            </label>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi(
                'Name, ID, email or designation...',
                'নাম, আইডি, ইমেইল বা পদবি লিখুন...',
              )}
              className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-[#2E7D32]"
            />
          </div>
        </div>

        {mode === 'daily' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
            >
              {bi('Mark Unmarked Present', 'বাকিদের উপস্থিত দিন')}
            </button>
            <button
              type="button"
              onClick={() => void handleSaveBulk()}
              disabled={isSaving || isLoading}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-brand-primary text-white hover:opacity-95 disabled:opacity-50"
            >
              {isSaving
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : bi('Save Staff Attendance', 'উপস্থিতি সংরক্ষণ করুন')}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {successMsg}
        </div>
      )}

      {/* DAILY MODE */}
      {mode === 'daily' && (
        <div className="space-y-4">
          {roster && (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <div className="text-xs text-slate-500">{bi('Total Staff', 'মোট স্টাফ')}</div>
                <div className="text-lg font-bold text-slate-900">
                  {formatDigits(roster.totals.totalStaff, locale)}
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                <div className="text-xs text-emerald-700">{bi('Present', 'উপস্থিত')}</div>
                <div className="text-lg font-bold text-emerald-900">
                  {formatDigits(roster.totals.present, locale)}
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <div className="text-xs text-amber-700">{bi('Late', 'বিলম্ব')}</div>
                <div className="text-lg font-bold text-amber-900">
                  {formatDigits(roster.totals.late, locale)}
                </div>
              </div>
              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                <div className="text-xs text-sky-700">{bi('On Leave', 'ছুটিতে')}</div>
                <div className="text-lg font-bold text-sky-900">
                  {formatDigits(roster.totals.onLeave, locale)}
                </div>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
                <div className="text-xs text-rose-700">{bi('Absent', 'অনুপস্থিত')}</div>
                <div className="text-lg font-bold text-rose-900">
                  {formatDigits(roster.totals.absent, locale)}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-xs text-slate-600">{bi('Unmarked', 'অচিহ্নিত')}</div>
                <div className="text-lg font-bold text-slate-800">
                  {formatDigits(roster.totals.unmarked, locale)}
                </div>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {isLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {bi('Loading staff roster...', 'স্টাফ তালিকা লোড হচ্ছে...')}
              </div>
            ) : !roster || roster.staff.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {bi(
                  'No active Teachers, Accountants, or Librarians found for this filter.',
                  'এই ফিল্টারে কোনো সক্রিয় শিক্ষক, হিসাবরক্ষক বা গ্রন্থাগারিক পাওয়া যায়নি।',
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{bi('Staff Member', 'স্টাফ')}</th>
                      <th className="px-4 py-3 font-semibold">{bi('Role', 'পদবি')}</th>
                      <th className="px-4 py-3 font-semibold">{bi('This Month', 'চলতি মাস')}</th>
                      <th className="px-4 py-3 font-semibold">
                        {bi('Manual Status', 'ম্যানুয়াল উপস্থিতি')}
                      </th>
                      <th className="px-4 py-3 font-semibold">{bi('Remarks', 'মন্তব্য')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRosterStaff.map((member) => {
                      const currentStatus = draftStatuses[member.staffKey];
                      return (
                        <tr key={member.staffKey} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{member.name}</div>
                            {member.nameBn && (
                              <div className="text-xs text-slate-500">{member.nameBn}</div>
                            )}
                            <div className="text-xs text-slate-400">{member.designation}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full border ${ROLE_BADGE_CLASSES[member.role]}`}
                            >
                              {roleLabel(member.role)}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                            <span className="text-emerald-700 font-semibold">
                              P:{formatDigits(member.monthSummary.presentDays, locale)}
                            </span>{' '}
                            ·{' '}
                            <span className="text-amber-700 font-semibold">
                              L:{formatDigits(member.monthSummary.lateDays, locale)}
                            </span>{' '}
                            ·{' '}
                            <span className="text-sky-700 font-semibold">
                              LV:{formatDigits(member.monthSummary.onLeaveDays, locale)}
                            </span>{' '}
                            ·{' '}
                            <span className="text-rose-700 font-semibold">
                              A:{formatDigits(member.monthSummary.absentDays, locale)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {STATUS_BUTTONS.map((btn) => {
                                const isActive = currentStatus === btn.value;
                                return (
                                  <button
                                    key={btn.value}
                                    type="button"
                                    onClick={() =>
                                      setDraftStatuses((prev) => ({
                                        ...prev,
                                        [member.staffKey]: btn.value,
                                      }))
                                    }
                                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                                      isActive
                                        ? btn.activeClass
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                  >
                                    {bi(btn.labelEn, btn.labelBn)}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              maxLength={255}
                              value={draftRemarks[member.staffKey] ?? ''}
                              onChange={(e) =>
                                setDraftRemarks((prev) => ({
                                  ...prev,
                                  [member.staffKey]: e.target.value,
                                }))
                              }
                              placeholder={bi('Optional note...', 'ঐচ্ছিক মন্তব্য...')}
                              className="w-full min-w-[150px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CALENDAR, MANUAL PRESENT, GRANT LEAVE & OFFDAY SWAP MODE */}
      {mode === 'calendar' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {bi(
                  'Select Teacher / Accountant / Librarian',
                  'শিক্ষক / হিসাবরক্ষক / গ্রন্থাগারিক নির্বাচন করুন',
                )}
              </label>
              <select
                value={selectedStaffKey}
                onChange={(e) => setSelectedStaffKey(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
              >
                {filteredRosterStaff.map((member) => (
                  <option key={member.staffKey} value={member.staffKey}>
                    {member.name} ({roleLabel(member.role)} — {member.designation})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void loadStaffCalendar()}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              {bi('Refresh Calendar', 'রিফ্রেশ')}
            </button>
          </div>

          {calendarData && (
            <PeopleDeskAttendanceCalendar
              mode="staff"
              titleEn={`${calendarData.staff.name} — Attendance Calendar`}
              titleBn={`${calendarData.staff.nameBn || calendarData.staff.name} — উপস্থিতি ক্যালেন্ডার`}
              subtitle={`${calendarData.staff.designation} (${calendarData.staff.role})`}
              month={selectedMonth}
              onMonthChange={setSelectedMonth}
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
                  await apiClient.post('/api/v1/attendance/staff', {
                    ...(calendarData.staff.userId ? { userId: calendarData.staff.userId } : {}),
                    ...(calendarData.staff.teacherId
                      ? { teacherId: calendarData.staff.teacherId }
                      : {}),
                    date: payload.date,
                    status: payload.status as StaffStatus,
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
                  await loadStaffCalendar();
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
                      `${formatDigits(res.daysGranted, locale)} দিনের ছুটি/অফডে সফলভাবে যুক্ত হয়েছে।`,
                    ),
                  );
                  await loadStaffCalendar();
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
                      `${payload.sourceDate} ↔ ${payload.targetDate} সফলভাবে সোয়াপ করা হয়েছে।`,
                    ),
                  );
                  await loadStaffCalendar();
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
          )}
        </div>
      )}

      {/* SUMMARY MODE (Per-staff day counts) */}
      {mode === 'summary' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {bi('Loading monthly summary...', 'মাসিক উপস্থিতি সারসংক্ষেপ লোড হচ্ছে...')}
            </div>
          ) : !summaryData || summaryData.staff.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {bi(
                'No staff attendance records found for this month.',
                'এই মাসের কোনো স্টাফ উপস্থিতি রেকর্ড পাওয়া যায়নি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{bi('Staff Member', 'স্টাফ')}</th>
                    <th className="px-4 py-3 font-semibold">{bi('Role', 'পদবি')}</th>
                    <th className="px-4 py-3 font-semibold text-center text-emerald-700">
                      {bi('Present', 'উপস্থিত')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-center text-amber-700">
                      {bi('Late', 'বিলম্ব')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-center text-sky-700">
                      {bi('On Leave', 'ছুটি')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-center text-rose-700">
                      {bi('Absent', 'অনুপস্থিত')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-center text-purple-700">
                      {bi('Half Day', 'অর্ধদিবস')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-center">
                      {bi('Total Days', 'মোট দিন')}
                    </th>
                    <th className="px-4 py-3 font-semibold text-right">
                      {bi('Attendance %', 'হার %')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSummaryStaff.map((row) => (
                    <tr key={row.staffKey} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{row.name}</div>
                        {row.nameBn && <div className="text-xs text-slate-500">{row.nameBn}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full border ${ROLE_BADGE_CLASSES[row.role]}`}
                        >
                          {roleLabel(row.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-emerald-700">
                        {formatDigits(row.summary.presentDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-amber-700">
                        {formatDigits(row.summary.lateDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-sky-700">
                        {formatDigits(row.summary.onLeaveDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-rose-700">
                        {formatDigits(row.summary.absentDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-purple-700">
                        {formatDigits(row.summary.halfDayDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-slate-800">
                        {formatDigits(row.summary.totalMarkedDays, locale)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatDigits(`${row.summary.attendancePercentage}%`, locale)}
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
