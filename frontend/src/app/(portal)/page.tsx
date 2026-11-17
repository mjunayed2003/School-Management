'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth/auth-context.js';

export default function PortalHomePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">
          স্বাগতম, {user?.name || 'শিক্ষার্থী / অভিভাবক'}!
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          আপনার সন্তানের অগ্রগতি, পরীক্ষার ফলাফল, উপস্থিতি এবং বকেয়া ফি সহজে পর্যবেক্ষণ করুন।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/portal/student"
          className="p-6 bg-white rounded-2xl border border-slate-200 hover:border-brand-primary shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-105 transition-transform">
            🎓
          </div>
          <h3 className="font-bold text-slate-900 group-hover:text-brand-primary transition-colors">
            শিক্ষার্থী প্রোফাইল ও ফলাফল
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            শ্রেণির রুটিন, দৈনিক উপস্থিতি এবং পরীক্ষার গ্রেডশিট দেখুন।
          </p>
        </Link>

        <Link
          href="/portal/guardian"
          className="p-6 bg-white rounded-2xl border border-slate-200 hover:border-brand-primary shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-105 transition-transform">
            💳
          </div>
          <h3 className="font-bold text-slate-900 group-hover:text-brand-primary transition-colors">
            ফি ও পেমেন্ট পোর্টাল
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            বকেয়া ইনভয়েস পরীক্ষা করুন এবং অনলাইনে নিরাপদ পেমেন্ট করুন।
          </p>
        </Link>
      </div>
    </div>
  );
}
