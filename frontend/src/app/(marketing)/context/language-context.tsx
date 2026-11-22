'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getTranslation, MARKETING_TRANSLATIONS } from '../i18n';
import type { MarketingLocale } from '../types';

export type MarketingTranslations = Record<keyof (typeof MARKETING_TRANSLATIONS)['bn'], string>;

interface LanguageContextType {
  locale: MarketingLocale;
  setLocale: (locale: MarketingLocale) => void;
  t: MarketingTranslations;
}

const LanguageContext = createContext<LanguageContextType>({
  locale: 'bn',
  setLocale: () => {},
  t: MARKETING_TRANSLATIONS.bn as MarketingTranslations,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<MarketingLocale>('bn');

  // Load preferred language from localStorage if available
  useEffect(() => {
    try {
      const saved = localStorage.getItem('sc_marketing_lang');
      if (saved === 'en' || saved === 'bn') {
        setLocaleState(saved);
      }
    } catch {
      // In private browsing or when storage disabled
    }
  }, []);

  const setLocale = (newLocale: MarketingLocale) => {
    setLocaleState(newLocale);
    try {
      localStorage.setItem('sc_marketing_lang', newLocale);
    } catch {
      // Ignore storage errors
    }
  };

  const t = getTranslation(locale) as MarketingTranslations;

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t }}>{children}</LanguageContext.Provider>
  );
}

export function useMarketingLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useMarketingLanguage must be used within a LanguageProvider');
  }
  return context;
}
