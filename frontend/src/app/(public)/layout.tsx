import React from 'react';
import { TenantPublicShell } from '@/components/public/tenant-public-shell';
import { fetchTenantPublicSiteMetadata } from '@/lib/tenant-public-server';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const site = await fetchTenantPublicSiteMetadata();
  return <TenantPublicShell site={site}>{children}</TenantPublicShell>;
}
