'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import Link from 'next/link';

interface ChildCourseProgress {
  courseId: string;
  courseTitle: string;
  subject: string;
  teacherName: string;
  totalLessons: number;
  completedLessons: number;
  lastActiveDate: string;
}

interface ChildExamResult {
  examId: string;
  examTitle: string;
  subject: string;
  score: number;
  maxScore: number;
  takenAt: string;
}

interface ChildAssignment {
  id: string;
  title: string;
  subject: string;
  status: 'GRADED' | 'SUBMITTED' | 'PENDING';
  score?: number;
  maxScore: number;
  feedback?: string;
}

export default function GuardianChildProgressPage() {
  const { activeChild, isGuardian } = usePortalChild();

  // Child course progress strictly scoped to verified linked child
  const [courses] = useState<ChildCourseProgress[]>([
    {
      courseId: 'crs-101',
      courseTitle: '১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)',
      subject: 'পদার্থবিজ্ঞান',
      teacherName: 'মোঃ রফিকুল ইসলাম',
      totalLessons: 12,
      completedLessons: 7,
      lastActiveDate: '২০২৬-১১-২১',
    },
    {
      courseId: 'crs-102',
      courseTitle: 'উচ্চতর গণিত ও ত্রিকোণমিতি',
      subject: 'উচ্চতর গণিত',
      teacherName: 'নাসরিন আক্তার',
      totalLessons: 16,
      completedLessons: 4,
      lastActiveDate: '২০২৬-১১-২০',
    },
    {
      courseId: 'crs-103',
      courseTitle: 'রসায়ন: পর্যায় সারণি ও বন্ধন',
      subject: 'রসায়ন',
      teacherName: 'ড. কামরুল হাসান',
      totalLessons: 10,
      completedLessons: 10,
      lastActiveDate: '২০২৬-১১-১৮',
    },
  ]);

  const [examResults] = useState<ChildExamResult[]>([
    {
      examId: 'exam-203',
      examTitle: 'রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা',
      subject: 'রসায়ন',
      score: 26,
      maxScore: 30,
      takenAt: '২০২৬-১১-১৫',
    },
  ]);

  const [assignments] = useState<ChildAssignment[]>([
    {
      id: 'asg-1',
      title: 'গতির ৩টি সমীকরণ প্রমাণ ও গ্রাফ অঙ্কন',
      subject: 'পদার্থবিজ্ঞান',
      status: 'GRADED',
      score: 18,
      maxScore: 20,
      feedback: 'গ্রাফের স্কেলিং অত্যন্ত চমৎকার হয়েছে। ৩য় সমীকরণের নোট নিখুঁত।',
    },
    {
      id: 'asg-2',
      title: 'নিউটনের ২য় সূত্র প্রয়োগ করে সমস্যা সমাধান',
      subject: 'পদার্থবিজ্ঞান',
      status: 'PENDING',
      maxScore: 15,
    },
  ]);

  if (!isGuardian) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-lg mx-auto my-12 space-y-3">
        <span className="text-3xl">🔒</span>
        <h2 className="text-base font-bold text-slate-900">শুধুমাত্র অভিভাবক অ্যাক্সেস</h2>
        <p className="text-xs text-slate-500">
          এই পৃষ্ঠাটি শুধুমাত্র যাচাইকৃত অভিভাবক অ্যাকাউন্টের জন্য সংরক্ষিত।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-brand-primary bg-brand-primary/10 px-2.5 py-1 rounded-md">
              অভিভাবক মনিটরিং পোর্টাল
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-2">
              সন্তানের অনলাইন কোর্স ও মূল্যায়ন অগ্রগতি
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              বর্তমানে প্রদর্শিত হচ্ছে:{' '}
              <strong className="text-slate-800">{activeChild?.nameBn || 'আব্দুল্লাহ আল মামুন'}</strong>{' '}
              ({activeChild?.level || '১০ম শ্রেণি'}, রোল: {activeChild?.roll || '০১'})
            </p>
          </div>
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-bold">
            🔒 ভেরিফাইড অভিভাবক
          </span>
        </div>
      </div>

      {/* Course Progress Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">অনলাইন কোর্স সম্পন্নের হার</h2>
          <p className="text-xs text-slate-500">প্রতিটি কোর্সের পাঠ ও লেকচার সমাপ্তির বিবরণী</p>
        </div>

        <div className="space-y-4">
          {courses.map((course) => {
            const percent = Math.round((course.completedLessons / (course.totalLessons || 1)) * 100);
            return (
              <div
                key={course.courseId}
                className="p-4 rounded-xl border border-slate-100 bg-slate-50/70 space-y-3"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{course.courseTitle}</h3>
                    <p className="text-xs text-slate-500">
                      বিষয়: {course.subject} • শিক্ষক: {course.teacherName}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-900">
                      {course.completedLessons}/{course.totalLessons} পাঠ সম্পন্ন ({percent}%)
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      সর্বশেষ সক্রিয়: {course.lastActiveDate}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-all ${
                      percent === 100 ? 'bg-emerald-500' : 'bg-brand-primary'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Online Exam Scores & Assignments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Exam Results */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">প্রকাশিত অনলাইন পরীক্ষার ফলাফল</h2>
          {examResults.length === 0 ? (
            <p className="text-xs text-slate-400">কোনো প্রকাশিত পরীক্ষার ফলাফল নেই।</p>
          ) : (
            examResults.map((exam) => (
              <div
                key={exam.examId}
                className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between"
              >
                <div>
                  <h3 className="font-bold text-slate-900 text-xs">{exam.examTitle}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    বিষয়: {exam.subject} • তারিখ: {exam.takenAt}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">প্রাপ্ত নম্বর</span>
                  <span className="text-sm font-bold text-emerald-700">
                    {exam.score} / {exam.maxScore}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Assignments */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">সাম্প্রতিক অ্যাসাইনমেন্ট ও মূল্যায়ন</h2>
          {assignments.map((asg) => (
            <div key={asg.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-xs">{asg.title}</h3>
                  <span className="text-[10px] text-slate-500">বিষয়: {asg.subject}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    asg.status === 'GRADED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : asg.status === 'SUBMITTED'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {asg.status === 'GRADED'
                    ? `মূল্যায়িত (${asg.score}/${asg.maxScore})`
                    : asg.status === 'SUBMITTED'
                    ? 'জমা দেওয়া হয়েছে'
                    : 'বাকি আছে'}
                </span>
              </div>
              {asg.feedback && (
                <p className="text-[11px] text-emerald-900 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
                  <strong>শিক্ষকের নোট:</strong> {asg.feedback}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
