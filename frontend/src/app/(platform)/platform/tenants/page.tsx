import React from 'react';
import { fetchPlatformTenantsInitialData } from './_components/server-data';
import { PlatformTenantsClient } from './_components/tenants-client';

export const dynamic = 'force-dynamic';

export default async function PlatformTenantsPage() {
  const initialData = await fetchPlatformTenantsInitialData();
  return <PlatformTenantsClient initialData={initialData} />;
}
