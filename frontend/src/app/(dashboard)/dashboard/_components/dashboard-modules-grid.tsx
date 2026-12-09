'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

const ADMIN_MODULES = [
  {
    href: '/dashboard/setup',
    icon: '⚙️',
    titleEn: 'Setup & Curriculum',
    titleBn: 'সেটআপ ও কারিকুলাম',
    descEn: 'Configure academic years, classes, shifts, sections, and subject structures.',
    descBn: 'শিক্ষাবর্ষ, ক্লাস, শিফট, সেকশন এবং বিষয় কাঠামো কনফিগার করুন।',
  },
  {
    href: '/dashboard/admissions',
    icon: '📝',
    titleEn: 'Admissions & Students',
    titleBn: 'ভর্তি ও শিক্ষার্থী',
    descEn: 'Approve online admission applications, assign roll numbers, and generate ID cards.',
    descBn: 'অনলাইন ভর্তি আবেদন অনুমোদন, রোল নম্বর বণ্টন ও আইডি কার্ড প্রস্তুত।',
  },
  {
    href: '/dashboard/attendance-calendar',
    icon: '⏱️',
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    descEn: 'Record biometric or manual attendance with instant guardian SMS notifications.',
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
] as const;

const TEACHER_MODULES = [
  {
    href: '/dashboard/attendance-calendar',
    icon: '⏱️',
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    descEn: 'Mark daily or period attendance strictly for your assigned classes and sections.',
    descBn: 'আপনার নির্ধারিত শ্রেণি ও শাখাসমূহের দৈনিক হাজিরা গ্রহণ করুন।',
  },
  {
    href: '/dashboard/people',
    icon: '👥',
    titleEn: 'My Students & Profile',
    titleBn: 'আমার শিক্ষার্থী ও প্রোফাইল',
    descEn:
      'View students in your classes (Guide Teachers can view contact info) and your own profile.',
    descBn: 'আপনার ক্লাসের শিক্ষার্থী তালিকা (গাইড টিচার হলে যোগাযোগের তথ্য) ও নিজের প্রোফাইল দেখুন।',
  },
  {
    href: '/dashboard/exams',
    icon: '📊',
    titleEn: 'Exams & Marks Entry',
    titleBn: 'পরীক্ষা ও নম্বর এন্ট্রি',
    descEn: 'Enter exam marks and review published results for your assigned classes.',
    descBn: 'আপনার নির্ধারিত ক্লাসের পরীক্ষার নম্বর এন্ট্রি ও ফলাফল পর্যালোচনা করুন।',
  },
  {
    href: '/dashboard/courses',
    icon: '💻',
    titleEn: 'LMS & Courses',
    titleBn: 'এলএমএস ও কোর্স',
    descEn: 'Publish lessons, study materials, and assignments for your students.',
    descBn: 'শিক্ষার্থীদের জন্য পাঠ, লেকচার নোট ও অ্যাসাইনমেন্ট প্রকাশ করুন।',
  },
  {
    href: '/dashboard/notices',
    icon: '📢',
    titleEn: 'Notice Board',
    titleBn: 'নোটিশ বোর্ড',
    descEn: 'Read official school circulars and announcements.',
    descBn: 'প্রতিষ্ঠানের অফিসিয়াল নোটিশ ও ঘোষণা পড়ুন।',
  },
  {
    href: '/dashboard/events',
    icon: '📅',
    titleEn: 'Events & Calendar',
    titleBn: 'ইভেন্ট ও ক্যালেন্ডার',
    descEn: 'View upcoming academic events, meetings, and holidays.',
    descBn: 'আসন্ন একাডেমিক ইভেন্ট, মিটিং ও ছুটির তালিকা দেখুন।',
  },
] as const;

export function DashboardModulesGrid() {
  const { user } = useAuth();
  const { bi } = useDashboardI18n();
  const role = (user?.role ?? '').toUpperCase();
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';
  const modules = isTeacher ? TEACHER_MODULES : ADMIN_MODULES;

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {isTeacher
              ? bi('Teacher Workspace', 'শিক্ষক ওয়ার্কস্পেস')
              : bi('Core Management Modules', 'প্রধান ম্যানেজমেন্ট মডিউলসমূহ')}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {bi(
              'Quick access to key academic, finance, and campus modules',
              'একাডেমিক, হিসাব ও ক্যাম্পাসের প্রধান মডিউলগুলোতে দ্রুত প্রবেশ করুন',
            )}
          </p>
        </div>
        <Link
          href="/dashboard/setup"
          className="px-3 py-1.5 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          {bi('All modules', 'সব মডিউল')}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {modules.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="p-4 rounded-xl border border-slate-200/75 bg-slate-50/40 hover:bg-[#EDF7EE]/70 hover:border-emerald-200 transition-all group"
          >
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="font-semibold text-slate-900 text-xs sm:text-sm group-hover:text-[#2E7D32] transition-colors">
                {bi(mod.titleEn, mod.titleBn)}
              </h3>
              <span className="text-base opacity-90">{mod.icon}</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
              {bi(mod.descEn, mod.descBn)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
