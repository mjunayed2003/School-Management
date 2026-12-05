'use client';

import React from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function KgDashboardHubPage() {
  const { bi } = useDashboardI18n();

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG & Early Childhood API" />
      {/* Page Header */}
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-6 rounded-2xl shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🧸</span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black">
              {bi(
                'KG & Early Childhood Development',
                'কেজি ও প্রাক-প্রাথমিক শিশু বিকাশ (KG & Early Childhood)',
              )}
            </h1>
            <p className="text-xs sm:text-sm text-amber-100 mt-1">
              {bi(
                'Daily diary, qualitative milestone assessments, high-security photo sharing, and gate pickup verification.',
                'দৈনিক ডায়েরি, মাইলস্টোন গুণগত মূল্যায়ন, সর্বোচ্চ সুরক্ষায় ফটো শেয়ারিং এবং গেইট পিকআপ যাচাই।',
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Security & Welfare Banner */}
      <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl text-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🛡️</span>
          <div>
            <p className="font-bold">
              {bi(
                'Child Safeguarding & Privacy Protocol Active:',
                'শিশু সুরক্ষা ও গোপনীয়তা প্রটোকল (Child Safeguarding Active):',
              )}
            </p>
            <p className="text-amber-800">
              {bi(
                'No photo or video may be published without guardian consent. Dual verification applies at gate pickup.',
                'অভিভাবকের সম্মতি ছাড়া কোনো ছবি বা ভিডিও প্রকাশ করা যাবে না। গেইট পিকআপে দ্বৈত যাচাই প্রযোজ্য।',
              )}
            </p>
          </div>
        </div>
        <span className="bg-amber-200 text-amber-900 text-[11px] font-bold px-2.5 py-1 rounded">
          {bi('Sensitive Module', 'সংবেদনশীল মডিউল')}
        </span>
      </div>

      {/* Module Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Daily Diary */}
        <Can permission="kg.diary.read">
          <Link
            href="/dashboard/kg/diary"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-amber-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              📝
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-amber-600 transition">
              {bi('Daily Diary', 'দৈনিক ডায়েরি (Daily Diary)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Quickly log meals, naps, mood, toilet, and learning activities and notify guardians.',
                'খাবার, ঘুম, মেজাজ, টয়লেট ও শিক্ষণ কার্যক্রম দ্রুত এন্ট্রি ও অভিভাবককে অবহিতকরণ।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-amber-600 group-hover:translate-x-1 transition">
              {bi('Open Daily Diary →', 'ডায়েরিতে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>

        {/* 2. Milestone Assessment */}
        <Can permission="kg.assess">
          <Link
            href="/dashboard/kg/milestones"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              🌱
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-600 transition">
              {bi('Milestone Assessment', 'মাইলস্টোন মূল্যায়ন (Milestones)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'No numeric GPA; qualitative evaluation across 5 domains (language, numeracy, motor, social, creative) with PDF reports.',
                'সংখ্যাভিত্তিক জিপিএ নয়; ভাষা, গণিত, সামাজিক ও সৃজনশীল ৫টি ডোমেইনে গুণগত মূল্যায়ন ও PDF রিপোর্ট।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-emerald-600 group-hover:translate-x-1 transition">
              {bi('Open Milestones →', 'মূল্যায়নে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>

        {/* 3. Class Albums & Photos */}
        <Can permission="kg.media.read">
          <Link
            href="/dashboard/kg/albums"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              📸
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition">
              {bi('Class Albums & Photo Sharing', 'ক্লাস অ্যালবাম ও ফটো (Photo Sharing)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Consent-verified photo tagging, signed URLs, and automatic blocking for non-consented children.',
                'অভিভাবকের সম্মতি যাচাই সাপেক্ষে ছবি ট্যাগিং, স্বাক্ষরকৃত ইউআরএল এবং অসম্মতিপ্রাপ্ত শিশু ব্লক নীতি।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-blue-600 group-hover:translate-x-1 transition">
              {bi('Open Albums →', 'অ্যালবামে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>

        {/* 4. Gate Pickup Verification */}
        <Can permission="kg.pickup.verify">
          <Link
            href="/dashboard/kg/gate"
            className="group block p-5 rounded-2xl bg-white border border-slate-200 hover:border-rose-400 hover:shadow-md transition"
          >
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center text-2xl mb-3 group-hover:scale-105 transition">
              🚪
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-rose-600 transition">
              {bi('Gate Pickup Verification', 'গেইট পিকআপ ভেরিফিকেশন (Gate Screen)')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Mobile screen for gatekeepers: OTP verification, authorized photo matching, and blocked person alerts.',
                'গেইট কিপারের জন্য মোবাইল স্ক্রিন: ওটিপি কোড যাচাই, অনুমোদিত ফটো শনাক্তকরণ ও নিষিদ্ধ ব্যক্তি সংকেত।',
              )}
            </p>
            <span className="inline-block mt-3 text-xs font-semibold text-rose-600 group-hover:translate-x-1 transition">
              {bi('Open Gate Station →', 'গেইট স্টেশনে প্রবেশ করুন →')}
            </span>
          </Link>
        </Can>
      </div>
    </div>
  );
}
