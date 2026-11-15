import { Injectable } from '@nestjs/common';
import { arCatalog } from './catalogs/ar.js';
import { bnCatalog } from './catalogs/bn.js';
import { enCatalog } from './catalogs/en.js';

export type SupportedLocale = 'bn' | 'en' | 'ar';

export const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
export const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export const BANGLA_GREGORIAN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const ARABIC_GREGORIAN_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export const HIJRI_MONTHS = [
  { bn: 'মুহররম', ar: 'محرم', en: 'Muharram' },
  { bn: 'সফর', ar: 'صفر', en: 'Safar' },
  { bn: 'রবিউল আউয়াল', ar: 'ربيع الأول', en: "Rabi' al-Awwal" },
  { bn: 'রবিউস সানি', ar: 'ربيع الثاني', en: "Rabi' al-Thani" },
  { bn: 'জমাদিউল আউয়াল', ar: 'جمادى الأولى', en: 'Jumada al-Awwal' },
  { bn: 'জমাদিউস সানি', ar: 'جمادى الآخرة', en: 'Jumada al-Thani' },
  { bn: 'রজব', ar: 'رجب', en: 'Rajab' },
  { bn: 'শাবান', ar: 'شعبان', en: "Sha'ban" },
  { bn: 'রমজান', ar: 'رمضان', en: 'Ramadan' },
  { bn: 'শাওয়াল', ar: 'شوال', en: 'Shawwal' },
  { bn: 'জিলকদ', ar: 'ذو القعدة', en: "Dhu al-Qi'dah" },
  { bn: 'জিলহজ', ar: 'ذو الحجة', en: 'Dhu al-Hijjah' },
];

@Injectable()
export class I18nService {
  private readonly catalogs = {
    bn: bnCatalog,
    en: enCatalog,
    ar: arCatalog,
  };

  /**
   * Translates a dot-separated message key into the target locale.
   */
  t(key: string, params?: Record<string, string | number>, locale: SupportedLocale = 'bn'): string {
    const catalog = this.catalogs[locale] || this.catalogs.bn;
    const parts = key.split('.');

    let current: any = catalog;
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        // Fall back to English
        let fallback: any = this.catalogs.en;
        for (const fbPart of parts) {
          if (fallback && typeof fallback === 'object' && fbPart in fallback) {
            fallback = fallback[fbPart];
          } else {
            return key;
          }
        }
        current = fallback;
        break;
      }
    }

    if (typeof current !== 'string') {
      return key;
    }

    if (!params) return current;

    return current.replace(/\{(\w+)\}/g, (_, paramName) => {
      return paramName in params ? String(params[paramName]) : `{${paramName}}`;
    });
  }

  /**
   * Converts Western Arabic digits (0-9) to Bangla digits (০-৯).
   */
  toBanglaDigits(input: number | string | bigint): string {
    const str = input.toString();
    return str.replace(/\d/g, (d) => BANGLA_DIGITS[parseInt(d, 10)] ?? d);
  }

  /**
   * Converts Western Arabic digits (0-9) to Eastern Arabic digits (٠-٩).
   */
  toArabicDigits(input: number | string | bigint): string {
    const str = input.toString();
    return str.replace(/\d/g, (d) => ARABIC_DIGITS[parseInt(d, 10)] ?? d);
  }

  /**
   * Converts Bangla digits (০-৯) to Western Arabic digits (0-9).
   */
  fromBanglaDigits(input: string): string {
    return input.replace(/[০-৯]/g, (d) => {
      const idx = BANGLA_DIGITS.indexOf(d);
      return idx !== -1 ? String(idx) : d;
    });
  }

  /**
   * Formats a number with South Asian / Bangladeshi comma separation (e.g. 12,34,567).
   */
  formatBanglaNumber(num: number | bigint): string {
    const isNegative = num < 0n;
    const absVal = isNegative ? -BigInt(num) : BigInt(num);
    const str = absVal.toString();

    if (str.length <= 3) {
      const formatted = isNegative ? `-${str}` : str;
      return this.toBanglaDigits(formatted);
    }

    const lastThree = str.slice(-3);
    const otherDigits = str.slice(0, -3);

    const formattedOther = otherDigits.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    const formatted = `${formattedOther},${lastThree}`;
    const withSign = isNegative ? `-${formatted}` : formatted;

    return this.toBanglaDigits(withSign);
  }

  /**
   * Formats poisha (minor units) to BDT currency in Bangla.
   * e.g. 125050n -> "৳ ১,২৫০.৫০"
   */
  formatBanglaCurrency(poisha: bigint | number, symbol = '৳'): string {
    const b = BigInt(poisha);
    const isNegative = b < 0n;
    const absPoisha = isNegative ? -b : b;

    const taka = absPoisha / 100n;
    const remPoisha = absPoisha % 100n;

    const takaFormatted = this.formatBanglaNumber(taka);
    const poishaFormatted = this.toBanglaDigits(remPoisha.toString().padStart(2, '0'));

    const res = `${symbol} ${takaFormatted}.${poishaFormatted}`;
    return isNegative ? `-${res}` : res;
  }

  /**
   * Formats a date into Asia/Dhaka timezone.
   */
  formatDateInDhaka(
    dateInput: Date | string,
    format: 'short' | 'medium' | 'long' = 'medium',
    locale: SupportedLocale = 'bn',
  ): string {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

    // Shift to Asia/Dhaka (+06:00)
    const dhakaMs = date.getTime() + 6 * 60 * 60 * 1000;
    const d = new Date(dhakaMs);

    const day = d.getUTCDate();
    const monthIdx = d.getUTCMonth(); // 0..11
    const year = d.getUTCFullYear();

    if (locale === 'bn') {
      const bnDay = this.toBanglaDigits(day);
      const bnYear = this.toBanglaDigits(year);
      const bnMonth = BANGLA_GREGORIAN_MONTHS[monthIdx];

      if (format === 'short') {
        const bnMonthNum = this.toBanglaDigits((monthIdx + 1).toString().padStart(2, '0'));
        return `${bnDay}/${bnMonthNum}/${bnYear}`;
      }
      return `${bnDay} ${bnMonth} ${bnYear}`;
    }

    if (locale === 'ar') {
      const arDay = this.toArabicDigits(day);
      const arYear = this.toArabicDigits(year);
      const arMonth = ARABIC_GREGORIAN_MONTHS[monthIdx];

      if (format === 'short') {
        const arMonthNum = this.toArabicDigits((monthIdx + 1).toString().padStart(2, '0'));
        return `${arDay}/${arMonthNum}/${arYear}`;
      }
      return `${arDay} ${arMonth} ${arYear}`;
    }

    // Default 'en'
    const enMonthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    if (format === 'short') {
      const enMonthNum = (monthIdx + 1).toString().padStart(2, '0');
      return `${day.toString().padStart(2, '0')}/${enMonthNum}/${year}`;
    }
    return `${day} ${enMonthNames[monthIdx]} ${year}`;
  }

  /**
   * Converts a Gregorian date to tabular Hijri calendar date.
   */
  gregorianToHijri(dateInput: Date | string): {
    year: number;
    month: number;
    day: number;
    monthNameBn: string;
    monthNameAr: string;
    monthNameEn: string;
    formattedBn: string;
    formattedAr: string;
  } {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();

    // Compute Julian Day Number
    const a = Math.floor((14 - m) / 12);
    const yr = y + 4800 - a;
    const mo = m + 12 * a - 3;

    const jdn =
      d +
      Math.floor((153 * mo + 2) / 5) +
      365 * yr +
      Math.floor(yr / 4) -
      Math.floor(yr / 100) +
      Math.floor(yr / 400) -
      32045;

    // Convert JDN to Hijri
    // Islamic epoch: 1948439.5 JD (July 16, 622 CE)
    const l = jdn - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;

    const j =
      Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
      Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);

    const l3 =
      l2 -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;

    const hijriMonth = Math.floor((24 * l3) / 709);
    const hijriDay = l3 - Math.floor((709 * hijriMonth) / 24);
    const hijriYear = 30 * n + j - 30;

    const monthMeta = HIJRI_MONTHS[hijriMonth - 1] ?? {
      bn: 'অজানা',
      ar: 'غير معروف',
      en: 'Unknown',
    };

    const formattedBn = `${this.toBanglaDigits(hijriDay)} ${monthMeta.bn} ${this.toBanglaDigits(hijriYear)} হিজরি`;
    const formattedAr = `${this.toArabicDigits(hijriDay)} ${monthMeta.ar} ${this.toArabicDigits(hijriYear)} هـ`;

    return {
      year: hijriYear,
      month: hijriMonth,
      day: hijriDay,
      monthNameBn: monthMeta.bn,
      monthNameAr: monthMeta.ar,
      monthNameEn: monthMeta.en,
      formattedBn,
      formattedAr,
    };
  }
}
