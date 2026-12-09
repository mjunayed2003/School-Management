'use client';

import React from 'react';
import { DashboardAttendanceHub } from '../_components/dashboard-attendance-hub';

/**
 * Legacy `/dashboard/attendance` route cleanly delegates to the unified Attendance Center
 * starting on the Student Roll Call / ID / QR / Leave / Reports operations tab.
 */
export default function AttendancePage() {
  return <DashboardAttendanceHub initialTab="OPERATIONS" />;
}
