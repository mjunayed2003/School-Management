'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMarketingLanguage } from '../context/language-context';

export function MarketingHeader() {
  const { locale, setLocale, t } = useMarketingLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { href: '/', label: locale === 'bn' ? 'হোম' : 'Home' },
    { href: '/features', label: t.navFeatures },
    { href: '/institutions', label: t.navInstitutions },
    { href: '/pricing', label: t.navPricing },
    { href: '/demo', label: t.navDemo },
    { href: '/contact', label: t.navContact },
  ];

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true;
    if (path !== '/' && pathname.startsWith(path)) return true;
    return false;
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xl shadow-md group-hover:scale-105 transition-transform">
              🎓
            </div>
            <div>
              <span className="font-extrabold text-slate-900 text-lg sm:text-xl tracking-tight block">
                {t.brandName}
              </span>
              <span className="text-[11px] text-slate-500 font-medium block -mt-1 hidden sm:block">
                {t.brandTagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  isActive(item.href)
                    ? 'text-emerald-700 bg-emerald-50'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Actions: Lang toggle & CTAs */}
          <div className="hidden sm:flex items-center space-x-3">
            {/* Language toggle */}
            <button
              type="button"
              onClick={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
              aria-label="Toggle language"
              className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors flex items-center space-x-1"
            >
              <span>🌐</span>
              <span>{t.langToggle}</span>
            </button>

            {/* Find institution / Login */}
            <Link
              href="/find-institution"
              className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-300 text-slate-800 bg-white hover:bg-slate-50 shadow-xs transition-all"
            >
              🔐 {t.navFindInstitution}
            </Link>

            {/* Primary CTA */}
            <Link
              href="/apply"
              className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all hover:shadow"
            >
              {t.navApply}
            </Link>
          </div>

          {/* Mobile Menu Hamburger */}
          <div className="flex items-center space-x-2 md:hidden">
            <button
              type="button"
              onClick={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
              className="px-2 py-1 text-xs font-bold rounded border border-slate-200 text-slate-700"
            >
              {locale === 'bn' ? 'EN' : 'বাং'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open mobile menu"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-6 space-y-2 shadow-lg">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2.5 rounded-lg text-base font-semibold ${
                isActive(item.href)
                  ? 'text-emerald-700 bg-emerald-50'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
            <Link
              href="/find-institution"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 rounded-xl border border-slate-300 font-bold text-sm text-slate-800 bg-white"
            >
              🔐 {t.navFindInstitution}
            </Link>
            <Link
              href="/apply"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              {t.navApply}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
