import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FeaturesPage from '../app/(marketing)/features/page';
import InstitutionsPage from '../app/(marketing)/institutions/page';
import { PricingView } from '../app/(marketing)/pricing/pricing-view';
import FindInstitutionPage from '../app/(marketing)/find-institution/page';
import DemoPage from '../app/(marketing)/demo/page';
import { MarketingContact } from '../app/(marketing)/components/marketing-contact';
import { MarketingFooter } from '../app/(marketing)/components/marketing-footer';
import { LanguageProvider } from '../app/(marketing)/context/language-context';
import type { PublicSubscriptionPlan } from '../app/(marketing)/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/features',
  useSearchParams: () => new URLSearchParams(),
}));

const MOCK_PLANS: PublicSubscriptionPlan[] = [
  {
    tier: 'BASIC',
    code: 'BASIC',
    name: 'Basic',
    nameBn: 'বেসিক',
    description: 'Essential institutional management',
    perStudentMonthlyPoisha: 1000,
    minimumMonthlyFeePoisha: 150000,
    oneTimeSetupFeePoisha: 500000,
    annualDiscountBasisPoints: 1500,
    includedModules: ['Admissions', 'Attendance'],
    trialPeriodDays: 14,
    notes: { sms: 'Pay-as-you-go', hardware: 'Optional' },
  },
  {
    tier: 'STANDARD',
    code: 'STANDARD',
    name: 'Standard',
    nameBn: 'স্ট্যান্ডার্ড',
    description: 'Complete school & madrasa suite',
    perStudentMonthlyPoisha: 1800,
    minimumMonthlyFeePoisha: 300000,
    oneTimeSetupFeePoisha: 750000,
    annualDiscountBasisPoints: 1500,
    includedModules: ['Admissions', 'Attendance', 'Exams & Grading', 'Fee Billing'],
    trialPeriodDays: 14,
    notes: { sms: 'Pay-as-you-go', hardware: 'Optional' },
  },
];

describe('Redesigned Marketing Pages Suite', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders /features with role tabs and filters cleanly', () => {
    render(
      <LanguageProvider>
        <FeaturesPage />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('features-hero').textContent).toContain('ভূমিকাভিত্তিক প্ল্যাটফর্ম ফিচার');
    expect(screen.getByRole('heading', { name: 'ম্যানেজমেন্ট ও অধ্যক্ষ' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'অভিভাবক ও শিক্ষার্থী' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'অ্যাকাউন্টস ও ফিন্যান্স' }));
    expect(screen.getByRole('heading', { name: 'অ্যাকাউন্টস ও ফিন্যান্স' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'ম্যানেজমেন্ট ও অধ্যক্ষ' })).toBeNull();
  });

  it('renders /institutions with category tabs and Smart Education branding', () => {
    render(
      <LanguageProvider>
        <InstitutionsPage />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'মাদরাসা' }));
    expect(screen.getByText(/হিফজখানা ডায়েরি/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain('স্মার্ট ক্যাম্পাস');
  });

  it('renders /pricing with monthly/annual billing toggle and estimator', () => {
    render(
      <LanguageProvider>
        <PricingView plans={MOCK_PLANS} />
      </LanguageProvider>,
    );

    expect(screen.getByRole('heading', { name: 'স্ট্যান্ডার্ড' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /বার্ষিক বিলিং/i }));
    expect(screen.getAllByText(/বার্ষিক ১৫% ছাড় প্রযোজ্য/i).length).toBeGreaterThan(0);
  });

  it('validates invalid subdomain on /find-institution without probing', () => {
    render(
      <LanguageProvider>
        <FindInstitutionPage />
      </LanguageProvider>,
    );

    const input = screen.getByLabelText(/প্রতিষ্ঠানের সাবডোমেইন/i);
    fireEvent.change(input, { target: { value: 'invalid space!' } });
    fireEvent.click(screen.getByRole('button', { name: /পোর্টাল লগইনে এগিয়ে যান/i }));

    expect(screen.getByRole('alert').textContent).toContain('সাবডোমেইনটিতে শুধুমাত্র');
  });

  it('renders marketing /contact with platform channels and form validation', () => {
    render(
      <LanguageProvider>
        <MarketingContact />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('marketing-contact-hero').textContent).toContain(
      'স্মার্ট এডুকেশন টিমের সাথে সরাসরি যোগাযোগ করুন',
    );
    expect(document.body.textContent).toContain('info@softdhara.com');
    expect(document.body.textContent).toContain('+880 1886-177667');
    expect(document.body.textContent).toContain('Saidpur, Nilphamari, Bangladesh');
    expect(document.body.textContent).not.toContain('মানচিত্র সংযুক্ত করা হয়নি');

    // Empty submit triggers validation alert
    fireEvent.click(screen.getByRole('button', { name: /বার্তা পাঠান/i }));
    expect(screen.getByRole('alert').textContent).toContain('অনুগ্রহ করে আপনার নাম');

    // Valid submit shows confirmation
    fireEvent.change(screen.getByLabelText(/আপনার নাম/i), { target: { value: 'ড. রফিকুল ইসলাম' } });
    fireEvent.change(screen.getByLabelText(/মোবাইল নম্বর বা ইমেইল/i), {
      target: { value: '01712345678' },
    });
    fireEvent.change(screen.getByLabelText(/বিস্তারিত বার্তা/i), {
      target: { value: 'আমাদের স্কুলের জন্য ডেমো দেখতে চাই।' },
    });
    fireEvent.click(screen.getByRole('button', { name: /বার্তা পাঠান/i }));

    expect(screen.getByText('আপনার বার্তা গ্রহণ করা হয়েছে')).toBeTruthy();
  });

  it('renders /demo with passwordless one-click launch links for all four demo roles', () => {
    render(
      <LanguageProvider>
        <DemoPage />
      </LanguageProvider>,
    );

    expect(document.body.textContent).not.toContain('DemoPassword123!');
    const links = screen.getAllByRole('link').map((el) => el.getAttribute('href') || '');

    expect(links.some((href) => href.includes('/login?demoRole=PRINCIPAL'))).toBe(true);
    expect(links.some((href) => href.includes('/login?demoRole=TEACHER'))).toBe(true);
    expect(links.some((href) => href.includes('/login?demoRole=ACCOUNTANT'))).toBe(true);
    expect(links.some((href) => href.includes('/login?demoRole=GUARDIAN'))).toBe(true);
  });

  it('renders floating WhatsApp button in corner with SoftDhara number and safe external attributes', () => {
    render(
      <LanguageProvider>
        <MarketingFooter />
      </LanguageProvider>,
    );

    const waButton = screen.getByRole('link', {
      name: /হোয়াটসঅ্যাপে যোগাযোগ করুন \(\+880 1886-177667\)/i,
    });
    expect(waButton.getAttribute('href')).toBe('https://wa.me/8801886177667');
    expect(waButton.getAttribute('target')).toBe('_blank');
    expect(waButton.getAttribute('rel')).toBe('noopener noreferrer');

    const mapFrame = screen.getByTitle('SoftDhara Office Location Map');
    expect(mapFrame.getAttribute('src')).toContain('25.7788213,88.9081076');
    expect(mapFrame.getAttribute('loading')).toBe('lazy');
  });
});
