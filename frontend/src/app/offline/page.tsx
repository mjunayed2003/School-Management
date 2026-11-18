'use client';

import React from 'react';
import Link from 'next/link';

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg border border-slate-100 max-w-md w-full text-center space-y-4">
        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center text-3xl mx-auto">
          📡
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">ইন্টারনেট সংযোগ বিচ্ছিন্ন</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          আপনার ডিভাইসে বর্তমানে ইন্টারনেট সংযোগ নেই। অভিভাবক ও শিক্ষার্থী তথ্যের সর্বোচ্চ নিরাপত্তার স্বার্থে
          ব্যক্তিগত ডেটা বা ফি সংক্রান্ত তথ্য অফলাইনে ক্যাশ করা হয় না।
        </p>
        <div className="pt-2 space-y-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-2.5 px-4 bg-brand-primary text-white text-sm font-semibold rounded-lg hover:bg-brand-primary-hover transition-colors shadow-xs"
          >
            পুনরায় চেষ্টা করুন (Retry Connection)
          </button>
          <Link
            href="/portal"
            className="block text-xs text-slate-500 hover:text-slate-800 transition-colors pt-1"
          >
            পোর্টাল মূলপাতায় ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
