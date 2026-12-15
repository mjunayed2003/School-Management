import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MarketingHome } from '../app/(marketing)/components/marketing-home';
import { LanguageProvider } from '../app/(marketing)/context/language-context';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

describe('Marketing Homepage Enterprise Design', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders editorial hero, portal quick-access validation, interactive category tabs, and language toggle', () => {
    render(
      <LanguageProvider>
        <MarketingHome />
      </LanguageProvider>,
    );

    const hero = screen.getByTestId('marketing-hero');
    expect(hero.textContent).toContain('বাংলাদেশের শিক্ষাপ্রতিষ্ঠানের জন্য');
    expect(hero.textContent).toContain('PostgreSQL RLS + AES-256');
    expect(screen.getAllByText('স্মার্ট এডুকেশন').length).toBeGreaterThan(0);

    // Subdomain quick-access validates empty input cleanly
    fireEvent.click(screen.getByRole('button', { name: /পোর্টালে প্রবেশ করুন/i }));
    expect(screen.getByRole('alert').textContent).toContain('সঠিক সাবডোমেইন');

    // Interactive institution category tabs switch content cleanly
    fireEvent.click(screen.getByRole('tab', { name: 'মাদরাসা' }));
    expect(screen.getByText(/হিফজ ও নাজেরা/i)).toBeTruthy();

    // Toggle to English cleanly
    fireEvent.click(screen.getByTestId('marketing-lang-toggle'));
    expect(hero.textContent).toContain('Institutional Management Software Built');
    expect(hero.textContent).toContain('Deploy for Your Campus');
    expect(hero.textContent).toContain('bKash · Nagad · Rocket');
    expect(screen.getAllByText('Smart Education').length).toBeGreaterThan(0);
  });
});
