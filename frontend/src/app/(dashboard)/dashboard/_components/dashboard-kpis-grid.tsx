'use client';

import React from 'react';
import Link from 'next/link';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { DashboardKpis } from './types';

function formatNumber(n: number, locale: string): string {
  return locale === 'bn' ? n.toLocaleString('bn-BD') : n.toLocaleString('en-US');
}

interface DashboardKpisGridProps {
  kpis: DashboardKpis;
}

export function DashboardKpisGrid({ kpis }: DashboardKpisGridProps) {
  const { locale, bi } = useDashboardI18n();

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
