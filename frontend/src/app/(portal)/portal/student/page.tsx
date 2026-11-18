'use client';

import React from 'react';

export default function StudentPortalPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-bold text-slate-900">শিক্ষার্থী তথ্য ও অগ্রগতি</h2>
        <p className="text-xs text-slate-500 mt-1">শিক্ষার্থীর ব্যক্তিগত বিবরণ, উপস্থিতি ও ফলাফল</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">উপস্থিতির হার</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">৯৪%</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">সর্বশেষ জিপিএ (GPA)</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">৪.৮০</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-slate-200 text-center">
          <p className="text-xs text-slate-500 font-medium">মেধা ক্রম (Position)</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">৫ম</p>
        </div>
      </div>
    </div>
  );
}
