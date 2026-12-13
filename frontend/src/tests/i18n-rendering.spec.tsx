import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import {
  toBengaliDigits,
  toArabicDigits,
  formatDhakaDate,
  getDhakaDateIso,
  getDhakaMonthIso,
  formatBDT,
  isRtlLocale,
} from '../lib/i18n/formatters';
import { I18nProvider, useI18n } from '../lib/i18n/i18n-context';

function TestI18nComponent() {
  const { t, locale, setLocale, dir, formatDigits, formatDate, formatCurrency } = useI18n();

  return (
    <div dir={dir} data-testid="i18n-container">
      <span data-testid="app-title">{t('common.appName')}</span>
      <span data-testid="formatted-number">{formatDigits('12345')}</span>
      <span data-testid="formatted-date">{formatDate(new Date('2026-11-17T03:30:00Z'))}</span>
      <span data-testid="formatted-bdt">{formatCurrency(250000)}</span>
      <span data-testid="current-dir">{dir}</span>
      <span data-testid="current-locale">{locale}</span>

      <button type="button" onClick={() => setLocale('ar')} data-testid="switch-to-ar">
        Switch to Arabic
      </button>
      <button type="button" onClick={() => setLocale('en')} data-testid="switch-to-en">
        Switch to English
      </button>
    </div>
  );
}

describe('i18n and RTL Rendering', () => {
  describe('Formatters', () => {
    it('accurately converts digits to Bengali Unicode characters', () => {
      expect(toBengaliDigits(0)).toBe('০');
      expect(toBengaliDigits(1234567890)).toBe('১২৩৪৫৬৭৮৯০');
      expect(toBengaliDigits('Roll: 42')).toBe('Roll: ৪২');
    });

    it('accurately converts digits to Arabic numerals', () => {
      expect(toArabicDigits(0)).toBe('٠');
      expect(toArabicDigits(1234567890)).toBe('١٢٣٤٥٦٧٨٩٠');
    });

    it('formats dates in Asia/Dhaka time zone strictly', () => {
      // 2026-11-17 00:00 UTC = 2026-11-17 06:00 Dhaka
      const utcDate = new Date('2026-11-17T00:00:00Z');
      const formattedBn = formatDhakaDate(
        utcDate,
        { day: 'numeric', month: 'numeric', year: 'numeric' },
        'bn',
      );
      expect(formattedBn).toContain('১৭');
      expect(formattedBn).toContain('২০২৬');

      const formattedEn = formatDhakaDate(
        utcDate,
        { day: 'numeric', month: 'numeric', year: 'numeric' },
        'en',
      );
      expect(formattedEn).toContain('17');
      expect(formattedEn).toContain('2026');
    });

    it('returns Asia/Dhaka YYYY-MM-DD and YYYY-MM across UTC midnight boundary', () => {
      // 2026-12-13 20:00 UTC = 2026-12-14 02:00 Asia/Dhaka (next day)
      expect(getDhakaDateIso('2026-12-13T20:00:00Z')).toBe('2026-12-14');
      expect(getDhakaMonthIso('2026-12-31T20:00:00Z')).toBe('2027-01');
      expect(getDhakaDateIso('invalid-date')).toBe('');
    });

    it('formats integer minor units as Bangladeshi Taka', () => {
      expect(formatBDT(250000, 'bn')).toBe('৳ ২৫০০.০০');
      expect(formatBDT(15050, 'en')).toBe('BDT 150.50');
      expect(formatBDT(-5000, 'bn')).toBe('৳ -৫০.০০');
    });

    it('identifies RTL text direction correctly', () => {
      expect(isRtlLocale('ar')).toBe(true);
      expect(isRtlLocale('bn')).toBe(false);
      expect(isRtlLocale('en')).toBe(false);
    });
  });

  describe('React Component Rendering & Locale Switching', () => {
    it('renders Bangla by default with LTR layout', () => {
      render(
        <I18nProvider initialLocale="bn">
          <TestI18nComponent />
        </I18nProvider>,
      );

      expect(screen.getByTestId('app-title').textContent).toBe('স্মার্ট ক্যাম্পাস');
      expect(screen.getByTestId('formatted-number').textContent).toBe('১২৩৪৫');
      expect(screen.getByTestId('formatted-bdt').textContent).toBe('৳ ২৫০০.০০');
      expect(screen.getByTestId('current-dir').textContent).toBe('ltr');
      expect(screen.getByTestId('i18n-container').getAttribute('dir')).toBe('ltr');
    });

    it('switches to Arabic with RTL direction and Arabic catalog', async () => {
      render(
        <I18nProvider initialLocale="bn">
          <TestI18nComponent />
        </I18nProvider>,
      );

      const switchBtn = screen.getByTestId('switch-to-ar');
      await act(async () => {
        switchBtn.click();
      });

      expect(screen.getByTestId('app-title').textContent).toBe('الحرم الذكي');
      expect(screen.getByTestId('formatted-number').textContent).toBe('١٢٣٤٥');
      expect(screen.getByTestId('current-dir').textContent).toBe('rtl');
      expect(screen.getByTestId('i18n-container').getAttribute('dir')).toBe('rtl');
      expect(screen.getByTestId('current-locale').textContent).toBe('ar');
    });
  });
});
