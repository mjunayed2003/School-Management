'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface DashboardKpis {
  totalStudents: number;
  totalStaff: number;
  activeAdmissions: number;
  totalExams: number;
  branchesCount: number;
  activeYearName: string | null;
  recentNotices: Array<{ id: string; title: string; publishedAt?: string; createdAt?: string }>;
  loaded: boolean;
}

function formatNumber(n: number, locale: string): string {
  return locale === 'bn' ? n.toLocaleString('bn-BD') : n.toLocaleString('en-US');
}

export default function DashboardHomePage() {
  const { user } = useAuth();
  const { branding } = useBranding();
  const { locale, bi } = useDashboardI18n();

  const [kpis, setKpis] = useState<DashboardKpis>({
    totalStudents: 0,
    totalStaff: 0,
    activeAdmissions: 0,
    totalExams: 0,
    branchesCount: user?.branches?.length ?? 1,
    activeYearName: null,
    recentNotices: [],
    loaded: false,
  });

  useEffect(() => {
    let active = true;

    async function loadDashboardMetrics() {
      const [
        studentsRes,
        teachersRes,
        hrStaffRes,
        cyclesRes,
        examsRes,
        noticesRes,
        yearsRes,
        branchesRes,
      ] = await Promise.allSettled([
        apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/students?limit=1'),
        apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/teachers?limit=1'),
        apiClient.get<{ total?: number; data?: unknown[] } | unknown[]>('/api/v1/hr/staff'),
        apiClient.get<Array<{ status?: string }> | { data?: Array<{ status?: string }> }>(
          '/api/v1/admissions/cycles',
        ),
        apiClient.get<unknown[] | { data?: unknown[] }>('/api/v1/exams'),
        apiClient.get<
          | Array<{ id: string; title: string; publishedAt?: string; createdAt?: string }>
          | {
              data?: Array<{ id: string; title: string; publishedAt?: string; createdAt?: string }>;
            }
        >('/api/v1/notices'),
        apiClient.get<Array<{ name?: string; isActive?: boolean; status?: string }>>(
          '/api/v1/academic-structure/years',
        ),
        apiClient.get<unknown[]>('/api/v1/branches'),
      ]);

      if (!active) return;

      const totalStudents =
        studentsRes.status === 'fulfilled'
          ? (studentsRes.value?.total ?? studentsRes.value?.data?.length ?? 0)
          : 0;

      const teachersCount =
        teachersRes.status === 'fulfilled'
          ? (teachersRes.value?.total ?? teachersRes.value?.data?.length ?? 0)
          : 0;

      const hrCount =
        hrStaffRes.status === 'fulfilled'
          ? Array.isArray(hrStaffRes.value)
            ? hrStaffRes.value.length
            : (hrStaffRes.value?.total ?? hrStaffRes.value?.data?.length ?? 0)
          : 0;

      const cyclesList =
        cyclesRes.status === 'fulfilled'
          ? Array.isArray(cyclesRes.value)
            ? cyclesRes.value
            : (cyclesRes.value?.data ?? [])
          : [];
      const activeAdmissions =
        cyclesList.filter((c) => c.status === 'OPEN' || c.status === 'ACTIVE').length ||
        cyclesList.length;

      const examsList =
        examsRes.status === 'fulfilled'
          ? Array.isArray(examsRes.value)
            ? examsRes.value
            : (examsRes.value?.data ?? [])
          : [];

      const noticesList =
        noticesRes.status === 'fulfilled'
          ? Array.isArray(noticesRes.value)
            ? noticesRes.value
            : (noticesRes.value?.data ?? [])
          : [];

      const yearsList =
        yearsRes.status === 'fulfilled' && Array.isArray(yearsRes.value) ? yearsRes.value : [];
      const activeYear =
        yearsList.find((y) => y.isActive || y.status === 'ACTIVE') ?? yearsList[0] ?? null;

      const branchesCount =
        branchesRes.status === 'fulfilled' && Array.isArray(branchesRes.value)
          ? branchesRes.value.length
          : (user?.branches?.length ?? 1);

      setKpis({
        totalStudents,
        totalStaff: Math.max(teachersCount, hrCount),
        activeAdmissions,
        totalExams: examsList.length,
        branchesCount,
        activeYearName: activeYear?.name ?? null,
        recentNotices: noticesList.slice(0, 5),
        loaded: true,
      });
    }

    void loadDashboardMetrics();
    return () => {
      active = false;
    };
  }, [user?.branches?.length]);

  const isPrincipal =
    user?.role === 'PRINCIPAL' ||
    user?.role === 'ADMIN' ||
    user?.role === 'SUPER_ADMIN' ||
    user?.permissions?.includes('*');

  const activeBranch = user?.branches?.find((b) => b.id === user?.activeBranchId);
  const activeBranchName =
    locale === 'bn'
      ? activeBranch?.nameBn || activeBranch?.nameEn || 'মূল ক্যাম্পাস'
      : activeBranch?.nameEn || activeBranch?.nameBn || 'Main Campus';

  const brandDisplayName =
    locale === 'bn'
      ? branding.nameBn || branding.name || 'Smart Campus Platform'
      : branding.name || branding.nameBn || 'Smart Campus Platform';

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="p-6 sm:p-7 bg-white rounded-3xl border border-slate-200/90 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-36 bg-gradient-to-bl from-amber-100/40 via-emerald-50/20 to-transparent blur-2xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {isPrincipal
                  ? bi('Principal / Headmaster Dashboard', 'অধ্যক্ষ / প্রধান শিক্ষক ড্যাশবোর্ড')
                  : bi('Staff Portal', 'স্টাফ পোর্টাল')}
              </span>
              <span>•</span>
              <span>{activeBranchName}</span>
              {kpis.activeYearName && (
                <>
                  <span>•</span>
                  <span>{kpis.activeYearName}</span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-normal">
              {bi(`Welcome, ${user?.name || 'Principal'}!`, `স্বাগতম, ${user?.name || 'অধ্যক্ষ'}!`)}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {bi(
                `${brandDisplayName} — Manage all academic and administrative operations of your institution from here.`,
                `${brandDisplayName} — প্রতিষ্ঠানের যাবতীয় একাডেমিক ও প্রশাসনিক কার্যক্রম এখান থেকে পরিচালনা করুন।`,
              )}
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <Link
              href="/dashboard/setup"
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs transition-all flex items-center space-x-1.5"
            >
              <span>⚙️</span>
              <span>{bi('Academic Setup', 'একাডেমিক সেটআপ')}</span>
            </Link>
            <Link
              href="/dashboard/admissions"
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-all flex items-center space-x-1.5"
            >
              <span>📝</span>
              <span>{bi('New Admission', 'নতুন ভর্তি')}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Live Key Metrics Overview */}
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
                ? bi(
                    formatNumber(kpis.totalStaff, 'en'),
                    `${formatNumber(kpis.totalStaff, 'bn')} জন`,
                  )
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

      {/* 3. Primary Administrative Modules */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center space-x-2">
          <span>🏛️</span>
          <span>{bi('Core Management Modules', 'প্রধান ম্যানেজমেন্ট মডিউলসমূহ')}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              href: '/dashboard/setup',
              icon: '⚙️',
              titleEn: 'Setup & Curriculum',
              titleBn: 'সেটআপ ও কারিকুলাম',
              descEn:
                'Configure academic years, classes, shifts, sections, and subject structures.',
              descBn: 'শিক্ষাবর্ষ, ক্লাস, শিফট, সেকশন এবং বিষয় কাঠামো কনফিগার করুন।',
            },
            {
              href: '/dashboard/admissions',
              icon: '📝',
              titleEn: 'Admissions & Students',
              titleBn: 'ভর্তি ও শিক্ষার্থী',
              descEn:
                'Approve online admission applications, assign roll numbers, and generate ID cards.',
              descBn: 'অনলাইন ভর্তি আবেদন অনুমোদন, রোল নম্বর বণ্টন ও আইডি কার্ড প্রস্তুত।',
            },
            {
              href: '/dashboard/attendance',
              icon: '⏱️',
              titleEn: 'Daily Attendance',
              titleBn: 'দৈনিক উপস্থিতি',
              descEn:
                'Record biometric or manual attendance with instant guardian SMS notifications.',
              descBn: 'বায়োমেট্রিক ও ম্যানুয়াল হাজিরা গ্রহণ এবং তাৎক্ষণিক অভিভাবক এসএমএস।',
            },
            {
              href: '/dashboard/finance',
              icon: '💳',
              titleEn: 'Finance & Fee Collection',
              titleBn: 'হিসাব ও ফি কালেকশন',
              descEn: 'Monthly fee invoices, overdue lists, online payments, and money receipts.',
              descBn: 'মাসিক ফি ইনভয়েস, বকেয়া তালিকা, বিকাশ পেমেন্ট ও মানি রিসিট।',
            },
            {
              href: '/dashboard/exams',
              icon: '📊',
              titleEn: 'Exams & Results',
              titleBn: 'পরীক্ষা ও ফলাফল',
              descEn: 'Marks entry, GPA grading scales, and progress report card downloads.',
              descBn: 'নম্বর এন্ট্রি, জিপিএ গ্রেডিং স্কেল এবং প্রগ্রেস রিপোর্ট কার্ড ডাউনলোড।',
            },
            {
              href: '/dashboard/accounting',
              icon: '📈',
              titleEn: 'Accounting & Ledger',
              titleBn: 'অ্যাকাউন্টিং ও সাধারণ খতিয়ান',
              descEn: 'Chart of accounts, debit/credit voucher approvals, and trial balance.',
              descBn: 'চার্ট অব অ্যাকাউন্টস, ডেবিট-ক্রেডিট ভাউচার অনুমোদন ও ট্রায়াল ব্যালেন্স।',
            },
            {
              href: '/dashboard/payroll',
              icon: '💼',
              titleEn: 'Payroll & Salaries',
              titleBn: 'বেতন ও পেরোল',
              descEn: 'Salary structures, monthly payroll runs, payslips, and bank advice.',
              descBn: 'বেতন কাঠামো, মাসিক পেরোল রান, পে-স্লিপ ও ব্যাংক অ্যাডভাইস।',
            },
            {
              href: '/dashboard/library',
              icon: '📚',
              titleEn: 'Library & Catalog',
              titleBn: 'লাইব্রেরি ও বই',
              descEn: 'Book cataloging, accession numbers, circulation desk, and overdue fines.',
              descBn: 'বই ক্যাটালগ, ইস্যু-রিটার্ন ও বিলম্ব জরিমানা ব্যবস্থাপনা।',
            },
            {
              href: '/dashboard/transport',
              icon: '🚌',
              titleEn: 'Transport & GPS',
              titleBn: 'পরিবহন ও জিপিএস',
              descEn: 'Fleet vehicles, bus routes, stops, student manifests, and live tracking.',
              descBn: 'বাস বহর, রুট, স্টপেজ ও লাইভ জিপিএস ট্র্যাকিং।',
            },
            {
              href: '/dashboard/inventory',
              icon: '📦',
              titleEn: 'Inventory & Store',
              titleBn: 'ইনভেন্টরি ও স্টোর',
              descEn: 'Stationery, lab consumables, purchase orders, and low-stock alerts.',
              descBn: 'স্টেশনারি, ল্যাব সামগ্রী ও স্টক ব্যবস্থাপনা।',
            },
            {
              href: '/dashboard/canteen',
              icon: '🍽️',
              titleEn: 'Canteen POS & Wallets',
              titleBn: 'ক্যান্টিন পিওএস',
              descEn: 'Cafeteria menu items, cashless student RFID wallets, and daily limits.',
              descBn: 'ক্যান্টিন মেনু, ক্যাশলেস স্টুডেন্ট ওয়ালেট ও দৈনিক সীমা।',
            },
            {
              href: '/dashboard/cms',
              icon: '🌐',
              titleEn: 'Website CMS & Devices',
              titleBn: 'ওয়েবসাইট ও ডিভাইস',
              descEn: 'Manage public school website pages, news, and biometric attendance devices.',
              descBn: 'পাবলিক স্কুল ওয়েবসাইট, সংবাদ ও বায়োমেট্রিক ডিভাইস পরিচালনা।',
            },
          ].map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-amber-50/50 hover:border-amber-200 transition-all group"
            >
              <div className="flex items-center space-x-3 mb-2">
                <span className="text-xl">{mod.icon}</span>
                <h3 className="font-semibold text-slate-900 text-sm group-hover:text-amber-900 transition-colors">
                  {bi(mod.titleEn, mod.titleBn)}
                </h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{bi(mod.descEn, mod.descBn)}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* 4. Recent Notices (Live from API) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <span>📢</span>
            <span>{bi('Recent Notices', 'সাম্প্রতিক নোটিশসমূহ')}</span>
          </h2>
          <Link
            href="/dashboard/notices"
            className="text-xs font-semibold text-amber-800 hover:underline"
          >
            {bi('Manage Notices', 'সকল নোটিশ দেখুন')} &rarr;
          </Link>
        </div>
        {kpis.recentNotices.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi('No notices published yet.', 'এখনও কোনো নোটিশ প্রকাশিত হয়নি।')}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {kpis.recentNotices.map((n) => (
              <li key={n.id} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 truncate pr-4">{n.title}</span>
                <span className="text-slate-400 shrink-0">
                  {n.publishedAt || n.createdAt
                    ? new Date(n.publishedAt || n.createdAt!).toLocaleDateString(
                        locale === 'bn' ? 'bn-BD' : 'en-US',
                        { timeZone: 'Asia/Dhaka' },
                      )
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 5. Security & Audit Notice */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <span>🛡️</span>
          <span>
            {bi('Security Layer:', 'নিরাপত্তা স্তর:')}{' '}
            <strong className="text-slate-700">
              {bi('RLS Isolation & Audit Logging Active', 'RLS আইসোলেশন ও অডিট লগিং সক্রিয়')}
            </strong>
          </span>
        </div>
        <div className="flex items-center space-x-3">
          <Link href="/dashboard/users" className="text-amber-800 font-semibold hover:underline">
            {bi('View Audit Trail', 'অডিট ট্রেইল দেখুন')}
          </Link>
          <span>•</span>
          <Link
            href="/dashboard/settings/sessions"
            className="text-amber-800 font-semibold hover:underline"
          >
            {bi('Active Sessions', 'সক্রিয় সেশন')}
          </Link>
          <span>•</span>
          <Link
            href="/dashboard/settings/security"
            className="text-amber-800 font-semibold hover:underline"
          >
            {bi('Security Settings', 'নিরাপত্তা সেটিংস')}
          </Link>
        </div>
      </div>
    </div>
  );
}
