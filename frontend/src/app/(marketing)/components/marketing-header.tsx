'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useMarketingLanguage } from '../context/language-context';

export function MarketingHeader() {
  const { locale, setLocale, t } = useMarketingLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname() ?? '/';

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
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 font-bengali">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Mark */}
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <BrandLogo
              alt={t.brandName}
              className="w-12 h-12 sm:w-14 sm:h-14"
              testId="marketing-header-logo"
            />
            <div className="leading-tight">
              <span className="font-bold text-slate-950 text-[15px] tracking-tight block whitespace-nowrap">
                {t.brandName}
              </span>
              <span className="text-[11px] text-slate-500 hidden lg:block whitespace-nowrap">
                {t.brandTagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label={locale === 'bn' ? 'প্রধান ন্যাভিগেশন' : 'Primary navigation'}
            className="hidden md:flex items-center gap-6 h-full"
          >
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`h-full inline-flex items-center text-[13px] whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-[#1B5E20] text-slate-950 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-950 font-medium'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
              aria-label="Toggle language"
              data-testid="marketing-lang-toggle"
              className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {locale === 'bn' ? 'English' : 'বাংলা'}
            </button>

            <Link
              href="/find-institution"
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap"
            >
              {t.navFindInstitution}
            </Link>

            <Link
              href="/apply"
              className="px-4 py-2 text-xs font-semibold rounded bg-[#1B5E20] hover:bg-[#154A19] text-white transition-colors whitespace-nowrap"
            >
              {t.navApply}
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
              className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 text-slate-700"
            >
              {locale === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open mobile menu"
              aria-expanded={mobileMenuOpen}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2 text-sm rounded transition-colors ${
                  active
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950 font-medium'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 mt-2 border-t border-slate-200 flex flex-col gap-2">
            <Link
              href="/find-institution"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2 rounded border border-slate-300 font-semibold text-sm text-slate-800 bg-white"
            >
              {t.navFindInstitution}
            </Link>
            <Link
              href="/apply"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2 rounded bg-[#1B5E20] text-white font-semibold text-sm"
            >
              {t.navApply}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
