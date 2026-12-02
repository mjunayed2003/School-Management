'use client';

import React, { useState } from 'react';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface HijriDateToggleProps {
  gregorianDate?: Date | string;
  className?: string;
  showToggle?: boolean;
}

/**
 * Calculates Tabular Islamic Hijri date from Gregorian date.
 * Gregorian remains the authoritative stored value in database.
 */
export function getTabularHijriDate(dateInput: Date | string = new Date()): {
  day: number;
  month: number;
  year: number;
  monthNameEn: string;
  monthNameBn: string;
  monthNameAr: string;
  formattedEn: string;
  formattedBn: string;
  formattedAr: string;
} {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const validDate = isNaN(d.getTime()) ? new Date() : d;

  const HIJRI_MONTHS_EN = [
    'Muharram',
    'Safar',
    "Rabi' al-Awwal",
    "Rabi' al-Thani",
    'Jumada al-Awwal',
    'Jumada al-Thani',
    'Rajab',
    "Sha'ban",
    'Ramadan',
    'Shawwal',
    "Dhu al-Qi'dah",
    'Dhu al-Hijjah',
  ];

  const HIJRI_MONTHS_BN = [
    'মুহাররম',
    'সফর',
    'রবিউল আউয়াল',
    'রবিউস সানি',
    'জমাদিউল আউয়াল',
    'জমাদিউস সানি',
    'রজব',
    'শাবান',
    'রমাদান',
    'শাওয়াল',
    'জিলকদ',
    'জিলহজ',
  ];

  const HIJRI_MONTHS_AR = [
    'محرم',
    'صفر',
    'ربيع الأول',
    'ربيع الثاني',
    'جمادى الأولى',
    'جمادى الآخرة',
    'رجب',
    'شعبان',
    'رمضان',
    'شوال',
    'ذو القعدة',
    'ذو الحجة',
  ];

  // Julian day number calculation
  let m = validDate.getUTCMonth() + 1;
  let y = validDate.getUTCFullYear();
  const day = validDate.getUTCDate();

  if (m <= 2) {
    y -= 1;
    m += 12;
  }

  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;

  // Epoch of Hijri calendar: JD 1948439.5
  const epoch = 1948439.5;
  const l = Math.floor(jd - epoch) + 10632;
  const n = Math.floor((l - 1) / 10631);
  const lPrime = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - lPrime) / 5316) * Math.floor((50 * lPrime) / 17719) +
    Math.floor(lPrime / 5670) * Math.floor((43 * lPrime) / 15238);
  const lDoublePrime =
    lPrime -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hijriMonth = Math.floor((24 * lDoublePrime) / 709);
  const hijriDay = lDoublePrime - Math.floor((709 * hijriMonth) / 24);
  const hijriYear = 30 * n + j - 30;

  const monthIdx = Math.max(0, Math.min(11, hijriMonth - 1));
  const monthNameEn = HIJRI_MONTHS_EN[monthIdx] || 'Muharram';
  const monthNameBn = HIJRI_MONTHS_BN[monthIdx] || 'মুহাররম';
  const monthNameAr = HIJRI_MONTHS_AR[monthIdx] || 'محرم';

  const toBnDigits = (num: number) =>
    num.toString().replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[parseInt(digit, 10)] || digit);

  return {
    day: hijriDay,
    month: hijriMonth,
    year: hijriYear,
    monthNameEn,
    monthNameBn,
    monthNameAr,
    formattedEn: `${hijriDay} ${monthNameEn}, ${hijriYear} AH`,
    formattedBn: `${toBnDigits(hijriDay)} ${monthNameBn}, ${toBnDigits(hijriYear)} হিজরি`,
    formattedAr: `${hijriDay} ${monthNameAr} ${hijriYear} هـ`,
  };
}

export function HijriDateToggle({
  gregorianDate = new Date(),
  className = '',
  showToggle = true,
}: HijriDateToggleProps) {
  const { locale, bi } = useDashboardI18n();
  const [viewMode, setViewMode] = useState<'both' | 'hijri' | 'gregorian'>('both');

  const dateObj = typeof gregorianDate === 'string' ? new Date(gregorianDate) : gregorianDate;
  const hijri = getTabularHijriDate(dateObj);
  const formattedHijri = locale === 'bn' ? hijri.formattedBn : hijri.formattedEn;

  const formattedGregorian = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <div
      className={`inline-flex items-center gap-2 p-1.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-xs ${className}`}
    >
      <span className="text-emerald-800 font-medium flex items-center gap-1.5">
        <span className="text-sm">🌙</span>
        {viewMode === 'gregorian' && (
          <span title={bi('Gregorian Date', 'গ্রেগোরিয়ান তারিখ')}>
            {formattedGregorian} {bi('(Gregorian)', '(ইংরেজি)')}
          </span>
        )}
        {viewMode === 'hijri' && (
          <span title={bi('Hijri Date', 'হিজরি তারিখ')} className="font-semibold text-emerald-900">
            {formattedHijri}
          </span>
        )}
        {viewMode === 'both' && (
          <span className="flex items-center gap-1.5">
            <strong className="text-emerald-900">{formattedHijri}</strong>
            <span className="text-slate-400">|</span>
            <span className="text-slate-600">{formattedGregorian}</span>
          </span>
        )}
      </span>

      {showToggle && (
        <button
          type="button"
          onClick={() =>
            setViewMode((prev) =>
              prev === 'both' ? 'hijri' : prev === 'hijri' ? 'gregorian' : 'both',
            )
          }
          className="text-[10px] bg-white border border-emerald-300 text-emerald-800 px-2 py-0.5 rounded shadow-xs hover:bg-emerald-100 transition"
          title={bi('Switch calendar view', 'ক্যালেন্ডার প্রদর্শন পরিবর্তন করুন')}
        >
          {viewMode === 'both'
            ? bi('Hijri Only', 'হিজরি শুধু')
            : viewMode === 'hijri'
              ? bi('Gregorian Only', 'ইংরেজি শুধু')
              : bi('Both Dates', 'উভয় তারিখ')}
        </button>
      )}
    </div>
  );
}
