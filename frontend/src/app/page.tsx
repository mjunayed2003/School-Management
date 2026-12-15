import React from 'react';
import { headers } from 'next/headers';
import { TenantPublicShell } from '@/components/public/tenant-public-shell';
import { fetchTenantPublicHomeData } from '@/lib/tenant-public-server';
import { TenantHome } from './components/tenant-home';
import { MarketingHome } from './(marketing)/components/marketing-home';
import { LanguageProvider } from './(marketing)/context/language-context';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let hostType = 'marketing';

  try {
    const headersList = await headers();
    hostType = headersList.get('x-host-type') || 'marketing';
  } catch {
    // Request headers may not be available in isolated testing/build environments
    hostType = 'marketing';
  }

  if (hostType === 'tenant') {
    const homeData = await fetchTenantPublicHomeData();
    return (
      <TenantPublicShell site={homeData.site}>
        <TenantHome data={homeData} />
      </TenantPublicShell>
    );
  }

  return (
    <LanguageProvider>
      <MarketingHome />
    </LanguageProvider>
  );
}
