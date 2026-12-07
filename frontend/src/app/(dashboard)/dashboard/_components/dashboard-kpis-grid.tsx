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
            href="/dashboard/attendance"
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
            href="/dashboard/attendance"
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
              href="/dashboard/attendance"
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
                    href="/dashboard/attendance"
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      <Link
        href="/dashboard/people"
        className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            {bi('Total Students', 'মোট শিক্ষার্থী')}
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
            {bi('View admissions & students', 'ভর্তি ও শিক্ষার্থী তালিকা দেখুন')} &rarr;
          </span>
        </div>
      </Link>

      <Link
        href="/dashboard/hr"
        className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-blue-300 transition-all group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            {bi('Teachers & Staff', 'শিক্ষক ও স্টাফ')}
          </span>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
            👨‍🏫
          </div>
        </div>
        <div className="mt-3">
          <span className="text-2xl font-bold text-slate-900" data-testid="kpi-staff">
            {kpis.loaded
              ? bi(formatNumber(kpis.totalStaff, 'en'), `${formatNumber(kpis.totalStaff, 'bn')} জন`)
              : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            {bi('HR & teacher management', 'HR ও শিক্ষক ব্যবস্থাপনা')} &rarr;
          </span>
        </div>
      </Link>

      <Link
        href="/dashboard/admissions"
        className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-amber-300 transition-all group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            {bi('Admission Cycles', 'ভর্তি চক্র')}
          </span>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
            📋
          </div>
        </div>
        <div className="mt-3">
          <span className="text-2xl font-bold text-slate-900" data-testid="kpi-admissions">
            {kpis.loaded ? formatNumber(kpis.activeAdmissions, locale) : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            {bi('Manage online admissions', 'অনলাইন ভর্তি পরিচালনা করুন')} &rarr;
          </span>
        </div>
      </Link>

      <Link
        href="/dashboard/exams"
        className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-purple-300 transition-all group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            {bi('Active Exams & Branches', 'পরীক্ষা ও শাখা')}
          </span>
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
            📊
          </div>
        </div>
        <div className="mt-3">
          <span className="text-2xl font-bold text-slate-900" data-testid="kpi-exams">
            {kpis.loaded
              ? `${formatNumber(kpis.totalExams, locale)} / ${formatNumber(kpis.branchesCount, locale)}`
              : '...'}
          </span>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            {bi('Exams & multi-branch overview', 'পরীক্ষা ও শাখা বিবরণী')} &rarr;
          </span>
        </div>
      </Link>
    </div>
  );
}
