'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface DashboardBannerProps {
  activeYearName: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function DashboardBanner({ activeYearName, isRefreshing, onRefresh }: DashboardBannerProps) {
  const { user } = useAuth();
  const { branding } = useBranding();
  const { locale, bi } = useDashboardI18n();

  const role = (user?.role ?? '').toUpperCase();
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';
  const isPrincipal =
    role === 'PRINCIPAL' ||
    role === 'HEADMASTER' ||
    role === 'ADMIN' ||
    role === 'SUPER_ADMIN' ||
    role === 'OWNER' ||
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
    <div className="p-5 sm:p-6 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-[#EDF7EE] border border-emerald-200/80 text-[#2E7D32] text-[11px] font-semibold mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32]" />
            <span>
              {isPrincipal
                ? bi('Principal / Headmaster Dashboard', 'অধ্যক্ষ / প্রধান শিক্ষক ড্যাশবোর্ড')
                : isTeacher
                  ? bi('Teacher Dashboard', 'শিক্ষক ড্যাশবোর্ড')
                  : bi('Staff Portal', 'স্টাফ পোর্টাল')}
            </span>
            <span>•</span>
            <span>{activeBranchName}</span>
            {activeYearName && (
              <>
                <span>•</span>
                <span>{activeYearName}</span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              `Welcome, ${user?.name || (isTeacher ? 'Teacher' : 'Principal')}!`,
              `স্বাগতম, ${user?.name || (isTeacher ? 'শিক্ষক' : 'অধ্যক্ষ')}!`,
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isTeacher
              ? bi(
                  `${brandDisplayName} — View your assigned classes, students, attendance, and exam activities from here.`,
                  `${brandDisplayName} — আপনার নির্ধারিত শ্রেণি, শিক্ষার্থী, দৈনিক হাজিরা এবং পরীক্ষা কার্যক্রম এখান থেকে পরিচালনা করুন।`,
                )
              : bi(
                  `${brandDisplayName} — Manage all academic and administrative operations of your institution from here.`,
                  `${brandDisplayName} — প্রতিষ্ঠানের যাবতীয় একাডেমিক ও প্রশাসনিক কার্যক্রম এখান থেকে পরিচালনা করুন।`,
                )}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
            title={bi('Refresh live metrics', 'লাইভ পরিসংখ্যান রিফ্রেশ করুন')}
          >
            <span className={isRefreshing ? 'animate-spin inline-block' : ''}>↻</span>
            <span>
              {bi(
                isRefreshing ? 'Refreshing...' : 'Refresh',
                isRefreshing ? 'রিফ্রেশ হচ্ছে...' : 'রিফ্রেশ',
              )}
            </span>
          </button>

          {isTeacher ? (
            <>
              <Link
                href="/dashboard/attendance-calendar"
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold shadow-xs transition-all flex items-center space-x-1.5"
              >
                <span>{bi('Take Attendance', 'হাজিরা নিন')}</span>
              </Link>
              <Link
                href="/dashboard/my-attendance"
                className="px-4 py-2 rounded-none border border-emerald-200 bg-[#EDF7EE] hover:bg-emerald-100/70 text-[#2E7D32] text-xs font-semibold transition-all flex items-center space-x-1.5"
              >
                <span>{bi('My Attendance', 'আমার উপস্থিতি')}</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard/setup"
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold shadow-xs transition-all flex items-center space-x-1.5"
              >
                <span>{bi('Academic Setup', 'একাডেমিক সেটআপ')}</span>
              </Link>
              <Link
                href="/dashboard/admissions"
                className="px-4 py-2 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all flex items-center space-x-1.5"
              >
                <span>{bi('New Admission', 'নতুন ভর্তি')}</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* PeopleDesk-style Quick Schedule & Session Info Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 font-medium">
                {bi('Campus Working Hours', 'ক্যাম্পাস কর্মঘণ্টা')}
              </p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                {bi('09:00 AM – 04:00 PM', 'সকাল ৯:০০ – বিকাল ৪:০০')}
              </p>
            </div>
          </div>
          <div className="text-right border-l border-slate-200 pl-3 shrink-0">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">
              {bi('Weekly Off', 'সাপ্তাহিক ছুটি')}
            </p>
            <p className="text-xs font-semibold text-slate-700">{bi('Fri – Sat', 'শুক্র – শনি')}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 font-medium">
                {bi('Active Session & Campus', 'চলমান শিক্ষাবর্ষ ও শাখা')}
              </p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                {activeYearName ? `${activeYearName} · ` : ''}
                {activeBranchName}
              </p>
            </div>
          </div>
          <Link
            href={isTeacher ? '/dashboard/my-attendance' : '/dashboard/attendance-calendar'}
            className="text-xs font-semibold text-[#2E7D32] hover:underline shrink-0"
          >
            {isTeacher ? bi('My Calendar', 'আমার ক্যালেন্ডার') : bi('Attendance', 'উপস্থিতি')} &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
