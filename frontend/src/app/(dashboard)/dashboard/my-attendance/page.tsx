'use client';

import React from 'react';
import Link from 'next/link';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { MyStaffAttendanceView } from '@/components/attendance/my-staff-attendance-view';

export default function MyAttendanceDashboardPage() {
  const { bi } = useDashboardI18n();

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="bg-white border border-slate-200/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/my-attendance"
            className="px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] text-white border border-[#2E7D32] rounded-none"
          >
            {bi('My Attendance', 'আমার উপস্থিতি')}
          </Link>
          <Link
            href="/dashboard/attendance-calendar"
            className="px-3.5 py-2 text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-[#EDF7EE] hover:text-[#2E7D32] rounded-none transition-colors"
          >
            {bi('Attendance Center (All)', 'উপস্থিতি সেন্টার (সকল)')}
          </Link>
        </div>
        <Link href="/dashboard" className="text-xs font-semibold text-[#2E7D32] hover:underline">
          {bi('← Back to Dashboard', '← ড্যাশবোর্ডে ফিরুন')}
        </Link>
      </div>

      <MyStaffAttendanceView />
    </div>
  );
}
