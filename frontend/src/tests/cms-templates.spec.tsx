import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TenantHome } from '@/app/components/tenant-home';
import { TenantPublicShell } from '@/components/public/tenant-public-shell';
import {
  CMS_TEMPLATE_KEYS,
  getDefaultCmsSiteConfig,
  type CmsTemplateKey,
} from '@/lib/cms-templates';
import type { TenantPublicHomeData } from '@/lib/tenant-public-server';

vi.mock('@/lib/i18n/i18n-context', () => ({
  useI18n: () => ({ locale: 'bn', setLocale: vi.fn() }),
}));

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

function buildHomeData(templateKey: CmsTemplateKey): TenantPublicHomeData {
  const cfg = {
    ...getDefaultCmsSiteConfig(templateKey),
    heroTitleEn: 'Dhaka Model High School',
    heroTitleBn: 'ঢাকা মডেল হাই স্কুল',
    principalNameBn: 'অধ্যাপক মো. আব্দুর রহমান',
    principalMessageBn: 'শিক্ষার্থীদের উজ্জ্বল ভবিষ্যৎ কামনা করছি।',
    stats: [{ labelEn: 'Students', labelBn: 'শিক্ষার্থী', value: '১,২০০+' }],
  };

  return {
    hydratedFromServer: true,
    site: {
      tenantId: '11111111-1111-4111-8111-111111111111',
      name: 'Dhaka Model High School',
      nameEn: 'Dhaka Model High School',
      nameBn: 'ঢাকা মডেল হাই স্কুল',
      nameAr: 'مدرسة دكا النموذجية',
      subdomain: 'dhaka-model',
      institutionType: 'SCHOOL',
      logoUrl: null,
      primaryColor: cfg.primaryColor,
      siteConfig: cfg,
      isAdmissionOpen: true,
      contact: {
        phone: '01711000000',
        email: 'info@dhakamodel.edu.bd',
        address: 'Dhanmondi, Dhaka',
        addressBn: 'ধানমন্ডি, ঢাকা',
        officeHours: '09:00 AM - 04:00 PM',
        socialLinks: {
          facebook: 'https://facebook.com/dhakamodel',
          whatsapp: '+8801711000000',
          youtube: 'https://youtube.com/@dhakamodel',
        },
      },
      navigationPages: [],
    },
    notices: [
      {
        id: 'n-1',
        title: 'বার্ষিক পরীক্ষার রুটিন প্রকাশিত',
        body: 'সবাইকে রুটিন সংগ্রহ করতে বলা হলো।',
        publishedAt: '2026-12-20T00:00:00.000Z',
        isPinned: true,
      },
    ],
    news: [],
    staffCount: 25,
  };
}

describe('Tenant Multi-Template Public Website', () => {
  it.each(CMS_TEMPLATE_KEYS)(
    'renders the %s template with principal data and notices intact',
    (templateKey) => {
      render(<TenantHome data={buildHomeData(templateKey)} />);

      expect(screen.getByTestId(`tenant-template-${templateKey}`)).toBeTruthy();
      expect(screen.getByText('ঢাকা মডেল হাই স্কুল')).toBeTruthy();
      expect(screen.getByText('অধ্যাপক মো. আব্দুর রহমান')).toBeTruthy();
      expect(screen.getByText('১,২০০+')).toBeTruthy();
      expect(screen.getAllByText(/বার্ষিক পরীক্ষার রুটিন প্রকাশিত/).length).toBeGreaterThan(0);
    },
  );

  it('respects sectionVisibility toggles to hide principal message', () => {
    const data = buildHomeData('classic-academic');
    data.site.siteConfig!.sectionVisibility.principalMessage = false;

    render(<TenantHome data={data} />);

    expect(screen.queryByTestId('principal-message-section')).toBeNull();
  });

  it('renders same institution logo and Facebook, WhatsApp, Email, YouTube links in footer', () => {
    const data = buildHomeData('tech-polytechnic');
    data.site.logoUrl = '/branding/assets/school-logo.png';

    render(
      <TenantPublicShell site={data.site}>
        <div>Body</div>
      </TenantPublicShell>,
    );

    const footerLogo = screen.getByTestId('footer-institution-logo') as HTMLImageElement;
    expect(footerLogo.getAttribute('src')).toBe('/branding/assets/school-logo.png');

    const socialContainer = screen.getByTestId('footer-social-links');
    expect(socialContainer.querySelector('a[href="https://facebook.com/dhakamodel"]')).toBeTruthy();
    expect(socialContainer.querySelector('a[href="https://wa.me/8801711000000"]')).toBeTruthy();
    expect(socialContainer.querySelector('a[href="mailto:info@dhakamodel.edu.bd"]')).toBeTruthy();
    expect(socialContainer.querySelector('a[href="https://youtube.com/@dhakamodel"]')).toBeTruthy();
  });
});
