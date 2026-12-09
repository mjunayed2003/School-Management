'use client';

import React, { useMemo, useState } from 'react';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

export type CalendarRecordStatus =
  'PRESENT' | 'LATE' | 'ON_LEAVE' | 'LEAVE' | 'ABSENT' | 'HALF_DAY' | 'HOLIDAY';

export interface CalendarAttendanceRecord {
  id: string;
  date: string;
  status: CalendarRecordStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  remarks?: string | null;
  markMethod?: string;
}

export interface CalendarHolidayItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description?: string | null;
}

export interface CalendarSummaryCounts {
  presentDays: number;
  lateDays: number;
  onLeaveDays: number;
  absentDays: number;
  halfDayDays: number;
  holidayDays: number;
  totalMarkedDays: number;
  attendancePercentage: number;
}

export interface PeopleDeskAttendanceCalendarProps {
  mode: 'staff' | 'student';
  titleEn?: string | undefined;
  titleBn?: string | undefined;
  subtitle?: string | undefined;
  month: string;
  onMonthChange: (nextMonth: string) => void;
  weeklyOffDays?: string[];
  holidays?: CalendarHolidayItem[];
  summary: CalendarSummaryCounts;
  records: CalendarAttendanceRecord[];
  isLoading?: boolean;
  editable?: boolean;
  isSaving?: boolean;
  onSaveDay?: (payload: {
    date: string;
    status: CalendarRecordStatus;
    checkInTime?: string;
    checkOutTime?: string;
    remarks?: string;
  }) => Promise<void>;
  onGrantLeave?: (payload: {
    startDate: string;
    endDate: string;
    status: 'LEAVE' | 'ON_LEAVE' | 'HOLIDAY';
    reason?: string;
  }) => Promise<void>;
  onSwapDay?: (payload: {
    sourceDate: string;
    targetDate: string;
    sourceNewStatus: CalendarRecordStatus;
    targetNewStatus: CalendarRecordStatus;
    reason?: string;
  }) => Promise<void>;
}

const WEEKDAY_KEYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

const STATUS_META: Record<
  CalendarRecordStatus,
  { en: string; bn: string; pillClass: string; btnActive: string }
> = {
  PRESENT: {
    en: 'Present',
    bn: 'উপস্থিত',
    pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
    btnActive: 'bg-[#2E7D32] text-white border-[#2E7D32]',
  },
  LATE: {
    en: 'Late',
    bn: 'বিলম্ব',
    pillClass: 'bg-amber-50 text-amber-700 border border-amber-200/80',
    btnActive: 'bg-amber-500 text-white border-amber-500',
  },
  ON_LEAVE: {
    en: 'Leave',
    bn: 'ছুটি',
    pillClass: 'bg-violet-50 text-violet-700 border border-violet-200/80',
    btnActive: 'bg-violet-600 text-white border-violet-600',
  },
  LEAVE: {
    en: 'Leave',
    bn: 'ছুটি',
    pillClass: 'bg-violet-50 text-violet-700 border border-violet-200/80',
    btnActive: 'bg-violet-600 text-white border-violet-600',
  },
  ABSENT: {
    en: 'Absent',
    bn: 'অনুপস্থিত',
    pillClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    btnActive: 'bg-rose-600 text-white border-rose-600',
  },
  HALF_DAY: {
    en: 'Half Day',
    bn: 'অর্ধদিবস',
    pillClass: 'bg-sky-50 text-sky-700 border border-sky-200/80',
    btnActive: 'bg-sky-600 text-white border-sky-600',
  },
  HOLIDAY: {
    en: 'Offday / Holiday',
    bn: 'ছুটি / অফডে',
    pillClass: 'bg-slate-100 text-slate-600 border border-slate-200',
    btnActive: 'bg-slate-700 text-white border-slate-700',
  },
};

export function PeopleDeskAttendanceCalendar({
  mode,
  titleEn = 'Attendance Calendar',
  titleBn = 'উপস্থিতি ক্যালেন্ডার',
  subtitle,
  month,
  onMonthChange,
  weeklyOffDays = ['FRIDAY', 'SATURDAY'],
  holidays = [],
  summary,
  records,
  isLoading = false,
  editable = false,
  isSaving = false,
  onSaveDay,
  onGrantLeave,
  onSwapDay,
}: PeopleDeskAttendanceCalendarProps) {
  const { bi, locale } = useDashboardI18n();
  const leaveStatusValue: 'ON_LEAVE' | 'LEAVE' = mode === 'staff' ? 'ON_LEAVE' : 'LEAVE';

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeActionDrawer, setActiveActionDrawer] = useState<'none' | 'leave' | 'swap'>('none');

  // Day edit draft
  const [draftStatus, setDraftStatus] = useState<CalendarRecordStatus>('PRESENT');
  const [draftCheckIn, setDraftCheckIn] = useState<string>('');
  const [draftCheckOut, setDraftCheckOut] = useState<string>('');
  const [draftRemarks, setDraftRemarks] = useState<string>('');

  // Multi-day Leave Grant draft
  const [leaveStart, setLeaveStart] = useState<string>(`${month}-01`);
  const [leaveEnd, setLeaveEnd] = useState<string>(`${month}-01`);
  const [leaveGrantType, setLeaveGrantType] = useState<'LEAVE' | 'ON_LEAVE' | 'HOLIDAY'>(
    leaveStatusValue,
  );
  const [leaveReason, setLeaveReason] = useState<string>('');

  // Offday / Leave Swap draft
  const [swapSourceDate, setSwapSourceDate] = useState<string>(`${month}-01`);
  const [swapTargetDate, setSwapTargetDate] = useState<string>(`${month}-02`);
  const [swapSourceStatus, setSwapSourceStatus] = useState<CalendarRecordStatus>('PRESENT');
  const [swapTargetStatus, setSwapTargetStatus] = useState<CalendarRecordStatus>('HOLIDAY');
  const [swapReason, setSwapReason] = useState<string>('');

  const offDaySet = useMemo(
    () => new Set(weeklyOffDays.map((d) => d.toUpperCase())),
    [weeklyOffDays],
  );

  const holidayByDate = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of holidays) {
      const start = new Date(`${h.startDate}T00:00:00.000Z`);
      const end = new Date(`${h.endDate}T00:00:00.000Z`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
      const cur = new Date(start.getTime());
      let guard = 0;
      while (cur <= end && guard < 62) {
        map.set(cur.toISOString().slice(0, 10), h.name);
        cur.setUTCDate(cur.getUTCDate() + 1);
        guard += 1;
      }
    }
    return map;
  }, [holidays]);

  const recordByDate = useMemo(() => {
    const map = new Map<string, CalendarAttendanceRecord>();
    for (const r of records) {
      map.set(r.date, r);
    }
    return map;
  }, [records]);

  const calendarCells = useMemo(() => {
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr) || new Date().getUTCFullYear();
    const monthIdx = (Number(monthStr) || 1) - 1;
    const firstWeekday = new Date(Date.UTC(year, monthIdx, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();

    const cells: Array<{
      dateStr: string | null;
      dayNum: number | null;
      isWeeklyOff: boolean;
      holidayName: string | null;
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ dateStr: null, dayNum: null, isWeeklyOff: false, holidayName: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const wd = (firstWeekday + d - 1) % 7;
      const dateStr = `${yearStr}-${monthStr}-${String(d).padStart(2, '0')}`;
      cells.push({
        dateStr,
        dayNum: d,
        isWeeklyOff: offDaySet.has(WEEKDAY_KEYS[wd]!),
        holidayName: holidayByDate.get(dateStr) ?? null,
      });
    }
    return cells;
  }, [month, offDaySet, holidayByDate]);

  const handleSelectDate = (dateStr: string) => {
    if (selectedDate === dateStr) {
      setSelectedDate(null);
      return;
    }
    setSelectedDate(dateStr);
    const existing = recordByDate.get(dateStr);
    setDraftStatus(existing?.status ?? 'PRESENT');
    setDraftRemarks(existing?.remarks ?? '');
    setDraftCheckIn(existing?.checkInTime ? existing.checkInTime.slice(11, 16) : '');
    setDraftCheckOut(existing?.checkOutTime ? existing.checkOutTime.slice(11, 16) : '');
  };

  const handleSaveSelectedDay = async () => {
    if (!selectedDate || !onSaveDay) return;
    await onSaveDay({
      date: selectedDate,
      status: draftStatus,
      ...(mode === 'staff' && draftCheckIn
        ? { checkInTime: `${selectedDate}T${draftCheckIn}:00.000Z` }
        : {}),
      ...(mode === 'staff' && draftCheckOut
        ? { checkOutTime: `${selectedDate}T${draftCheckOut}:00.000Z` }
        : {}),
      ...(draftRemarks.trim() ? { remarks: draftRemarks.trim() } : {}),
    });
  };

  const handleSubmitLeaveGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onGrantLeave) return;
    await onGrantLeave({
      startDate: leaveStart,
      endDate: leaveEnd,
      status: leaveGrantType,
      ...(leaveReason.trim() ? { reason: leaveReason.trim() } : {}),
    });
    setActiveActionDrawer('none');
    setLeaveReason('');
  };

  const handleSubmitSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSwapDay) return;
    await onSwapDay({
      sourceDate: swapSourceDate,
      targetDate: swapTargetDate,
      sourceNewStatus: swapSourceStatus,
      targetNewStatus: swapTargetStatus,
      ...(swapReason.trim() ? { reason: swapReason.trim() } : {}),
    });
    setActiveActionDrawer('none');
    setSwapReason('');
  };

  const formatDhakaTime = (iso?: string | null) => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Dhaka',
    });
  };

  const formatFriendlyDate = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };

  const statusButtons: CalendarRecordStatus[] = [
    'PRESENT',
    'LATE',
    leaveStatusValue,
    'ABSENT',
    'HALF_DAY',
    'HOLIDAY',
  ];

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (selectedDate && r.date !== selectedDate) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'LEAVE') return r.status === 'LEAVE' || r.status === 'ON_LEAVE';
      return r.status === statusFilter;
    });
  }, [records, selectedDate, statusFilter]);

  const donutSegments = [
    {
      key: 'PRESENT',
      labelEn: 'Present',
      labelBn: 'উপস্থিত',
      value: summary.presentDays,
      color: '#2E7D32',
    },
    { key: 'LATE', labelEn: 'Late', labelBn: 'বিলম্ব', value: summary.lateDays, color: '#F59E0B' },
    {
      key: 'LEAVE',
      labelEn: 'Leave',
      labelBn: 'ছুটি',
      value: summary.onLeaveDays,
      color: '#7C3AED',
    },
    {
      key: 'ABSENT',
      labelEn: 'Absent',
      labelBn: 'অনুপস্থিত',
      value: summary.absentDays,
      color: '#E11D48',
    },
  ];
  const donutTotal = donutSegments.reduce((acc, seg) => acc + seg.value, 0);
  const donutRadius = 46;
  const donutCirc = 2 * Math.PI * donutRadius;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
      {/* Top Toolbar + Colored Vertical-Bar Summary Strip */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">{bi(titleEn, titleBn)}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => {
                onMonthChange(e.target.value);
                setSelectedDate(null);
              }}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-800"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-800"
            >
              <option value="ALL">{bi('All Statuses', 'সকল স্ট্যাটাস')}</option>
              <option value="PRESENT">{bi('Present', 'উপস্থিত')}</option>
              <option value="LATE">{bi('Late', 'বিলম্ব')}</option>
              <option value="LEAVE">{bi('Leave', 'ছুটি')}</option>
              <option value="ABSENT">{bi('Absent', 'অনুপস্থিত')}</option>
              <option value="HALF_DAY">{bi('Half Day', 'অর্ধদিবস')}</option>
              <option value="HOLIDAY">{bi('Offday / Holiday', 'ছুটি / অফডে')}</option>
            </select>

            {editable && onGrantLeave && (
              <button
                type="button"
                onClick={() => {
                  const base = selectedDate ?? `${month}-01`;
                  setLeaveStart(base);
                  setLeaveEnd(base);
                  setActiveActionDrawer((prev) => (prev === 'leave' ? 'none' : 'leave'));
                }}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  activeActionDrawer === 'leave'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100'
                }`}
              >
                {bi('+ Grant Leave / Holiday', '+ ছুটি দিন')}
              </button>
            )}

            {editable && onSwapDay && (
              <button
                type="button"
                onClick={() => {
                  if (selectedDate) setSwapSourceDate(selectedDate);
                  setActiveActionDrawer((prev) => (prev === 'swap' ? 'none' : 'swap'));
                }}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  activeActionDrawer === 'swap'
                    ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                    : 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {bi('⇄ Swap Leave / Offday', '⇄ ছুটি / অফডে সোয়াপ')}
              </button>
            )}
          </div>
        </div>

        {/* PeopleDesk Colored Vertical-Bar Summary Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          <div className="border-l-[3px] border-slate-500 pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.totalMarkedDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Marked', 'মোট দিন')}</div>
          </div>
          <div className="border-l-[3px] border-[#2E7D32] pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.presentDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Present', 'উপস্থিত')}</div>
          </div>
          <div className="border-l-[3px] border-amber-500 pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.lateDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Late', 'বিলম্ব')}</div>
          </div>
          <div className="border-l-[3px] border-sky-500 pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.halfDayDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Half Day', 'অর্ধদিবস')}</div>
          </div>
          <div className="border-l-[3px] border-violet-500 pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.onLeaveDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Leave', 'ছুটি')}</div>
          </div>
          <div className="border-l-[3px] border-rose-500 pl-2.5">
            <div className="text-sm font-bold text-slate-900">
              {formatDigits(summary.absentDays, locale)}
            </div>
            <div className="text-[11px] text-slate-500">{bi('Absent', 'অনুপস্থিত')}</div>
          </div>
        </div>
      </div>

      {/* Action Drawer: Grant Leave / Holiday */}
      {editable && activeActionDrawer === 'leave' && onGrantLeave && (
        <form
          onSubmit={(e) => void handleSubmitLeaveGrant(e)}
          className="p-4 border border-violet-200 bg-violet-50/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-violet-900 uppercase tracking-wider">
              {bi('Grant Leave or Special Offday / Holiday', 'ছুটি বা বিশেষ অফডে প্রদান করুন')}
            </h3>
            <button
              type="button"
              onClick={() => setActiveActionDrawer('none')}
              className="text-xs text-slate-500 hover:text-slate-800 px-2 py-0.5"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Start Date', 'শুরুর তারিখ')}
              </label>
              <input
                type="date"
                required
                value={leaveStart}
                onChange={(e) => setLeaveStart(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('End Date', 'শেষ তারিখ')}
              </label>
              <input
                type="date"
                required
                value={leaveEnd}
                onChange={(e) => setLeaveEnd(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Grant Type', 'ছুটির ধরন')}
              </label>
              <select
                value={leaveGrantType}
                onChange={(e) =>
                  setLeaveGrantType(e.target.value as 'LEAVE' | 'ON_LEAVE' | 'HOLIDAY')
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              >
                <option value={leaveStatusValue}>
                  {bi('Approved Leave', 'অনুমোদিত ছুটি (Leave)')}
                </option>
                <option value="HOLIDAY">{bi('Offday / Holiday', 'অফডে / সরকারি ছুটি')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Reason / Note', 'কারণ / মন্তব্য')}
              </label>
              <input
                type="text"
                maxLength={255}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder={bi('e.g. Medical / Casual leave', 'যেমন: ব্যক্তিগত / অসুস্থতা ছুটি')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveActionDrawer('none')}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white text-slate-700"
            >
              {bi('Cancel', 'বাতিল')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50"
            >
              {isSaving
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : bi('Confirm Leave Grant', 'ছুটি নিশ্চিত করুন')}
            </button>
          </div>
        </form>
      )}

      {/* Action Drawer: Swap Leave / Offday */}
      {editable && activeActionDrawer === 'swap' && onSwapDay && (
        <form
          onSubmit={(e) => void handleSubmitSwap(e)}
          className="p-4 border border-emerald-200 bg-[#EDF7EE]/60 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-[#2E7D32] uppercase tracking-wider">
                {bi(
                  'Swap Leave & Offday Between Two Dates',
                  'দুই তারিখের মধ্যে ছুটি ও অফডে সোয়াপ করুন',
                )}
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {bi(
                  'Example: Mark a Friday Offday as Present and give a compensatory Offday/Leave on Sunday.',
                  'উদাহরণ: শুক্রবার অফডে-কে উপস্থিত (Present) করে রবিবারকে অফডে বা ছুটি (Leave/Holiday) হিসেবে সোয়াপ করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveActionDrawer('none')}
              className="text-xs text-slate-500 hover:text-slate-800 px-2 py-0.5"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Date A (e.g. Offday)', 'তারিখ ১ (যেমন: অফডে)')}
              </label>
              <input
                type="date"
                required
                value={swapSourceDate}
                onChange={(e) => setSwapSourceDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Date A New Status', 'তারিখ ১-এর নতুন স্ট্যাটাস')}
              </label>
              <select
                value={swapSourceStatus}
                onChange={(e) => setSwapSourceStatus(e.target.value as CalendarRecordStatus)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              >
                {statusButtons.map((st) => (
                  <option key={st} value={st}>
                    {bi(STATUS_META[st].en, STATUS_META[st].bn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Date B (Swap With)', 'তারিখ ২ (যার সাথে সোয়াপ)')}
              </label>
              <input
                type="date"
                required
                value={swapTargetDate}
                onChange={(e) => setSwapTargetDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Date B New Status', 'তারিখ ২-এর নতুন স্ট্যাটাস')}
              </label>
              <select
                value={swapTargetStatus}
                onChange={(e) => setSwapTargetStatus(e.target.value as CalendarRecordStatus)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              >
                {statusButtons.map((st) => (
                  <option key={st} value={st}>
                    {bi(STATUS_META[st].en, STATUS_META[st].bn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Swap Reason', 'সোয়াপের কারণ')}
              </label>
              <input
                type="text"
                maxLength={255}
                value={swapReason}
                onChange={(e) => setSwapReason(e.target.value)}
                placeholder={bi('e.g. Exam duty swap', 'যেমন: পরীক্ষার ডিউটি সোয়াপ')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveActionDrawer('none')}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white text-slate-700"
            >
              {bi('Cancel', 'বাতিল')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
            >
              {isSaving
                ? bi('Swapping...', 'সোয়াপ হচ্ছে...')
                : bi('Confirm Swap', 'সোয়াপ নিশ্চিত করুন')}
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Calendar Grid (8 cols) + Daily Logs & Editor (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS_EN.map((day, idx) => (
              <div
                key={day}
                className="py-1.5 text-center text-[11px] font-semibold text-slate-600 bg-slate-100/90"
              >
                <span className="hidden sm:inline">{locale === 'bn' ? WEEKDAYS_BN[idx] : day}</span>
                <span className="sm:hidden">
                  {locale === 'bn' ? WEEKDAYS_BN[idx] : WEEKDAYS_SHORT_EN[idx]}
                </span>
              </div>
            ))}
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-sm text-slate-400">
              {bi('Loading attendance calendar...', 'উপস্থিতি ক্যালেন্ডার লোড হচ্ছে...')}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.dateStr || cell.dayNum === null) {
                  return <div key={`empty-${idx}`} className="min-h-[72px] bg-slate-50/50" />;
                }
                const rec = recordByDate.get(cell.dateStr);
                const isSelected = selectedDate === cell.dateStr;
                const pill = rec ? STATUS_META[rec.status] : null;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => handleSelectDate(cell.dateStr!)}
                    className={`min-h-[72px] p-1.5 sm:p-2 border text-center flex flex-col items-center justify-between transition-all ${
                      isSelected
                        ? 'border-[#2E7D32] bg-[#EDF7EE]/80 ring-2 ring-emerald-200'
                        : 'border-slate-100 bg-white hover:border-emerald-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-800">
                      {formatDigits(cell.dayNum, locale)}
                    </span>

                    {pill ? (
                      <span
                        className={`mt-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-tight truncate max-w-full ${pill.pillClass}`}
                      >
                        {bi(pill.en, pill.bn)}
                      </span>
                    ) : cell.holidayName ? (
                      <span
                        title={cell.holidayName}
                        className="mt-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 truncate max-w-full"
                      >
                        {cell.holidayName}
                      </span>
                    ) : cell.isWeeklyOff ? (
                      <span className="mt-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500">
                        {bi('Offday', 'অফডে')}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-300">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Interactive Click-to-Mark Editor for Selected Date (Principal / Authorized Teacher) */}
          {editable && selectedDate && onSaveDay && (
            <div className="p-4 border border-emerald-200 bg-[#EDF7EE]/50 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#2E7D32]">
                  {bi(
                    `Manual Attendance for ${formatFriendlyDate(selectedDate)}`,
                    `${formatFriendlyDate(selectedDate)}-এর ম্যানুয়াল উপস্থিতি`,
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {statusButtons.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDraftStatus(st)}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      draftStatus === st
                        ? STATUS_META[st].btnActive
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {bi(STATUS_META[st].en, STATUS_META[st].bn)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {mode === 'staff' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi('Check In (Optional)', 'আগমন সময় (ঐচ্ছিক)')}
                      </label>
                      <input
                        type="time"
                        value={draftCheckIn}
                        onChange={(e) => setDraftCheckIn(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi('Check Out (Optional)', 'প্রস্থান সময় (ঐচ্ছিক)')}
                      </label>
                      <input
                        type="time"
                        value={draftCheckOut}
                        onChange={(e) => setDraftCheckOut(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
                      />
                    </div>
                  </>
                )}
                <div className={mode === 'staff' ? '' : 'sm:col-span-3'}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Remarks / Note', 'মন্তব্য')}
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={draftRemarks}
                    onChange={(e) => setDraftRemarks(e.target.value)}
                    placeholder={bi('Optional remark...', 'ঐচ্ছিক মন্তব্য...')}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveSelectedDay()}
                  className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
                >
                  {isSaving
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Day Status', 'সংরক্ষণ করুন')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right 4 cols: Daily Attendance Logs + Donut Chart */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="border border-slate-200/80 bg-slate-50/40 p-3.5 rounded-xl">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {bi('Daily Attendance Log', 'দৈনিক হাজিরা লগ')}
              </h3>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="text-[11px] font-semibold text-[#2E7D32] hover:underline"
                >
                  {bi('Show all', 'সব দেখুন')}
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredRecords.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  {bi('No attendance entries recorded.', 'কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি।')}
                </p>
              ) : (
                filteredRecords.map((rec) => {
                  const pill = STATUS_META[rec.status] ?? STATUS_META.PRESENT;
                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-slate-800">
                          {formatFriendlyDate(rec.date)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${pill.pillClass}`}
                        >
                          {bi(pill.en, pill.bn)}
                        </span>
                      </div>

                      {mode === 'staff' && (
                        <div className="grid grid-cols-2 gap-2 text-[11px] mt-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sky-600 font-bold">↑</span>
                            <div>
                              <div className="text-sky-600 font-medium">
                                {bi('Check In', 'আগমন')}
                              </div>
                              <div className="font-bold text-slate-800">
                                {formatDhakaTime(rec.checkInTime)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-amber-600 font-bold">↓</span>
                            <div>
                              <div className="text-amber-600 font-medium">
                                {bi('Check Out', 'প্রস্থান')}
                              </div>
                              <div className="font-bold text-slate-800">
                                {formatDhakaTime(rec.checkOutTime)}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {rec.remarks && (
                        <p className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          {bi('Note:', 'মন্তব্য:')} {rec.remarks}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Monthly Attendance Breakdown Donut Chart */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
            <h3 className="text-xs font-bold text-slate-800 mb-3">
              {bi('Monthly Attendance Breakdown', 'মাসিক উপস্থিতির অনুপাত')}
            </h3>
            <div className="flex items-center gap-4">
              <div className="relative w-28 h-28 shrink-0">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r={donutRadius}
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="14"
                  />
                  {donutTotal > 0 &&
                    (() => {
                      let offset = 0;
                      return donutSegments.map((seg) => {
                        if (seg.value <= 0) return null;
                        const frac = seg.value / donutTotal;
                        const len = frac * donutCirc;
                        const dashOffset = -offset * donutCirc;
                        offset += frac;
                        return (
                          <circle
                            key={seg.key}
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="14"
                            strokeDasharray={`${len} ${donutCirc}`}
                            strokeDashoffset={dashOffset}
                          />
                        );
                      });
                    })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-sm font-bold text-slate-900">
                    {formatDigits(`${summary.attendancePercentage}%`, locale)}
                  </span>
                  <span className="text-[9px] text-slate-400">{bi('Rate', 'হার')}</span>
                </div>
              </div>

              <div className="flex-1 space-y-1.5 text-xs">
                {donutSegments.map((seg) => (
                  <div key={seg.key} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      {bi(seg.labelEn, seg.labelBn)}
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatDigits(seg.value, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
