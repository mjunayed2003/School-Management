import React from 'react';
import { fetchPlatformOnboardingInitialData } from './_components/server-data';
import { PlatformOnboardingClient } from './_components/onboarding-client';

export const dynamic = 'force-dynamic';

export default async function PlatformOnboardingPage() {
  const initialData = await fetchPlatformOnboardingInitialData();
  return <PlatformOnboardingClient initialData={initialData} />;
}
