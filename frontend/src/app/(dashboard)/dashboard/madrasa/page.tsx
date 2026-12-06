'use client';

import React from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Can } from '@/components/auth/can';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function MadrasaDashboardHubPage() {
  const { bi } = useDashboardI18n();
  const { user } = useAuth();
  const enabledFeatures = Array.isArray(user?.enabledFeatures)
    ? user.enabledFeatures.map((f) => f.toUpperCase())
    : [];
  const isMadrasaEnabled = enabledFeatures.includes('MADRASA');

  if (user && !isMadrasaEnabled) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-2xl mx-auto text-center space-y-4 shadow-xs">
        <div className="text-4xl">🕌</div>
        <h1 className="text-xl font-bold text-slate-900">
          {bi('Madrasa & Hifz Module Not Subscribed', 'মাদরাসা ও হিফজ মডিউল সাবস্ক্রাইব করা নেই')}
        </h1>
        <p className="text-sm text-slate-600">
          {bi(
            'Your institution plan does not include the Madrasa & Hifz module. Upgrade your subscription or contact platform support to enable it.',
            'আপনার প্রতিষ্ঠানের বর্তমান প্ল্যানে মাদরাসা ও হিফজ মডিউল যুক্ত নেই। এটি চালু করতে সাবস্ক্রিপশন আপগ্রেড করুন অথবা সাপোর্টে যোগাযোগ করুন।',
          )}
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard/billing"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:opacity-90 transition"
          >
            {bi('Go to Subscription & Billing →', 'সাবস্ক্রিপশন ও বিলিং পেজে যান →')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/madrasa/halaqat" label="Madrasa & Hifz API" />
      {/* Page Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-950 text-white p-6 rounded-2xl shadow-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🕌</span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black">
              {bi('Madrasa, Hifz & Student Hostel', 'মাদরাসা, হিফজ ও ছাত্রাবাস (Madrasa & Tahfeez)')}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-200 mt-1 font-arabic" dir="rtl">
              إدارة حلقات تحفيظ القرآن الكريم والمهجع الطلابي
            </p>
          </div>
        </div>

        <div>
          <HijriDateToggle showToggle={true} />
        </div>
      </div>

      {/* Info notice banner */}
      <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 rounded-xl text-xs flex justify-between items-center">
        <div>
          <p className="font-bold">
            {bi(
              'Bilingual Arabic/Bangla & Hijri Calendar Support:',
              'দ্বিভাষিক আরবি/বাংলা ও হিজরি ক্যালেন্ডার সমর্থন:',
            )}
          </p>
          <p className="text-emerald-800 mt-0.5">
            {bi(
              'Hifzul Quran Sabaq, Sabqi & Manzil tracking, certificates, and hostel meal & outpass management.',
              'হিফজুল কুরআন ছবক, ছবকী ও মঞ্জিল ট্র্যাকিং, সনদপত্র এবং হোস্টেল আহার ও আউটপাস ব্যবস্থাপনা।',
            )}
          </p>
        </div>
        <span className="bg-emerald-200 text-emerald-950 px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap">
          {bi('Madrasa Module', 'মাদরাসা মডিউল')}
        </span>
      </div>

      {/* Madrasa Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Hifz Management & Daily Entry */}
        <Can permission="madrasa.hifz.read">
          <Link
            href="/dashboard/madrasa/hifz"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              📖
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition">
              {bi('Hifzul Quran & Halaqat', 'হিফজুল কুরআন ও হালকা (Hifz & Halaqat)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Daily Sabaq (new lesson), Sabqi (recent revision), Manzil (old revision), Tajweed ratings, and progress charts.',
                'দৈনিক ছবক (নতুন পাঠ), ছবকী (নিকট রিভিশন), মঞ্জিল (দূর রিভিশন), তাজবীদ রেটিং ও প্রগ্রেস চার্ট।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-emerald-700 group-hover:translate-x-1 transition">
              {bi('Open Hifz Management →', 'হিফজ ম্যানেজমেন্টে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>

        {/* 2. Hostel, Bed Allocation & Outpass */}
        <Can permission="hostel.read">
          <Link
            href="/dashboard/madrasa/hostel"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              🛏️
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-teal-700 transition">
              {bi('Hostel & Residency', 'ছাত্রাবাস ও হোস্টেল (Hostel & Residency)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Room & bed allocation board, meal attendance (Sehri/Iftar), guardian visitor log, and outpass approvals.',
                'রুম ও বেড বণ্টন বোর্ড, আহার উপস্থিতি (সেহরি/ইফতার), অভিভাবক ভিজিটর লগ ও আউটপাস অনুমোদন।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-teal-700 group-hover:translate-x-1 transition">
              {bi('Open Hostel Management →', 'হোস্টেল ম্যানেজমেন্টে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>

        {/* 3. Academic Structure / Levels link */}
        <Link
          href="/dashboard/setup"
          className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-400 hover:shadow-md transition"
        >
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
            🏛️
          </div>
          <h3 className="text-base font-bold text-slate-900 group-hover:text-slate-700 transition">
            {bi('Madrasa Levels & Curriculum', 'মাদরাসা স্তর ও কারিকুলাম (Madrasa Levels)')}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Ebtedayee, Dakhil, Alim, Fazil & Kamil levels, Kitab department subjects, and grading scale configuration.',
              'ইবতেদায়ী, দাখিল, আলিম, ফাজিল ও কামিল স্তর এবং কিতাব বিভাগের বিষয় ও গ্রেডিং স্কেল কনফিগারেশন।',
            )}
          </p>
          <span className="inline-block mt-3 text-xs font-semibold text-slate-600 group-hover:translate-x-1 transition">
            {bi('View Curriculum Setup →', 'কারিকুলাম কনফিগারেশন দেখুন →')}
          </span>
        </Link>
      </div>
    </div>
  );
}
