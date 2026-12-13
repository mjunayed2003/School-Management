'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { usePortalChild } from '@/lib/portal/portal-child-context';

interface RawCourseItem {
  id: string;
  title: string;
  description?: string | null;
  sectionId?: string;
  subject?: {
    id: string;
    code?: string | null;
    nameEn?: string | null;
    nameBn?: string | null;
  } | null;
  teacher?: {
    id: string;
    nameEn?: string | null;
    nameBn?: string | null;
    designation?: string | null;
  } | null;
  liveSessions?: Array<{
    id: string;
    title: string;
    scheduledStartTime: string;
    meetingUrl?: string | null;
    provider?: string | null;
    isLinkAvailable?: boolean;
  }>;
}

interface CourseProgressResponse {
  totalLessons: number;
  completedLessons: number;
  completionPercentage: number;
}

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
  } | null;
}

export default function StudentCoursesPage() {
  const { activeChild, isGuardian, isLoading: isChildLoading } = usePortalChild();
  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rawCourses = await apiClient.get<RawCourseItem[]>('/api/v1/lms/courses');
      const list = Array.isArray(rawCourses) ? rawCourses : [];

      const scopedCourses =
        isGuardian && activeChild?.sectionId
          ? list.filter((c) => !c.sectionId || c.sectionId === activeChild.sectionId)
          : list;

      const progressQuery =
        isGuardian && activeChild?.id ? `?studentId=${encodeURIComponent(activeChild.id)}` : '';

      const enriched = await Promise.all(
        scopedCourses.map(async (c): Promise<EnrolledCourse> => {
          const progress = await apiClient
            .get<CourseProgressResponse>(`/api/v1/lms/courses/${c.id}/progress${progressQuery}`)
            .catch(() => null);

          const teacherBase = c.teacher?.nameBn || c.teacher?.nameEn || 'নির্ধারিত শিক্ষক';
          const teacherName = c.teacher?.designation
            ? `${teacherBase} (${c.teacher.designation})`
            : teacherBase;

          const activeLive = (c.liveSessions ?? []).find(
            (ls) => ls.isLinkAvailable && Boolean(ls.meetingUrl),
          );

          return {
            id: c.id,
            code: c.subject?.code || 'LMS',
            title: c.title,
            subject: c.subject?.nameBn || c.subject?.nameEn || 'সাধারণ বিষয়',
            teacherName,
            totalLessons: progress?.totalLessons ?? 0,
            completedLessons: progress?.completedLessons ?? 0,
            liveSession:
              activeLive && activeLive.meetingUrl
                ? {
                    id: activeLive.id,
                    title: activeLive.title,
                    startTime: activeLive.scheduledStartTime,
                    meetingUrl: activeLive.meetingUrl,
                  }
                : null,
          };
        }),
      );

      setCourses(enriched);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : 'কোর্সের তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [activeChild?.id, activeChild?.sectionId, isGuardian]);

  useEffect(() => {
    if (!isChildLoading) {
      void loadCourses();
    }
  }, [isChildLoading, loadCourses]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">আমার অনলাইন কোর্সসমূহ (LMS)</h1>
        <p className="text-xs text-slate-500 mt-1">
          আপনার শ্রেণি ও সেকশন তালিকা অনুযায়ী নিবন্ধিত কোর্স, লেকচার ও লাইভ ক্লাস।
        </p>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-5 w-16 bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-200 rounded" />
              </div>
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-3 w-1/2 bg-slate-100 rounded" />
              <div className="h-2 w-full bg-slate-100 rounded-full" />
              <div className="h-9 w-full bg-slate-200 rounded-xl" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void loadCourses()}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          বর্তমানে আপনার শ্রেণি বা সেকশনের জন্য কোনো প্রকাশিত অনলাইন কোর্স পাওয়া যায়নি।
        </div>
      ) : (
        /* Courses Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map((course) => {
            const progressPercent =
              course.totalLessons > 0
                ? Math.round((course.completedLessons / course.totalLessons) * 100)
                : 0;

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

                  <h2 className="text-base font-bold text-slate-900 leading-snug">
                    {course.title}
                  </h2>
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
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-none text-xs font-bold transition-all shadow-xs shrink-0"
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
                        progressPercent === 100 && course.totalLessons > 0
                          ? 'bg-emerald-500'
                          : 'bg-brand-primary'
                      }`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/portal/courses/${course.id}`}
                      className="w-full block text-center py-2.5 px-4 bg-brand-primary text-white text-xs font-bold rounded-none hover:bg-brand-primary/90 transition-all shadow-xs"
                    >
                      কোর্স প্লেয়ার ওপেন করুন ➔
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
