'use client';

import React from 'react';
import Link from 'next/link';
import { usePortalChild } from '@/lib/portal/portal-child-context';

export default function GuardianPortalPage() {
  const { childrenList, activeChild, setActiveChildId, isLoading } = usePortalChild();

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">অভিভাবক অ্যাকাউন্ট ওভারভিউ</h2>
        <p className="text-xs text-slate-500 mt-1">সন্তানদের শিক্ষাগত অবস্থা ও বকেয়া ফি সংক্রান্ত তথ্য</p>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <h3 className="font-bold text-slate-900 text-base">সন্তানদের তালিকা</h3>
        {isLoading ? (
          <p className="text-xs text-slate-400 py-4">সন্তানদের তথ্য লোড হচ্ছে...</p>
        ) : childrenList.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">কোনো সংযুক্ত শিক্ষার্থী পাওয়া যায়নি।</p>
        ) : (
          <div className="space-y-2.5">
            {childrenList.map((child) => {
              const isSelected = activeChild?.id === child.id;
              return (
                <div
                  key={child.id}
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-brand-primary bg-brand-primary/5'
                      : 'border-slate-100 bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {child.nameBn}{' '}
                      <span className="text-xs font-mono text-slate-500">({child.studentId})</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {child.level} • শাখা: {child.section} • রোল: {child.roll}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveChildId(child.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      {isSelected ? 'নির্বাচিত ✓' : 'নির্বাচন করুন'}
                    </button>
                    <Link
                      href="/portal/guardian/progress"
                      onClick={() => setActiveChildId(child.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-primary text-white hover:opacity-90"
                    >
                      অগ্রগতি দেখুন →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
