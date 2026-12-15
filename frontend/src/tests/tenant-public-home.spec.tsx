import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TenantPublicShell } from '../components/public/tenant-public-shell';
import { TenantNotRegisteredView } from '../components/public/tenant-not-registered';
import { TenantHome } from '../app/components/tenant-home';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { apiClient } from '../lib/api-client';
import type { TenantPublicHomeData } from '../lib/tenant-public-server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const SAMPLE_HOME_DATA: TenantPublicHomeData = {
  hydratedFromServer: true,
  site: {
    tenantId: 'tenant-1',
    name: 'Junayed Model High School',
    nameBn: 'জুনায়েদ মডেল হাই স্কুল',
    nameEn: 'Junayed Model High School',
    subdomain: 'junayed',
    institutionType: 'SCHOOL',
    logoUrl: null,
    isAdmissionOpen: true,
    contact: {
      phone: '01711000000',
      email: 'info@junayed.softdhara.com',
      address: 'Dhanmondi, Dhaka',
      addressBn: 'ধানমন্ডি, ঢাকা',
      officeHours: '09:00 AM - 04:00 PM',
    },
    navigationPages: [
      { slug: 'about', title: 'About Us', titleBn: 'আমাদের সম্পর্কে', orderIndex: 1 },
    ],
  },
  notices: [
    {
      id: 'n-1',
      title: 'অর্ধবার্ষিক পরীক্ষার সময়সূচি প্রকাশিত',
      body: 'আগামী ১০ তারিখ থেকে পরীক্ষা শুরু হবে।',
      publishedAt: '2026-12-10T06:00:00Z',
      isPinned: true,
    },
  ],
  news: [
    {
      id: 'news-1',
      slug: 'annual-science-fair',
      title: 'Annual Science Fair 2026',
      titleBn: 'বার্ষিক বিজ্ঞান মেলা ২০২৬',
      summary: 'শিক্ষার্থীদের উদ্ভাবনী প্রকল্প প্রদর্শনী অনুষ্ঠিত হয়েছে।',
      category: 'EVENTS',
      publishedAt: '2026-12-12T06:00:00Z',
    },
  ],
  staffCount: 24,
};

describe('Tenant Public Homepage & Navigation Shell (SSR + Dashboard Style)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders full navigation bar, SSR institution details, notices, and news with zero client API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({});

    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider initialUser={null} hydratedFromServer={true}>
            <TenantPublicShell site={SAMPLE_HOME_DATA.site}>
              <TenantHome data={SAMPLE_HOME_DATA} />
            </TenantPublicShell>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    const nav = screen.getByTestId('tenant-public-nav');
    expect(nav.textContent).toContain('মূলপাতা');
    expect(nav.textContent).toContain('ভর্তি তথ্য');
    expect(nav.textContent).toContain('নোটিশ বোর্ড');
    expect(nav.textContent).toContain('সংবাদ ও কার্যক্রম');
    expect(nav.textContent).toContain('শিক্ষকমণ্ডলী');
    expect(nav.textContent).toContain('আমাদের সম্পর্কে');

    // SSR institution name, notice, and news rendered directly
    expect(screen.getByTestId('tenant-home-hero').textContent).toContain('জুনায়েদ মডেল হাই স্কুল');
    expect(screen.getByText('অর্ধবার্ষিক পরীক্ষার সময়সূচি প্রকাশিত')).toBeTruthy();
    expect(screen.getByText('বার্ষিক বিজ্ঞান মেলা ২০২৬')).toBeTruthy();

    // Language toggle switches to English smoothly
    fireEvent.click(screen.getByTestId('public-lang-en'));
    expect(screen.getByTestId('tenant-home-hero').textContent).toContain(
      'Junayed Model High School',
    );
    expect(screen.getByTestId('tenant-public-nav').textContent).toContain('Admissions');

    // Zero client API fetches triggered
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('shows unregistered institution message with platform links for unknown subdomains', () => {
    render(
      <TenantNotRegisteredView
        subdomain="ss"
        requestedHost="ss.localhost:3000"
        platformOrigin="http://localhost:3000"
      />,
    );

    expect(screen.getByTestId('tenant-not-registered-view').textContent).toContain(
      'এই নামে কোনো শিক্ষাপ্রতিষ্ঠান নিবন্ধিত নেই',
    );
    expect(screen.getByTestId('unregistered-host-label').textContent).toBe('ss.localhost:3000');

    const findLink = screen.getByRole('link', { name: /প্রতিষ্ঠান খুঁজুন/i });
    expect(findLink.getAttribute('href')).toBe('http://localhost:3000/find-institution');

    const registerLink = screen.getByRole('link', { name: /নতুন প্রতিষ্ঠান নিবন্ধন/i });
    expect(registerLink.getAttribute('href')).toBe('http://localhost:3000/apply');
  });
});
