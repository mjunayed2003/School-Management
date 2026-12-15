import React from 'react';
import { PlatformProvider } from '@/lib/platform/platform-context';
import { PlatformLayoutInner } from '@/components/platform/platform-layout-inner';
import { fetchPlatformLayoutInitialData } from '@/lib/platform/server-data';

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const initialData = await fetchPlatformLayoutInitialData();

  return (
    <PlatformProvider initialUser={initialData.user}>
      <PlatformLayoutInner
        initialPendingAppsCount={initialData.pendingAppsCount}
        initialPendingSmsTopupsCount={initialData.pendingSmsTopupsCount}
        countsHydratedFromServer={initialData.hydratedFromServer}
      >
        {children}
      </PlatformLayoutInner>
    </PlatformProvider>
  );
}
