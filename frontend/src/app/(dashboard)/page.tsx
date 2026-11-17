'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth/auth-context.js';
import { Can } from '../../components/auth/can.js';

export default function DashboardHomePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">
          স্বাগতম, {user?.name || 'শিক্ষক / স্টাফ'}!
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          ক্যাম্পাস পরিচালনা ও দৈনন্দিন কার্যক্রম সম্পাদনের জন্য নিচের অপশনগুলো ব্যবহার করুন।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Can permission="attendance.read">
          <Link
            href="/dashboard/attendance"
            className="p-6 bg-white rounded-2xl border border-slate-200 hover:border-brand-primary shadow-xs hover:shadow-md transition-all group"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-105 transition-transform">
              ✓
            </div>
            <h3 className="font-bold text-slate-900 group-hover:text-brand-primary transition-colors">
              উপস্থিতি ব্যবস্থাপনা
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              দৈনিক শিক্ষার্থী ও শিক্ষক উপস্থিতি রেকর্ড ও পর্যবেক্ষণ করুন।
            </p>
          </Link>
        </Can>

        <Can permission="invoice.read">
          <Link
            href="/dashboard/finance"
            className="p-6 bg-white rounded-2xl border border-slate-200 hover:border-brand-primary shadow-xs hover:shadow-md transition-all group"
          >
            <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-xl mb-4 group-hover:scale-105 transition-transform">
              ৳
            </div>
            <h3 className="font-bold text-slate-900 group-hover:text-brand-primary transition-colors">
              হিসাব ও ফি কালেকশন
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              ইনভয়েস তৈরি, ফি গ্রহণ এবং ক্যাশ বুক লেজার পর্যবেক্ষণ করুন।
            </p>
          </Link>
        </Can>

        <div className="p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-300 flex flex-col justify-center items-center text-center">
          <p className="text-xs font-semibold text-slate-500">নোটিশ বোর্ড</p>
          <p className="text-[11px] text-slate-400 mt-1">কোনো নতুন জরুরি বিজ্ঞপ্তি নেই।</p>
        </div>
      </div>
    </div>
  );
}
