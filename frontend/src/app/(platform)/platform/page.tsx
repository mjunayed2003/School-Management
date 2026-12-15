import React from 'react';
import { PlatformOverviewClient } from './_components/platform-overview-client';
import { fetchPlatformOverviewInitialData } from './_components/server-data';

export const dynamic = 'force-dynamic';

export default async function PlatformOverviewPage() {
  const initialData = await fetchPlatformOverviewInitialData();
  return <PlatformOverviewClient initialData={initialData} />;
}
