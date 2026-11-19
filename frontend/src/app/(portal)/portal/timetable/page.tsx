'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

interface StudentRoutineSlot {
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

export default function PortalTimetablePage() {
  const { user } = useAuth();
  const [selectedDay, setSelectedDay] = useState<string>('SUNDAY');

  const days = [
    { key: 'SUNDAY', labelBn: 'রবিবার' },
    { key: 'MONDAY', labelBn: 'সোমবার' },
    { key: 'TUESDAY', labelBn: 'মঙ্গলবার' },
    { key: 'WEDNESDAY', labelBn: 'বুধবার' },
    { key: 'THURSDAY', labelBn: 'বৃহস্পতিবার' },
  ];

  const routineSlots: StudentRoutineSlot[] = [
    // Sunday
    {
      day: 'SUNDAY',
      dayBn: 'রবিবার',
      periodNum: 1,
      periodName: '১ম পিরিয়ড',
      time: '০৮:০০ - ০৮:৪৫',
      subject: 'আবশ্যিক বাংলা ১ম পত্র',
      teacher: 'মোছাঃ তাহমিনা বেগম',
      room: 'রুম ২০৪ (মূল ভবন)',
    },
    {
      day: 'SUNDAY',
      dayBn: 'রবিবার',
      periodNum: 2,
      periodName: '২য় পিরিয়ড',
      time: '০৮:৪৫ - ০৯:৩০',
      subject: 'পদার্থবিজ্ঞান',
      teacher: 'ড. ফারহানা হক',
      room: 'রুম ২০৪ (মূল ভবন)',
      substituteTeacher: 'মোঃ রফিকুল ইসলাম (বিকল্প শিক্ষক)',
    },
    {
      day: 'SUNDAY',
      dayBn: 'রবিবার',
      periodNum: 3,
      periodName: '৩য় পিরিয়ড',
      time: '০৯:৩০ - ১০:১৫',
      subject: 'উচ্চতর গণিত',
      teacher: 'মোঃ জাহিদ হাসান',
      room: 'রুম ২০৪ (মূল ভবন)',
    },
    {
      day: 'SUNDAY',
      dayBn: 'রবিবার',
      periodNum: 4,
      periodName: '৪র্থ পিরিয়ড',
      time: '১০:৪৫ - ১১:৩০',
      subject: 'তথ্য ও যোগাযোগ প্রযুক্তি',
      teacher: 'ইঞ্জিনিয়ার রাশেদ',
      room: 'কম্পিউটার ল্যাব ১',
      isLab: true,
    },
    // Monday
    {
      day: 'MONDAY',
      dayBn: 'সোমবার',
      periodNum: 1,
      periodName: '১ম পিরিয়ড',
      time: '০৮:০০ - ০৮:৪৫',
      subject: 'ইংরেজি ১ম পত্র',
      teacher: 'সৈয়দ আহমেদ',
      room: 'রুম ২০৪ (মূল ভবন)',
    },
    {
      day: 'MONDAY',
      dayBn: 'সোমবার',
      periodNum: 2,
      periodName: '২য় পিরিয়ড',
      time: '০৮:৪৫ - ০৯:৩০',
      subject: 'রসায়ন',
      teacher: 'ড. নাসির উদ্দিন',
      room: 'রুম ২০৪ (মূল ভবন)',
    },
  ];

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
            শিক্ষার্থী: <span className="font-semibold">{user?.name}</span> | সেকশন:{' '}
            <span className="font-semibold">একাদশ শ্রেণি - বিজ্ঞান বিভাগ (Section A)</span>
          </p>
        </div>
      </div>

      {/* Day Selector */}
      <div className="flex border-b border-slate-200 overflow-x-auto space-x-2">
        {days.map((d) => (
          <button
            key={d.key}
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

      {/* Routine Slots List */}
      <div className="space-y-3">
        {currentSlots.length > 0 ? (
          currentSlots.map((slot, index) => (
            <div
              key={index}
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
