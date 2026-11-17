'use client';

import React from 'react';
import Link from 'next/link';
import { useBranding } from '../../lib/branding/branding-context.js';
import { useI18n } from '../../lib/i18n/i18n-context.js';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { branding } = useBranding();
  const { locale, setLocale } = useI18n();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Public Header */}
      <header className="border-b border-slate-200 bg-white shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-9 h-9 rounded-lg bg-brand-primary flex items-center justify-center text-white font-bold text-lg shadow-sm">
              {branding.shortName.charAt(0)}
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base block leading-tight">
                {branding.name}
              </span>
              <span className="text-[11px] text-slate-500 font-medium block">
                {branding.shortName}
              </span>
            </div>
          </Link>

          {/* Language Switcher */}
          <div className="flex items-center space-x-2 rtl:space-x-reverse text-xs">
            <button
              type="button"
              onClick={() => setLocale('bn')}
              className={`px-2 py-1 rounded transition-colors ${
                locale === 'bn'
                  ? 'bg-brand-primary text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2 py-1 rounded transition-colors ${
                locale === 'en'
                  ? 'bg-brand-primary text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLocale('ar')}
              className={`px-2 py-1 rounded transition-colors ${
                locale === 'ar'
                  ? 'bg-brand-primary text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              العربية
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      {/* Public Footer */}
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} {branding.name}. সর্বস্বত্ব সংরক্ষিত।
      </footer>
    </div>
  );
}
