'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { CheckIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

const ALL_WEEKDAYS = [
  { key: 'SUNDAY', shortEn: 'Sun', bn: 'রবি' },
  { key: 'MONDAY', shortEn: 'Mon', bn: 'সোম' },
  { key: 'TUESDAY', shortEn: 'Tue', bn: 'মঙ্গল' },
  { key: 'WEDNESDAY', shortEn: 'Wed', bn: 'বুধ' },
  { key: 'THURSDAY', shortEn: 'Thu', bn: 'বৃহঃ' },
  { key: 'FRIDAY', shortEn: 'Fri', bn: 'শুক্র' },
  { key: 'SATURDAY', shortEn: 'Sat', bn: 'শনি' },
] as const;

const SHIFT_PRESETS = [
  { name: 'Morning / 8 AM – 12 PM', start: '08:00', end: '12:00' },
  { name: 'Short / 10 AM – 1 PM', start: '10:00', end: '13:00' },
  { name: 'Full Day / 9 AM – 4 PM', start: '09:00', end: '16:00' },
  { name: 'Day / 12:30 PM – 4:30 PM', start: '12:30', end: '16:30' },
] as const;

interface AttendanceSettingApi {
  weeklyOffDays: string[];
  defaultShiftStart?: string;
  defaultShiftEnd?: string;
}

interface StaffScheduleRow {
  staffKey: string;
  userId: string | null;
  teacherId: string | null;
  name: string;
  nameBn: string | null;
  email: string | null;
  role: 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN';
  designation: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  weeklyOffDays: string[];
  useInstitutionOffDays: boolean;
  isCustom: boolean;
}

interface SectionShiftRow {
  sectionId: string;
  sectionName: string;
  levelId: string;
  levelName: string;
  levelNameBn: string | null;
  academicYearName: string | null;
  shiftId: string;
  shiftName: string;
  startTime: string;
  endTime: string;
}

interface HolidayRow {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description: string | null;
  isRecurring: boolean;
}

export function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(':').map(Number);
  const h = parts[0] ?? 9;
  const m = parts[1] ?? 0;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function AttendanceSetupPanel({ onSettingsUpdated }: { onSettingsUpdated?: () => void }) {
  const { bi, locale } = useDashboardI18n();

  // 1. Common Student Weekly Off Days
  const [studentOffDays, setStudentOffDays] = useState<string[]>(['FRIDAY']);
  const [savingStudentOffDays, setSavingStudentOffDays] = useState(false);

  // 2. Class -> Section Shift Timing
  const [sectionShifts, setSectionShifts] = useState<SectionShiftRow[]>([]);
  const [sectionSearch, setSectionSearch] = useState('');
  const [editingSection, setEditingSection] = useState<SectionShiftRow | null>(null);
  const [editSecShiftName, setEditSecShiftName] = useState('Morning Shift');
  const [editSecStartTime, setEditSecStartTime] = useState('08:00');
  const [editSecEndTime, setEditSecEndTime] = useState('12:00');
  const [savingSectionShift, setSavingSectionShift] = useState(false);

  // 3. Per-staff shift & individual offday schedules (Friday pre-selected by default)
  const [staffSchedules, setStaffSchedules] = useState<StaffScheduleRow[]>([]);
  const [staffSearch, setStaffSearch] = useState('');
  const [editingStaff, setEditingStaff] = useState<StaffScheduleRow | null>(null);
  const [editShiftName, setEditShiftName] = useState('General Shift');
  const [editStartTime, setEditStartTime] = useState('09:00');
  const [editEndTime, setEditEndTime] = useState('16:00');
  const [editOffDays, setEditOffDays] = useState<string[]>(['FRIDAY']);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // 4. Holiday management
  const [holidayYear, setHolidayYear] = useState(() => new Date().getFullYear());
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [holName, setHolName] = useState('');
  const [holStart, setHolStart] = useState(() => getDhakaDateIso());
  const [holEnd, setHolEnd] = useState(() => getDhakaDateIso());
  const [holDesc, setHolDesc] = useState('');
  const [holRecurring, setHolRecurring] = useState(false);
  const [savingHoliday, setSavingHoliday] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [settingsRes, sectionsRes, schedulesRes, holidaysRes] = await Promise.all([
        apiClient.get<AttendanceSettingApi>('/api/v1/attendance/settings'),
        apiClient.get<{ sections: SectionShiftRow[] }>('/api/v1/attendance/sections/schedules'),
        apiClient.get<{ schedules: StaffScheduleRow[] }>('/api/v1/attendance/staff/schedules'),
        apiClient.get<HolidayRow[]>(`/api/v1/attendance/holidays?year=${holidayYear}`),
      ]);

      setStudentOffDays(settingsRes?.weeklyOffDays ?? ['FRIDAY']);
      setSectionShifts(sectionsRes?.sections ?? []);
      setStaffSchedules(schedulesRes?.schedules ?? []);
      setHolidays(Array.isArray(holidaysRes) ? holidaysRes : []);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to load attendance setup.', 'অ্যাটেনডেন্স সেটআপ লোড করা যায়নি।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [holidayYear, bi]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleDay = (list: string[], day: string, setter: (next: string[]) => void) => {
    if (list.includes(day)) {
      setter(list.filter((d) => d !== day));
    } else {
      setter([...list, day]);
    }
  };

  const handleSaveStudentOffDays = async () => {
    setSavingStudentOffDays(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.patch('/api/v1/attendance/settings', {
        weeklyOffDays: studentOffDays,
      });
      setSuccessMsg(
        bi(
          'Student weekly off days saved for all classes & sections.',
          'সকল শ্রেণি ও সেকশনের শিক্ষার্থীদের সাপ্তাহিক ছুটি সংরক্ষিত হয়েছে।',
        ),
      );
      await loadAll();
      onSettingsUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi(
              'Failed to save student weekly off days.',
              'শিক্ষার্থীদের সাপ্তাহিক ছুটি সংরক্ষণ করা যায়নি।',
            ),
      );
    } finally {
      setSavingStudentOffDays(false);
    }
  };

  const startEditSection = (row: SectionShiftRow) => {
    setEditingSection(row);
    setEditSecShiftName(row.shiftName || 'Morning Shift');
    setEditSecStartTime(row.startTime || '08:00');
    setEditSecEndTime(row.endTime || '12:00');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveSectionShift = async () => {
    if (!editingSection) return;
    setSavingSectionShift(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put('/api/v1/attendance/sections/schedules', {
        sectionId: editingSection.sectionId,
        shiftName: editSecShiftName.trim() || 'Class Shift',
        startTime: editSecStartTime,
        endTime: editSecEndTime,
      });
      setSuccessMsg(
        bi(
          `Saved shift time for ${editingSection.levelName} — ${editingSection.sectionName}.`,
          `${editingSection.levelNameBn || editingSection.levelName} — ${editingSection.sectionName}-এর শিফট সময় সংরক্ষিত হয়েছে।`,
        ),
      );
      setEditingSection(null);
      await loadAll();
      onSettingsUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to save section shift time.', 'সেকশনের শিফট সময় সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setSavingSectionShift(false);
    }
  };

  const startEditStaff = (row: StaffScheduleRow) => {
    setEditingStaff(row);
    setEditShiftName(row.isCustom ? row.shiftName : 'Custom Shift');
    setEditStartTime(row.startTime);
    setEditEndTime(row.endTime);
    setEditOffDays(row.isCustom ? [...row.weeklyOffDays] : ['FRIDAY']);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveStaffSchedule = async () => {
    if (!editingStaff) return;
    setSavingSchedule(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put('/api/v1/attendance/staff/schedules', {
        ...(editingStaff.userId ? { userId: editingStaff.userId } : {}),
        ...(editingStaff.teacherId ? { teacherId: editingStaff.teacherId } : {}),
        shiftName: editShiftName.trim() || 'Custom Shift',
        startTime: editStartTime,
        endTime: editEndTime,
        weeklyOffDays: editOffDays,
        useInstitutionOffDays: false,
      });
      setSuccessMsg(
        bi(
          `Saved shift & weekly off days for ${editingStaff.name}.`,
          `${editingStaff.name}-এর শিফট ও সাপ্তাহিক ছুটি সংরক্ষিত হয়েছে।`,
        ),
      );
      setEditingStaff(null);
      await loadAll();
      onSettingsUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to save staff schedule.', 'স্টাফের শিফট সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holName.trim()) return;
    setSavingHoliday(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.post('/api/v1/attendance/holidays', {
        name: holName.trim(),
        startDate: holStart,
        endDate: holEnd,
        ...(holDesc.trim() ? { description: holDesc.trim() } : {}),
        isRecurring: holRecurring,
      });
      setHolName('');
      setHolDesc('');
      setHolRecurring(false);
      setSuccessMsg(bi('Holiday added to calendar.', 'হলিডে ক্যালেন্ডারে যুক্ত হয়েছে।'));
      await loadAll();
      onSettingsUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to add holiday.', 'হলিডে যোগ করা যায়নি।'),
      );
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holidayId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/api/v1/attendance/holidays/${holidayId}`);
      setSuccessMsg(bi('Holiday deleted.', 'হলিডে মুছে ফেলা হয়েছে।'));
      await loadAll();
      onSettingsUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : bi('Failed to delete holiday.', 'হলিডে মুছে ফেলা যায়নি।'),
      );
    }
  };

  const filteredSections = sectionShifts.filter((s) => {
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return true;
    return [s.levelName, s.levelNameBn, s.sectionName, s.shiftName, s.academicYearName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const filteredStaff = staffSchedules.filter((s) => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return true;
    return [s.name, s.nameBn, s.role, s.designation, s.shiftName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const formatDaysList = (days: string[]) => {
    if (days.length === 0) return bi('No Offday', 'সাপ্তাহিক ছুটি নেই');
    return days
      .map((d) => {
        const found = ALL_WEEKDAYS.find((w) => w.key === d);
        return found ? (locale === 'bn' ? found.bn : found.shortEn) : d.slice(0, 3);
      })
      .join(', ');
  };

  return (
    <div className="space-y-5">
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

      {/* SECTION 1: Common Student Weekly Off Days */}
      <div className="bg-white border border-slate-200/90 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi(
                '1. Student Weekly Off Days (All Students)',
                '১. শিক্ষার্থীদের সাপ্তাহিক ছুটি (সকল শিক্ষার্থী)',
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Select weekly off days once for all students across every class and section. Teacher & staff offdays are configured individually below.',
                'সকল শ্রেণি ও সেকশনের শিক্ষার্থীদের সাপ্তাহিক ছুটি একবারে নির্বাচন করুন। শিক্ষক ও স্টাফদের ছুটি নিচে আলাদাভাবে সেট করা যায়।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStudentOffDays(['FRIDAY'])}
              className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] text-slate-700"
            >
              {bi('Only Friday', 'শুধু শুক্রবার')}
            </button>
            <button
              type="button"
              onClick={() => setStudentOffDays(['FRIDAY', 'SATURDAY'])}
              className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] text-slate-700"
            >
              {bi('Fri + Sat', 'শুক্র ও শনি')}
            </button>
            <button
              type="button"
              onClick={() => setStudentOffDays([])}
              className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white hover:bg-rose-50 text-slate-700"
            >
              {bi('No Offday', 'ছুটি নেই')}
            </button>
          </div>
        </div>

        {/* 7-Day Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {ALL_WEEKDAYS.map((day) => {
              const active = studentOffDays.includes(day.key);
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => toggleDay(studentOffDays, day.key, setStudentOffDays)}
                  className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE]'
                  }`}
                >
                  <span>{locale === 'bn' ? day.bn : day.shortEn}</span>
                  {active && <CheckIcon className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={savingStudentOffDays || isLoading}
            onClick={() => void handleSaveStudentOffDays()}
            className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
          >
            {savingStudentOffDays
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Student Offdays', 'শিক্ষার্থীর ছুটি সেভ করুন')}
          </button>
        </div>
      </div>

      {/* SECTION 2: Class -> Section Shift Timing */}
      <div className="bg-white border border-slate-200/90 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi(
                '2. Student Shift Timing by Class & Section',
                '২. শ্রেণি ও সেকশন অনুযায়ী শিক্ষার্থীদের শিফট সময়',
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Set separate class start and end times for each section (e.g., Morning Shift 8:00 AM–12:00 PM vs Day Shift 12:30 PM–4:30 PM).',
                'প্রতিটি শ্রেণির প্রতিটি সেকশনের জন্য আলাদা শিফট সময় সেট করুন (যেমন: মর্নিং ৮:০০–১২:০০ বনাম ডে ১২:৩০–৪:৩০)।',
              )}
            </p>
          </div>
          <input
            type="search"
            value={sectionSearch}
            onChange={(e) => setSectionSearch(e.target.value)}
            placeholder={bi('Search class or section...', 'শ্রেণি বা সেকশন খুঁজুন...')}
            className="px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900 w-full sm:w-64"
          />
        </div>

        {/* Inline Editor Card for Section Shift */}
        {editingSection && (
          <div className="p-4 bg-[#EDF7EE]/50 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#2E7D32] uppercase tracking-wider">
                  {bi('Editing Section Shift Time', 'সেকশনের শিফট সময় পরিবর্তন')}
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {locale === 'bn' && editingSection.levelNameBn
                    ? editingSection.levelNameBn
                    : editingSection.levelName}{' '}
                  — {editingSection.sectionName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSection(null)}
                className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
            </div>

            {/* Quick Shift Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 mr-1">
                {bi('Quick Presets:', 'দ্রুত প্রিসেট:')}
              </span>
              {SHIFT_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setEditSecShiftName(p.name);
                    setEditSecStartTime(p.start);
                    setEditSecEndTime(p.end);
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-emerald-300 bg-white hover:bg-[#2E7D32] hover:text-white text-[#2E7D32] transition-colors"
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Shift Name', 'শিফটের নাম')}
                </label>
                <input
                  type="text"
                  value={editSecShiftName}
                  onChange={(e) => setEditSecShiftName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Start Time', 'শুরুর সময়')}
                </label>
                <input
                  type="time"
                  value={editSecStartTime}
                  onChange={(e) => setEditSecStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('End Time', 'শেষ সময়')}
                </label>
                <input
                  type="time"
                  value={editSecEndTime}
                  onChange={(e) => setEditSecEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingSectionShift}
                onClick={() => void handleSaveSectionShift()}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
              >
                {savingSectionShift
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Section Shift', 'সেকশন শিফট সেভ করুন')}
              </button>
            </div>
          </div>
        )}

        {/* Section Shift List Table */}
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">{bi('Class / Level', 'শ্রেণি')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Section', 'সেকশন')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Shift Time', 'শিফট সময়')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSections.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    {isLoading
                      ? bi('Loading class sections...', 'লোড হচ্ছে...')
                      : bi('No sections found.', 'কোনো সেকশন পাওয়া যায়নি।')}
                  </td>
                </tr>
              ) : (
                filteredSections.map((row) => (
                  <tr key={row.sectionId} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">
                        {locale === 'bn' && row.levelNameBn ? row.levelNameBn : row.levelName}
                      </div>
                      {row.academicYearName && (
                        <div className="text-[10px] text-slate-500">{row.academicYearName}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {row.sectionName}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">
                        {formatTime12h(row.startTime)} – {formatTime12h(row.endTime)}
                      </div>
                      <div className="text-[10px] text-slate-500">{row.shiftName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => startEditSection(row)}
                        className="px-3 py-1.5 text-[11px] font-semibold border border-[#2E7D32] text-[#2E7D32] bg-white hover:bg-[#2E7D32] hover:text-white transition-colors"
                      >
                        {bi('Set Shift Time', 'শিফট সময় সেট')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 3: Per-Staff Shift & Individual Weekly Off Days */}
      <div className="bg-white border border-slate-200/90 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi(
                '3. Individual Staff Shift & Weekly Off Days (Teachers, Accountants, Librarians)',
                '৩. প্রতিজনের আলাদা শিফট ও সাপ্তাহিক ছুটি (শিক্ষক, হিসাবরক্ষক, গ্রন্থাগারিক)',
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Set individual duty times and weekly off days directly for each teacher or staff member (Friday is pre-selected by default).',
                'প্রতিটি শিক্ষক ও স্টাফের জন্য আলাদা ডিউটি সময় এবং নিজস্ব সাপ্তাহিক ছুটি সরাসরি সেট করুন (ডিফল্টভাবে শুক্রবার নির্বাচিত থাকে)।',
              )}
            </p>
          </div>
          <input
            type="search"
            value={staffSearch}
            onChange={(e) => setStaffSearch(e.target.value)}
            placeholder={bi('Search staff by name or role...', 'নাম বা পদবি দিয়ে খুঁজুন...')}
            className="px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900 w-full sm:w-64"
          />
        </div>

        {/* Inline Editor Card when a staff member is selected */}
        {editingStaff && (
          <div className="p-4 bg-[#EDF7EE]/50 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#2E7D32] uppercase tracking-wider">
                  {bi('Editing Shift & Offday', 'শিফট ও ছুটি পরিবর্তন')}
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {editingStaff.name} ({editingStaff.role})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
            </div>

            {/* Quick Shift Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 mr-1">
                {bi('Quick Presets:', 'দ্রুত প্রিসেট:')}
              </span>
              {SHIFT_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setEditShiftName(p.name);
                    setEditStartTime(p.start);
                    setEditEndTime(p.end);
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-emerald-300 bg-white hover:bg-[#2E7D32] hover:text-white text-[#2E7D32] transition-colors"
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Shift Name', 'শিফটের নাম')}
                </label>
                <input
                  type="text"
                  value={editShiftName}
                  onChange={(e) => setEditShiftName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Duty Start Time', 'শুরুর সময়')}
                </label>
                <input
                  type="time"
                  value={editStartTime}
                  onChange={(e) => setEditStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Duty End Time', 'শেষ সময়')}
                </label>
                <input
                  type="time"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
            </div>

            {/* Direct Individual Weekly Off Days Selector (always visible) */}
            <div className="space-y-2 pt-2 border-t border-emerald-200/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  {bi('Weekly Off Days for this Staff', 'এই স্টাফের সাপ্তাহিক ছুটি')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditOffDays(['FRIDAY'])}
                    className="px-2 py-1 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-[#EDF7EE]"
                  >
                    {bi('Only Friday', 'শুধু শুক্রবার')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditOffDays(['FRIDAY', 'SATURDAY'])}
                    className="px-2 py-1 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-[#EDF7EE]"
                  >
                    {bi('Fri + Sat', 'শুক্র ও শনি')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditOffDays([])}
                    className="px-2 py-1 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-rose-50"
                  >
                    {bi('No Offday', 'ছুটি নেই')}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_WEEKDAYS.map((day) => {
                  const active = editOffDays.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => toggleDay(editOffDays, day.key, setEditOffDays)}
                      className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE]'
                      }`}
                    >
                      <span>{locale === 'bn' ? day.bn : day.shortEn}</span>
                      {active && <CheckIcon className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => void handleSaveStaffSchedule()}
                className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
              >
                {savingSchedule
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Staff Shift & Offdays', 'শিফট ও ছুটি সেভ করুন')}
              </button>
            </div>
          </div>
        )}

        {/* Staff Shift List Table */}
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">{bi('Staff Member', 'স্টাফ সদস্য')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Role', 'পদবি')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Duty Shift', 'ডিউটি শিফট')}</th>
                <th className="py-2.5 px-3 font-semibold">
                  {bi('Weekly Off Days', 'সাপ্তাহিক ছুটি')}
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    {isLoading
                      ? bi('Loading staff schedules...', 'লোড হচ্ছে...')
                      : bi('No staff found.', 'কোনো স্টাফ পাওয়া যায়নি।')}
                  </td>
                </tr>
              ) : (
                filteredStaff.map((row) => (
                  <tr key={row.staffKey} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{row.name}</div>
                      {row.nameBn && <div className="text-[11px] text-slate-500">{row.nameBn}</div>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {row.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">
                        {formatTime12h(row.startTime)} – {formatTime12h(row.endTime)}
                      </div>
                      <div className="text-[10px] text-slate-500">{row.shiftName}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#EDF7EE] text-[#2E7D32]">
                        {formatDaysList(row.weeklyOffDays)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => startEditStaff(row)}
                        className="px-3 py-1.5 text-[11px] font-semibold border border-[#2E7D32] text-[#2E7D32] bg-white hover:bg-[#2E7D32] hover:text-white transition-colors"
                      >
                        {bi('Set Shift / Offday', 'শিফট / ছুটি সেট')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 4: Holiday Calendar Setup */}
      <div className="bg-white border border-slate-200/90 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi('4. Holiday Calendar Setup', '৪. সরকারি ও প্রাতিষ্ঠানিক হলিডে সেটআপ')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Holidays added here appear automatically on all Teacher, Staff, and Student attendance calendars.',
                'এখানে হলিডে যোগ করলে শিক্ষক, স্টাফ ও শিক্ষার্থী সবার ক্যালেন্ডারে স্বয়ংক্রিয়ভাবে দেখাবে।',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">{bi('Year:', 'বছর:')}</label>
            <input
              type="number"
              min={2020}
              max={2040}
              value={holidayYear}
              onChange={(e) => setHolidayYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-24 px-2.5 py-1.5 text-xs border border-slate-300 bg-white text-slate-900"
            />
          </div>
        </div>

        {/* Add Holiday Form */}
        <form
          onSubmit={(e) => void handleAddHoliday(e)}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 bg-slate-50 border border-slate-200 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Holiday Name', 'ছুটির নাম')}
            </label>
            <input
              type="text"
              required
              value={holName}
              onChange={(e) => setHolName(e.target.value)}
              placeholder={bi('e.g., Victory Day / Eid-ul-Fitr', 'যেমন: বিজয় দিবস / ঈদ-উল-ফিতর')}
              className="w-full px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Start Date', 'শুরুর তারিখ')}
            </label>
            <input
              type="date"
              required
              value={holStart}
              onChange={(e) => {
                setHolStart(e.target.value);
                if (e.target.value > holEnd) setHolEnd(e.target.value);
              }}
              className="w-full px-2.5 py-2 text-xs border border-slate-300 bg-white text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('End Date', 'শেষ তারিখ')}
            </label>
            <input
              type="date"
              required
              min={holStart}
              value={holEnd}
              onChange={(e) => setHolEnd(e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-slate-300 bg-white text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {bi('Note (optional)', 'নোট (ঐচ্ছিক)')}
            </label>
            <input
              type="text"
              value={holDesc}
              onChange={(e) => setHolDesc(e.target.value)}
              placeholder={bi('Govt Holiday', 'সরকারি ছুটি')}
              className="w-full px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingHoliday}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-50"
            >
              {savingHoliday ? bi('Adding...', 'যোগ হচ্ছে...') : bi('+ Add Holiday', '+ হলিডে যোগ')}
            </button>
          </div>
          <div className="sm:col-span-12">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={holRecurring}
                onChange={(e) => setHolRecurring(e.target.checked)}
              />
              {bi('Repeats every year on same date', 'প্রতি বছর একই তারিখে ছুটি থাকবে')}
            </label>
          </div>
        </form>

        {/* Holidays List */}
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">{bi('Holiday', 'হলিডে')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Date Range', 'তারিখ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Description', 'বিবরণ')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holidays.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    {bi(
                      `No holidays configured for ${holidayYear} yet.`,
                      `${holidayYear} সালের কোনো হলিডে এখনো যোগ করা হয়নি।`,
                    )}
                  </td>
                </tr>
              ) : (
                holidays.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {h.name}
                      {h.isRecurring && (
                        <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-[#EDF7EE] text-[#2E7D32]">
                          {bi('Yearly', 'বার্ষিক')}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {String(h.startDate).slice(0, 10)}
                      {String(h.endDate).slice(0, 10) !== String(h.startDate).slice(0, 10)
                        ? ` → ${String(h.endDate).slice(0, 10)}`
                        : ''}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{h.description || '—'}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteHoliday(h.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        {bi('Delete', 'মুছুন')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
