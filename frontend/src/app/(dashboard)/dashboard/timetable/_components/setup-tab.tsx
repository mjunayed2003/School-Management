'use client';

import React, { useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import {
  extractErrorMessage,
  getDayLabel,
  WEEK_DAYS,
  type RoomOption,
  type ShiftOption,
} from './types';

interface SetupTabProps {
  shifts: ShiftOption[];
  rooms: RoomOption[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SetupTab({ shifts, rooms, onRefresh, onFeedback, onError }: SetupTabProps) {
  const { bi, locale } = useDashboardI18n();
  const [busy, setBusy] = useState(false);

  // Shift form state
  const [shiftName, setShiftName] = useState('');
  const [shiftStart, setShiftStart] = useState('08:00');
  const [shiftEnd, setShiftEnd] = useState('13:30');
  const [operatingDays, setOperatingDays] = useState<string[]>([
    'SUNDAY',
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
  ]);

  // Period form state
  const [periodShiftId, setPeriodShiftId] = useState('');
  const [periodNumber, setPeriodNumber] = useState('1');
  const [periodName, setPeriodName] = useState('');
  const [periodStart, setPeriodStart] = useState('08:00');
  const [periodEnd, setPeriodEnd] = useState('08:45');
  const [isBreak, setIsBreak] = useState(false);

  // Room form state
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomCapacity, setRoomCapacity] = useState('45');
  const [roomType, setRoomType] = useState<'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'WORKSHOP'>(
    'CLASSROOM',
  );
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');

  const activePeriodShiftId = periodShiftId || shifts[0]?.id || '';

  const toggleOperatingDay = (key: string) => {
    setOperatingDays((prev) =>
      prev.includes(key) ? prev.filter((d) => d !== key) : [...prev, key],
    );
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftName.trim() || operatingDays.length === 0) {
      onError(
        bi(
          'Enter shift name and select at least one operating day.',
          'শিফটের নাম লিখুন এবং অন্তত একটি কর্মদিবস নির্বাচন করুন।',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/api/v1/timetable/shifts', {
        name: shiftName.trim(),
        startTime: shiftStart,
        endTime: shiftEnd,
        operatingDays,
      });
      setShiftName('');
      onFeedback(bi('Shift created successfully.', 'নতুন শিফট সফলভাবে তৈরি হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to create shift.', 'শিফট তৈরি করা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteShift = async (id: string) => {
    setBusy(true);
    try {
      await apiClient.delete(`/api/v1/timetable/shifts/${encodeURIComponent(id)}`);
      onFeedback(bi('Shift deleted.', 'শিফট মুছে ফেলা হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to delete shift.', 'শিফট মুছে ফেলা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  const handleAddPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriodShiftId || !periodName.trim()) {
      onError(
        bi('Select a shift and enter period name.', 'শিফট নির্বাচন করুন এবং পিরিয়ডের নাম লিখুন।'),
      );
      return;
    }
    setBusy(true);
    try {
      await apiClient.post(
        `/api/v1/timetable/shifts/${encodeURIComponent(activePeriodShiftId)}/periods`,
        {
          periodNumber: Math.max(1, Number(periodNumber) || 1),
          name: periodName.trim(),
          startTime: periodStart,
          endTime: periodEnd,
          isBreak,
        },
      );
      setPeriodName('');
      setPeriodNumber((prev) => String((Number(prev) || 1) + 1));
      setIsBreak(false);
      onFeedback(bi('Period added to shift.', 'শিফটে নতুন পিরিয়ড যুক্ত হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to add period.', 'পিরিয়ড যুক্ত করা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePeriod = async (periodId: string) => {
    setBusy(true);
    try {
      await apiClient.delete(`/api/v1/timetable/shifts/periods/${encodeURIComponent(periodId)}`);
      onFeedback(bi('Period removed.', 'পিরিয়ড মুছে ফেলা হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to delete period.', 'পিরিয়ড মুছে ফেলা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !roomCode.trim()) {
      onError(bi('Enter room name and code.', 'রুমের নাম ও কোড লিখুন।'));
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/api/v1/timetable/rooms', {
        name: roomName.trim(),
        code: roomCode.trim(),
        capacity: Math.max(1, Number(roomCapacity) || 40),
        roomType,
        ...(building.trim() ? { building: building.trim() } : {}),
        ...(floor.trim() ? { floor: floor.trim() } : {}),
      });
      setRoomName('');
      setRoomCode('');
      setBuilding('');
      setFloor('');
      onFeedback(bi('Room added successfully.', 'নতুন রুম সফলভাবে যুক্ত হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to create room.', 'রুম তৈরি করা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    setBusy(true);
    try {
      await apiClient.delete(`/api/v1/timetable/rooms/${encodeURIComponent(roomId)}`);
      onFeedback(bi('Room deleted.', 'রুম মুছে ফেলা হয়েছে।'));
      await onRefresh();
    } catch (err: unknown) {
      onError(extractErrorMessage(err, bi('Failed to delete room.', 'রুম মুছে ফেলা যায়নি।')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: SHIFTS & PERIODS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Create Shift */}
        <form
          onSubmit={(e) => void handleCreateShift(e)}
          className="bg-white border border-slate-200 rounded-none p-5 space-y-4"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi('1. Create Institution Shift', '১. নতুন শিফট তৈরি করুন')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Define Morning or Day shifts and choose weekly working days.',
                'প্রভাতী বা দিবা শিফট এবং সাপ্তাহিক কর্মদিবস নির্ধারণ করুন।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Shift Name *', 'শিফটের নাম *')}
              </label>
              <input
                type="text"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                placeholder={bi('Morning Shift', 'প্রভাতী শিফট')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Start Time', 'শুরু')}
              </label>
              <input
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('End Time', 'শেষ')}
              </label>
              <input
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-1.5">
              {bi('Operating Days *', 'সাপ্তাহিক কর্মদিবস *')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((d) => {
                const checked = operatingDays.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => toggleOperatingDay(d.key)}
                    className={`px-2.5 py-1 text-[11px] font-semibold border rounded-none cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE]'
                    }`}
                  >
                    {locale === 'bn' ? d.bn : d.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
            >
              {bi('+ Add Shift', '+ শিফট যোগ করুন')}
            </button>
          </div>
        </form>

        {/* Add Period to Shift */}
        <form
          onSubmit={(e) => void handleAddPeriod(e)}
          className="bg-white border border-slate-200 rounded-none p-5 space-y-4"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {bi('2. Add Class Period / Break', '২. পিরিয়ড ও বিরতি যোগ করুন')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Configure daily bell timings and break slots for each shift.',
                'প্রতিটি শিফটের জন্য ক্লাস পিরিয়ড ও টিফিন বিরতির সময় সেট করুন।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Target Shift *', 'শিফট *')}
              </label>
              <select
                value={activePeriodShiftId}
                onChange={(e) => setPeriodShiftId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              >
                <option value="">{bi('Select shift', 'শিফট নির্বাচন করুন')}</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Period No. *', 'পিরিয়ড নং *')}
              </label>
              <input
                type="number"
                min={1}
                value={periodNumber}
                onChange={(e) => setPeriodNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Period Name *', 'নাম *')}
              </label>
              <input
                type="text"
                value={periodName}
                onChange={(e) => setPeriodName(e.target.value)}
                placeholder={bi('Period 1 / Tiffin', '১ম পিরিয়ড / টিফিন')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Start Time', 'শুরু')}
              </label>
              <input
                type="time"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('End Time', 'শেষ')}
              </label>
              <input
                type="time"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isBreak}
                onChange={(e) => setIsBreak(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              <span>
                {bi('Mark as Tiffin / Break Period', 'বিরতি / টিফিন পিরিয়ড হিসেবে চিহ্নিত করুন')}
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !activePeriodShiftId}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
            >
              {bi('+ Add Period', '+ পিরিয়ড যোগ করুন')}
            </button>
          </div>
        </form>
      </div>

      {/* Existing Shifts & Periods List */}
      <div className="bg-white border border-slate-200 rounded-none overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            {bi('Configured Shifts & Bell Schedules', 'সংরক্ষিত শিফট ও পিরিয়ড তালিকা')} (
            {formatDigits(shifts.length, locale)})
          </h3>
        </div>
        {shifts.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {bi(
              'No shifts configured yet. Create your first shift above before creating a routine.',
              'এখনো কোনো শিফট তৈরি করা হয়নি। রুটিন তৈরির আগে উপরে একটি শিফট তৈরি করুন।',
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {shifts.map((s) => (
              <div key={s.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-slate-900">{s.name}</span>
                    {s.startTime && s.endTime && (
                      <span className="text-xs text-slate-500 ml-2">
                        ({s.startTime} – {s.endTime})
                      </span>
                    )}
                    {Array.isArray(s.operatingDays) && s.operatingDays.length > 0 && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {bi('Days: ', 'কর্মদিবস: ')}
                        {s.operatingDays.map((d) => getDayLabel(d, locale)).join(', ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteShift(s.id)}
                    className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                  >
                    {bi('Delete Shift', 'শিফট মুছুন')}
                  </button>
                </div>

                {s.periods && s.periods.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {s.periods.map((p) => (
                      <div
                        key={p.id}
                        className={`inline-flex items-center gap-2 px-2.5 py-1 border text-xs rounded-none ${
                          p.isBreak
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-[#EDF7EE] border-[#C8E6C9] text-[#1B5E20]'
                        }`}
                      >
                        <span className="font-semibold">
                          #{formatDigits(p.periodNumber, locale)} {p.name} ({p.startTime}–
                          {p.endTime}){p.isBreak ? ` · ${bi('Break', 'বিরতি')}` : ''}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeletePeriod(p.id)}
                          className="text-red-700 hover:underline font-semibold ml-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    {bi(
                      'No periods added to this shift yet.',
                      'এই শিফটে এখনো কোনো পিরিয়ড যোগ করা হয়নি।',
                    )}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: ROOMS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => void handleCreateRoom(e)}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-none p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {bi('3. Add Classroom / Lab', '৩. শ্রেণিকক্ষ ও ল্যাব রুম যোগ করুন')}
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Room Name *', 'রুমের নাম *')}
              </label>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={bi('Room 101 / Physics Lab', 'রুম ১০১ / ফিজিক্স ল্যাব')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Room Code *', 'রুম কোড *')}
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder="R-101"
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Room Type', 'ধরন')}
              </label>
              <select
                value={roomType}
                onChange={(e) =>
                  setRoomType(e.target.value as 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'WORKSHOP')
                }
                className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              >
                <option value="CLASSROOM">{bi('Classroom', 'সাধারণ শ্রেণিকক্ষ')}</option>
                <option value="LAB">{bi('Laboratory', 'ল্যাবরেটরি')}</option>
                <option value="AUDITORIUM">{bi('Auditorium', 'অডিটোরিয়াম')}</option>
                <option value="WORKSHOP">{bi('Workshop', 'ওয়ার্কশপ')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Capacity *', 'আসন সংখ্যা *')}
              </label>
              <input
                type="number"
                min={1}
                value={roomCapacity}
                onChange={(e) => setRoomCapacity(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Building (Optional)', 'ভবন')}
              </label>
              <input
                type="text"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder={bi('Main Building', 'মূল ভবন')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Floor (Optional)', 'তলা')}
              </label>
              <input
                type="text"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder={bi('2nd Floor', '২য় তলা')}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
            >
              {bi('+ Add Room', '+ রুম যোগ করুন')}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Available Rooms & Labs', 'ক্লাসরুম ও ল্যাব তালিকা')} (
              {formatDigits(rooms.length, locale)})
            </h3>
          </div>
          {rooms.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {bi('No rooms registered yet.', 'এখনো কোনো রুম যুক্ত করা হয়নি।')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-2.5 px-4 font-bold">{bi('Code', 'কোড')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Room Name', 'রুমের নাম')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Type', 'ধরন')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Capacity', 'আসন')}</th>
                    <th className="py-2.5 px-4 font-bold text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rooms.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">
                        {r.code}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        {(r.building || r.floor) && (
                          <div className="text-[11px] text-slate-500">
                            {[r.building, r.floor].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] rounded-none">
                          {r.roomType}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">
                        {formatDigits(r.capacity, locale)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteRoom(r.id)}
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
    </div>
  );
}
