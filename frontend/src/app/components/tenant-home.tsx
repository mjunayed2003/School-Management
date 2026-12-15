'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useI18n } from '@/lib/i18n/i18n-context';
import type { TenantPublicHomeData } from '@/lib/tenant-public-server';

interface TenantHomeProps {
  data?: TenantPublicHomeData | undefined;
}

const INSTITUTION_TYPE_LABELS: Record<string, { en: string; bn: string }> = {
  KG: { en: 'Kindergarten & Early Childhood', bn: 'কিন্ডারগার্টেন ও প্রাথমিক শিক্ষা' },
  SCHOOL: { en: 'Secondary & High School', bn: 'বিদ্যালয় ও মাধ্যমিক শিক্ষা' },
  MADRASA: { en: 'Madrasa & Islamic Studies', bn: 'মাদরাসা ও ইসলামী শিক্ষা' },
  COLLEGE: { en: 'College & Higher Secondary', bn: 'কলেজ ও উচ্চ মাধ্যমিক' },
  POLYTECHNIC: { en: 'Polytechnic & Technical Institute', bn: 'পলিটেকনিক ও কারিগরি প্রতিষ্ঠান' },
};

function formatDate(dateStr: string | null, isBn: boolean): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    });
  } catch {
    return '';
  }
}

export function TenantHome({ data }: TenantHomeProps) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const isBn = locale === 'bn';
  const bi = (en: string, bn: string) => (isBn ? bn : en);

  const site = data?.site;
  const notices = data?.notices ?? [];
  const news = data?.news ?? [];
  const staffCount = data?.staffCount ?? 0;

  const institutionName = isBn
    ? site?.nameBn || site?.name || 'স্মার্ট এডুকেশন শিক্ষাপ্রতিষ্ঠান'
    : site?.nameEn || site?.name || 'Smart Education Institution';
  const typeKey = (site?.institutionType ?? 'SCHOOL').toUpperCase();
  const typeLabel = INSTITUTION_TYPE_LABELS[typeKey] ?? INSTITUTION_TYPE_LABELS.SCHOOL!;

  const dashboardHref =
    user?.role === 'SUPER_ADMIN'
      ? '/platform'
      : user?.role === 'STUDENT' || user?.role === 'GUARDIAN'
        ? '/portal'
        : '/dashboard';

  return (
    <div className="bg-[#F8F9FB] py-6 sm:py-8 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 1. Institutional Hero Card (Exact Dashboard Banner Style) */}
        <section
          data-testid="tenant-home-hero"
          className="bg-white border border-slate-200 rounded-none p-6 sm:p-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200">
                  {bi(typeLabel.en, typeLabel.bn)}
                </span>
                {site?.isAdmissionOpen ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold bg-[#2E7D32] text-white">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-200" />
                    {bi('Admissions Open', 'ভর্তি চলছে')}
                  </span>
                ) : null}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {institutionName}
              </h1>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                {bi(
                  'Modern, transparent, and secure campus administration. Online admissions, class routines, examination results, official notices, and guardian services unified in one digital portal.',
                  'আধুনিক, মানসম্মত ও নিরাপদ শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা। অনলাইন ভর্তি আবেদন, ক্লাস রুটিন, ফলাফল, জরুরি নোটিশ ও শিক্ষার্থী-অভিভাবক সেবা এক প্ল্যাটফর্মে সমন্বিত।',
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/admissions-info"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span>{bi('Admissions & Info', 'ভর্তি আবেদন ও তথ্য')}</span>
              </Link>

              <Link
                href={user ? dashboardHref : '/login'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none border border-emerald-200 bg-[#EDF7EE] hover:bg-emerald-100/70 text-[#2E7D32] text-xs sm:text-sm font-semibold transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
                <span>
                  {user
                    ? bi('Open Dashboard', 'ড্যাশবোর্ডে প্রবেশ করুন')
                    : bi('Account Login', 'অ্যাকাউন্টে লগইন')}
                </span>
              </Link>
            </div>
          </div>

          {/* Campus Schedule & Info Strip (Matches DashboardBanner) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-100">
            <div className="rounded-none border border-slate-200 bg-slate-50/60 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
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
                  {bi('Office & Campus Hours', 'অফিস ও ক্যাম্পাস সময়সূচি')}
                </p>
                <p className="text-xs font-bold text-slate-900 truncate">
                  {site?.contact?.officeHours ||
                    bi('09:00 AM – 04:00 PM (Sun–Thu)', 'সকাল ৯:০০ – বিকাল ৪:০০ (রবি–বৃহস্পতি)')}
                </p>
              </div>
            </div>

            <div className="rounded-none border border-slate-200 bg-slate-50/60 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">
                  {bi('Campus Address', 'ক্যাম্পাস ঠিকানা')}
                </p>
                <p className="text-xs font-bold text-slate-900 truncate">
                  {(isBn ? site?.contact?.addressBn : site?.contact?.address) ||
                    site?.contact?.address ||
                    site?.contact?.addressBn ||
                    bi('Main Campus, Bangladesh', 'মূল ক্যাম্পাস, বাংলাদেশ')}
                </p>
              </div>
            </div>

            <div className="rounded-none border border-slate-200 bg-slate-50/60 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-medium">
                    {bi('Helpdesk & Admission Desk', 'হেল্পডেস্ক ও ভর্তি তথ্য')}
                  </p>
                  <p className="text-xs font-bold text-slate-900 font-mono truncate">
                    {site?.contact?.phone || bi('Online Support Active', 'অনলাইন সেবা সক্রিয়')}
                  </p>
                </div>
              </div>
              <Link
                href="/contact"
                className="text-xs font-semibold text-[#2E7D32] hover:underline shrink-0"
              >
                {bi('Contact', 'যোগাযোগ')} &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* 2. Quick Campus Sections (4 Crisp Dashboard-Style Cards) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/notices"
            className="p-5 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {bi('OFFICIAL', 'জরুরি বিজ্ঞপ্তি')}
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-1 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Notice Board', 'নোটিশ বোর্ড')}
                </h2>
              </div>
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              {notices.length > 0
                ? bi(
                    `${notices.length} recent official notice(s) published`,
                    `${notices.length.toLocaleString('bn-BD')}টি সাম্প্রতিক নোটিশ প্রকাশিত`,
                  )
                : bi(
                    'Exam schedules, holidays & circulars',
                    'পরীক্ষার রুটিন, ছুটি ও অফিসিয়াল বিজ্ঞপ্তি',
                  )}
            </p>
          </Link>

          <Link
            href="/news"
            className="p-5 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {bi('UPDATES', 'সাম্প্রতিক খবর')}
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-1 group-hover:text-[#2E7D32] transition-colors">
                  {bi('News & Events', 'সংবাদ ও কার্যক্রম')}
                </h2>
              </div>
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"
                  />
                </svg>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              {news.length > 0
                ? bi(
                    `${news.length} latest campus story(s)`,
                    `${news.length.toLocaleString('bn-BD')}টি সাম্প্রতিক সংবাদ ও ইভেন্ট`,
                  )
                : bi('Achievements, events & campus stories', 'অর্জন, অনুষ্ঠান ও ক্যাম্পাস কার্যক্রম')}
            </p>
          </Link>

          <Link
            href="/gallery"
            className="p-5 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {bi('MEDIA', 'ক্যাম্পাস মুহূর্ত')}
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-1 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Photo Gallery', 'ফটোগ্যালারি')}
                </h2>
              </div>
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              {bi(
                'Annual sports, labs & cultural programs',
                'বার্ষিক ক্রীড়া, বিজ্ঞান মেলা ও সাংস্কৃতিক অনুষ্ঠান',
              )}
            </p>
          </Link>

          <Link
            href="/staff"
            className="p-5 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {bi('FACULTY', 'অনুষদ সদস্যবৃন্দ')}
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-1 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Faculty & Staff', 'শিক্ষক পরিচিতি')}
                </h2>
              </div>
              <div className="w-9 h-9 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              {staffCount > 0
                ? bi(
                    `${staffCount} faculty & staff profiles`,
                    `${staffCount.toLocaleString('bn-BD')} জন শিক্ষক ও কর্মকর্তার তালিকা`,
                  )
                : bi(
                    'Meet our experienced teachers & staff',
                    'অভিজ্ঞ শিক্ষকমণ্ডলী ও কর্মকর্তাদের তালিকা',
                  )}
            </p>
          </Link>
        </section>

        {/* 3. Live SSR Notice Board & Latest News (Rendered Server-Side, Zero Client Calls) */}
        {notices.length > 0 || news.length > 0 ? (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Latest Notices */}
            <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {bi('NOTICE BOARD', 'নোটিশ বোর্ড')}
                  </p>
                  <h2 className="text-sm font-bold text-slate-900">
                    {bi('Latest Official Notices', 'সর্বশেষ অফিসিয়াল নোটিশ')}
                  </h2>
                </div>
                <Link
                  href="/notices"
                  className="text-xs font-semibold text-[#2E7D32] hover:underline"
                >
                  {bi('View All', 'সব দেখুন')} &rarr;
                </Link>
              </div>

              {notices.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  {bi('No notices published yet.', 'এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {notices.map((notice) => (
                    <li key={notice.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {notice.isPinned ? (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200 shrink-0">
                              {bi('Pinned', 'গুরুত্বপূর্ণ')}
                            </span>
                          ) : null}
                          <Link
                            href="/notices"
                            className="text-xs font-semibold text-slate-800 hover:text-[#2E7D32] truncate"
                          >
                            {notice.title}
                          </Link>
                        </div>
                        {notice.body ? (
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {notice.body}
                          </p>
                        ) : null}
                      </div>
                      {notice.publishedAt ? (
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {formatDate(notice.publishedAt, isBn)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Latest News */}
            <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {bi('CAMPUS NEWS', 'ক্যাম্পাস সংবাদ')}
                  </p>
                  <h2 className="text-sm font-bold text-slate-900">
                    {bi('Recent News & Activities', 'সাম্প্রতিক সংবাদ ও কার্যক্রম')}
                  </h2>
                </div>
                <Link href="/news" className="text-xs font-semibold text-[#2E7D32] hover:underline">
                  {bi('View All', 'সব দেখুন')} &rarr;
                </Link>
              </div>

              {news.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  {bi('No news stories published yet.', 'এখনো কোনো সংবাদ প্রকাশিত হয়নি।')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {news.map((item) => (
                    <li key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/news`}
                          className="text-xs font-semibold text-slate-800 hover:text-[#2E7D32] block truncate"
                        >
                          {isBn ? item.titleBn || item.title : item.title}
                        </Link>
                        {item.summary ? (
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {item.summary}
                          </p>
                        ) : null}
                      </div>
                      {item.publishedAt ? (
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {formatDate(item.publishedAt, isBn)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {/* 4. Digital Portals & Services (Dashboard Styled Cards) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {bi('DIGITAL SERVICES', 'ডিজিটাল সেবা')}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {bi('Connected Portals & Verification', 'সংশ্লিষ্ট সেবা ও ডিজিটাল পোর্টাল')}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/portal"
              className="p-6 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center mb-4">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222"
                    />
                  </svg>
                </div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1.5 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Student & Guardian Portal', 'শিক্ষার্থী ও অভিভাবক পোর্টাল')}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  {bi(
                    'Online fee payment, digital attendance records, exam results, leave requests, and class routines.',
                    'অনলাইন ফি প্রদান, ডিজিটাল উপস্থিতি, পরীক্ষার ফলাফল, ছুটির আবেদন ও একাডেমিক রুটিন।',
                  )}
                </p>
              </div>
              <span className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-[#2E7D32] group-hover:underline">
                {bi('Enter Portal', 'প্রবেশ করুন')} &rarr;
              </span>
            </Link>

            <Link
              href="/dashboard"
              className="p-6 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center mb-4">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"
                    />
                  </svg>
                </div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1.5 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Teacher & Staff Dashboard', 'শিক্ষক ও স্টাফ ড্যাশবোর্ড')}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  {bi(
                    'Daily attendance, marks entry, payslips, library operations, and full academic administration.',
                    'উপস্থিতি গ্রহণ, মার্কস এন্ট্রি, বেতন বিবরণী (Payslip), লাইব্রেরি ও প্রশাসনিক ব্যবস্থাপনা।',
                  )}
                </p>
              </div>
              <span className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-[#2E7D32] group-hover:underline">
                {bi('Sign In', 'লগইন করুন')} &rarr;
              </span>
            </Link>

            <Link
              href="/verify/certificate"
              className="p-6 bg-white border border-slate-200 rounded-none hover:border-[#2E7D32] transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-none bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] flex items-center justify-center mb-4">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                </div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1.5 group-hover:text-[#2E7D32] transition-colors">
                  {bi('Certificate & Document Verification', 'সার্টিফিকেট ও সনদ যাচাই')}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  {bi(
                    'Instantly verify official testimonials, transfer certificates, and transcripts via QR or code.',
                    'অফিসিয়াল প্রশংসাপত্র, প্রত্যয়নপত্র ও ট্রান্সক্রিপ্ট কিউআর কোড বা কোড দিয়ে তাত্ক্ষণিক যাচাই।',
                  )}
                </p>
              </div>
              <span className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-[#2E7D32] group-hover:underline">
                {bi('Verify Now', 'যাচাই করুন')} &rarr;
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
