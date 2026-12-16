import React from 'react';
import { headers } from 'next/headers';
import { MarketingContact } from '../../(marketing)/components/marketing-contact';
import { TenantContactClient } from './tenant-contact-client';

export const dynamic = 'force-dynamic';

export default async function PublicContactPage() {
  let hostType = 'marketing';
  try {
    const headerStore = await headers();
    hostType = headerStore.get('x-host-type') || 'marketing';
  } catch {
    hostType = 'marketing';
  }

  if (hostType === 'tenant') {
    return <TenantContactClient />;
  }

  return <MarketingContact />;
}
