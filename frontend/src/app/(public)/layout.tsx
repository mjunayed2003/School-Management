import React from 'react';
import { headers } from 'next/headers';
import { TenantPublicShell } from '@/components/public/tenant-public-shell';
import { fetchTenantPublicSiteMetadata } from '@/lib/tenant-public-server';
import { LanguageProvider } from '../(marketing)/context/language-context';
import { MarketingHeader } from '../(marketing)/components/marketing-header';
import { MarketingFooter } from '../(marketing)/components/marketing-footer';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let hostType = 'marketing';
  try {
    const headerStore = await headers();
    hostType = headerStore.get('x-host-type') || 'marketing';
  } catch {
    hostType = 'marketing';
  }

  if (hostType !== 'tenant') {
    return (
      <LanguageProvider>
        <div className="min-h-screen flex flex-col bg-white text-slate-900 font-bengali">
          <MarketingHeader />
          <main className="flex-1">{children}</main>
          <MarketingFooter />
        </div>
      </LanguageProvider>
    );
  }

  const site = await fetchTenantPublicSiteMetadata();
  return <TenantPublicShell site={site}>{children}</TenantPublicShell>;
}
