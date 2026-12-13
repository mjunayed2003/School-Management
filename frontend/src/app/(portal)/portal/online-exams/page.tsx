'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { usePortalChild } from '@/lib/portal/portal-child-context';

interface RawAvailableExam {
  id: string;
  title: string;
  description?: string | null;
  subjectId: string;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  totalMarks: number | string;
  passMarks: number | string;
  attemptsAllowed: number;
  showResultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
}

interface RawSubject {
  id: string;
  nameEn?: string | null;
  nameBn?: string | null;
}

interface StudentExamItem {
  id: string;
  title: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  startTime: string;
  endTime: string;
  attemptsAllowed: number;
  status: 'UPCOMING' | 'ACTIVE' | 'EXPIRED';
  resultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
}

function formatDateTimeBn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StudentOnlineExamsPage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [exams, setExams] = useState<StudentExamItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadExams = useCallback(async () => {
    if (!activeChild?.levelId) {
      setExams([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ levelId: activeChild.levelId });
      if (activeChild.sectionId) {
        params.set('sectionId', activeChild.sectionId);
      }

      const [rawExams, rawSubjects] = await Promise.all([
        apiClient.get<RawAvailableExam[]>(
          `/api/v1/online-exams/student/available?${params.toString()}`,
        ),
        apiClient
          .get<RawSubject[] | { data?: RawSubject[] }>('/api/v1/academic-structure/subjects')
          .catch(() => []),
      ]);

      const subjectList = Array.isArray(rawSubjects)
        ? rawSubjects
        : Array.isArray(rawSubjects?.data)
          ? rawSubjects.data
          : [];
      const subjectMap = new Map(
        subjectList.map((s) => [s.id, s.nameBn || s.nameEn || 'সাধারণ বিষয়']),
      );

      const now = Date.now();
      const mapped: StudentExamItem[] = (Array.isArray(rawExams) ? rawExams : []).map((ex) => {
        const startMs = new Date(ex.startTime).getTime();
        const endMs = new Date(ex.endTime).getTime();
        const status: StudentExamItem['status'] =
          now < startMs ? 'UPCOMING' : now <= endMs ? 'ACTIVE' : 'EXPIRED';

        return {
          id: ex.id,
          title: ex.title,
          subject: subjectMap.get(ex.subjectId) || 'অনলাইন পরীক্ষা',
          durationMinutes: ex.durationMinutes,
          totalMarks: Number(ex.totalMarks) || 0,
          startTime: ex.startTime,
          endTime: ex.endTime,
          attemptsAllowed: ex.attemptsAllowed,
          status,
          resultsPolicy: ex.showResultsPolicy,
        };
      });

      setExams(mapped);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : 'অনলাইন পরীক্ষার তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [activeChild?.levelId, activeChild?.sectionId]);

  useEffect(() => {
    if (!isChildLoading) {
      void loadExams();
    }
  }, [isChildLoading, loadExams]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">অনলাইন পরীক্ষাসমূহ (Online Exams)</h1>
        <p className="text-xs text-slate-500 mt-1">
          আপনার বর্তমান শ্রেণির নির্ধারিত অনলাইন কুইজ, পরীক্ষা ও মূল্যায়নের সময়সূচি।
        </p>
      </div>

      {/* Loading / Error / Empty / Exams List */}
      {isLoading || isChildLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 animate-pulse"
            >
              <div className="h-4 w-32 bg-slate-200 rounded" />
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-3 w-1/2 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void loadExams()}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : exams.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
          বর্তমানে আপনার শ্রেণির জন্য কোনো চলমান বা আসন্ন অনলাইন পরীক্ষা নেই।
        </div>
      ) : (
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
                  <span>🔄 সর্বোচ্চ প্রচেষ্টা: {exam.attemptsAllowed} বার</span>
                  <span>📅 শুরু: {formatDateTimeBn(exam.startTime)}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                {exam.status === 'ACTIVE' ? (
                  <Link
                    href={`/portal/online-exams/${exam.id}/take`}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-none transition-all shadow-xs"
                  >
                    পরীক্ষা শুরু করুন ➔
                  </Link>
                ) : exam.status === 'UPCOMING' ? (
                  <span className="px-4 py-2 bg-slate-100 text-slate-500 text-xs font-medium rounded-xl">
                    সময়সূচি এখনও শুরু হয়নি
                  </span>
                ) : (
                  <span className="px-4 py-2 bg-slate-100 text-slate-500 text-xs font-medium rounded-xl">
                    সময়সীমা সমাপ্ত
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
