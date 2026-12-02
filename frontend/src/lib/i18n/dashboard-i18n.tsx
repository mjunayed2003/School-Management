'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useOptionalI18n } from './i18n-context';

export type DashboardLocale = 'en' | 'bn';

const STORAGE_KEY = 'sc_dashboard_locale';

interface DashboardLanguageContextValue {
  locale: DashboardLocale;
  setLocale: (locale: DashboardLocale) => void;
  toggleLocale: () => void;
  isEn: boolean;
  isBn: boolean;
  /**
   * Returns `en` when dashboard locale is English (default), or `bn` when switched to Bangla.
   */
  bi: (en: string, bn: string) => string;
}

const DashboardLanguageContext = createContext<DashboardLanguageContextValue | null>(null);

/**
 * Provides bilingual (English default / Bangla on toggle) state for all `/dashboard/**` routes.
 */
export function DashboardLanguageProvider({
  children,
  defaultLocale = 'en',
}: {
  children: React.ReactNode;
  defaultLocale?: DashboardLocale;
}) {
  const [locale, setLocaleState] = useState<DashboardLocale>(defaultLocale);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') {
        setLocaleState(saved);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const setLocale = useCallback((next: DashboardLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: DashboardLocale = prev === 'en' ? 'bn' : 'en';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const bi = useCallback(
    (en: string, bn: string) => (locale === 'bn' ? bn : en),
    [locale],
  );

  const value = useMemo<DashboardLanguageContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      isEn: locale === 'en',
      isBn: locale === 'bn',
      bi,
    }),
    [locale, setLocale, toggleLocale, bi],
  );

  return (
    <DashboardLanguageContext.Provider value={value}>
      {children}
    </DashboardLanguageContext.Provider>
  );
}

/**
 * Accesses the dashboard locale and `bi(en, bn)` translator.
 *
 * When used inside `DashboardLayout`, defaults to `'en'` and switches to `'bn'` via the header button.
 * When rendered standalone outside `DashboardLayout` (e.g. shared portal components or unit tests wrapped in `I18nProvider`),
 * mirrors `I18nContext.locale` (`'bn'` if `'bn'`, otherwise `'en'`).
 */
export function useDashboardI18n(): DashboardLanguageContextValue {
  const dashboardCtx = useContext(DashboardLanguageContext);
  const optionalI18n = useOptionalI18n();

  return useMemo<DashboardLanguageContextValue>(() => {
    if (dashboardCtx) {
      return dashboardCtx;
    }

    const fallbackLocale: DashboardLocale = optionalI18n?.locale === 'en' ? 'en' : 'bn';

    return {
      locale: fallbackLocale,
      setLocale: (next: DashboardLocale) => {
        optionalI18n?.setLocale(next);
      },
      toggleLocale: () => {
        optionalI18n?.setLocale(fallbackLocale === 'en' ? 'bn' : 'en');
      },
      isEn: fallbackLocale === 'en',
      isBn: fallbackLocale === 'bn',
      bi: (en: string, bn: string) => (fallbackLocale === 'bn' ? bn : en),
    };
  }, [dashboardCtx, optionalI18n]);
}
