'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface StudentAttemptProctoring {
  attemptId: string;
  studentName: string;
  studentNameEn: string;
  studentCode: string;
  examTitle: string;
  tabSwitchCount: number;
  copyPasteCount: number;
  deviceChangeCount: number;
  abnormalSpeedCount: number;
  signals: Array<{
    id: string;
    signalType: string;
    occurredAt: string;
    contextSummary: string;
  }>;
}

export default function AntiCheatProctoringPage() {
  const { locale, bi } = useDashboardI18n();
  const [attempts] = useState<StudentAttemptProctoring[]>([
    {
      attemptId: 'att-101',
      studentName: 'আব্দুর রহমান',
      studentNameEn: 'Abdur Rahman',
      studentCode: 'STD-2026-001',
      examTitle: 'Class 10 Midterm Online Mathematics Exam',
      tabSwitchCount: 3,
      copyPasteCount: 1,
      deviceChangeCount: 0,
      abnormalSpeedCount: 0,
      signals: [
        {
          id: 'sig-1',
          signalType: 'TAB_SWITCH',
          occurredAt: '10:14:22 AM',
          contextSummary: 'Student switched away from exam browser tab',
        },
        {
          id: 'sig-2',
          signalType: 'COPY_PASTE',
          occurredAt: '10:18:05 AM',
          contextSummary: 'Paste event detected into response text field',
        },
        {
          id: 'sig-3',
          signalType: 'TAB_SWITCH',
          occurredAt: '10:22:10 AM',
          contextSummary: 'Tab switch detected (duration 4s)',
        },
      ],
    },
    {
      attemptId: 'att-102',
      studentName: 'তানভীর হাসান',
      studentNameEn: 'Tanvir Hasan',
      studentCode: 'STD-2026-015',
      examTitle: 'Class 10 Midterm Online Mathematics Exam',
      tabSwitchCount: 0,
      copyPasteCount: 0,
      deviceChangeCount: 0,
      abnormalSpeedCount: 0,
      signals: [],
    },
  ]);

  const [selectedAttempt, setSelectedAttempt] = useState<StudentAttemptProctoring>(attempts[0]!);

  return (
    <Can
      permission="onlineexam.manage"
      fallback={
        <div className="p-6 text-rose-600">
          <LiveApiSyncBadge endpoint="/api/v1/online-exams/exams" label="Exam Proctoring API" />
          {bi(
            'Unauthorized access. Permission is required to view proctoring telemetry.',
            'অননুমোদিত অ্যাক্সেস। প্রক্টরিং টেলিমেট্রি দেখতে পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {bi(
                  'Anti-Cheat Telemetry & Proctoring Monitor',
                  'অ্যান্টি-চিট টেলিমেট্রি ও প্রক্টরিং মনিটর',
                )}
              </h1>
              <p className="text-sm text-slate-500">
                {bi(
                  'Browser event and signal analysis to uphold online exam integrity',
                  'অনলাইন পরীক্ষার অখণ্ডতা রক্ষায় ব্রাউজার ইভেন্ট ও সংকেত বিশ্লেষণ',
                )}
              </p>
            </div>
            <span className="bg-amber-100 text-amber-800 text-xs px-3 py-1 rounded-full font-bold">
              {bi(
                'Advisory Only — Automated Penalties Prohibited',
                'উপদেশমূলক সংকেত (Advisory Only — স্বয়ংক্রিয় শাস্তি নিষিদ্ধ)',
              )}
            </span>
          </div>
        </div>

        {/* Advisory Banner */}
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-900 space-y-1">
          <p className="font-bold">
            {bi('🛡️ Teacher Policy & Safety Guarantee:', '🛡️ শিক্ষক নীতি ও সুরক্ষা গ্যারান্টি:')}
          </p>
          <p>
            {bi(
              'Tab switch, copy-paste, or speed variance signals are logged strictly as advisory insights for teacher review. No student is ever automatically disqualified or penalized due to internet disruptions or accidental clicks.',
              'ট্যাব সুইচ, কপি-পেস্ট কিংবা গতির তারতম্য সংকেতগুলো শুধুমাত্র শিক্ষকের পর্যবেক্ষণের জন্য পরামর্শমূলক হিসেবে সংরক্ষিত হয়। ইন্টারনেট বিঘ্ন বা ভুল ক্লিকজনিত কারণে কোনো শিক্ষার্থীকে স্বয়ংক্রিয়ভাবে অযোগ্য বা বহিষ্কার করা হয় না।',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Attempt Selector List */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-800 text-sm">
              {bi('Student List:', 'শিক্ষার্থী তালিকা:')}
            </h3>
            <div className="space-y-2">
              {attempts.map((att) => (
                <button
                  key={att.attemptId}
                  onClick={() => setSelectedAttempt(att)}
                  className={`w-full text-left p-3 rounded-lg border transition-all ${
                    selectedAttempt.attemptId === att.attemptId
                      ? 'border-indigo-600 bg-indigo-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-sm text-slate-900">
                      {locale === 'bn' ? att.studentName : att.studentNameEn}
                    </span>
                    {att.tabSwitchCount + att.copyPasteCount > 0 ? (
                      <span className="text-xs bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold">
                        {bi(
                          `${att.tabSwitchCount + att.copyPasteCount} Flags`,
                          `${att.tabSwitchCount + att.copyPasteCount} টি ফ্ল্যাগ`,
                        )}
                      </span>
                    ) : (
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        {bi('Normal', 'স্বাভাবিক')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 font-mono">{att.studentCode}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Details & Signal Log */}
          <div className="md:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'bn' ? selectedAttempt.studentName : selectedAttempt.studentNameEn} -{' '}
                {bi('Proctoring Analysis', 'প্রক্টরিং বিশ্লেষণ')}
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                {bi('ID:', 'আইডি:')} {selectedAttempt.studentCode} | {bi('Exam:', 'পরীক্ষা:')}{' '}
                {selectedAttempt.examTitle}
              </p>
            </div>

            {/* Signal Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">
                  {bi('Tab Switches', 'ট্যাব পরিবর্তন')}
                </span>
                <span className="text-2xl font-bold text-amber-600">
                  {selectedAttempt.tabSwitchCount}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">
                  {bi('Copy/Paste Events', 'কপি/পেস্ট ইভেন্ট')}
                </span>
                <span className="text-2xl font-bold text-rose-600">
                  {selectedAttempt.copyPasteCount}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">
                  {bi('Device Changes', 'ডিভাইস পরিবর্তন')}
                </span>
                <span className="text-2xl font-bold text-slate-800">
                  {selectedAttempt.deviceChangeCount}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">
                  {bi('Abnormal Speed', 'অস্বাভাবিক স্পিড')}
                </span>
                <span className="text-2xl font-bold text-slate-800">
                  {selectedAttempt.abnormalSpeedCount}
                </span>
              </div>
            </div>

            {/* Signal Timeline */}
            <div className="space-y-3 pt-2">
              <h4 className="text-sm font-semibold text-slate-800">
                {bi('Event Timeline:', 'ইভেন্ট টাইমলাইন:')}
              </h4>
              {selectedAttempt.signals.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm bg-slate-50 rounded-xl">
                  {bi(
                    '✓ No anomalies or suspicious telemetry flags were detected in this exam session.',
                    '✓ এই পরীক্ষার সেশনে কোনো অসঙ্গতি বা সন্দেহজনক টেলিমেট্রি ফ্ল্যাগ পাওয়া যায়নি।',
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedAttempt.signals.map((sig) => (
                    <div
                      key={sig.id}
                      className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                          {sig.signalType}
                        </span>
                        <span className="text-slate-700">{sig.contextSummary}</span>
                      </div>
                      <span className="text-slate-400 font-mono">{sig.occurredAt}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Can>
  );
}
