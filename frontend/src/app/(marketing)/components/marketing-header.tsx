'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMarketingLanguage } from '../context/language-context';
import { triggerLanguageCelebration } from '@/lib/celebrate';

export function MarketingHeader() {
  const { locale, setLocale, t } = useMarketingLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const pathname = usePathname();

  const handleLanguageToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    setIsRotating(true);
    setTimeout(() => setIsRotating(false), 600);

    // Trigger celebration confetti particles
    triggerLanguageCelebration(centerX, centerY);

    // Toggle language
    setLocale(locale === 'bn' ? 'en' : 'bn');
  };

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
    <header className="sticky top-0 z-50 bg-[#fbf9f4]/90 backdrop-blur-md border-b border-amber-900/10 font-sans">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2.5 shrink-0 group">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold text-lg sm:text-xl shadow-md group-hover:scale-105 transition-transform shrink-0">
              🎓
            </div>
            <div className="shrink-0">
              <span className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight block whitespace-nowrap">
                {t.brandName}
              </span>
              <span className="text-[10px] text-amber-800/70 font-medium block -mt-1 hidden lg:block whitespace-nowrap">
                {t.brandTagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation (Strict Single Line) */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-1.5 shrink-0">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-2.5 lg:px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive(item.href)
                    ? 'text-amber-900 bg-amber-100/80 font-semibold'
                    : 'text-slate-600 hover:text-amber-950 hover:bg-amber-100/40'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Actions: Lang toggle & CTAs (Strict Single Line) */}
          <div className="hidden sm:flex items-center space-x-2 shrink-0">
            {/* Language toggle with celebration effect */}
            <button
              type="button"
              onClick={handleLanguageToggle}
              aria-label="Toggle language"
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-amber-300/80 bg-white/90 text-amber-950 hover:bg-amber-100/60 active:scale-95 transition-all shadow-2xs flex items-center space-x-1.5 shrink-0 whitespace-nowrap group cursor-pointer"
            >
              <span
                className={`text-sm inline-block transition-transform duration-500 ease-out ${
                  isRotating ? 'rotate-[360deg] scale-125' : 'group-hover:scale-110'
                }`}
              >
                🌐
              </span>
              <span className="font-medium tracking-wide">{t.langToggle}</span>
              <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.2 rounded-md font-bold">
                {locale === 'bn' ? 'EN' : 'বাং'}
              </span>
            </button>

            {/* Find institution / Login */}
            <Link
              href="/find-institution"
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-amber-200/90 text-slate-800 bg-white/80 hover:bg-white shadow-2xs transition-all shrink-0 whitespace-nowrap"
            >
              🔐 {t.navFindInstitution}
            </Link>

            {/* Primary CTA */}
            <Link
              href="/apply"
              className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white shadow-xs transition-all hover:shadow shrink-0 whitespace-nowrap"
            >
              {t.navApply}
            </Link>
          </div>

          {/* Mobile Menu Hamburger */}
          <div className="flex items-center space-x-2 md:hidden">
            <button
              type="button"
              onClick={handleLanguageToggle}
              className="px-2.5 py-1 text-xs font-bold rounded-lg border border-amber-300 bg-white text-amber-950 active:scale-95 transition-all shadow-2xs"
            >
              🌐 {locale === 'bn' ? 'EN' : 'বাং'}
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
