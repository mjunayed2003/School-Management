'use client';

import React from 'react';
import { MyStaffAttendanceView } from '@/components/attendance/my-staff-attendance-view';

export default function MyAttendanceDashboardPage() {
  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <MyStaffAttendanceView />
    </div>
  );
}
