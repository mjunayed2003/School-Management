'use client';

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { Direction, Locale, Translations } from './types';
import bnTranslations from './locales/bn.json' with { type: 'json' };
import enTranslations from './locales/en.json' with { type: 'json' };
import arTranslations from './locales/ar.json' with { type: 'json' };
import {
  formatBDT,
  formatDhakaDate,
  formatDigits,
  formatHijriDate,
  getLocaleDirection,
} from './formatters';

const CATALOGS: Record<Locale, Translations> = {
  bn: bnTranslations as unknown as Translations,
  en: enTranslations as unknown as Translations,
  ar: arTranslations as unknown as Translations,
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  dir: Direction;
  t: (key: string, params?: Record<string, string | number>) => string;
  formatDigits: (input: number | string) => string;
  formatDate: (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  formatHijri: (date: Date | string | number) => string;
  formatCurrency: (minorUnits: number | bigint) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  initialLocale = 'bn',
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const dir = useMemo(() => getLocaleDirection(locale), [locale]);

  const setLocale = (newLocale: Locale) => {
    setLocaleState(newLocale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLocale;
      document.documentElement.dir = getLocaleDirection(newLocale);
      document.cookie = `app_locale=${newLocale}; path=/; max-age=31536000; SameSite=Lax`;
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const match = document.cookie.match(/(?:^|;\s*)app_locale=([^;]+)/);
      if (match && (match[1] === 'bn' || match[1] === 'en' || match[1] === 'ar')) {
        setLocaleState(match[1] as Locale);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
    }
  }, [locale, dir]);

  const t = useMemo(() => {
    return (key: string, params?: Record<string, string | number>): string => {
      const catalog = CATALOGS[locale] || CATALOGS.bn;
      const parts = key.split('.');
      let current: unknown = catalog;

      for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
          current = (current as Record<string, unknown>)[part];
        } else {
          current = undefined;
          break;
        }
      }

      let result = typeof current === 'string' ? current : key;

      if (params) {
        for (const [pKey, pVal] of Object.entries(params)) {
          result = result.replaceAll(`{${pKey}}`, String(pVal));
        }
      }

      return result;
    };
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      dir,
      t,
      formatDigits: (input) => formatDigits(input, locale),
      formatDate: (date, options) => formatDhakaDate(date, options, locale),
      formatHijri: (date) => formatHijriDate(date, locale),
      formatCurrency: (minorUnits) => formatBDT(minorUnits, locale),
    }),
    [locale, dir, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}

export function useOptionalI18n(): I18nContextValue | null {
  return useContext(I18nContext);
}
