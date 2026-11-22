'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface EnrolledCourse {
  id: string;
  code: string;
  title: string;
  subject: string;
  teacherName: string;
  totalLessons: number;
  completedLessons: number;
  liveSession?: {
    id: string;
    title: string;
    startTime: string;
    meetingUrl: string;
    provider: 'GOOGLE_MEET' | 'ZOOM';
  } | null;
}

export default function StudentCoursesPage() {
  const [courses] = useState<EnrolledCourse[]>([
    {
      id: 'crs-101',
      code: 'PHY-10',
      title: '১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)',
      subject: 'পদার্থবিজ্ঞান',
      teacherName: 'মোঃ রফিকুল ইসলাম (সহকারী শিক্ষক)',
      totalLessons: 12,
      completedLessons: 7,
      liveSession: {
        id: 'ls-01',
        title: 'নিউটনের ৩য় সূত্র ও ভরবেগের সংরক্ষণশীলতা লাইভ ক্লাস',
        startTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 mins from now
        meetingUrl: 'https://meet.google.com/xyz-abcd-efg',
        provider: 'GOOGLE_MEET',
      },
    },
    {
      id: 'crs-102',
      code: 'MATH-10',
      title: 'উচ্চতর গণিত ও ত্রিকোণমিতি',
      subject: 'উচ্চতর গণিত',
      teacherName: 'নাসরিন আক্তার (প্রভাষক)',
      totalLessons: 16,
      completedLessons: 4,
      liveSession: null,
    },
    {
      id: 'crs-103',
      code: 'CHEM-10',
      title: 'রসায়ন: পর্যায় সারণি ও রাসায়নিক বন্ধন',
      subject: 'রসায়ন',
      teacherName: 'ড. কামরুল হাসান',
      totalLessons: 10,
      completedLessons: 10,
      liveSession: null,
    },
  ]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">আমার অনলাইন কোর্সসমূহ (LMS)</h1>
        <p className="text-xs text-slate-500 mt-1">
          আপনার শ্রেণি ও সেকশন তালিকা অনুযায়ী নিবন্ধিত কোর্স, লেকচার ও লাইভ ক্লাস।
        </p>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {courses.map((course) => {
          const progressPercent = Math.round(
            (course.completedLessons / (course.totalLessons || 1)) * 100,
          );

          // Check if live class is starting soon (within 30 mins)
          const isLiveNow =
            course.liveSession &&
            new Date(course.liveSession.startTime).getTime() - Date.now() <= 30 * 60 * 1000 &&
            new Date(course.liveSession.startTime).getTime() - Date.now() >= -60 * 60 * 1000;

          return (
            <div
              key={course.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between hover:border-slate-300 transition-all space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-semibold bg-brand-primary/10 text-brand-primary px-2.5 py-1 rounded-md">
                    {course.code}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">{course.subject}</span>
                </div>

                <h2 className="text-base font-bold text-slate-900 leading-snug">{course.title}</h2>
                <p className="text-xs text-slate-500 mt-1">শিক্ষক: {course.teacherName}</p>

                {/* Live Class Alert (Shown near session time only) */}
                {isLiveNow && course.liveSession && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                        <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse"></span>
                        লাইভ ক্লাস আসন্ন / চলমান
                      </span>
                      <p className="text-[11px] text-rose-700 mt-0.5 line-clamp-1">
                        {course.liveSession.title}
                      </p>
                    </div>
                    <a
                      href={course.liveSession.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs shrink-0"
                    >
                      যুক্ত হোন
                    </a>
                  </div>
                )}
              </div>

              {/* Progress Bar */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">সম্পূর্ণ পাঠ</span>
                  <span className="font-bold text-slate-900">
                    {course.completedLessons}/{course.totalLessons} ({progressPercent}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      progressPercent === 100 ? 'bg-emerald-500' : 'bg-brand-primary'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="pt-2">
                  <Link
                    href={`/portal/courses/${course.id}`}
                    className="w-full block text-center py-2.5 px-4 bg-brand-primary text-white text-xs font-bold rounded-xl hover:bg-brand-primary/90 transition-all shadow-xs"
                  >
                    কোর্স প্লেয়ার ওপেন করুন ➔
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
