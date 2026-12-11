'use client';

import React, { useMemo, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import {
  extractErrorMessage,
  getBilingualLabel,
  getDayLabel,
  WEEK_DAYS,
  type AcademicYearOption,
  type LevelOption,
  type PeriodItem,
  type RoomOption,
  type SectionOption,
  type SubjectOption,
  type TeacherAvailabilityItem,
  type TeacherOption,
  type TeachingLoadItem,
} from './types';

interface TeachingLoadsTabProps {
  years: AcademicYearOption[];
  levels: LevelOption[];
  sections: SectionOption[];
  subjects: SubjectOption[];
  teachers: TeacherOption[];
  rooms: RoomOption[];
  periods: PeriodItem[];
  teachingLoads: TeachingLoadItem[];
  availabilities: TeacherAvailabilityItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function TeachingLoadsTab({
  years,
  levels,
  sections,
  subjects,
  teachers,
  rooms,
  periods,
  teachingLoads,
  availabilities,
  onRefresh,
  onFeedback,
  onError,
}: TeachingLoadsTabProps) {
  const { bi, locale } = useDashboardI18n();
  const [busy, setBusy] = useState(false);

  // Teaching Load Form State
  const [yearId, setYearId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [weeklyPeriods, setWeeklyPeriods] = useState('4');
  const [consecutivePeriods, setConsecutivePeriods] = useState('1');
  const [requiresLabRoom, setRequiresLabRoom] = useState(false);
  const [preferredRoomId, setPreferredRoomId] = useState('');

  // Teacher Availability Rule Form State
  const [availTeacherId, setAvailTeacherId] = useState('');
  const [availDay, setAvailDay] = useState('SUNDAY');
  const [availPeriodId, setAvailPeriodId] = useState('');
  const [availReason, setAvailReason] = useState('');

  const activeYearId = yearId || years[0]?.id || '';
  const activeLevelId = levelId || levels[0]?.id || '';

  const filteredSections = useMemo(
    () => sections.filter((s) => !activeLevelId || s.levelId === activeLevelId),
    [sections, activeLevelId],
  );
  const activeSectionId =
    sectionId && filteredSections.some((s) => s.id === sectionId)
      ? sectionId
      : filteredSections[0]?.id || '';

  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const periodMap = useMemo(() => new Map(periods.map((p) => [p.id, p])), [periods]);

  const handleCreateLoad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeYearId || !activeLevelId || !activeSectionId || !subjectId || !teacherId) {
      onError(
        bi(
          'Select academic year, class, section, subject, and teacher.',
          'শিক্ষাবর্ষ, শ্রেণি, শাখা, বিষয় ও শিক্ষক নির্বাচন করুন।',
        ),
      );
      return;
    }

    const subj = subjects.find((s) => s.id === subjectId);
    const subjectName = getBilingualLabel(subj, locale, 'Subject');

    setBusy(true);
    try {
      await apiClient.post('/api/v1/timetable/teaching-loads', {
        academicYearId: activeYearId,
        levelId: activeLevelId,
        sectionId: activeSectionId,
        subjectId,
        subjectName,
        teacherId,
        weeklyPeriodsRequired: Math.min(40, Math.max(1, Number(weeklyPeriods) || 1)),
        consecutivePeriodsRequired: Math.min(5, Math.max(1, Number(consecutivePeriods) || 1)),
        requiresLabRoom,
        ...(preferredRoomId ? { preferredRoomId } : {}),
      });
      onFeedback(bi('Teaching load saved.', 'পাঠদান লোড সফলভাবে সংরক্ষিত হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(
        extractErrorMessage(
          err,
          bi('Failed to create teaching load.', 'পাঠদান লোড সংরক্ষণ করা যায়নি।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLoad = async (id: string) => {
    setBusy(true);
    try {
      await apiClient.delete(`/api/v1/timetable/teaching-loads/${encodeURIComponent(id)}`);
      onFeedback(bi('Teaching load deleted.', 'পাঠদান লোড মুছে ফেলা হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(
        extractErrorMessage(
          err,
          bi('Failed to delete teaching load.', 'পাঠদান লোড মুছে ফেলা যায়নি।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSetUnavailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!availTeacherId || !availDay) {
      onError(bi('Select teacher and day.', 'শিক্ষক ও দিন নির্বাচন করুন।'));
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/api/v1/timetable/teacher-availability', {
        teacherId: availTeacherId,
        dayOfWeek: availDay,
        ...(availPeriodId ? { periodId: availPeriodId } : {}),
        isAvailable: false,
        ...(availReason.trim() ? { reason: availReason.trim() } : {}),
      });
      setAvailReason('');
      onFeedback(
        bi('Teacher unavailability rule saved.', 'শিক্ষকের অনুপস্থিতি/অপ্রাপ্যতা নিয়ম সংরক্ষিত হয়েছে।'),
      );
      await onRefresh();
    } catch (err: unknown) {
      onError(
        extractErrorMessage(
          err,
          bi('Failed to save availability rule.', 'নিয়মটি সংরক্ষণ করা যায়নি।'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAvailability = async (id: string) => {
    setBusy(true);
    try {
      await apiClient.delete(`/api/v1/timetable/teacher-availability/${encodeURIComponent(id)}`);
      onFeedback(bi('Availability rule removed.', 'নিয়মটি মুছে ফেলা হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to delete rule.', 'নিয়মটি মুছে ফেলা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: TEACHING LOADS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => void handleCreateLoad(e)}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-none p-5 space-y-3"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi('1. Assign Teaching Load (Weekly Periods)', '১. সাপ্তাহিক পাঠদান লোড নির্ধারণ')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Set how many classes per week a teacher takes for a section subject (used by Auto-Generator).',
                'প্রতি সপ্তাহে কোন শিক্ষক কোন শাখায় কোন বিষয় কয়টি ক্লাস নেবেন তা নির্ধারণ করুন।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Academic Year *', 'শিক্ষাবর্ষ *')}
              </label>
              <select
                value={activeYearId}
                onChange={(e) => setYearId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              >
                <option value="">{bi('Select year', 'নির্বাচন করুন')}</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Class / Level *', 'শ্রেণি *')}
              </label>
              <select
                value={activeLevelId}
                onChange={(e) => {
                  setLevelId(e.target.value);
                  setSectionId('');
                }}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              >
                <option value="">{bi('Select class', 'নির্বাচন করুন')}</option>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {getBilingualLabel(l, locale)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Section *', 'শাখা *')}
              </label>
              <select
                value={activeSectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              >
                <option value="">{bi('Select section', 'নির্বাচন করুন')}</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Subject *', 'বিষয় *')}
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              >
                <option value="">{bi('Select subject', 'বিষয় নির্বাচন করুন')}</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {getBilingualLabel(sub, locale)}
                    {sub.code ? ` (${sub.code})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Teacher *', 'শিক্ষক *')}
            </label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              required
            >
              <option value="">{bi('Select teacher', 'শিক্ষক নির্বাচন করুন')}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {getBilingualLabel(t, locale)}
                  {t.designation ? ` — ${t.designation}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Weekly Periods *', 'সাপ্তাহিক ক্লাস *')}
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={weeklyPeriods}
                onChange={(e) => setWeeklyPeriods(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Consecutive', 'টানা পিরিয়ড')}
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={consecutivePeriods}
                onChange={(e) => setConsecutivePeriods(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Preferred Room', 'পছন্দের রুম')}
              </label>
              <select
                value={preferredRoomId}
                onChange={(e) => setPreferredRoomId(e.target.value)}
                className="w-full px-2 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              >
                <option value="">{bi('Any', 'যেকোনো')}</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresLabRoom}
                onChange={(e) => setRequiresLabRoom(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              <span>{bi('Requires Lab Room', 'ল্যাব রুম প্রয়োজন')}</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
            >
              {bi('+ Add Load', '+ লোড যোগ করুন')}
            </button>
          </div>
        </form>

        {/* Teaching Loads Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Configured Teaching Loads', 'নির্ধারিত পাঠদান লোডসমূহ')} (
              {formatDigits(teachingLoads.length, locale)})
            </h3>
          </div>
          {teachingLoads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {bi(
                'No teaching loads configured yet. Add loads on the left so the Auto-Routine Generator can place classes.',
                'এখনো কোনো পাঠদান লোড যুক্ত করা হয়নি। স্বয়ংক্রিয় রুটিন তৈরি করতে বাম পাশ থেকে লোড যুক্ত করুন।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-2.5 px-4 font-bold">{bi('Section', 'শাখা')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Subject', 'বিষয়')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Teacher', 'শিক্ষক')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Periods/Wk', 'সাপ্তাহিক')}</th>
                    <th className="py-2.5 px-4 font-bold text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachingLoads.map((load) => (
                    <tr key={load.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-800">
                        {sectionMap.get(load.sectionId)?.name ?? load.sectionId.slice(0, 8)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900">{load.subjectName}</span>
                        {load.requiresLabRoom && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-none">
                            LAB
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {getBilingualLabel(
                          teacherMap.get(load.teacherId),
                          locale,
                          load.teacherId.slice(0, 8),
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-[#2E7D32]">
                        {formatDigits(load.weeklyPeriodsRequired, locale)}
                        {load.consecutivePeriodsRequired > 1
                          ? ` (${formatDigits(load.consecutivePeriodsRequired, locale)} ${bi('consec.', 'টানা')})`
                          : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteLoad(load.id)}
                          className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-none cursor-pointer disabled:opacity-50"
                        >
                          {bi('Delete', 'মুছুন')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: TEACHER AVAILABILITY RULES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => void handleSetUnavailability(e)}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-none p-5 space-y-3"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi('2. Mark Teacher Unavailability', '২. শিক্ষকের অপ্রাপ্যতা / অফ-টাইম নির্ধারণ')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Block specific days or periods when a teacher is unavailable for classes.',
                'যেকোনো শিক্ষক নির্দিষ্ট দিন বা পিরিয়ডে ক্লাস নিতে না পারলে তা ব্লক করে রাখুন।',
              )}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Teacher *', 'শিক্ষক *')}
            </label>
            <select
              value={availTeacherId}
              onChange={(e) => setAvailTeacherId(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              required
            >
              <option value="">{bi('Select teacher', 'শিক্ষক নির্বাচন করুন')}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {getBilingualLabel(t, locale)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Day of Week *', 'দিন *')}
              </label>
              <select
                value={availDay}
                onChange={(e) => setAvailDay(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              >
                {WEEK_DAYS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {locale === 'bn' ? d.bn : d.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Specific Period (Optional)', 'নির্দিষ্ট পিরিয়ড')}
              </label>
              <select
                value={availPeriodId}
                onChange={(e) => setAvailPeriodId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              >
                <option value="">{bi('Full Day Unavailable', 'সম্পূর্ণ দিন')}</option>
                {periods
                  .filter((p) => !p.isBreak)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.startTime}–{p.endTime})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Reason (Optional)', 'কারণ (ঐচ্ছিক)')}
            </label>
            <input
              type="text"
              value={availReason}
              onChange={(e) => setAvailReason(e.target.value)}
              placeholder={bi('e.g., Lab duty / Part-time hours', 'যেমন: পার্ট-টাইম সময়সূচি')}
              className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
            >
              {bi('Block Time Slot', 'অপ্রাপ্য সময় সেট করুন')}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Teacher Availability Restrictions', 'শিক্ষকদের অপ্রাপ্য সময় তালিকা')} (
              {formatDigits(availabilities.length, locale)})
            </h3>
          </div>
          {availabilities.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {bi(
                'No teacher unavailability rules set.',
                'এখনো কোনো শিক্ষকের অপ্রাপ্যতার নিয়ম যুক্ত করা হয়নি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-2.5 px-4 font-bold">{bi('Teacher', 'শিক্ষক')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Day & Period', 'দিন ও পিরিয়ড')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Reason', 'কারণ')}</th>
                    <th className="py-2.5 px-4 font-bold text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availabilities.map((av) => {
                    const p = av.periodId ? periodMap.get(av.periodId) : null;
                    return (
                      <tr key={av.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {getBilingualLabel(
                            teacherMap.get(av.teacherId),
                            locale,
                            av.teacherId.slice(0, 8),
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          <div>{getDayLabel(av.dayOfWeek, locale)}</div>
                          <div className="text-[11px] text-slate-500">
                            {p
                              ? `${p.name} (${p.startTime}–${p.endTime})`
                              : bi('Full Day', 'সারাদিন')}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{av.reason || '—'}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteAvailability(av.id)}
                            className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-none cursor-pointer disabled:opacity-50"
                          >
                            {bi('Remove', 'মুছুন')}
                          </button>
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
    </div>
  );
}
