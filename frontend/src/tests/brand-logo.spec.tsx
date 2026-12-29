import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  BrandLogo,
  DEFAULT_PLATFORM_LOGO_URL,
  resolveSafeLogoUrl,
} from '@/components/ui/brand-logo';
import { MarketingHeader } from '@/app/(marketing)/components/marketing-header';
import { MarketingFooter } from '@/app/(marketing)/components/marketing-footer';
import { LanguageProvider } from '@/app/(marketing)/context/language-context';
import { DEFAULT_BRANDING } from '@/lib/branding/branding.types';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('BrandLogo & Platform Logo Setup', () => {
  it('resolves safe relative and https URLs while rejecting unsafe URL schemes', () => {
    expect(resolveSafeLogoUrl(undefined)).toBe(DEFAULT_PLATFORM_LOGO_URL);
    expect(resolveSafeLogoUrl('')).toBe(DEFAULT_PLATFORM_LOGO_URL);
    expect(resolveSafeLogoUrl('/branding/assets/school.png')).toBe('/branding/assets/school.png');
    expect(resolveSafeLogoUrl('https://cdn.example.com/logo.png')).toBe(
      'https://cdn.example.com/logo.png',
    );

    // Negative security checks: reject XSS/unsafe/protocol-relative schemes
    expect(resolveSafeLogoUrl('javascript:alert(1)')).toBe(DEFAULT_PLATFORM_LOGO_URL);
    expect(resolveSafeLogoUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBe(
      DEFAULT_PLATFORM_LOGO_URL,
    );
    expect(resolveSafeLogoUrl('//evil.example.com/logo.png')).toBe(DEFAULT_PLATFORM_LOGO_URL);
    expect(resolveSafeLogoUrl('not a url')).toBe(DEFAULT_PLATFORM_LOGO_URL);
  });

  it('falls back to default platform logo then initial badge on image error', () => {
    render(
      <BrandLogo
        src="/branding/assets/missing-logo.png"
        alt="Test School"
        fallbackText="T"
        testId="test-logo"
      />,
    );

    const img = screen.getByTestId('test-logo') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/branding/assets/missing-logo.png');

    // First error falls back to DEFAULT_PLATFORM_LOGO_URL
    fireEvent.error(img);
    expect((screen.getByTestId('test-logo') as HTMLImageElement).getAttribute('src')).toBe(
      DEFAULT_PLATFORM_LOGO_URL,
    );

    // Second error falls back to initial badge
    fireEvent.error(screen.getByTestId('test-logo'));
    const fallbackEl = screen.getByTestId('test-logo');
    expect(fallbackEl.tagName).toBe('DIV');
    expect(fallbackEl.textContent).toBe('T');
  });

  it('renders the platform logo image in MarketingHeader and MarketingFooter', () => {
    render(
      <LanguageProvider>
        <MarketingHeader />
        <MarketingFooter />
      </LanguageProvider>,
    );

    const headerLogo = screen.getByTestId('marketing-header-logo') as HTMLImageElement;
    const footerLogo = screen.getByTestId('marketing-footer-logo') as HTMLImageElement;
    expect(headerLogo.tagName).toBe('IMG');
    expect(headerLogo.getAttribute('src')).toBe(DEFAULT_PLATFORM_LOGO_URL);
    expect(footerLogo.tagName).toBe('IMG');
    expect(footerLogo.getAttribute('src')).toBe(DEFAULT_PLATFORM_LOGO_URL);
  });

  it('configures default branding logoUrl and faviconUrl', () => {
    expect(DEFAULT_BRANDING.logoUrl).toBe('/images/default-logo.svg');
    expect(DEFAULT_BRANDING.faviconUrl).toBe('/favicon.ico');
  });
});
