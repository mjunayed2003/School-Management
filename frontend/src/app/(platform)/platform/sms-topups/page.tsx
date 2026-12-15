import React from 'react';
import { fetchPlatformSmsTopupsInitialData } from './_components/server-data';
import { PlatformSmsTopupsClient } from './_components/sms-topups-client';

export const dynamic = 'force-dynamic';

export default async function PlatformSmsTopupsPage() {
  const initialData = await fetchPlatformSmsTopupsInitialData();
  return <PlatformSmsTopupsClient initialData={initialData} />;
}
