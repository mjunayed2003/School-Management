import { describe, expect, it } from 'vitest';
import { I18nService } from '../i18n.service.js';

describe('i18n Service, Bangla Digits & Hijri Conversion (backend/src/core/i18n)', () => {
  const i18n = new I18nService();

  // ============================================================================
  // 1. Message Catalogs & Interpolation
  // ============================================================================
  describe('1. Message Catalogs & Parameter Interpolation', () => {
    it('translates messages with variable interpolation in Bangla and English', () => {
      const bnWelcome = i18n.t('emails.welcome', {}, 'bn');
      expect(bnWelcome).toContain('স্বাগতম');

      const enFee = i18n.t(
        'emails.feeReminder',
        { studentName: 'Rahim', month: 'March', amount: '2500', dueDate: '15 March 2026' },
        'en',
      );
      expect(enFee).toBe(
        'Dear Guardian, outstanding fee of BDT 2500 for Rahim (March) is due on 15 March 2026.',
      );
    });

    it('falls back to English when a key is missing in another language', () => {
      const text = i18n.t('nonexistent.key', {}, 'bn');
      expect(text).toBe('nonexistent.key');
    });
  });

  // ============================================================================
  // 2. Bangla Digit & Number Formatting
  // ============================================================================
  describe('2. Bangla Digit Formatting Helpers', () => {
    it('converts Western Arabic digits to Bangla digits', () => {
      expect(i18n.toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
      expect(i18n.toBanglaDigits(2026)).toBe('২০২৬');
      expect(i18n.toBanglaDigits(500000n)).toBe('৫০০০০০');
    });

    it('converts Bangla digits back to Western Arabic digits', () => {
      expect(i18n.fromBanglaDigits('০১২৩৪৫৬৭৮৯')).toBe('0123456789');
      expect(i18n.fromBanglaDigits('২০২৬')).toBe('2026');
    });

    it('formats numbers with South Asian / Bangladeshi comma separators (Lakh, Crore)', () => {
      // 1 thousand: 1,000
      expect(i18n.formatBanglaNumber(1000)).toBe('১,০০০');
      // 1 Lakh: 1,00,000
      expect(i18n.formatBanglaNumber(100000)).toBe('১,০০,০০০');
      // 1 Crore: 1,00,00,000
      expect(i18n.formatBanglaNumber(10000000)).toBe('১,০০,০০,০০০');
      // 1 Crore 23 Lakh 45 Thousand 678
      expect(i18n.formatBanglaNumber(12345678)).toBe('১,২৩,৪৫,৬৭৮');
    });

    it('formats poisha (minor units) to BDT currency in Bangla', () => {
      // 1,250.50 BDT = 125050 poisha
      expect(i18n.formatBanglaCurrency(125050n)).toBe('৳ ১,২৫০.৫০');
      // 5,000.00 BDT = 500000 poisha
      expect(i18n.formatBanglaCurrency(500000n)).toBe('৳ ৫,০০০.০০');
      // Zero poisha
      expect(i18n.formatBanglaCurrency(0n)).toBe('৳ ০.০০');
    });
  });

  // ============================================================================
  // 3. Date Formatting in Asia/Dhaka
  // ============================================================================
  describe('3. Date Formatting in Asia/Dhaka Timezone', () => {
    it('formats dates in Asia/Dhaka with Bangla month names', () => {
      // 2026-11-15T10:00:00Z is 2026-11-15 16:00 in Dhaka (+06:00)
      const date = new Date('2026-11-15T10:00:00Z');
      const formattedBn = i18n.formatDateInDhaka(date, 'medium', 'bn');

      expect(formattedBn).toBe('১৫ নভেম্বর ২০২৬');
    });

    it('formats short dates with Bangla digits and slash separators', () => {
      const date = new Date('2026-03-26T00:00:00Z');
      const formattedShort = i18n.formatDateInDhaka(date, 'short', 'bn');

      expect(formattedShort).toBe('২৬/০৩/২০২৬');
    });

    it('formats dates in English locale', () => {
      const date = new Date('2026-11-15T10:00:00Z');
      const formattedEn = i18n.formatDateInDhaka(date, 'medium', 'en');

      expect(formattedEn).toContain('Nov');
      expect(formattedEn).toContain('2026');
    });
  });

  // ============================================================================
  // 4. Hijri Date Conversion
  // ============================================================================
  describe('4. Hijri Date Conversion (Madrasa Feature)', () => {
    it('converts known Gregorian dates to tabular Hijri dates accurately', () => {
      // 1. Ramadan 1445 AH: 12 March 2024
      const ramadanDate = new Date('2024-03-12T00:00:00Z');
      const ramadanResult = i18n.gregorianToHijri(ramadanDate);
      expect(ramadanResult.year).toBe(1445);
      expect(ramadanResult.month).toBe(9); // Ramadan is month 9
      expect(ramadanResult.monthNameBn).toBe('রমজান');
      expect(ramadanResult.monthNameEn).toBe('Ramadan');

      // 2. Shawwal (Eid-ul-Fitr) 1445 AH: 10 April 2024
      const eidDate = new Date('2024-04-10T00:00:00Z');
      const eidResult = i18n.gregorianToHijri(eidDate);
      expect(eidResult.year).toBe(1445);
      expect(eidResult.month).toBe(10); // Shawwal is month 10
      expect(eidResult.monthNameBn).toBe('শাওয়াল');
      expect(eidResult.monthNameEn).toBe('Shawwal');

      // 3. Rajab 1446 AH: 1 January 2025
      const rajabDate = new Date('2025-01-01T00:00:00Z');
      const rajabResult = i18n.gregorianToHijri(rajabDate);
      expect(rajabResult.year).toBe(1446);
      expect(rajabResult.month).toBe(7); // Rajab is month 7
      expect(rajabResult.monthNameBn).toBe('রজব');
      expect(rajabResult.monthNameEn).toBe('Rajab');
    });

    it('returns structured formatted strings in both Bangla and English', () => {
      const ramadanDate = new Date('2024-03-12T00:00:00Z');
      const res = i18n.gregorianToHijri(ramadanDate);

      expect(res.formattedBn).toContain('রমজান ১৪৪৫ হিজরি');
      expect(res.formattedEn).toContain('Ramadan 1445 AH');
    });
  });
});
