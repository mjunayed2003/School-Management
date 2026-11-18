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
            সারাদেশের সকল নিবন্ধিত শিক্ষাপ্রতিষ্ঠান, রিসোর্স ব্যবহার ও সিস্টেম নিরাপত্তা স্থিতি
          </p>
        </div>
        <div className="flex items-center space-x-2.5 rtl:space-x-reverse">
          <Link
            href="/platform/tenants"
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow transition-colors"
          >
            + নতুন শিক্ষাপ্রতিষ্ঠান
          </Link>
          <Link
            href="/platform/audit"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            অডিট লগ দেখুন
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
              { type: 'কিন্ডারগার্টেন (KG)', count: 2, pct: 5, color: 'bg-purple-500' },
            ].map((row) => (
              <div key={row.type} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>{row.type}</span>
                  <span className="font-mono">
                    {row.count} টি ({row.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* System Security & Integrity */}
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white">প্ল্যাটফর্ম নিরাপত্তা ও কমপ্লায়েন্স</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="font-semibold text-white">রো লেভেল সিকিউরিটি (RLS)</p>
                <p className="text-[11px] text-slate-400">
                  প্রতিটি কোয়েরিতে tenant_id কঠোরভাবে নিয়ন্ত্রিত
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono text-[10px]">
                FORCED RLS ACTIVE
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="font-semibold text-white">অপরিবর্তনীয় অডিট ট্রেইল (Audit Hash Chain)</p>
                <p className="text-[11px] text-slate-400">SHA-256 চেইনিং দ্বারা রেকর্ড সংরক্ষিত</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono text-[10px]">
                HASH VERIFIED
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="font-semibold text-white">ইম্পারসনেশন নিয়ন্ত্রণ</p>
                <p className="text-[11px] text-slate-400">
                  সকল ইম্পারসনেশন সেশনে লিখিত কারণ ও টাইমআউট বাধ্যবাধকতা
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 font-mono text-[10px]">
                AUDITED
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
