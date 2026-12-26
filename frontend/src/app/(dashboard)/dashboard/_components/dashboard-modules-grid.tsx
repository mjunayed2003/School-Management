'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type ModuleIconName =
  | 'setup'
  | 'admissions'
  | 'attendance'
  | 'finance'
  | 'exams'
  | 'accounting'
  | 'payroll'
  | 'library'
  | 'transport'
  | 'inventory'
  | 'canteen'
  | 'cms'
  | 'people'
  | 'courses'
  | 'notices'
  | 'events';

interface ModuleTileConfig {
  href: string;
  icon: ModuleIconName;
  iconBg: string;
  iconColor: string;
  titleEn: string;
  titleBn: string;
  shortEn: string;
  shortBn: string;
  descEn: string;
  descBn: string;
}

function ModuleSvgIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: ModuleIconName;
  className?: string;
}) {
  switch (name) {
    case 'setup':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      );
    case 'admissions':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
          />
        </svg>
      );
    case 'attendance':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
          />
        </svg>
      );
    case 'finance':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
          />
        </svg>
      );
    case 'exams':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      );
    case 'accounting':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      );
    case 'payroll':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
          />
        </svg>
      );
    case 'library':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
          />
        </svg>
      );
    case 'transport':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M8 7h8m-8 4h8m-6 8a2 2 0 100-4 2 2 0 000 4zm8 0a2 2 0 100-4 2 2 0 000 4zM5 17h14a2 2 0 002-2V7a4 4 0 00-4-4H7a4 4 0 00-4 4v8a2 2 0 002 2z"
          />
        </svg>
      );
    case 'inventory':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
          />
        </svg>
      );
    case 'canteen':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
          />
        </svg>
      );
    case 'cms':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9"
          />
        </svg>
      );
    case 'people':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      );
    case 'courses':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
          />
        </svg>
      );
    case 'notices':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z"
          />
        </svg>
      );
    case 'events':
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      );
  }
}

const ADMIN_MODULES: ModuleTileConfig[] = [
  {
    href: '/dashboard/setup',
    icon: 'setup',
    iconBg: 'bg-[#EDF7EE]',
    iconColor: 'text-[#2E7D32]',
    titleEn: 'Setup & Curriculum',
    titleBn: 'সেটআপ ও কারিকুলাম',
    shortEn: 'Setup',
    shortBn: 'সেটআপ',
    descEn: 'Years, classes, shifts, and subjects.',
    descBn: 'শিক্ষাবর্ষ, ক্লাস, শিফট ও বিষয় কাঠামো।',
  },
  {
    href: '/dashboard/admissions',
    icon: 'admissions',
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    titleEn: 'Admissions & Students',
    titleBn: 'ভর্তি ও শিক্ষার্থী',
    shortEn: 'Admissions',
    shortBn: 'ভর্তি',
    descEn: 'Online forms, roll assignment & IDs.',
    descBn: 'অনলাইন ভর্তি, রোল ও আইডি কার্ড।',
  },
  {
    href: '/dashboard/attendance-calendar',
    icon: 'attendance',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    shortEn: 'Attendance',
    shortBn: 'উপস্থিতি',
    descEn: 'Biometric & manual roll-call + SMS.',
    descBn: 'বায়োমেট্রিক ও ম্যানুয়াল হাজিরা।',
  },
  {
    href: '/dashboard/finance',
    icon: 'finance',
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
    titleEn: 'Finance & Fees',
    titleBn: 'হিসাব ও ফি',
    shortEn: 'Finance',
    shortBn: 'হিসাব ও ফি',
    descEn: 'Invoices, dues, bKash & receipts.',
    descBn: 'ইনভয়েস, বকেয়া, বিকাশ ও মানি রিসিট।',
  },
  {
    href: '/dashboard/exams',
    icon: 'exams',
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    titleEn: 'Exams & Results',
    titleBn: 'পরীক্ষা ও ফলাফল',
    shortEn: 'Exams',
    shortBn: 'পরীক্ষা',
    descEn: 'Marks entry, GPA & report cards.',
    descBn: 'নম্বর এন্ট্রি, জিপিএ ও রিপোর্ট কার্ড।',
  },
  {
    href: '/dashboard/accounting',
    icon: 'accounting',
    iconBg: 'bg-teal-50',
    iconColor: 'text-teal-700',
    titleEn: 'Accounting & Ledger',
    titleBn: 'অ্যাকাউন্টিং ও খতিয়ান',
    shortEn: 'Accounting',
    shortBn: 'খতিয়ান',
    descEn: 'Chart of accounts & trial balance.',
    descBn: 'চার্ট অব অ্যাকাউন্টস ও ট্রায়াল ব্যালেন্স।',
  },
  {
    href: '/dashboard/payroll',
    icon: 'payroll',
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    titleEn: 'Payroll & Salaries',
    titleBn: 'বেতন ও পেরোল',
    shortEn: 'Payroll',
    shortBn: 'পেরোল',
    descEn: 'Monthly salary runs & payslips.',
    descBn: 'মাসিক বেতন শিট ও পে-স্লিপ।',
  },
  {
    href: '/dashboard/library',
    icon: 'library',
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
    titleEn: 'Library & Catalog',
    titleBn: 'লাইব্রেরি ও বই',
    shortEn: 'Library',
    shortBn: 'লাইব্রেরি',
    descEn: 'Book catalog, issue-return & fines.',
    descBn: 'বই ক্যাটালগ, ইস্যু-রিটার্ন ও জরিমানা।',
  },
  {
    href: '/dashboard/transport',
    icon: 'transport',
    iconBg: 'bg-orange-50',
    iconColor: 'text-orange-600',
    titleEn: 'Transport & GPS',
    titleBn: 'পরিবহন ও জিপিএস',
    shortEn: 'Transport',
    shortBn: 'পরিবহন',
    descEn: 'School fleet, routes & live GPS.',
    descBn: 'বাস বহর, রুট ও লাইভ জিপিএস।',
  },
  {
    href: '/dashboard/inventory',
    icon: 'inventory',
    iconBg: 'bg-cyan-50',
    iconColor: 'text-cyan-700',
    titleEn: 'Inventory & Store',
    titleBn: 'ইনভেন্টরি ও স্টোর',
    shortEn: 'Inventory',
    shortBn: 'স্টোর',
    descEn: 'Stock balances & purchase orders.',
    descBn: 'স্টেশনারি, ল্যাব সামগ্রী ও স্টক।',
  },
  {
    href: '/dashboard/canteen',
    icon: 'canteen',
    iconBg: 'bg-lime-50',
    iconColor: 'text-lime-700',
    titleEn: 'Canteen & POS',
    titleBn: 'ক্যান্টিন পিওএস',
    shortEn: 'Canteen',
    shortBn: 'ক্যান্টিন',
    descEn: 'Menu items & RFID student wallets.',
    descBn: 'ক্যান্টিন মেনু ও ক্যাশলেস ওয়ালেট।',
  },
  {
    href: '/dashboard/cms',
    icon: 'cms',
    iconBg: 'bg-slate-100',
    iconColor: 'text-slate-700',
    titleEn: 'Website CMS',
    titleBn: 'ওয়েবসাইট ও ডিভাইস',
    shortEn: 'CMS',
    shortBn: 'সিএমএস',
    descEn: 'Public website, news & devices.',
    descBn: 'পাবলিক ওয়েবসাইট, সংবাদ ও ডিভাইস।',
  },
];

const TEACHER_MODULES: ModuleTileConfig[] = [
  {
    href: '/dashboard/attendance-calendar',
    icon: 'attendance',
    iconBg: 'bg-[#EDF7EE]',
    iconColor: 'text-[#2E7D32]',
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    shortEn: 'Attendance',
    shortBn: 'উপস্থিতি',
    descEn: 'Mark daily roll-call for assigned classes.',
    descBn: 'নির্ধারিত শ্রেণির দৈনিক হাজিরা নিন।',
  },
  {
    href: '/dashboard/people',
    icon: 'people',
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
    titleEn: 'My Students',
    titleBn: 'আমার শিক্ষার্থী',
    shortEn: 'Students',
    shortBn: 'শিক্ষার্থী',
    descEn: 'Class student roster & profile.',
    descBn: 'ক্লাসের শিক্ষার্থী তালিকা ও প্রোফাইল।',
  },
  {
    href: '/dashboard/exams',
    icon: 'exams',
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    titleEn: 'Exams & Marks',
    titleBn: 'পরীক্ষা ও নম্বর',
    shortEn: 'Exams',
    shortBn: 'পরীক্ষা',
    descEn: 'Enter marks & review results.',
    descBn: 'নম্বর এন্ট্রি ও ফলাফল পর্যালোচনা।',
  },
  {
    href: '/dashboard/courses',
    icon: 'courses',
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    titleEn: 'LMS & Courses',
    titleBn: 'এলএমএস ও কোর্স',
    shortEn: 'Courses',
    shortBn: 'কোর্স',
    descEn: 'Publish lessons & assignments.',
    descBn: 'পাঠ, নোট ও অ্যাসাইনমেন্ট প্রকাশ।',
  },
  {
    href: '/dashboard/notices',
    icon: 'notices',
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    titleEn: 'Notice Board',
    titleBn: 'নোটিশ বোর্ড',
    shortEn: 'Notices',
    shortBn: 'নোটিশ',
    descEn: 'Official school circulars & alerts.',
    descBn: 'প্রতিষ্ঠানের অফিসিয়াল নোটিশ পড়ুন।',
  },
  {
    href: '/dashboard/events',
    icon: 'events',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    titleEn: 'Events & Calendar',
    titleBn: 'ইভেন্ট ক্যালেন্ডার',
    shortEn: 'Events',
    shortBn: 'ইভেন্ট',
    descEn: 'Academic events & holiday list.',
    descBn: 'আসন্ন ইভেন্ট ও ছুটির তালিকা।',
  },
];

export function DashboardModulesGrid() {
  const { user } = useAuth();
  const { bi } = useDashboardI18n();
  const role = (user?.role ?? '').toUpperCase();
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';
  const modules = isTeacher ? TEACHER_MODULES : ADMIN_MODULES;

  return (
    <div className="bg-white p-4 sm:p-6 rounded-none border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            {isTeacher
              ? bi('Teacher Workspace', 'শিক্ষক ওয়ার্কস্পেস')
              : bi('Core Management Modules', 'প্রধান ম্যানেজমেন্ট মডিউলসমূহ')}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 truncate">
            {bi(
              'Quick access to key academic, finance, and campus modules',
              'একাডেমিক, হিসাব ও ক্যাম্পাসের প্রধান মডিউলগুলোতে দ্রুত প্রবেশ করুন',
            )}
          </p>
        </div>
        <Link
          href="/dashboard/setup"
          className="px-3 py-1.5 rounded-none border border-slate-200 bg-white hover:bg-[#EDF7EE] hover:border-emerald-200 hover:text-[#2E7D32] text-xs font-semibold text-slate-700 transition-colors shrink-0"
        >
          {bi('All modules', 'সব মডিউল')}
        </Link>
      </div>

      {/* Responsive 4-Corner Box Grid: 2 cols on tiny phones, 3 cols on mobile/tablet/laptop, 4 cols on wide desktop */}
      <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
        {modules.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="group relative flex flex-col items-center text-center sm:items-start sm:text-left p-3 sm:p-3.5 rounded-none border border-slate-200/90 bg-slate-50/50 hover:bg-white hover:border-[#2E7D32]/50 hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-center sm:justify-between w-full mb-2 sm:mb-2.5">
              <div
                className={`w-10 h-10 rounded-none ${mod.iconBg} ${mod.iconColor} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
              >
                <ModuleSvgIcon name={mod.icon} className="w-5 h-5" />
              </div>
              <span className="hidden sm:inline-flex text-slate-300 group-hover:text-[#2E7D32] text-xs font-bold transition-colors">
                &rarr;
              </span>
            </div>

            <h3 className="font-bold text-slate-900 text-[11.5px] sm:text-xs leading-snug line-clamp-2 group-hover:text-[#2E7D32] transition-colors">
              <span className="sm:hidden">{bi(mod.shortEn, mod.shortBn)}</span>
              <span className="hidden sm:inline">{bi(mod.titleEn, mod.titleBn)}</span>
            </h3>

            <p className="hidden sm:block text-[11px] text-slate-500 leading-relaxed line-clamp-2 mt-1">
              {bi(mod.descEn, mod.descBn)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
