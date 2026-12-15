import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { TenantNotRegisteredView } from '@/components/public/tenant-not-registered';
import { fetchServerCurrentUser } from '@/lib/server-fetch';
import { fetchTenantPublicSiteLookup } from '@/lib/tenant-public-server';

export const metadata: Metadata = {
  title: 'Smart Education Management Platform',
  description: 'Enterprise Multi-tenant SaaS Education Management Platform',
  manifest: '/manifest.json',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenantLookup = await fetchTenantPublicSiteLookup();

  if (tenantLookup.status === 'not_found') {
    return (
      <html lang="bn" dir="ltr">
        <body className="min-h-screen antialiased bg-[#F8F9FB] text-slate-900 font-bengali">
          <TenantNotRegisteredView
            subdomain={tenantLookup.subdomain}
            requestedHost={tenantLookup.requestedHost}
            platformOrigin={tenantLookup.platformOrigin}
          />
        </body>
      </html>
    );
  }

  const { user, hydratedFromServer } = await fetchServerCurrentUser();

  return (
    <html lang="bn" dir="ltr">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900 font-bengali">
        <Providers initialUser={user} authHydratedFromServer={hydratedFromServer}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
