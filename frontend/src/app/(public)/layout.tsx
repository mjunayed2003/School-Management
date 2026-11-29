'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useBranding } from '@/lib/branding/branding-context';
import { useI18n } from '@/lib/i18n/i18n-context';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { branding } = useBranding();
  const { locale, setLocale } = useI18n();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '/', labelBn: 'মূলপাতা', labelEn: 'Home' },
    { href: '/news', labelBn: 'খবর ও সংবাদ', labelEn: 'News' },
    { href: '/notices', labelBn: 'নোটিশ বোর্ড', labelEn: 'Notices' },
    { href: '/gallery', labelBn: 'গ্যালারি', labelEn: 'Gallery' },
    { href: '/staff', labelBn: 'শিক্ষক ও কর্মকর্তা', labelEn: 'Staff' },
    { href: '/admissions-info', labelBn: 'ভর্তি তথ্য', labelEn: 'Admissions' },
    { href: '/contact', labelBn: 'যোগাযোগ', labelEn: 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-bengali text-slate-800">
      {/* Top Bar for contact & language */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <span>🏛️ {branding.name}</span>
          </div>

          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <button
              type="button"
              onClick={() => setLocale('bn')}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                locale === 'bn' ? 'bg-brand-primary text-white font-semibold' : 'hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <span className="text-slate-600">|</span>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                locale === 'en' ? 'bg-brand-primary text-white font-semibold' : 'hover:text-white'
              }`}
            >
              English
            </button>
            <span className="text-slate-600">|</span>
            <button
              type="button"
              onClick={() => setLocale('ar')}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                locale === 'ar' ? 'bg-brand-primary text-white font-semibold' : 'hover:text-white'
              }`}
            >
              العربية
            </button>
          </div>
        </div>
      </div>

      {/* Main Public Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between">
          {/* Logo & School Name */}
          <Link href="/" className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 rounded-xl bg-brand-primary flex items-center justify-center text-white font-bold text-xl shadow-sm">
              {branding.shortName ? branding.shortName.charAt(0) : '🎓'}
            </div>
            <div>
              <span className="font-extrabold text-slate-900 text-base sm:text-lg block leading-tight">
                {branding.name}
              </span>
              <span className="text-xs text-slate-500 font-medium block">
                {branding.shortName || 'Smart Campus Platform'}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1 rtl:space-x-reverse text-sm font-medium">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-brand-primary/10 text-brand-primary font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {locale === 'bn' ? link.labelBn : link.labelEn}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs sm:text-sm font-semibold hover:bg-brand-primary/90 shadow-sm transition-all"
            >
              {locale === 'bn' ? 'লগইন' : 'Login'}
            </Link>

            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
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

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-brand-primary text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {locale === 'bn' ? link.labelBn : link.labelEn}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full">{children}</main>

      {/* Public Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-2">{branding.name}</h4>
            <p className="text-slate-500 leading-relaxed">
              আধুনিক ও ডিজিটাল শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা প্ল্যাটফর্ম।
            </p>
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-2">প্রয়োজনীয় লিংক</h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/admissions" className="hover:text-brand-primary">
                  অনলাইন ভর্তি আবেদন
                </Link>
              </li>
              <li>
                <Link href="/admissions/status" className="hover:text-brand-primary">
                  আবেদনের বর্তমান অবস্থা
                </Link>
              </li>
              <li>
                <Link href="/notices" className="hover:text-brand-primary">
                  সর্বশেষ নোটিশ
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-brand-primary">
                  সংবাদ ও কার্যক্রম
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-2">প্রতিষ্ঠান পোর্টাল</h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/login" className="hover:text-brand-primary">
                  স্টাফ / শিক্ষক লগইন
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:text-brand-primary">
                  অভিভাবক ও শিক্ষার্থী পোর্টাল
                </Link>
              </li>
              <li>
                <Link href="/verify/certificate" className="hover:text-brand-primary">
                  সার্টিফিকেট যাচাই
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-2">যোগাযোগ</h4>
            <p className="text-slate-500 leading-relaxed">
              যেকোনো প্রয়োজনে আমাদের সাথে যোগাযোগ করুন।
            </p>
            <Link
              href="/contact"
              className="inline-block mt-2 text-brand-primary font-semibold hover:underline"
            >
              যোগাযোগ ফর্ম &rarr;
            </Link>
          </div>
        </div>

        <div className="border-t border-slate-100 max-w-7xl mx-auto px-4 sm:px-6 pt-4 flex flex-col sm:flex-row justify-between items-center text-slate-400 gap-2">
          <p>
            &copy; {new Date().getFullYear()} {branding.name}. সর্বস্বত্ব সংরক্ষিত।
          </p>
          <p>Powered by Smart Campus Management Platform</p>
        </div>
      </footer>
    </div>
  );
}
