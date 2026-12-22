import React from 'react';
import { fetchPlatformSubscriptionsInitialData } from './_components/server-data';
import { PlatformSubscriptionsClient } from './_components/subscriptions-client';

export const dynamic = 'force-dynamic';

export default async function PlatformSubscriptionsPage() {
  const initialData = await fetchPlatformSubscriptionsInitialData();
  return <PlatformSubscriptionsClient initialData={initialData} />;
}
