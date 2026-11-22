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
      {/* Header Banner */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">সুপার অ্যাডমিন প্ল্যাটফর্ম ওভারভিউ</h2>
          <p className="text-xs text-slate-400 mt-1">
            সারাদেশের সকল নিবন্ধিত শিক্ষাপ্রতিষ্ঠান, সাবস্ক্রিপশন মেট্রিক্স ও সিস্টেম নিরাপত্তা স্থিতি
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rtl:space-x-reverse">
          <Link
            href="/platform/tenants"
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow transition-colors"
          >
            + নতুন শিক্ষাপ্রতিষ্ঠান উইজার্ড
          </Link>
          <Link
            href="/platform/invoices"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            ইনভয়েস ও পেমেন্ট
          </Link>
          <Link
            href="/platform/support"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            সাপোর্ট কিউ (SLA)
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">নিবন্ধিত প্রতিষ্ঠান</span>
            <span className="text-base">🏫</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white">৪২</p>
          <div className="flex items-center space-x-2 text-[11px] text-emerald-400 pt-1">
            <span>৪০ সক্রিয়</span>
            <span>&bull;</span>
            <span className="text-rose-400">২ স্থগিত</span>
          </div>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">সক্রিয় শিক্ষার্থী</span>
            <span className="text-base">🎓</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-emerald-400">১৮,৫৪০</p>
          <p className="text-[11px] text-slate-400">১,৪৫০+ শিক্ষক ও কর্মকর্তা</p>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">মোট ফি লেনদেন (BDT)</span>
            <span className="text-base">💳</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-sky-400">৳ {formattedVolumeBDT}</p>
          <p className="text-[11px] text-slate-400">SSLCommerz ও aamarPay গেটওয়ে</p>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">এসএমএস প্রেরিত (মাসিক)</span>
            <span className="text-base">📱</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-indigo-400">১২৪,৮০০</p>
          <p className="text-[11px] text-emerald-400">সফলতার হার ৯৯.২%</p>
        </div>
      </div>

      {/* Platform Financial & Support Metrics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Billing & Revenue Metrics */}
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <span>বিলিং ও রাজস্ব মেট্রিক্স (Billing Metrics)</span>
            </h3>
            <Link
              href="/platform/subscriptions"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
            >
              বিস্তারিত &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">মাসিক পৌনঃপুনিক রাজস্ব (MRR)</span>
              <span className="text-base font-bold text-emerald-400 font-mono">৳ ৪,৮৫,০০০</span>
            </div>
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">বার্ষিক পূর্বাভাসিত রাজস্ব (ARR)</span>
              <span className="text-base font-bold text-sky-400 font-mono">৳ ৫৮,২০,০০০</span>
            </div>
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">বিল আদায়ের হার</span>
              <span className="text-base font-bold text-indigo-400 font-mono">৯৬.৪%</span>
            </div>
          </div>

          {/* Dues Aging Breakdown */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <span className="text-xs font-semibold text-slate-300 block">বকেয়া বিলের বয়স ভিত্তিক বিভাজন (Dues Aging)</span>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">&lt; ৩০ দিন (চলতি বকেয়া):</span>
                <span className="font-mono text-emerald-400 font-semibold">৳ ১,২০,০০০ (৪টি প্রতিষ্ঠান)</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">৩০ - ৬০ দিন (ডানিং প্রক্রিয়াধীন):</span>
                <span className="font-mono text-amber-400 font-semibold">৳ ৩৫,০০০ (১টি প্রতিষ্ঠান)</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">&gt; ৬০ দিন (স্থগিতকৃত):</span>
                <span className="font-mono text-rose-400 font-semibold">৳ ২৫,০০০ (১টি প্রতিষ্ঠান)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card B: Support & SLA Metrics */}
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <span>সাপোর্ট ও এসএলএ মেট্রিক্স (Support Metrics)</span>
            </h3>
            <Link
              href="/platform/support"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
            >
              সাপোর্ট কিউ &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">প্রথম প্রতিক্রিয়া সময়</span>
              <span className="text-sm font-bold text-white font-mono">১৪ মিনিট</span>
            </div>
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">গড় সমাধান সময়</span>
              <span className="text-sm font-bold text-white font-mono">২.৪ ঘণ্টা</span>
            </div>
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">এসএলএ সম্মতি</span>
              <span className="text-sm font-bold text-emerald-400 font-mono">৯৮.২%</span>
            </div>
            <div className="p-3 bg-slate-900 rounded-xl">
              <span className="text-[10px] text-slate-400 block">গ্রাহক সন্তুষ্টি (CSAT)</span>
              <span className="text-sm font-bold text-amber-400 font-mono">৪.৮ / ৫.০</span>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800 text-xs">
            <span className="font-semibold text-slate-300 block">উন্মুক্ত টিকিটের ক্যাটাগরি বণ্টন</span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 bg-slate-900/60 rounded flex justify-between">
                <span className="text-slate-400">একাডেমিক ও গ্রেডিং:</span>
                <span className="text-indigo-400 font-bold font-mono">৩টি</span>
              </div>
              <div className="p-2 bg-slate-900/60 rounded flex justify-between">
                <span className="text-slate-400">বিলিং ও ইনভয়েস:</span>
                <span className="text-amber-400 font-bold font-mono">২টি</span>
              </div>
              <div className="p-2 bg-slate-900/60 rounded flex justify-between">
                <span className="text-slate-400">প্রযুক্তিগত ও এসএমএস:</span>
                <span className="text-sky-400 font-bold font-mono">২টি</span>
              </div>
              <div className="p-2 bg-slate-900/60 rounded flex justify-between">
                <span className="text-slate-400">নিরাপত্তা ও ২এফএ:</span>
                <span className="text-emerald-400 font-bold font-mono">১টি</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Institution Type Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center justify-between">
            <span>প্রতিষ্ঠান ধরনভিত্তিক বণ্টন</span>
            <span className="text-xs text-slate-400 font-normal">মোট ৫টি ধরন</span>
          </h3>
          <div className="space-y-3">
            {[
              { type: 'স্কুল (School)', count: 20, pct: 48, color: 'bg-indigo-500' },
              {
                type: 'মাদ্রাসা (Madrasa - Arabic Supported)',
                count: 12,
                pct: 28,
                color: 'bg-emerald-500',
              },
              { type: 'কলেজ (College)', count: 5, pct: 12, color: 'bg-sky-500' },
              { type: 'পলিটেকনিক (Polytechnic)', count: 3, pct: 7, color: 'bg-amber-500' },
              { type: 'কিন্ডারগার্টেন (KG)', count: 2, pct: 5, color: 'bg-rose-500' },
            ].map((item) => (
              <div key={item.type} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>{item.type}</span>
                  <span className="font-mono text-slate-400">
                    {item.count} টি ({item.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                  <div className={`h-full ${item.color}`} style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Links Panel */}
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white">প্ল্যাটফর্ম অ্যাডমিন কুইক অ্যাকশন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <Link
              href="/platform/tenants"
              className="p-3 bg-slate-900 hover:bg-slate-850 rounded-xl border border-slate-800 transition-colors flex items-center space-x-2"
            >
              <span className="text-base">🚀</span>
              <div>
                <span className="text-white font-semibold block">টেন্যান্ট প্রোভিশনিং উইজার্ড</span>
                <span className="text-[10px] text-slate-400">৪-ধাপ স্বয়ংক্রিয় সেটআপ</span>
              </div>
            </Link>

            <Link
              href="/platform/plans"
              className="p-3 bg-slate-900 hover:bg-slate-850 rounded-xl border border-slate-800 transition-colors flex items-center space-x-2"
            >
              <span className="text-base">⚙️</span>
              <div>
                <span className="text-white font-semibold block">প্ল্যান ও ভার্সন এডিটর</span>
                <span className="text-[10px] text-slate-400">মূল্য ও মডিউল নিয়ন্ত্রণ</span>
              </div>
            </Link>

            <Link
              href="/platform/onboarding"
              className="p-3 bg-slate-900 hover:bg-slate-850 rounded-xl border border-slate-800 transition-colors flex items-center space-x-2"
            >
              <span className="text-base">📋</span>
              <div>
                <span className="text-white font-semibold block">অনবোর্ডিং প্রোগ্রেস ও ডেমো</span>
                <span className="text-[10px] text-slate-400">গো-লাইভ অনুমোদন গেট</span>
              </div>
            </Link>

            <Link
              href="/platform/audit"
              className="p-3 bg-slate-900 hover:bg-slate-850 rounded-xl border border-slate-800 transition-colors flex items-center space-x-2"
            >
              <span className="text-base">🛡️</span>
              <div>
                <span className="text-white font-semibold block">সিস্টেম অডিট লগ</span>
                <span className="text-[10px] text-slate-400">ইমিউটেবল রেকর্ড ট্র্যাকার</span>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
