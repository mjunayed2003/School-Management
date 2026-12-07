'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';

export default function StudentPortalPage() {
  const { activeChild, isLoading } = usePortalChild();
  const [attendanceRate, setAttendanceRate] = useState<number | null>(null);
  const [latestGpa, setLatestGpa] = useState<number | null>(null);
  const [meritPosition, setMeritPosition] = useState<string>('-');

  useEffect(() => {
    if (!activeChild) return;
    let active = true;
    async function loadSummary() {
      const [attRes, examsRes] = await Promise.all([
        apiClient
          .get<{ attendancePercentage?: number; percentage?: number }>(
            `/api/v1/attendance/reports/student?studentId=${encodeURIComponent(activeChild!.id)}`,
          )
          .catch(() => null),
        apiClient
          .get<Array<{ id: string }> | { data?: Array<{ id: string }> }>('/api/v1/exams')
          .catch(() => null),
      ]);
      if (!active) return;
      if (attRes) {
        setAttendanceRate(attRes.attendancePercentage ?? attRes.percentage ?? 0);
      }
      const examsList = Array.isArray(examsRes)
        ? examsRes
        : Array.isArray(examsRes?.data)
          ? examsRes.data
          : [];
      if (examsList[0]?.id) {
        const res = await apiClient
          .get<{ gpa?: number; meritPosition?: number | string }>(
            `/api/v1/exams/${examsList[0].id}/results/students/${activeChild!.id}`,
          )
          .catch(() => null);
        if (active && res) {
          if (typeof res.gpa === 'number') setLatestGpa(res.gpa);
          if (res.meritPosition) setMeritPosition(String(res.meritPosition));
        }
      }
    }
    void loadSummary();
    return () => {
      active = false;
    };
  }, [activeChild]);

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">শিক্ষার্থী তথ্য ও অগ্রগতি</h2>
          <p className="text-xs text-slate-500 mt-1">
            {activeChild.nameBn} • আইডি: {activeChild.studentId} • {activeChild.level} (
            {activeChild.section}) • রোল: {activeChild.roll}
          </p>
        </div>
        <Link
          href="/portal/results"
          className="text-xs font-bold text-brand-primary hover:underline"
        >
          পূর্ণ ফলাফল দেখুন →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">উপস্থিতির হার</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {attendanceRate !== null ? `${attendanceRate}%` : '-'}
          </p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">সর্বশেষ জিপিএ (GPA)</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">
            {latestGpa !== null ? latestGpa.toFixed(2) : '-'}
          </p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">মেধা ক্রম (Position)</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{meritPosition}</p>
        </div>
      </div>
    </div>
  );
}
