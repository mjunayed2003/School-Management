'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function DashboardHomePage() {
  const { user } = useAuth();
  const { branding } = useBranding();
  const { locale, bi } = useDashboardI18n();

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

      {/* 2. Key Metrics Overview */}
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
            <span className="text-2xl font-bold text-slate-900">{bi('0', '০ জন')}</span>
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
            <span className="text-2xl font-bold text-slate-900">{bi('1', '১ জন')}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              {bi('HR & teacher management', 'HR ও শিক্ষক ব্যবস্থাপনা')} &rarr;
            </span>
          </div>
        </Link>

        <Link
          href="/dashboard/attendance"
          className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-amber-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {bi("Today's Attendance", 'আজকের হাজিরা')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
              ✓
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-slate-900">{bi('100%', '১০০%')}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              {bi('Daily attendance tracker', 'দৈনিক উপস্থিতি ট্র্যাকার')} &rarr;
            </span>
          </div>
        </Link>

        <Link
          href="/dashboard/finance"
          className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-purple-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {bi('This Month Fees', 'চলতি মাসের ফি')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-sm group-hover:scale-105 transition-transform">
              ৳
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-slate-900">{bi('৳ 0', '৳ ০')}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              {bi('Fees & invoice summary', 'ফি ও ইনভয়েস বিবরণী')} &rarr;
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
          <Link
            href="/dashboard/setup"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-amber-50/50 hover:border-amber-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">⚙️</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-amber-900 transition-colors">
                {bi('Setup & Curriculum', 'সেটআপ ও কারিকুলাম')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Configure academic years, classes, shifts, sections, and subject structures.',
                'শিক্ষাবর্ষ, ক্লাস, শিফট, সেকশন এবং বিষয় কাঠামো কনফিগার করুন।',
              )}
            </p>
          </Link>

          <Link
            href="/dashboard/admissions"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-emerald-50/50 hover:border-emerald-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">📝</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-emerald-900 transition-colors">
                {bi('Admissions & Students', 'ভর্তি ও শিক্ষার্থী')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Approve online admission applications, assign roll numbers, and generate ID cards.',
                'অনলাইন ভর্তি আবেদন অনুমোদন, রোল নম্বর বণ্টন ও আইডি কার্ড প্রস্তুত।',
              )}
            </p>
          </Link>

          <Link
            href="/dashboard/attendance"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-teal-50/50 hover:border-teal-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">⏱️</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-teal-900 transition-colors">
                {bi('Daily Attendance', 'দৈনিক উপস্থিতি')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Record biometric or manual attendance with instant guardian SMS notifications.',
                'বায়োমেট্রিক ও ম্যানুয়াল হাজিরা গ্রহণ এবং তাৎক্ষণিক অভিভাবক এসএমএস।',
              )}
            </p>
          </Link>

          <Link
            href="/dashboard/finance"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-blue-50/50 hover:border-blue-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">💳</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-blue-900 transition-colors">
                {bi('Finance & Fee Collection', 'হিসাব ও ফি কালেকশন')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Monthly fee invoices, overdue lists, online payments, and money receipts.',
                'মাসিক ফি ইনভয়েস, বকেয়া তালিকা, বিকাশ পেমেন্ট ও মানি রিসিট।',
              )}
            </p>
          </Link>

          <Link
            href="/dashboard/exams"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-purple-50/50 hover:border-purple-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">📊</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-purple-900 transition-colors">
                {bi('Exams & Results', 'পরীক্ষা ও ফলাফল')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Marks entry, GPA grading scales, and progress report card downloads.',
                'নম্বর এন্ট্রি, জিপিএ গ্রেডিং স্কেল এবং প্রগ্রেস রিপোর্ট কার্ড ডাউনলোড।',
              )}
            </p>
          </Link>

          <Link
            href="/dashboard/accounting"
            className="p-4 rounded-2xl border border-slate-100 bg-[#fbf9f4]/60 hover:bg-rose-50/50 hover:border-rose-200 transition-all group"
          >
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-xl">📈</span>
              <h3 className="font-semibold text-slate-900 text-sm group-hover:text-rose-900 transition-colors">
                {bi('Accounting & Ledger', 'অ্যাকাউন্টিং ও সাধারণ খতিয়ান')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {bi(
                'Chart of accounts, debit/credit voucher approvals, and trial balance.',
                'চার্ট অব অ্যাকাউন্টস, ডেবিট-ক্রেডিট ভাউচার অনুমোদন ও ট্রায়াল ব্যালেন্স।',
              )}
            </p>
          </Link>
        </div>
      </div>

      {/* 4. Security & Audit Notice */}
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
