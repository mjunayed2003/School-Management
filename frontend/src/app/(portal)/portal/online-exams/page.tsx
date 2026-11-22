'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface StudentExamItem {
  id: string;
  title: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  startTime: string;
  endTime: string;
  attemptsAllowed: number;
  attemptsUsed: number;
  status: 'UPCOMING' | 'ACTIVE' | 'EXPIRED' | 'COMPLETED';
  lastScore?: number | null;
  resultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
}

export default function StudentOnlineExamsPage() {
  const [exams] = useState<StudentExamItem[]>([
    {
      id: 'exam-201',
      title: 'পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)',
      subject: 'পদার্থবিজ্ঞান',
      durationMinutes: 30,
      totalMarks: 25,
      startTime: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // started 10m ago
      endTime: new Date(Date.now() + 50 * 60 * 1000).toISOString(), // ends in 50m
      attemptsAllowed: 1,
      attemptsUsed: 0,
      status: 'ACTIVE',
      resultsPolicy: 'AFTER_EXAM_END',
    },
    {
      id: 'exam-202',
      title: 'উচ্চতর গণিত সাপ্তাহিক কুইজ - ত্রিকোণমিতি',
      subject: 'উচ্চতর গণিত',
      durationMinutes: 20,
      totalMarks: 15,
      startTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      endTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000).toISOString(),
      attemptsAllowed: 1,
      attemptsUsed: 0,
      status: 'UPCOMING',
      resultsPolicy: 'IMMEDIATELY',
    },
    {
      id: 'exam-203',
      title: 'রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা',
      subject: 'রসায়ন',
      durationMinutes: 40,
      totalMarks: 30,
      startTime: '2026-11-15T10:00:00Z',
      endTime: '2026-11-15T12:00:00Z',
      attemptsAllowed: 1,
      attemptsUsed: 1,
      status: 'COMPLETED',
      lastScore: 26,
      resultsPolicy: 'IMMEDIATELY',
    },
  ]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">অনলাইন পরীক্ষাসমূহ (Online Exams)</h1>
        <p className="text-xs text-slate-500 mt-1">
          আপনার বর্তমান শ্রেণির নির্ধারিত অনলাইন কুইজ, পরীক্ষা ও মূল্যায়নের সময়সূচি।
        </p>
      </div>

      {/* Exams Grid */}
      <div className="space-y-4">
        {exams.map((exam) => (
          <div
            key={exam.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-slate-300 transition-all"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                  {exam.subject}
                </span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    exam.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                      : exam.status === 'UPCOMING'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {exam.status === 'ACTIVE'
                    ? 'পরীক্ষা চলমান'
                    : exam.status === 'UPCOMING'
                    ? 'আসন্ন'
                    : 'সমাপ্ত'}
                </span>
              </div>

              <h2 className="text-base font-bold text-slate-900">{exam.title}</h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span>⏱️ সময়কাল: {exam.durationMinutes} মিনিট</span>
                <span>🎯 পূর্ণমান: {exam.totalMarks} নম্বর</span>
                <span>
                  🔄 প্রচেষ্টা: {exam.attemptsUsed}/{exam.attemptsAllowed}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {exam.status === 'COMPLETED' ? (
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">প্রাপ্ত ফলাফল</span>
                  <span className="text-base font-bold text-emerald-700">
                    {exam.lastScore !== null && exam.lastScore !== undefined
                      ? `${exam.lastScore} / ${exam.totalMarks}`
                      : 'অপেক্ষমাণ'}
                  </span>
                </div>
              ) : exam.status === 'ACTIVE' ? (
                <Link
                  href={`/portal/online-exams/${exam.id}/take`}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
                >
                  {exam.attemptsUsed > 0 ? 'পরীক্ষা পুনরায় চালু করুন ➔' : 'পরীক্ষা শুরু করুন ➔'}
                </Link>
              ) : (
                <span className="px-4 py-2 bg-slate-100 text-slate-500 text-xs font-medium rounded-xl">
                  সময়সূচি এখনও শুরু হয়নি
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
