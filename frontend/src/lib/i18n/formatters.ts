import type { Direction, Locale } from './types';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Converts Western digits (0-9) to Eastern Bengali digits (০-৯).
 */
export function toBengaliDigits(input: number | string): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (digit) => BENGALI_DIGITS[Number(digit)] || digit);
}

/**
 * Converts Western digits (0-9) to Arabic-Indic digits (٠-٩).
 */
export function toArabicDigits(input: number | string): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)] || digit);
}

/**
 * Formats digits according to the selected locale.
 */
export function formatDigits(input: number | string, locale: Locale = 'bn'): string {
  if (locale === 'bn') return toBengaliDigits(input);
  if (locale === 'ar') return toArabicDigits(input);
  return String(input);
}

/**
 * Determines text direction for layout (RTL for Arabic, LTR for Bengali and English).
 */
export function isRtlLocale(locale: Locale): boolean {
  return locale === 'ar';
}

export function getLocaleDirection(locale: Locale): Direction {
  return isRtlLocale(locale) ? 'rtl' : 'ltr';
}

/**
 * Formats a date specifically in the Asia/Dhaka time zone.
 */
export function formatDhakaDate(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
  locale: Locale = 'bn',
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  const intlLocale = locale === 'bn' ? 'bn-BD' : locale === 'ar' ? 'ar-SA' : 'en-US';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
  };

  const formatted = new Intl.DateTimeFormat(intlLocale, defaultOptions).format(d);
  return locale === 'bn' ? toBengaliDigits(formatted) : formatted;
}

/**
 * Returns `YYYY-MM-DD` for the given instant in the `Asia/Dhaka` time zone.
 * Avoids the UTC-6h midnight drift of `new Date().toISOString().slice(0, 10)`.
 */
export function getDhakaDateIso(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  if (!year || !month || !day) return '';
  return `${year}-${month}-${day}`;
}

/**
 * Returns `YYYY-MM` for the given instant in the `Asia/Dhaka` time zone.
 */
export function getDhakaMonthIso(date: Date | string | number = new Date()): string {
  const iso = getDhakaDateIso(date);
  return iso ? iso.slice(0, 7) : '';
}

/**
 * Formats a date using the Islamic (Hijri) calendar.
 */
export function formatHijriDate(date: Date | string | number, locale: Locale = 'bn'): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  const intlLocale = locale === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-u-ca-islamic-umalqura';

  const formatter = new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formatted = formatter.format(d);
  if (locale === 'bn') {
    return toBengaliDigits(formatted);
  }
  return formatted;
}

/**
 * Formats minor units (poisha / cents) into Bangladeshi Taka (BDT ৳).
 * Enforces integer minor units arithmetic.
 */
export function formatBDT(amountInMinorUnits: number | bigint, locale: Locale = 'bn'): string {
  const units = BigInt(amountInMinorUnits);
  const isNegative = units < 0n;
  const absUnits = isNegative ? -units : units;

  const whole = absUnits / 100n;
  const fraction = absUnits % 100n;

  const fractionStr = fraction.toString().padStart(2, '0');
  const amountStr = `${isNegative ? '-' : ''}${whole}.${fractionStr}`;

  if (locale === 'bn') {
    return `৳ ${toBengaliDigits(amountStr)}`;
  }
  if (locale === 'ar') {
    return `${toArabicDigits(amountStr)} د.ب`;
  }
  return `BDT ${amountStr}`;
}
