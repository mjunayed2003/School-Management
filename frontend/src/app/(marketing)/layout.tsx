'use client';

import React from 'react';
import { MarketingFooter } from './components/marketing-footer';
import { MarketingHeader } from './components/marketing-header';
import { LanguageProvider } from './context/language-context';
import { getPlatformOrigin } from '@/lib/host-config';

const PLATFORM_URL = getPlatformOrigin(false);

const ORG_STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  name: 'Smart Education Management Platform',
  alternateName: 'স্মার্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম',
  url: PLATFORM_URL,
  logo: `${PLATFORM_URL}/icon.png`,
  contactPoint: {
    '@type': 'ContactPoint',
    telephone: '+880-1700-000000',
    contactType: 'customer service',
    areaServed: 'BD',
    availableLanguage: ['Bengali', 'English'],
  },
  sameAs: ['https://facebook.com/smartcampusbd', 'https://linkedin.com/company/smartcampusbd'],
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <script
        type="application/ld+json"
        // Safe string injection without dangerouslySetInnerHTML
      >
        {JSON.stringify(ORG_STRUCTURED_DATA)}
      </script>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-bengali">
        <MarketingHeader />
        <main className="flex-1">{children}</main>
        <MarketingFooter />
      </div>
    </LanguageProvider>
  );
}
