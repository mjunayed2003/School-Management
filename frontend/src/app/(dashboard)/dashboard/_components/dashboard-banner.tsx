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
    <div className="p-6 sm:p-7 bg-white rounded-3xl border border-slate-200/90 shadow-xs relative overflow-hidden">
      <div className="absolute top-0 right-0 w-80 h-36 bg-gradient-to-bl from-amber-100/40 via-emerald-50/20 to-transparent blur-2xl pointer-events-none" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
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
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-normal">
            {bi(
              `Welcome, ${user?.name || (isTeacher ? 'Teacher' : 'Principal')}!`,
              `স্বাগতম, ${user?.name || (isTeacher ? 'শিক্ষক' : 'অধ্যক্ষ')}!`,
            )}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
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

        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-all flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
            title={bi('Refresh live metrics', 'লাইভ পরিসংখ্যান রিফ্রেশ করুন')}
          >
            <span className={isRefreshing ? 'animate-spin inline-block' : ''}>🔄</span>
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
                href="/dashboard/attendance"
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs transition-all flex items-center space-x-1.5"
              >
                <span>⏱️</span>
                <span>{bi('Take Attendance', 'হাজিরা নিন')}</span>
              </Link>
              <Link
                href="/dashboard/people"
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-all flex items-center space-x-1.5"
              >
                <span>👥</span>
                <span>{bi('My Students', 'আমার শিক্ষার্থী')}</span>
              </Link>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
