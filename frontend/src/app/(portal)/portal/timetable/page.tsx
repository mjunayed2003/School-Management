'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { ApiClientError, apiClient } from '@/lib/api-client';

interface RawTimetableSlot {
  id: string;
  dayOfWeek: string;
  subjectName?: string | null;
  subjectId?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  isLab?: boolean;
  substituteTeacher?: string | null;
  substituteTeacherName?: string | null;
  period?: {
    id?: string;
    periodNumber?: number;
    name?: string | null;
    startTime?: string | null;
    endTime?: string | null;
  } | null;
  room?: {
    id?: string;
    name?: string | null;
    code?: string | null;
    building?: string | null;
    roomType?: string | null;
  } | null;
}

interface RawTimetableSummary {
  id: string;
  title?: string;
  status?: string;
}

interface RawTimetableDetail extends RawTimetableSummary {
  slots?: RawTimetableSlot[];
}

interface StudentRoutineSlot {
  id: string;
  day: string;
  dayBn: string;
  periodNum: number;
  periodName: string;
  time: string;
  subject: string;
  teacher: string;
  room: string;
  isLab?: boolean;
  substituteTeacher?: string;
}

const DAYS = [
  { key: 'SUNDAY', labelBn: 'রবিবার' },
  { key: 'MONDAY', labelBn: 'সোমবার' },
  { key: 'TUESDAY', labelBn: 'মঙ্গলবার' },
  { key: 'WEDNESDAY', labelBn: 'বুধবার' },
  { key: 'THURSDAY', labelBn: 'বৃহস্পতিবার' },
  { key: 'SATURDAY', labelBn: 'শনিবার' },
];

const DAY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  DAYS.map((d) => [d.key, d.labelBn]),
);

function mapSlot(slot: RawTimetableSlot): StudentRoutineSlot {
  const dayKey = (slot.dayOfWeek || '').toUpperCase();
  const periodNum = slot.period?.periodNumber ?? 0;
  const periodName =
    slot.period?.name || (periodNum > 0 ? `${periodNum}ম পিরিয়ড` : 'নির্ধারিত পিরিয়ড');
  const time =
    slot.period?.startTime && slot.period?.endTime
      ? `${slot.period.startTime} - ${slot.period.endTime}`
      : 'সময় নির্ধারিত নয়';
  const roomParts = [slot.room?.name || slot.room?.code, slot.room?.building].filter(Boolean);
  const room = roomParts.length > 0 ? roomParts.join(' — ') : 'ক্লাসরুম নির্ধারিত নয়';
  const substitute = slot.substituteTeacherName || slot.substituteTeacher || undefined;

  return {
    id: slot.id,
    day: dayKey,
    dayBn: DAY_LABEL_MAP[dayKey] || dayKey,
    periodNum,
    periodName,
    time,
    subject: slot.subjectName || slot.subjectId || 'বিষয় নির্ধারিত নয়',
    teacher: slot.teacherName || slot.teacherId || 'শিক্ষক নির্ধারিত নয়',
    room,
    isLab: Boolean(slot.isLab || slot.room?.roomType === 'LAB'),
    ...(substitute ? { substituteTeacher: substitute } : {}),
  };
}

export default function PortalTimetablePage() {
  const { user } = useAuth();
  const { activeChild, isLoading: childLoading } = usePortalChild();
  const [selectedDay, setSelectedDay] = useState<string>('SUNDAY');
  const [routineSlots, setRoutineSlots] = useState<StudentRoutineSlot[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoutine = useCallback(async () => {
    if (childLoading) return;
    setLoading(true);
    setError(null);

    try {
      let rawSlots: RawTimetableSlot[] = [];

      if (user?.role === 'TEACHER' && user.id) {
        const res = await apiClient.get<RawTimetableSlot[] | { data?: RawTimetableSlot[] }>(
          `/api/v1/timetable/view/teacher/${encodeURIComponent(user.id)}`,
        );
        rawSlots = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      } else if (activeChild?.sectionId) {
        const res = await apiClient.get<RawTimetableSlot[] | { data?: RawTimetableSlot[] }>(
          `/api/v1/timetable/view/section/${encodeURIComponent(activeChild.sectionId)}`,
        );
        rawSlots = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      } else {
        const publishedRes = await apiClient.get<
          RawTimetableSummary[] | { data?: RawTimetableSummary[] }
        >('/api/v1/timetable?status=PUBLISHED');
        const publishedList = Array.isArray(publishedRes)
          ? publishedRes
          : Array.isArray(publishedRes?.data)
            ? publishedRes.data
            : [];

        const firstPublished = publishedList[0];
        if (firstPublished?.id) {
          const detail = await apiClient.get<RawTimetableDetail>(
            `/api/v1/timetable/${encodeURIComponent(firstPublished.id)}`,
          );
          rawSlots = Array.isArray(detail?.slots) ? detail.slots : [];
        }
      }

      const mapped = rawSlots.map(mapSlot).sort((a, b) => a.periodNum - b.periodNum);
      setRoutineSlots(mapped);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : 'ক্লাস রুটিন লোড করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।';
      setError(msg);
      setRoutineSlots([]);
    } finally {
      setLoading(false);
    }
  }, [activeChild?.sectionId, childLoading, user?.id, user?.role]);

  useEffect(() => {
    void loadRoutine();
  }, [loadRoutine]);

  const currentSlots = routineSlots.filter((s) => s.day === selectedDay);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            ব্যক্তিগত ক্লাস রুটিন (Personal Class Timetable)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user?.role === 'TEACHER' ? (
              <>
                শিক্ষক: <span className="font-semibold">{user?.name || 'শিক্ষক'}</span>
              </>
            ) : (
              <>
                শিক্ষার্থী:{' '}
                <span className="font-semibold">
                  {activeChild?.nameBn || user?.name || 'শিক্ষার্থী'}
                </span>
                {activeChild && (
                  <>
                    {' '}
                    | শ্রেণি ও সেকশন:{' '}
                    <span className="font-semibold">
                      {activeChild.level} ({activeChild.section})
                    </span>
                  </>
                )}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Day Selector */}
      <div className="flex border-b border-slate-200 overflow-x-auto space-x-2">
        {DAYS.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => setSelectedDay(d.key)}
            className={`py-2 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              selectedDay === d.key
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {d.labelBn}
          </button>
        ))}
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadRoutine()}
            className="px-3 py-1.5 bg-white border border-rose-300 text-rose-700 font-semibold rounded-lg hover:bg-rose-100 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Routine Slots List */}
      <div className="space-y-3">
        {loading || childLoading ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
            ক্লাস রুটিন লোড হচ্ছে...
          </div>
        ) : currentSlots.length > 0 ? (
          currentSlots.map((slot) => (
            <div
              key={slot.id}
              className={`p-4 rounded-xl border bg-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 transition-all ${
                slot.substituteTeacher ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                    {slot.periodName} ({slot.time})
                  </span>
                  {slot.isLab && (
                    <span className="text-xs font-semibold text-purple-800 bg-purple-50 px-2 py-0.5 rounded">
                      🧪 ল্যাব সেশন
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-base text-slate-800">{slot.subject}</h3>
                <div className="text-xs text-slate-600">
                  ক্লাসরুম: <span className="font-semibold text-slate-700">{slot.room}</span> | শিক্ষক:{' '}
                  <span className="font-semibold text-slate-700">{slot.teacher}</span>
                </div>

                {slot.substituteTeacher && (
                  <div className="text-xs text-amber-800 font-semibold bg-amber-100/70 px-2 py-1 rounded inline-block mt-1">
                    📢 আজকের ক্লাসে দায়িত্ব পালন করবেন: {slot.substituteTeacher}
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-sm">
            এই দিনে কোনো নির্ধারিত ক্লাস নেই।
          </div>
        )}
      </div>
    </div>
  );
}
