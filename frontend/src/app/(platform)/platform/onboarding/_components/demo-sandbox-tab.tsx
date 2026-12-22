'use client';

import React from 'react';
import { getTenantBaseDomain } from '@/lib/host-config';
import { formatDhakaDateTime, type DemoTenantRow } from './types';

interface DemoSandboxTabProps {
  demos: DemoTenantRow[];
  onRequestReset: (demo: DemoTenantRow) => void;
}

export function DemoSandboxTab({ demos, onRequestReset }: DemoSandboxTabProps) {
  return (
    <div className="space-y-4">
      <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-900 text-xs leading-relaxed">
        🛡️ <span className="font-bold">স্যান্ডবক্স আইসোলেশন গ্যারান্টি:</span> ডেমো শিক্ষাপ্রতিষ্ঠানসমূহ
        সম্পূর্ণ আইসোলেটেড ডাটাবেজ রুটে চালিত হয়। ডেমো সিস্টেমে কখনোই কোনো প্রকৃত শিক্ষার্থী ডাটা বা লাইভ
        এসএমএস/পেমেন্ট গেটওয়ে সক্রিয় থাকে না।
      </div>

      {demos.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/70 shadow-sm text-xs text-slate-500">
          কোনো ডেমো স্যান্ডবক্স পাওয়া যায়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {demos.map((demo) => (
            <div
              key={demo.tenantId}
              className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  ISOLATED DEMO
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  {demo.subdomain}.{getTenantBaseDomain()}
                </span>
              </div>

              <h4 className="text-base font-bold text-slate-900">{demo.nameBn}</h4>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/70 text-xs space-y-2 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">প্রতিষ্ঠান ধরন:</span>
                  <span className="font-bold text-slate-900">{demo.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ডামি শিক্ষার্থী সংখ্যা:</span>
                  <span className="font-mono text-emerald-700 font-bold">
                    {demo.studentsCount} জন
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">সর্বশেষ ডাটা রিসেট:</span>
                  <span className="font-mono text-slate-600">
                    {formatDhakaDateTime(demo.lastResetAt)}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onRequestReset(demo)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
                >
                  🔄 ডাটা রিসেট করুন
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
