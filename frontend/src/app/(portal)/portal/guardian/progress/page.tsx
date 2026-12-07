'use client';

import React, { useEffect, useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';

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
  score?: number | undefined;
  maxScore: number;
  feedback?: string | undefined;
}

interface RawCourseApi {
  id?: string;
  courseId?: string;
  title?: string;
  courseTitle?: string;
  subject?: string | { name?: string };
  teacher?: { nameBn?: string; nameEn?: string };
  teacherName?: string;
  totalLessons?: number;
  lessons?: unknown[];
  completedLessons?: number;
  updatedAt?: string;
}

interface RawOnlineExamApi {
  id?: string;
  examId?: string;
  title?: string;
  examTitle?: string;
  subject?: string | { name?: string };
  score?: number;
  obtainedMarks?: number;
  maxScore?: number;
  totalMarks?: number;
  submittedAt?: string;
  createdAt?: string;
}

interface RawAssignmentApi {
  id: string;
  title?: string;
  subject?: string | { name?: string };
  status?: 'GRADED' | 'SUBMITTED' | 'PENDING';
  score?: number;
  obtainedMarks?: number;
  maxScore?: number;
  totalMarks?: number;
  feedback?: string;
}

function resolveSubjectName(subject?: string | { name?: string }): string {
  if (typeof subject === 'string') return subject;
  return subject?.name || '-';
}

export default function GuardianChildProgressPage() {
  const { activeChild, isGuardian, isLoading: isChildLoading } = usePortalChild();
  const [courses, setCourses] = useState<ChildCourseProgress[]>([]);
  const [examResults, setExamResults] = useState<ChildExamResult[]>([]);
  const [assignments, setAssignments] = useState<ChildAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!activeChild || !isGuardian) return;
    let active = true;

    async function loadProgress() {
      setIsLoading(true);
      const q = `studentId=${encodeURIComponent(activeChild!.id)}`;
      const [coursesRes, examsRes, assignmentsRes] = await Promise.all([
        apiClient
          .get<RawCourseApi[] | { data?: RawCourseApi[] }>(`/api/v1/lms/courses?${q}`)
          .catch(() => [] as RawCourseApi[]),
        apiClient
          .get<RawOnlineExamApi[] | { data?: RawOnlineExamApi[] }>(`/api/v1/online-exams?${q}`)
          .catch(() => [] as RawOnlineExamApi[]),
        apiClient
          .get<RawAssignmentApi[] | { data?: RawAssignmentApi[] }>(`/api/v1/lms/assignments?${q}`)
          .catch(() => [] as RawAssignmentApi[]),
      ]);
      if (!active) return;

      const rawCourses = Array.isArray(coursesRes) ? coursesRes : (coursesRes?.data ?? []);
      setCourses(
        rawCourses.map((c) => ({
          courseId: c.id || c.courseId || '',
          courseTitle: c.title || c.courseTitle || 'কোর্স',
          subject: resolveSubjectName(c.subject),
          teacherName: c.teacher?.nameBn || c.teacher?.nameEn || c.teacherName || '-',
          totalLessons: c.totalLessons ?? c.lessons?.length ?? 0,
          completedLessons: c.completedLessons ?? 0,
          lastActiveDate: c.updatedAt
            ? new Date(c.updatedAt).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })
            : '-',
        })),
      );

      const rawExams = Array.isArray(examsRes) ? examsRes : (examsRes?.data ?? []);
      setExamResults(
        rawExams
          .filter((e) => e.score !== undefined || e.obtainedMarks !== undefined)
          .map((e) => ({
            examId: e.id || e.examId || '',
            examTitle: e.title || e.examTitle || 'অনলাইন পরীক্ষা',
            subject: resolveSubjectName(e.subject),
            score: e.score ?? e.obtainedMarks ?? 0,
            maxScore: e.maxScore ?? e.totalMarks ?? 100,
            takenAt:
              e.submittedAt || e.createdAt
                ? new Date(e.submittedAt || e.createdAt!).toLocaleDateString('bn-BD', {
                    timeZone: 'Asia/Dhaka',
                  })
                : '-',
          })),
      );

      const rawAssignments = Array.isArray(assignmentsRes)
        ? assignmentsRes
        : (assignmentsRes?.data ?? []);
      setAssignments(
        rawAssignments.map((a) => ({
          id: a.id,
          title: a.title || 'অ্যাসাইনমেন্ট',
          subject: resolveSubjectName(a.subject),
          status: a.status || 'PENDING',
          score: a.score ?? a.obtainedMarks,
          maxScore: a.maxScore ?? a.totalMarks ?? 20,
          feedback: a.feedback,
        })),
      );

      setIsLoading(false);
    }

    void loadProgress();
    return () => {
      active = false;
    };
  }, [activeChild, isGuardian]);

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
              <strong className="text-slate-800">
                {isChildLoading ? 'লোড হচ্ছে...' : activeChild?.nameBn || '-'}
              </strong>{' '}
              {activeChild && `(${activeChild.level}, রোল: ${activeChild.roll})`}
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

        {isLoading ? (
          <p className="text-xs text-slate-400">কোর্স অগ্রগতি লোড হচ্ছে...</p>
        ) : courses.length === 0 ? (
          <p className="text-xs text-slate-500">কোনো অনলাইন কোর্স পাওয়া যায়নি।</p>
        ) : (
          <div className="space-y-4">
            {courses.map((course) => {
              const percent = Math.round(
                (course.completedLessons / (course.totalLessons || 1)) * 100,
              );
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
        )}
      </div>

      {/* Online Exam Scores & Assignments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">প্রকাশিত অনলাইন পরীক্ষার ফলাফল</h2>
          {isLoading ? (
            <p className="text-xs text-slate-400">লোড হচ্ছে...</p>
          ) : examResults.length === 0 ? (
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

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">সাম্প্রতিক অ্যাসাইনমেন্ট ও মূল্যায়ন</h2>
          {isLoading ? (
            <p className="text-xs text-slate-400">লোড হচ্ছে...</p>
          ) : assignments.length === 0 ? (
            <p className="text-xs text-slate-400">কোনো অ্যাসাইনমেন্ট পাওয়া যায়নি।</p>
          ) : (
            assignments.map((asg) => (
              <div
                key={asg.id}
                className="p-4 rounded-xl border border-slate-100 bg-slate-50 space-y-2"
              >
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
