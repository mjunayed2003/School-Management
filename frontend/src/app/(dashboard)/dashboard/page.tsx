import React from 'react';
import { DashboardClientShell } from './_components/dashboard-client-shell';
import { fetchDashboardInitialData } from './_components/server-data';

export const dynamic = 'force-dynamic';

export default async function DashboardHomePage() {
  const initialData = await fetchDashboardInitialData();
  return <DashboardClientShell initialData={initialData} />;
}
