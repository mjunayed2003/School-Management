'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type RoomBookingRecord,
  type TimetableRoomOption,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface AssetsBookingsTabProps {
  rooms: TimetableRoomOption[];
  bookings: RoomBookingRecord[];
  submitting: boolean;
  onCreateRoom: (payload: {
    code: string;
    name: string;
    capacity: number;
    roomType: 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'LIBRARY';
    building?: string;
    floor?: string;
  }) => Promise<boolean>;
  onCreateBooking: (payload: {
    roomId: string;
    purpose: string;
    startTime: string;
    endTime: string;
    attendeesCount?: number;
  }) => Promise<boolean>;
  onReviewBooking: (bookingId: string, status: 'APPROVED' | 'REJECTED') => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function AssetsBookingsTab({
  rooms,
  bookings,
  submitting,
  onCreateRoom,
  onCreateBooking,
  onReviewBooking,
  bi,
}: AssetsBookingsTabProps) {
  const [roomId, setRoomId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [date, setDate] = useState(getDhakaDateIso());
  const [startHour, setStartHour] = useState('10:00');
  const [endHour, setEndHour] = useState('12:00');
  const [attendees, setAttendees] = useState('');

  // Quick Add Room state (when timetable rooms are empty or admin wants to add one)
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCap, setNewRoomCap] = useState('40');
  const [newRoomType, setNewRoomType] = useState<'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'LIBRARY'>(
    'AUDITORIUM',
  );

  const effectiveRoomId = roomId || rooms[0]?.id || '';

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveRoomId || !purpose.trim() || !date) return;
    const startIso = new Date(`${date}T${startHour}:00`).toISOString();
    const endIso = new Date(`${date}T${endHour}:00`).toISOString();
    const ok = await onCreateBooking({
      roomId: effectiveRoomId,
      purpose: purpose.trim(),
      startTime: startIso,
      endTime: endIso,
      ...(attendees ? { attendeesCount: Math.max(1, Math.round(Number(attendees) || 1)) } : {}),
    });
    if (ok) {
      setPurpose('');
      setAttendees('');
    }
  };

  const handleRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomCode.trim() || !newRoomName.trim()) return;
    const ok = await onCreateRoom({
      code: newRoomCode.trim().toUpperCase(),
      name: newRoomName.trim(),
      capacity: Math.max(1, Math.round(Number(newRoomCap) || 40)),
      roomType: newRoomType,
    });
    if (ok) {
      setNewRoomCode('');
      setNewRoomName('');
      setShowAddRoom(false);
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['booking.request', 'booking.approve', 'asset.manage']}>
        <form
          onSubmit={handleBookSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Reserve Campus Room / Facility', 'ক্যাম্পাস কক্ষ বা অডিটোরিয়াম বুকিং')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Database exclusion constraint prevents overlapping room bookings.',
                  'ডাটাবেস পর্যায়ে একই সময়ে দ্বৈত বুকিং প্রতিরোধ করা হয়।',
                )}
              </p>
            </div>
            <Can anyPermissions={['timetable.manage']}>
              <button
                type="button"
                onClick={() => setShowAddRoom((prev) => !prev)}
                className={OUTLINE_BTN_CLASS}
              >
                {showAddRoom ? bi('Hide Room Form', 'বন্ধ করুন') : bi('+ Add Room', '+ নতুন কক্ষ')}
              </button>
            </Can>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Room / Facility *', 'কক্ষ / ফ্যাসিলিটি *')}
              </label>
              <select
                required
                value={effectiveRoomId}
                onChange={(e) => setRoomId(e.target.value)}
                className={INPUT_CLASS}
              >
                {rooms.length === 0 ? (
                  <option value="">{bi('No active rooms found', 'কোনো কক্ষ পাওয়া যায়নি')}</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.code})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Date *', 'তারিখ *')}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Start Time *', 'শুরুর সময় *')}
              </label>
              <input
                type="time"
                required
                value={startHour}
                onChange={(e) => setStartHour(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('End Time *', 'শেষের সময় *')}
              </label>
              <input
                type="time"
                required
                value={endHour}
                onChange={(e) => setEndHour(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Attendees', 'অংশগ্রহণকারী')}
              </label>
              <input
                type="number"
                min="1"
                value={attendees}
                onChange={(e) => setAttendees(e.target.value)}
                placeholder="50"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Booking Purpose *', 'বুকিংয়ের উদ্দেশ্য *')}
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={bi(
                  'e.g. Science Fair & Debate Seminar',
                  'যেমন: বিজ্ঞান মেলা ও বিতর্ক সেমিনার',
                )}
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !effectiveRoomId}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('Submit Booking', 'বুকিং জমা দিন')}
            </button>
          </div>
        </form>
      </Can>

      {showAddRoom && (
        <Can anyPermissions={['timetable.manage']}>
          <form
            onSubmit={handleRoomSubmit}
            className="bg-[#EDF7EE]/50 border border-[#2E7D32]/30 p-5 space-y-3"
          >
            <h3 className="text-xs font-bold text-[#2E7D32]">
              {bi('Register New Campus Room / Facility', 'নতুন ক্যাম্পাস কক্ষ যোগ করুন')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Room Code *', 'কক্ষ কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={newRoomCode}
                  onChange={(e) => setNewRoomCode(e.target.value)}
                  placeholder="AUD-01"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Room Name *', 'কক্ষের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Main Auditorium"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Type *', 'ধরন *')}
                </label>
                <select
                  value={newRoomType}
                  onChange={(e) => setNewRoomType(e.target.value as typeof newRoomType)}
                  className={INPUT_CLASS}
                >
                  <option value="AUDITORIUM">AUDITORIUM</option>
                  <option value="LAB">LAB</option>
                  <option value="CLASSROOM">CLASSROOM</option>
                  <option value="LIBRARY">LIBRARY</option>
                </select>
              </div>
              <div className="flex gap-2 items-end">
                <div className="w-24">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Seats', 'আসন')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newRoomCap}
                    onChange={(e) => setNewRoomCap(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                  {bi('Save Room', 'সংরক্ষণ')}
                </button>
              </div>
            </div>
          </form>
        </Can>
      )}

      {/* Bookings List */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Room & Facility Bookings (${bookings.length})`,
              `কক্ষ ও হল বুকিং তালিকা (${bookings.length})`,
            )}
          </h2>
        </div>

        {bookings.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
            {bi('No room bookings found in the database.', 'ডাটাবেসে কোনো কক্ষ বুকিং নেই।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EDF7EE]/40 px-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {b.bookingReference && (
                      <span className="font-mono text-[11px] font-bold text-[#2E7D32]">
                        {b.bookingReference}
                      </span>
                    )}
                    <p className="text-sm font-semibold text-slate-900">{b.purpose}</p>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {b.roomName || b.room?.name || b.roomId} •{' '}
                    {String(b.startTime).replace('T', ' ').slice(0, 16)} →{' '}
                    {String(b.endTime).replace('T', ' ').slice(0, 16)}
                    {b.attendeesCount ? ` • ${b.attendeesCount} seats` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                      b.status === 'APPROVED'
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                        : b.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {b.status}
                  </span>
                  {b.status === 'PENDING' && (
                    <Can anyPermissions={['booking.approve']}>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onReviewBooking(b.id, 'APPROVED')}
                        className="px-2.5 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {bi('Approve', 'অনুমোদন')}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onReviewBooking(b.id, 'REJECTED')}
                        className="px-2.5 py-1 rounded-none bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {bi('Reject', 'বাতিল')}
                      </button>
                    </Can>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
