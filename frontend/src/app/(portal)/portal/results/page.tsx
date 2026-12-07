'use client';

import React, { useEffect, useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/index';

interface ExamItem {
  id: string;
  name: string;
  nameBn?: string;
}

interface SubjectResult {
  subjectName: string;
  totalMarks: number;
  obtainedMarks: number;
  grade: string;
  gradePoint: number;
}

interface StudentExamResultApi {
  gpa?: number;
  grade?: string;
  status?: string;
  totalMarks?: number;
  obtainedMarks?: number;
  subjects?: SubjectResult[];
  marks?: Array<{
    subjectName?: string;
    subject?: { name?: string; nameBn?: string };
    fullMarks?: number;
    totalMarks?: number;
    obtainedMarks?: number;
    marksObtained?: number;
    grade?: string;
    gradePoint?: number;
  }>;
}

export default function PortalResultsPage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [result, setResult] = useState<StudentExamResultApi | null>(null);
  const [isLoadingResult, setIsLoadingResult] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadExams() {
      try {
        const res = await apiClient.get<ExamItem[] | { data?: ExamItem[] }>('/api/v1/exams');
        if (!active) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setExams(list);
        if (list[0]?.id) setSelectedExamId(list[0].id);
      } catch {
        if (active) setExams([]);
      }
    }
    void loadExams();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeChild || !selectedExamId) {
      setResult(null);
      return;
    }
    let active = true;
    async function loadResult() {
      setIsLoadingResult(true);
      try {
        const res = await apiClient.get<StudentExamResultApi>(
          `/api/v1/exams/${encodeURIComponent(selectedExamId)}/results/students/${encodeURIComponent(activeChild!.id)}`,
        );
        if (active) setResult(res ?? null);
      } catch {
        if (active) setResult(null);
      } finally {
        if (active) setIsLoadingResult(false);
      }
    }
    void loadResult();
    return () => {
      active = false;
    };
  }, [activeChild, selectedExamId]);

  if (isChildLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  const subjectResults: SubjectResult[] = Array.isArray(result?.subjects)
    ? result.subjects
    : Array.isArray(result?.marks)
      ? result.marks.map((m) => ({
          subjectName: m.subjectName || m.subject?.nameBn || m.subject?.name || 'বিষয়',
          totalMarks: m.totalMarks ?? m.fullMarks ?? 100,
          obtainedMarks: m.obtainedMarks ?? m.marksObtained ?? 0,
          grade: m.grade || '-',
          gradePoint: typeof m.gradePoint === 'number' ? m.gradePoint : 0,
        }))
      : [];

  const totalMarks =
    result?.totalMarks ?? subjectResults.reduce((acc, curr) => acc + curr.totalMarks, 0);
  const totalObtained =
    result?.obtainedMarks ?? subjectResults.reduce((acc, curr) => acc + curr.obtainedMarks, 0);
  const gpa = typeof result?.gpa === 'number' ? result.gpa : 0;
  const grade = result?.grade || '-';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            পরীক্ষার ফলাফল ও রিপোর্ট কার্ড
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold text-slate-800">{activeChild.nameBn}</span> (
            {activeChild.level})
          </p>
        </div>

        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          disabled={exams.length === 0}
          className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xs min-h-[40px]"
        >
          {exams.length === 0 ? (
            <option value="">কোনো পরীক্ষা প্রকাশিত হয়নি</option>
          ) : (
            exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.nameBn || ex.name}
              </option>
            ))
          )}
        </select>
      </div>

      {/* GPA & Overall Status Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-500 font-medium">অর্জিত সার্বিক জিপিএ (GPA)</span>
            <div className="flex items-baseline space-x-2 rtl:space-x-reverse mt-0.5">
              <span className="text-3xl font-mono font-bold text-emerald-700">
                {isLoadingResult ? '...' : gpa > 0 ? gpa.toFixed(2) : '-'}
              </span>
              <span className="text-sm font-bold text-slate-500">/ ৫.০০</span>
              <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                গ্রেড {grade}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              মোট নম্বর: <span className="font-mono font-bold text-slate-900">{totalObtained}</span>{' '}
              / {totalMarks}
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            className="w-full sm:w-auto min-h-[44px]"
            disabled={!selectedExamId || !result}
            onClick={() => {
              window.open(
                `/api/v1/exams/${encodeURIComponent(selectedExamId)}/results/students/${encodeURIComponent(activeChild.id)}/pdf`,
                '_blank',
                'noopener,noreferrer',
              );
            }}
          >
            📥 রিপোর্ট কার্ড (PDF) ডাউনলোড
          </Button>
        </div>
      </div>

      {/* Subject-wise Marks Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 bg-slate-50/70 border-b border-slate-200">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900">
            বিষয়ভিত্তিক নম্বর ও গ্রেড বিবরণী
          </h2>
        </div>

        {isLoadingResult ? (
          <p className="p-6 text-center text-xs text-slate-400">ফলাফল লোড হচ্ছে...</p>
        ) : subjectResults.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            এই পরীক্ষার জন্য এখনো কোনো ফলাফল প্রকাশিত হয়নি।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">বিষয়ের নাম</th>
                  <th className="py-2.5 px-4 font-semibold text-center">পূর্ণমান</th>
                  <th className="py-2.5 px-4 font-semibold text-center">প্রাপ্ত নম্বর</th>
                  <th className="py-2.5 px-4 font-semibold text-center">লেটার গ্রেড</th>
                  <th className="py-2.5 px-4 font-semibold text-right rtl:text-left">গ্রেড পয়েন্ট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectResults.map((subj, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{subj.subjectName}</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">
                      {subj.totalMarks}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                      {subj.obtainedMarks}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-700">
                      {subj.grade}
                    </td>
                    <td className="py-3 px-4 text-right rtl:text-left font-mono font-semibold text-slate-700">
                      {subj.gradePoint.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* QR Verification Notice Card */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-600 flex items-center space-x-3 rtl:space-x-reverse">
        <span className="text-2xl flex-shrink-0">🔒</span>
        <p className="leading-relaxed">
          স্মার্ট ক্যাম্পাস ডিজিটাল রিপোর্ট কার্ডে ক্রিপ্টোগ্রাফিক কিউআর কোড সংযুক্ত রয়েছে। যে কেউ কিউআর স্ক্যান
          করে অনলাইনে এর সত্যতা তাৎক্ষণিকভাবে যাচাই করতে পারবেন।
        </p>
      </div>
    </div>
  );
}
