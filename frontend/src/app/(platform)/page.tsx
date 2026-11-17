'use client';

import React from 'react';
import Link from 'next/link';

export default function PlatformHomePage() {
  return (
    <div className="space-y-6">
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
        <h2 className="text-xl font-bold text-white">সুপার অ্যাডমিন প্ল্যাটফর্ম ওভারভিউ</h2>
        <p className="text-xs text-slate-400 mt-1">
          সারাদেশের সকল নিবন্ধিত শিক্ষাপ্রতিষ্ঠান ও সিস্টেম রিসোর্স মনিটরিং
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
          <p className="text-xs text-slate-400 font-medium">নিবন্ধিত শিক্ষাপ্রতিষ্ঠান</p>
          <p className="text-3xl font-bold text-white mt-2">৪২</p>
          <Link
            href="/platform/tenants"
            className="text-xs text-indigo-400 hover:underline mt-3 inline-block"
          >
            তালিকা দেখুন →
          </Link>
        </div>

        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
          <p className="text-xs text-slate-400 font-medium">মোট সক্রিয় শিক্ষার্থী</p>
          <p className="text-3xl font-bold text-emerald-400 mt-2">১৮,৫০০+</p>
        </div>

        <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
          <p className="text-xs text-slate-400 font-medium">এসএমএস গেটওয়ে কোটা</p>
          <p className="text-3xl font-bold text-sky-400 mt-2">৯৮.৫%</p>
        </div>
      </div>
    </div>
  );
}
