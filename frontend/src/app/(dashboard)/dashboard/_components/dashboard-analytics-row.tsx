'use client';

import React from 'react';
import Link from 'next/link';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { DashboardKpis } from './types';

interface DonutSegment {
  labelEn: string;
  labelBn: string;
  value: number;
  color: string;
}

function SvgDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="relative w-36 h-36 mx-auto shrink-0">
      <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="16" />
        {total > 0 &&
          segments.map((seg) => {
            if (seg.value <= 0) return null;
            const fraction = seg.value / total;
            const dashLength = fraction * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += fraction;
            return (
              <circle
                key={seg.labelEn}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-xl font-bold text-slate-900 leading-none">{centerValue}</span>
        <span className="text-[10px] font-medium text-slate-400 mt-1 leading-tight">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

interface DashboardAnalyticsRowProps {
  kpis: DashboardKpis;
}

export function DashboardAnalyticsRow({ kpis }: DashboardAnalyticsRowProps) {
  const { locale, bi } = useDashboardI18n();

  const formatNum = (n: number) =>
    locale === 'bn' ? n.toLocaleString('bn-BD') : n.toLocaleString('en-US');

  // PeopleDesk-style Donut 1: Campus People & Capacity Breakdown
  const peopleSegments: DonutSegment[] = [
    { labelEn: 'Students', labelBn: 'শিক্ষার্থী', value: kpis.totalStudents, color: '#2E7D32' },
    { labelEn: 'Staff', labelBn: 'শিক্ষক ও স্টাফ', value: kpis.totalStaff, color: '#43A047' },
    {
      labelEn: 'Admissions',
      labelBn: 'ভর্তি চক্র',
      value: kpis.activeAdmissions,
      color: '#F59E0B',
    },
  ];
  const peopleTotal = kpis.totalStudents + kpis.totalStaff;

  // PeopleDesk-style Donut 2: Academic Operations Breakdown
  const academicSegments: DonutSegment[] = [
    {
      labelEn: 'Classes',
      labelBn: 'শ্রেণি',
      value: kpis.assignedClassesCount,
      color: '#2563EB',
    },
    {
      labelEn: 'Sections',
      labelBn: 'শাখা',
      value: kpis.assignedSectionsCount,
      color: '#16A34A',
    },
    { labelEn: 'Exams', labelBn: 'পরীক্ষা', value: kpis.totalExams, color: '#EA6A20' },
    {
      labelEn: 'Notices',
      labelBn: 'নোটিশ',
      value: kpis.recentNotices.length,
      color: '#8B5CF6',
    },
  ];
  const academicTotal =
    kpis.assignedClassesCount +
    kpis.assignedSectionsCount +
    kpis.totalExams +
    kpis.recentNotices.length;

  const metricsBars = [
    { labelEn: 'Students', labelBn: 'শিক্ষার্থী', value: kpis.totalStudents },
    { labelEn: 'Staff', labelBn: 'স্টাফ', value: kpis.totalStaff },
    { labelEn: 'Classes', labelBn: 'শ্রেণি', value: kpis.assignedClassesCount },
    { labelEn: 'Sections', labelBn: 'শাখা', value: kpis.assignedSectionsCount },
    { labelEn: 'Admissions', labelBn: 'ভর্তি', value: kpis.activeAdmissions },
    { labelEn: 'Exams', labelBn: 'পরীক্ষা', value: kpis.totalExams },
    { labelEn: 'Notices', labelBn: 'নোটিশ', value: kpis.recentNotices.length },
    { labelEn: 'Branches', labelBn: 'ক্যাম্পাস', value: kpis.branchesCount },
  ];
  const maxVal = Math.max(...metricsBars.map((b) => b.value), 1);
  const topSections = kpis.assignedSections.slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Row 1: PeopleDesk-style Dual Donut Charts + Active Classes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
        {/* Donut Card 1: Campus Population Status */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Campus People Status', 'ক্যাম্পাস সদস্য পরিসংখ্যান')}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {kpis.activeYearName
                  ? bi(
                      `Live count for ${kpis.activeYearName}`,
                      `${kpis.activeYearName} শিক্ষাবর্ষের লাইভ হিসাব`,
                    )
                  : bi('Live institutional count', 'প্রতিষ্ঠানের লাইভ পরিসংখ্যান')}
              </p>
            </div>
            <Link
              href="/dashboard/people"
              className="text-[11px] font-semibold text-[#2E7D32] hover:underline shrink-0"
            >
              {bi('Directory', 'তালিকা')}
            </Link>
          </div>

          <div className="my-2">
            <SvgDonutChart
              segments={peopleSegments}
              centerValue={kpis.loaded ? formatNum(peopleTotal) : '...'}
              centerLabel={bi('Total People', 'মোট সদস্য')}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
            {peopleSegments.map((seg) => (
              <div key={seg.labelEn} className="min-w-0">
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-[11px] text-slate-500 truncate">
                    {bi(seg.labelEn, seg.labelBn)}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  {kpis.loaded ? formatNum(seg.value) : '·'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Donut Card 2: Academic Operations Breakdown */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Academic Breakdown', 'একাডেমিক কার্যক্রম')}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {bi('Classes, sections, exams & notices', 'শ্রেণি, শাখা, পরীক্ষা ও নোটিশ')}
              </p>
            </div>
            <Link
              href="/dashboard/attendance-calendar"
              className="text-[11px] font-semibold text-[#2E7D32] hover:underline shrink-0"
            >
              {bi('Attendance', 'উপস্থিতি')}
            </Link>
          </div>

          <div className="my-2">
            <SvgDonutChart
              segments={academicSegments}
              centerValue={kpis.loaded ? formatNum(academicTotal) : '...'}
              centerLabel={bi('Active Items', 'মোট কার্যক্রম')}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center">
            {academicSegments.map((seg) => (
              <div key={seg.labelEn} className="min-w-0">
                <div className="flex items-center justify-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-[10px] text-slate-500 truncate">
                    {bi(seg.labelEn, seg.labelBn)}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  {kpis.loaded ? formatNum(seg.value) : '·'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right 4 cols: Ranked Active Classes & Sections */}
        <div className="md:col-span-2 lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Active Classes & Sections', 'সক্রিয় শ্রেণি ও শাখা')}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {bi('Class teachers & daily attendance', 'শ্রেণি শিক্ষক ও দৈনিক হাজিরা')}
              </p>
            </div>
            <Link
              href="/dashboard/attendance-calendar"
              className="text-xs font-semibold text-[#2E7D32] hover:underline shrink-0"
            >
              {bi('All', 'সব')}
            </Link>
          </div>

          {topSections.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-xs text-slate-400">
                {bi(
                  'No academic sections configured yet.',
                  'এখনও কোনো একাডেমিক শাখা সেটআপ করা হয়নি।',
                )}
              </p>
              <Link
                href="/dashboard/setup"
                className="mt-3 px-3 py-1.5 rounded-none bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold hover:bg-emerald-100"
              >
                {bi('Setup Classes', 'শ্রেণি সেটআপ করুন')} &rarr;
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {topSections.map((sec, idx) => (
                <Link
                  key={sec.id}
                  href="/dashboard/attendance-calendar"
                  className="py-2.5 flex items-center justify-between gap-3 group hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-bold shrink-0 group-hover:bg-[#EDF7EE] group-hover:text-[#2E7D32]">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {locale === 'bn' ? sec.levelNameBn : sec.levelName} — {sec.name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {sec.classTeacherName
                          ? `${bi('Teacher:', 'শিক্ষক:')} ${sec.classTeacherName}`
                          : bi('Active section', 'সক্রিয় শাখা')}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#2E7D32] shrink-0">
                    {bi('Open', 'খুলুন')} &rarr;
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Full-width Campus Activity Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Campus Activity Overview', 'ক্যাম্পাস কার্যক্রম ওভারভিউ')}
              </h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200/80">
                {bi(
                  `${formatNum(kpis.totalStudents)} students · ${formatNum(kpis.totalStaff)} staff`,
                  `${formatNum(kpis.totalStudents)} শিক্ষার্থী · ${formatNum(kpis.totalStaff)} স্টাফ`,
                )}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {bi(
                'Live institutional distribution across academics, admissions, exams, and staff',
                'একাডেমিক, ভর্তি, পরীক্ষা এবং স্টাফ কার্যক্রমের লাইভ পরিসংখ্যান',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/attendance-calendar"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-none bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
            >
              <span>{bi('Staff Attendance', 'স্টাফ উপস্থিতি')}</span>
            </Link>
            <Link
              href="/dashboard/reports"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-none bg-[#EDF7EE] hover:bg-emerald-100/80 text-[#2E7D32] text-xs font-semibold transition-colors"
            >
              <span>{bi('Full reports', 'পূর্ণ রিপোর্ট')}</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>

        <div className="relative pt-3 pb-1">
          <div className="absolute inset-x-0 top-3 bottom-8 flex flex-col justify-between pointer-events-none">
            <div className="border-b border-dashed border-slate-100 w-full" />
            <div className="border-b border-dashed border-slate-100 w-full" />
            <div className="border-b border-dashed border-slate-100 w-full" />
            <div className="border-b border-slate-200/80 w-full" />
          </div>

          <div className="relative grid grid-cols-8 gap-2 sm:gap-4 items-end h-40 px-1">
            {metricsBars.map((bar) => {
              const pct = bar.value > 0 ? Math.max(12, Math.round((bar.value / maxVal) * 100)) : 5;
              return (
                <div key={bar.labelEn} className="flex flex-col items-center h-full justify-end">
                  <span className="text-[11px] font-semibold text-slate-600 mb-1.5">
                    {kpis.loaded ? formatNum(bar.value) : '·'}
                  </span>
                  <div className="w-full max-w-[30px] h-28 flex items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        bar.value > 0
                          ? 'bg-gradient-to-t from-[#2E7D32] to-[#4CAF50] shadow-xs'
                          : 'bg-emerald-100/80'
                      }`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 mt-2 truncate max-w-full">
                    {bi(bar.labelEn, bar.labelBn)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
