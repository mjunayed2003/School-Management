'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { DashboardKpis } from './types';

function formatNumber(n: number, locale: string): string {
  return locale === 'bn' ? n.toLocaleString('bn-BD') : n.toLocaleString('en-US');
}

interface DashboardKpisGridProps {
  kpis: DashboardKpis;
}

export function DashboardKpisGrid({ kpis }: DashboardKpisGridProps) {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const role = (user?.role ?? '').toUpperCase();
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';

  if (isTeacher) {
    return (
      <div className="space-y-5">
        {/* Teacher KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <Link
            href="/dashboard/people"
            className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {bi('My Students', 'আমার শিক্ষার্থী')}
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
                👥
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-students">
                {kpis.loaded
                  ? bi(
                      formatNumber(kpis.totalStudents, 'en'),
                      `${formatNumber(kpis.totalStudents, 'bn')} জন`,
                    )
                  : '...'}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {bi('Students under your classes', 'আপনার ক্লাসের অধীন শিক্ষার্থী')} &rarr;
              </span>
            </div>
          </Link>

          <Link
            href="/dashboard/attendance-calendar"
            className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-blue-300 transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {bi('My Classes', 'আমার নির্ধারিত শ্রেণি')}
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
                🏫
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-teacher-classes">
                {kpis.loaded
                  ? bi(
                      formatNumber(kpis.assignedClassesCount, 'en'),
                      `${formatNumber(kpis.assignedClassesCount, 'bn')}টি`,
                    )
                  : '...'}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {bi('Classes assigned to you', 'আপনার নির্ধারিত শ্রেণিসমূহ')} &rarr;
              </span>
            </div>
          </Link>

          <Link
            href="/dashboard/attendance-calendar"
            className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-amber-300 transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {bi('My Sections', 'আমার নির্ধারিত শাখা')}
              </span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
                📋
              </div>
            </div>
            <div className="mt-3">
              <span
                className="text-2xl font-bold text-slate-900"
                data-testid="kpi-teacher-sections"
              >
                {kpis.loaded
                  ? bi(
                      formatNumber(kpis.assignedSectionsCount, 'en'),
                      `${formatNumber(kpis.assignedSectionsCount, 'bn')}টি`,
                    )
                  : '...'}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {bi('Take daily attendance', 'দৈনিক উপস্থিতি গ্রহণ করুন')} &rarr;
              </span>
            </div>
          </Link>

          <Link
            href="/dashboard/exams"
            className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-purple-300 transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {bi('Exams & Notices', 'পরীক্ষা ও নোটিশ')}
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
                📊
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold text-slate-900" data-testid="kpi-exams">
                {kpis.loaded
                  ? `${formatNumber(kpis.totalExams, locale)} / ${formatNumber(kpis.recentNotices.length, locale)}`
                  : '...'}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {bi('Marks entry & notices', 'নম্বর এন্ট্রি ও নোটিশ')} &rarr;
              </span>
            </div>
          </Link>
        </div>

        {/* Assigned Classes & Sections List */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <span>📚</span>
              <span>{bi('My Assigned Classes & Sections', 'আমার নির্ধারিত শ্রেণি ও শাখাসমূহ')}</span>
            </h2>
            <Link
              href="/dashboard/attendance-calendar"
              className="text-xs font-semibold text-amber-800 hover:underline"
            >
              {bi('Take Attendance', 'হাজিরা নিন')} &rarr;
            </Link>
          </div>

          {kpis.assignedSections.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              {bi(
                'No classes or sections have been assigned to you yet. Please contact the Principal.',
                'এখনও আপনাকে কোনো শ্রেণি বা শাখা নির্ধারণ করা হয়নি। অনুগ্রহ করে অধ্যক্ষের সাথে যোগাযোগ করুন।',
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {kpis.assignedSections.map((sec) => (
                <div
                  key={sec.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {locale === 'bn' ? sec.levelNameBn : sec.levelName} — {sec.name}
                    </p>
                    {sec.classTeacherName && (
                      <p className="text-[11px] text-indigo-700 font-medium mt-0.5">
                        {bi('Guide Teacher:', 'গাইড শিক্ষক:')} {sec.classTeacherName}
                      </p>
                    )}
                  </div>
                  <Link
                    href="/dashboard/attendance-calendar"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-brand-primary text-xs font-semibold text-slate-700 hover:text-brand-primary shrink-0"
                  >
                    {bi('Attendance', 'হাজিরা')}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Link
        href="/dashboard/people"
        className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-emerald-200 hover:shadow-sm transition-all group flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
            {bi('Total Students', 'মোট শিক্ষার্থী')}
          </span>
          <span
            className="text-2xl font-bold text-slate-900 tracking-tight block mt-1.5"
            data-testid="kpi-students"
          >
            {kpis.loaded
              ? bi(
                  formatNumber(kpis.totalStudents, 'en'),
                  `${formatNumber(kpis.totalStudents, 'bn')} জন`,
                )
              : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-1 truncate">
            {bi('Active enrolled', 'সক্রিয় শিক্ষার্থী')}
          </span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-[#EDF7EE] text-[#2E7D32] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </div>
      </Link>

      <Link
        href="/dashboard/hr"
        className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-emerald-200 hover:shadow-sm transition-all group flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
            {bi('Teachers & Staff', 'শিক্ষক ও স্টাফ')}
          </span>
          <span
            className="text-2xl font-bold text-slate-900 tracking-tight block mt-1.5"
            data-testid="kpi-staff"
          >
            {kpis.loaded
              ? bi(formatNumber(kpis.totalStaff, 'en'), `${formatNumber(kpis.totalStaff, 'bn')} জন`)
              : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-1 truncate">
            {bi('HR & faculty', 'শিক্ষক ও কর্মচারী')}
          </span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
            />
          </svg>
        </div>
      </Link>

      <Link
        href="/dashboard/admissions"
        className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-amber-200 hover:shadow-sm transition-all group flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
            {bi('Admission Cycles', 'ভর্তি চক্র')}
          </span>
          <span
            className="text-2xl font-bold text-slate-900 tracking-tight block mt-1.5"
            data-testid="kpi-admissions"
          >
            {kpis.loaded ? formatNumber(kpis.activeAdmissions, locale) : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-1 truncate">
            {bi('Open applications', 'চলমান ভর্তি কার্যক্রম')}
          </span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        </div>
      </Link>

      <Link
        href="/dashboard/exams"
        className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-sky-200 hover:shadow-sm transition-all group flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
            {bi('Exams & Branches', 'পরীক্ষা ও শাখা')}
          </span>
          <span
            className="text-2xl font-bold text-slate-900 tracking-tight block mt-1.5"
            data-testid="kpi-exams"
          >
            {kpis.loaded
              ? `${formatNumber(kpis.totalExams, locale)} / ${formatNumber(kpis.branchesCount, locale)}`
              : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-1 truncate">
            {bi('Exams / campuses', 'পরীক্ষা / ক্যাম্পাস')}
          </span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
        </div>
      </Link>
    </div>
  );
}
