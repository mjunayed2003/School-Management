'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Button } from '@/components/ui/index';

interface SubjectResult {
  subjectName: string;
  totalMarks: number;
  obtainedMarks: number;
  grade: string;
  gradePoint: number;
}

export default function PortalResultsPage() {
  const { activeChild } = usePortalChild();
  const [selectedExam, setSelectedExam] = useState('ANNUAL-2026');

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  // Scoped mock subject results per child
  const isSecondChild = activeChild.id === 'child-2';

  const subjectResults: SubjectResult[] = isSecondChild
    ? [
        {
          subjectName: 'বাংলা (Bangla)',
          totalMarks: 100,
          obtainedMarks: 90,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'ইংরেজি (English)',
          totalMarks: 100,
          obtainedMarks: 88,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'সাধারণ গণিত (Math)',
          totalMarks: 100,
          obtainedMarks: 95,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'বিজ্ঞান (Science)',
          totalMarks: 100,
          obtainedMarks: 86,
          grade: 'A+',
          gradePoint: 5.0,
        },
      ]
    : [
        {
          subjectName: 'বাংলা প্রথম পত্র (Bangla 1st)',
          totalMarks: 100,
          obtainedMarks: 82,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'ইংরেজি প্রথম পত্র (English 1st)',
          totalMarks: 100,
          obtainedMarks: 76,
          grade: 'A',
          gradePoint: 4.0,
        },
        {
          subjectName: 'সাধারণ গণিত (General Math)',
          totalMarks: 100,
          obtainedMarks: 88,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'পদার্থবিজ্ঞান (Physics)',
          totalMarks: 100,
          obtainedMarks: 85,
          grade: 'A+',
          gradePoint: 5.0,
        },
        {
          subjectName: 'উচ্চতর গণিত (Higher Math)',
          totalMarks: 100,
          obtainedMarks: 74,
          grade: 'A',
          gradePoint: 4.0,
        },
      ];

  const totalMarks = subjectResults.reduce((acc, curr) => acc + curr.totalMarks, 0);
  const totalObtained = subjectResults.reduce((acc, curr) => acc + curr.obtainedMarks, 0);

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
          value={selectedExam}
          onChange={(e) => setSelectedExam(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xs min-h-[40px]"
        >
          <option value="ANNUAL-2026">বার্ষিক পরীক্ষা ২০২৬ (Annual Exam)</option>
          <option value="MIDTERM-2026">অর্ধ-বার্ষিক পরীক্ষা ২০২৬ (Mid-term)</option>
        </select>
      </div>

      {/* GPA & Overall Status Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-500 font-medium">অর্জিত সার্বিক জিপিএ (GPA)</span>
            <div className="flex items-baseline space-x-2 rtl:space-x-reverse mt-0.5">
              <span className="text-3xl font-mono font-bold text-emerald-700">
                {activeChild.latestGpa.toFixed(2)}
              </span>
              <span className="text-sm font-bold text-slate-500">/ ৫.০০</span>
              <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                গ্রেড {activeChild.latestGrade}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              মোট নম্বর: <span className="font-mono font-bold text-slate-900">{totalObtained}</span>{' '}
              / {totalMarks} • <span className="text-emerald-700 font-bold">উত্তীর্ণ (Passed)</span>
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            className="w-full sm:w-auto min-h-[44px]"
            onClick={() => {
              alert(`ডিজিটাল রিপোর্ট কার্ড ডাউনলোড হচ্ছে: ${activeChild.nameBn}`);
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
                  <td className="py-3 px-4 text-center font-bold text-emerald-700">{subj.grade}</td>
                  <td className="py-3 px-4 text-right rtl:text-left font-mono font-semibold text-slate-700">
                    {subj.gradePoint.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
