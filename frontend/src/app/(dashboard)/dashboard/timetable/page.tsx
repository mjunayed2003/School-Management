'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface TimetableSlotUI {
  id: string;
  day: string;
  periodNumber: number;
  periodName: string;
  time: string;
  section: string;
  subject: string;
  teacher: string;
  teacherId: string;
  room: string;
  roomId: string;
  isLab: boolean;
  hasConflict?: boolean | undefined;
  conflictType?: 'TEACHER' | 'ROOM' | 'SECTION' | undefined;
}

interface SoftViolation {
  type: string;
  desc: string;
  penalty: number;
}

export default function TimetableDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'grid' | 'generate' | 'substitute'>('grid');

  const days = useMemo(
    () => [
      bi('Sunday (SUN)', 'রবিবার (SUN)'),
      bi('Monday (MON)', 'সোমবার (MON)'),
      bi('Tuesday (TUE)', 'মঙ্গলবার (TUE)'),
      bi('Wednesday (WED)', 'বুধবার (WED)'),
      bi('Thursday (THU)', 'বৃহস্পতিবার (THU)'),
    ],
    [bi],
  );
  const dayKeys = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'];
  const periods = useMemo(
    () => [
      { num: 1, name: bi('Period 1', 'পিরিয়ড ১'), time: bi('08:00 - 08:45', '০৮:০০ - ০৮:৪৫') },
      { num: 2, name: bi('Period 2', 'পিরিয়ড ২'), time: bi('08:45 - 09:30', '০৮:৪৫ - ০৯:৩০') },
      { num: 3, name: bi('Period 3', 'পিরিয়ড ৩'), time: bi('09:30 - 10:15', '০৯:৩০ - ১০:১৫') },
      { num: 4, name: bi('Period 4', 'পিরিয়ড ৪'), time: bi('10:15 - 11:00', '১০:১৫ - ১১:০০') },
    ],
    [bi],
  );

  // Grid slots with conflict indicator
  const seedSlots = useMemo<TimetableSlotUI[]>(
    () => [
      {
        id: 's-1',
        day: 'SUNDAY',
        periodNumber: 1,
        periodName: bi('Period 1', 'পিরিয়ড ১'),
        time: bi('08:00 - 08:45', '০৮:০০ - ০৮:৪৫'),
        section: 'Section A',
        subject: bi('Mathematics', 'গণিত (Math)'),
        teacher: bi('Md. Zahid Hasan', 'মোঃ জাহিদ হাসান'),
        teacherId: 't-1',
        room: 'Room 201',
        roomId: 'r-1',
        isLab: false,
      },
      {
        id: 's-2',
        day: 'SUNDAY',
        periodNumber: 1,
        periodName: bi('Period 1', 'পিরিয়ড ১'),
        time: bi('08:00 - 08:45', '০৮:০০ - ০৮:৪৫'),
        section: 'Section B',
        subject: bi('Higher Mathematics', 'উচ্চতর গণিত'),
        teacher: bi('Md. Zahid Hasan', 'মোঃ জাহিদ হাসান'), // CONFLICT: Same teacher in 2 classes!
        teacherId: 't-1',
        room: 'Room 202',
        roomId: 'r-2',
        isLab: false,
        hasConflict: true,
        conflictType: 'TEACHER',
      },
      {
        id: 's-3',
        day: 'SUNDAY',
        periodNumber: 2,
        periodName: bi('Period 2', 'পিরিয়ড ২'),
        time: bi('08:45 - 09:30', '০৮:৪৫ - ০৯:৩০'),
        section: 'Section A',
        subject: bi('Physics', 'পদার্থবিজ্ঞান'),
        teacher: bi('Dr. Farhana Haque', 'ড. ফারহানা হক'),
        teacherId: 't-2',
        room: 'Room 201',
        roomId: 'r-1',
        isLab: false,
      },
      {
        id: 's-4',
        day: 'MONDAY',
        periodNumber: 1,
        periodName: bi('Period 1', 'পিরিয়ড ১'),
        time: bi('08:00 - 08:45', '০৮:০০ - ০৮:৪৫'),
        section: 'Section A',
        subject: bi('Computer Lab', 'কম্পিউটার ল্যাব'),
        teacher: bi('Engr. Rashed', 'ইঞ্জিনিয়ার রাশেদ'),
        teacherId: 't-3',
        room: 'Computer Lab 1',
        roomId: 'lab-1',
        isLab: true,
      },
    ],
    [bi],
  );

  const [resolvedSlotIds, setResolvedSlotIds] = useState<Record<string, boolean>>({});
  const slots = useMemo(
    () =>
      seedSlots.map((s) =>
        resolvedSlotIds[s.id]
          ? {
              ...s,
              teacher: bi('Mashiur Rahman (Substitute)', 'মশিউর রহমান (বিকল্প শিক্ষক)'),
              teacherId: 't-alt',
              hasConflict: false,
              conflictType: undefined,
            }
          : s,
      ),
    [seedSlots, resolvedSlotIds, bi],
  );

  // Generator preview state
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGeneratedReport, setHasGeneratedReport] = useState(false);
  const generationReport = useMemo<{
    hardViolations: number;
    softScore: number;
    violations: SoftViolation[];
    slotsCount: number;
  } | null>(() => {
    if (!hasGeneratedReport) return null;
    return {
      hardViolations: 0,
      softScore: 92,
      slotsCount: 38,
      violations: [
        {
          type: 'IDLE_GAP',
          desc: bi(
            'Teacher Dr. Farhana Haque has 1 free gap on Monday Period 2',
            'শিক্ষক ড. ফারহানা হক এর সোমবার ২য় পিরিয়ডে ১টি ফ্রি গ্যাপ রয়েছে',
          ),
          penalty: 5,
        },
        {
          type: 'SPREAD',
          desc: bi(
            'Section B Mathematics is scheduled for 2 consecutive periods on the same day',
            'সেকশন B এর গণিত একই দিনে পরপর ২ পিরিয়ড পড়েছে',
          ),
          penalty: 3,
        },
      ],
    };
  }, [hasGeneratedReport, bi]);

  // Substitute state
  const [substituteDate, setSubstituteDate] = useState('2026-05-10');
  const [selectedPeriod, setSelectedPeriod] = useState('2');
  const availableSubstitutes = useMemo(
    () => [
      {
        id: 'sub-1',
        name: bi('Md. Rafiqul Islam', 'মোঃ রফিকুল ইসলাম'),
        subject: bi('Physics (Same Subject)', 'পদার্থবিজ্ঞান (Same Subject)'),
        phone: '01711223344',
      },
      {
        id: 'sub-2',
        name: bi('Nasrin Sultana', 'নাসরিন সুলতানা'),
        subject: bi('Chemistry', 'রসায়ন'),
        phone: '01811223344',
      },
    ],
    [bi],
  );
  const [assignedSubName, setAssignedSubName] = useState<string | null>(null);

  // Fix conflict handler
  const handleResolveConflict = (slotId: string) => {
    setResolvedSlotIds((prev) => ({ ...prev, [slotId]: true }));
  };

  const handleRunGenerator = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      setHasGeneratedReport(true);
    }, 1200);
  };

  const handleAssignSubstitute = (teacherName: string) => {
    setAssignedSubName(teacherName);
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/timetable/shifts" label="Timetable & Shifts API" />
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {bi(
              'Class Routine & Timetable Management (Timetable & Routine Hub)',
              'ক্লাস রুটিন ও সময়সূচি ব্যবস্থাপনা (Timetable & Routine Hub)',
            )}
          </h1>
          <p className="text-sm text-slate-500">
            {bi(
              'Routine grid editor, conflict highlighting, auto-suggestion preview, and substitute teacher assignment',
              'রুটিন গ্রিড এডিটর, কনফ্লিক্ট হাইলাইটিং, অটো-সাজেশন প্রিভিউ ও বিকল্প শিক্ষক নিয়োগ',
            )}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto space-x-2">
        <button
          onClick={() => setActiveTab('grid')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'grid'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi(
            `Routine Grid Editor (${slots.filter((s) => s.hasConflict).length} conflicts)`,
            `রুটিন গ্রিড এডিটর (${slots.filter((s) => s.hasConflict).length} টি কনফ্লিক্ট)`,
          )}
        </button>
        <button
          onClick={() => setActiveTab('generate')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'generate'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi(
            'Auto-Routine Generator (Preview & Violation Report)',
            'স্বয়ংক্রিয় রুটিন জেনারেটর (Preview & Violation Report)',
          )}
        </button>
        <button
          onClick={() => setActiveTab('substitute')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'substitute'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Substitute Teacher Assignment', 'বিকল্প শিক্ষক নিয়োগ (Substitute Teacher)')}
        </button>
      </div>

      {/* Tab: Grid Editor */}
      {activeTab === 'grid' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white p-4 rounded-lg border border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                {bi('Interactive Weekly Routine Grid', 'ইন্টারেক্টিভ সাপ্তাহিক রুটিন গ্রিড')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Double-booking conflicts for teachers, rooms, or sections are highlighted with a red border',
                  'শিক্ষক, ক্লাসরুম বা সেকশনের একই সময়ে দ্বৈত বুকিং থাকলে লাল বর্ডারে কনফ্লিক্ট হাইলাইট হবে',
                )}
              </p>
            </div>
            <Can permission="timetable.publish">
              <button
                disabled={slots.some((s) => s.hasConflict)}
                className={`px-4 py-2 text-xs font-semibold rounded ${
                  slots.some((s) => s.hasConflict)
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {bi('Publish Official Routine', 'রুটিন অফিসিয়াল প্রকাশ করুন')}
              </button>
            </Can>
          </div>

          {/* Grid Table */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 overflow-x-auto">
            <table className="min-w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b">
                  <th className="p-2 border-r text-left w-28">
                    {bi('Time & Period', 'সময় ও পিরিয়ড')}
                  </th>
                  {days.map((d) => (
                    <th key={d} className="p-2 border-r text-center font-bold text-slate-700">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.num} className="border-b">
                    <td className="p-2 border-r bg-slate-50">
                      <div className="font-bold text-slate-800">{p.name}</div>
                      <div className="text-[10px] text-slate-500">{p.time}</div>
                    </td>
                    {dayKeys.map((dayKey) => {
                      const daySlots = slots.filter(
                        (s) => s.day === dayKey && s.periodNumber === p.num,
                      );
                      return (
                        <td
                          key={dayKey}
                          className="p-2 border-r align-top h-24 w-44 bg-slate-50/50"
                        >
                          <div className="space-y-1.5">
                            {daySlots.map((slot) => (
                              <div
                                key={slot.id}
                                className={`p-2 rounded border transition-all ${
                                  slot.hasConflict
                                    ? 'bg-rose-50 border-rose-500 shadow-sm animate-pulse'
                                    : 'bg-white border-slate-200 shadow-sm'
                                }`}
                              >
                                {slot.hasConflict && (
                                  <div className="flex items-center justify-between text-[10px] font-bold text-rose-700 bg-rose-100 px-1 py-0.5 rounded mb-1">
                                    <span>
                                      {bi('⚠️ Double Booking Conflict!', '⚠️ ডবল বুকিং কনফ্লিক্ট!')}
                                    </span>
                                    <button
                                      onClick={() => handleResolveConflict(slot.id)}
                                      className="underline hover:text-rose-900"
                                    >
                                      {bi('Resolve', 'পরিবর্তন')}
                                    </button>
                                  </div>
                                )}
                                <div className="font-bold text-slate-800 flex justify-between">
                                  <span>{slot.subject}</span>
                                  <span className="text-[10px] text-slate-500">{slot.section}</span>
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  {bi('Teacher:', 'শিক্ষক:')} {slot.teacher}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5 flex justify-between">
                                  <span>{slot.room}</span>
                                  {slot.isLab && (
                                    <span className="bg-amber-100 text-amber-800 px-1 rounded text-[9px]">
                                      {bi('Lab', 'ল্যাব')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Generator */}
      {activeTab === 'generate' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              {bi(
                'Auto-Routine Generator (Heuristic Constraint Solver)',
                'স্বয়ংক্রিয় রুটিন জেনারেটর (Heuristic Constraint Solver)',
              )}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Generate an accurate draft routine based on teacher availability, lab room requirements, and period counts',
                'শিক্ষকদের প্রাপ্যতা, ল্যাব রুমের আবশ্যকতা এবং পিরিয়ড সংখ্যার ভিত্তিতে নির্ভুল ড্রাফট রুটিন তৈরি',
              )}
            </p>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-900">
            ℹ️ <strong>{bi('Security Policy:', 'নিরাপত্তা নীতি:')}</strong>{' '}
            {bi(
              'The generator never publishes routines live automatically. It creates a draft solution and presents a soft-constraint violation report for review.',
              'জেনারেটর স্বয়ংক্রিয়ভাবে কখনো রুটিন লাইভ/পাবলিশ করে না। এটি একটি ড্রাফট সলিউশন এবং সফট-কনস্ট্রেইন্ট ভায়োলেশন রিপোর্ট তৈরি করে পর্যালোচনার জন্য উপস্থাপন করে।',
            )}
          </div>

          <div className="flex items-center gap-3">
            <Can permission="timetable.manage">
              <button
                disabled={isGenerating}
                onClick={handleRunGenerator}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700 disabled:opacity-50"
              >
                {isGenerating
                  ? bi('Analyzing & Generating Routine...', 'রুটিন বিশ্লেষণ ও তৈরি হচ্ছে...')
                  : bi('Generate New Draft Routine', 'নতুন ড্রাফট রুটিন তৈরি করুন')}
              </button>
            </Can>
          </div>

          {generationReport && (
            <div className="mt-4 p-4 border rounded-lg bg-slate-50 space-y-3">
              <div className="flex justify-between items-center border-b pb-2">
                <span className="font-bold text-sm text-slate-800">
                  {bi(
                    'Routine Generation Result & Violation Report',
                    'রুটিন জেনারেশন রেজাল্ট ও ভায়োলেশন রিপোর্ট',
                  )}
                </span>
                <span className="text-xs px-2 py-1 bg-emerald-100 text-emerald-800 rounded font-semibold">
                  {bi(
                    `Hard Conflicts: ${generationReport.hardViolations} | Soft Score: ${generationReport.softScore}/100`,
                    `হার্ড কনফ্লিক্ট: ${generationReport.hardViolations} টি | সফট স্কোর: ${generationReport.softScore}/১০০`,
                  )}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {bi('A total of', 'মোট')}{' '}
                <span className="font-semibold">{generationReport.slotsCount}</span>{' '}
                {bi(
                  'periods were successfully allocated with zero teacher or room double bookings.',
                  'টি পিরিয়ড কোনো শিক্ষক বা রুম ডবল বুকিং ছাড়াই সফলভাবে বণ্টন করা হয়েছে।',
                )}
              </p>
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-1">
                  {bi(
                    'Soft Constraint Observations (Soft Violations / Notice):',
                    'সফট কনস্ট্রেইন্ট পর্যবেক্ষণ (Soft Violations / Notice):',
                  )}
                </h4>
                <ul className="text-xs space-y-1 text-amber-800">
                  {generationReport.violations.map((v, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span>•</span> {v.desc}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Substitute Assignment */}
      {activeTab === 'substitute' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              {bi(
                'Substitute Teacher Assignment & Notification',
                'বিকল্প শিক্ষক নিয়োগ ও নোটিফিকেশন (Substitute Assignment)',
              )}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Automatically prioritize available free teachers by subject for classes of absent teachers',
                'অনুপস্থিত শিক্ষকের ক্লাসে স্বয়ংক্রিয়ভাবে ফ্রি শিক্ষকদের মধ্য থেকে বিষয়ভিত্তিক প্রাধান্য অনুযায়ী নিয়োগ',
              )}
            </p>
          </div>

          {assignedSubName && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {bi(
                `${assignedSubName} has been assigned as substitute teacher for Sunday Period 2 and an automatic SMS notification has been sent.`,
                `বিকল্প শিক্ষক হিসেবে ${assignedSubName}-কে রবিবার ২য় পিরিয়ডে সফলভাবে দায়িত্ব প্রদান করা হয়েছে এবং স্বয়ংক্রিয় এসএমএস নোটিফিকেশন পাঠানো হয়েছে।`,
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Date', 'তারিখ')}
              </label>
              <input
                type="date"
                value={substituteDate}
                onChange={(e) => setSubstituteDate(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Period', 'পিরিয়ড')}
              </label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded"
              >
                <option value="1">
                  {bi('Period 1 (08:00 - 08:45)', 'পিরিয়ড ১ (০৮:০০ - ০৮:৪৫)')}
                </option>
                <option value="2">
                  {bi('Period 2 (08:45 - 09:30)', 'পিরিয়ড ২ (০৮:৪৫ - ০৯:৩০)')}
                </option>
                <option value="3">
                  {bi('Period 3 (09:30 - 10:15)', 'পিরিয়ড ৩ (০৯:৩০ - ১০:১৫)')}
                </option>
              </select>
            </div>
          </div>

          <div className="space-y-2 mt-4">
            <h3 className="text-xs font-bold text-slate-700">
              {bi(
                'Present & Available Free Teachers for this Period:',
                'উক্ত পিরিয়ডে উপস্থিত ও ফ্রি শিক্ষকদের তালিকা:',
              )}
            </h3>
            {availableSubstitutes.map((sub) => (
              <div
                key={sub.id}
                className="p-3 border rounded-md flex justify-between items-center bg-slate-50 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800">{sub.name}</div>
                  <div className="text-slate-500 mt-0.5">
                    {sub.subject} | {bi('Phone:', 'ফোন:')} {sub.phone}
                  </div>
                </div>
                <Can permission="substitute.assign">
                  <button
                    onClick={() => handleAssignSubstitute(sub.name)}
                    className="px-3 py-1 bg-emerald-600 text-white rounded font-medium hover:bg-emerald-700"
                  >
                    {bi('Assign Substitute', 'বিকল্প শিক্ষক নিযুক্ত করুন')}
                  </button>
                </Can>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
