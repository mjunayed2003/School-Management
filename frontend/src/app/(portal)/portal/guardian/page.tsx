'use client';

import React from 'react';

export default function GuardianPortalPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">অভিভাবক অ্যাকাউন্ট ওভারভিউ</h2>
        <p className="text-xs text-slate-500 mt-1">সন্তানদের শিক্ষাগত অবস্থা ও বকেয়া ফি সংক্রান্ত তথ্য</p>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h3 className="font-bold text-slate-900 text-base mb-3">সন্তানদের তালিকা</h3>
        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <p className="font-bold text-slate-900 text-sm">আব্দুল্লাহ আল মামুন</p>
            <p className="text-xs text-slate-500 mt-0.5">দশম শ্রেণি • রোল: ০১ • বিজ্ঞান বিভাগ</p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            নিয়মিত
          </span>
        </div>
      </div>
    </div>
  );
}
