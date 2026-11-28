'use client';

import React from 'react';
import Link from 'next/link';

export default function PlatformOverviewPage() {
  // Integer poisha for payment volume to guarantee no float arithmetic
  const totalVolumePoisha = 1450000000n; // 14,500,000.00 BDT
  const formattedVolumeBDT = (Number(totalVolumePoisha) / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div className="space-y-6">
      {/* Header Banner styled like Login view with warm accents */}
      <div className="p-6 sm:p-8 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-32 bg-gradient-to-bl from-amber-100/40 via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>✨</span>
            <span>PLATFORM EXECUTIVE DASHBOARD</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            সুপার অ্যাডমিন প্ল্যাটফর্ম ওভারভিউ
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            সারাদেশের সকল নিবন্ধিত শিক্ষাপ্রতিষ্ঠান, সাবস্ক্রিপশন মেট্রিক্স ও সিস্টেম নিরাপত্তা স্থিতি
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rtl:space-x-reverse relative z-10">
          <Link
            href="/platform/tenants"
            className="px-4 py-2.5 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 text-xs sm:text-sm font-extrabold border border-[#f3ce8e] shadow-xs transition-all active:scale-[0.98]"
          >
            + নতুন শিক্ষাপ্রতিষ্ঠান উইজার্ড
          </Link>
          <Link
            href="/platform/invoices"
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold border border-slate-200 shadow-xs transition-colors"
          >
            ইনভয়েস ও পেমেন্ট
          </Link>
          <Link
            href="/platform/support"
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold border border-slate-200 shadow-xs transition-colors"
          >
            সাপোর্ট কিউ (SLA)
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-semibold">নিবন্ধিত প্রতিষ্ঠান</span>
            <span className="p-2 rounded-xl bg-amber-50 text-base">🏫</span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900">৪২</p>
          <div className="flex items-center space-x-2 text-[11px] text-emerald-700 font-semibold pt-1">
            <span className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
              ৪০ সক্রিয়
            </span>
            <span>&bull;</span>
            <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200/60">
              ২ স্থগিত
            </span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-semibold">সক্রিয় শিক্ষার্থী</span>
            <span className="p-2 rounded-xl bg-emerald-50 text-base">🎓</span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700">১৮,৫৪০</p>
          <p className="text-[11px] text-slate-500 font-medium">১,৪৫০+ শিক্ষক ও কর্মকর্তা</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-semibold">মোট ফি লেনদেন (BDT)</span>
            <span className="p-2 rounded-xl bg-sky-50 text-base">💳</span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-sky-700 font-mono">
            ৳ {formattedVolumeBDT}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">SSLCommerz ও aamarPay গেটওয়ে</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2 transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-semibold">এসএমএস প্রেরিত (মাসিক)</span>
            <span className="p-2 rounded-xl bg-amber-50 text-base">📱</span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-900 font-mono">১২৪,৮০০</p>
          <p className="text-[11px] text-emerald-700 font-semibold">সফলতার হার ৯৯.২%</p>
        </div>
      </div>

      {/* Platform Financial & Support Metrics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Billing & Revenue Metrics */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center space-x-2">
              <span>বিলিং ও রাজস্ব মেট্রিক্স (Billing Metrics)</span>
            </h3>
            <Link
              href="/platform/subscriptions"
              className="text-xs text-amber-900 hover:text-amber-800 font-bold underline underline-offset-4"
            >
              বিস্তারিত &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[11px] text-slate-500 block font-medium">
                মাসিক পৌনঃপুনিক রাজস্ব (MRR)
              </span>
              <span className="text-base font-black text-emerald-700 font-mono">৳ ৪,৮৫,০০০</span>
            </div>
            <div className="p-3.5 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[11px] text-slate-500 block font-medium">
                বার্ষিক পূর্বাভাসিত রাজস্ব (ARR)
              </span>
              <span className="text-base font-black text-sky-700 font-mono">৳ ৫৮,২০,০০০</span>
            </div>
            <div className="p-3.5 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[11px] text-slate-500 block font-medium">বিল আদায়ের হার</span>
              <span className="text-base font-black text-amber-900 font-mono">৯৬.৪%</span>
            </div>
          </div>

          {/* Dues Aging Breakdown */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-700 block">
              বকেয়া বিলের বয়স ভিত্তিক বিভাজন (Dues Aging)
            </span>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-700 p-2 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-600 font-medium">&lt; ৩০ দিন (চলতি বকেয়া):</span>
                <span className="font-mono text-emerald-700 font-bold">
                  ৳ ১,২০,০০০ (৪টি প্রতিষ্ঠান)
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-700 p-2 rounded-lg bg-amber-50/50 border border-amber-100">
                <span className="text-slate-600 font-medium">৩০ - ৬০ দিন (ডানিং প্রক্রিয়াধীন):</span>
                <span className="font-mono text-amber-900 font-bold">৳ ৩৫,০০০ (১টি প্রতিষ্ঠান)</span>
              </div>
              <div className="flex justify-between items-center text-slate-700 p-2 rounded-lg bg-rose-50/50 border border-rose-100">
                <span className="text-slate-600 font-medium">&gt; ৬০ দিন (স্থগিতকৃত):</span>
                <span className="font-mono text-rose-700 font-bold">৳ ২৫,০০০ (১টি প্রতিষ্ঠান)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card B: Support & SLA Metrics */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center space-x-2">
              <span>সাপোর্ট ও এসএলএ মেট্রিক্স (Support Metrics)</span>
            </h3>
            <Link
              href="/platform/support"
              className="text-xs text-amber-900 hover:text-amber-800 font-bold underline underline-offset-4"
            >
              সাপোর্ট কিউ &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[10px] text-slate-500 block font-medium">
                প্রথম প্রতিক্রিয়া সময়
              </span>
              <span className="text-sm font-black text-slate-900 font-mono">১৪ মিনিট</span>
            </div>
            <div className="p-3 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[10px] text-slate-500 block font-medium">গড় সমাধান সময়</span>
              <span className="text-sm font-black text-slate-900 font-mono">২.৪ ঘণ্টা</span>
            </div>
            <div className="p-3 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[10px] text-slate-500 block font-medium">এসএলএ সম্মতি</span>
              <span className="text-sm font-black text-emerald-700 font-mono">৯৮.২%</span>
            </div>
            <div className="p-3 bg-[#fcfaf6] rounded-xl border border-amber-100">
              <span className="text-[10px] text-slate-500 block font-medium">গ্রাহক সন্তুষ্টি</span>
              <span className="text-sm font-black text-amber-900 font-mono">৪.৮ / ৫.০</span>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <span className="font-bold text-slate-700 block">উন্মুক্ত টিকিটের ক্যাটাগরি বণ্টন</span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 flex justify-between">
                <span className="text-slate-600 font-medium">একাডেমিক ও গ্রেডিং:</span>
                <span className="text-amber-900 font-black font-mono">৩টি</span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 flex justify-between">
                <span className="text-slate-600 font-medium">পেমেন্ট গেটওয়ে:</span>
                <span className="text-amber-900 font-black font-mono">১টি</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Institution Type Breakdown & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center justify-between">
            <span>প্রতিষ্ঠান ধরনভিত্তিক বণ্টন</span>
            <span className="text-xs text-slate-500 font-semibold">মোট ৫টি ধরন</span>
          </h3>
          <div className="space-y-3">
            {[
              { type: 'স্কুল (School)', count: 20, pct: 48, color: 'bg-amber-500' },
              {
                type: 'মাদ্রাসা (Madrasa - Arabic Supported)',
                count: 12,
                pct: 28,
                color: 'bg-emerald-500',
              },
              { type: 'কলেজ (College)', count: 5, pct: 12, color: 'bg-sky-500' },
              { type: 'পলিটেকনিক (Polytechnic)', count: 3, pct: 7, color: 'bg-indigo-500' },
              { type: 'কিন্ডারগার্টেন (KG)', count: 2, pct: 5, color: 'bg-rose-500' },
            ].map((item) => (
              <div key={item.type} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-700 font-medium">
                  <span>{item.type}</span>
                  <span className="font-mono text-slate-500">
                    {item.count} টি ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Links Panel */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">প্ল্যাটফর্ম অ্যাডমিন কুইক অ্যাকশন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <Link
              href="/platform/tenants"
              className="p-3.5 bg-[#fcfaf6] hover:bg-amber-50/70 rounded-xl border border-slate-200/80 transition-colors flex items-center space-x-3 shadow-xs"
            >
              <span className="text-lg p-1.5 rounded-lg bg-amber-100/70">🚀</span>
              <div>
                <span className="text-slate-900 font-bold block">টেন্যান্ট প্রোভিশনিং উইজার্ড</span>
                <span className="text-[10px] text-slate-500">৪-ধাপ স্বয়ংক্রিয় সেটআপ</span>
              </div>
            </Link>

            <Link
              href="/platform/plans"
              className="p-3.5 bg-[#fcfaf6] hover:bg-amber-50/70 rounded-xl border border-slate-200/80 transition-colors flex items-center space-x-3 shadow-xs"
            >
              <span className="text-lg p-1.5 rounded-lg bg-amber-100/70">⚙️</span>
              <div>
                <span className="text-slate-900 font-bold block">প্ল্যান ও ভার্সন এডিটর</span>
                <span className="text-[10px] text-slate-500">মূল্য ও মডিউল নিয়ন্ত্রণ</span>
              </div>
            </Link>

            <Link
              href="/platform/onboarding"
              className="p-3.5 bg-[#fcfaf6] hover:bg-amber-50/70 rounded-xl border border-slate-200/80 transition-colors flex items-center space-x-3 shadow-xs"
            >
              <span className="text-lg p-1.5 rounded-lg bg-amber-100/70">📋</span>
              <div>
                <span className="text-slate-900 font-bold block">অনবোর্ডিং প্রোগ্রেস ও ডেমো</span>
                <span className="text-[10px] text-slate-500">গো-লাইভ অনুমোদন গেট</span>
              </div>
            </Link>

            <Link
              href="/platform/audit"
              className="p-3.5 bg-[#fcfaf6] hover:bg-amber-50/70 rounded-xl border border-slate-200/80 transition-colors flex items-center space-x-3 shadow-xs"
            >
              <span className="text-lg p-1.5 rounded-lg bg-amber-100/70">🛡️</span>
              <div>
                <span className="text-slate-900 font-bold block">সিস্টেম অডিট লগ</span>
                <span className="text-[10px] text-slate-500">ইমিউটেবল রেকর্ড ট্র্যাকার</span>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
