'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useI18n } from '@/lib/i18n/i18n-context';
import type { TenantPublicSite } from '@/lib/tenant-public-server';

interface TenantPublicShellProps {
  children: React.ReactNode;
  site?: TenantPublicSite | undefined;
}

const DEFAULT_NAV_LINKS = [
  { href: '/', labelBn: 'মূলপাতা', labelEn: 'Home' },
  { href: '/admissions-info', labelBn: 'ভর্তি তথ্য', labelEn: 'Admissions' },
  { href: '/notices', labelBn: 'নোটিশ বোর্ড', labelEn: 'Notices' },
  { href: '/news', labelBn: 'সংবাদ ও কার্যক্রম', labelEn: 'News' },
  { href: '/gallery', labelBn: 'ফটোগ্যালারি', labelEn: 'Gallery' },
  { href: '/staff', labelBn: 'শিক্ষকমণ্ডলী', labelEn: 'Faculty' },
  { href: '/contact', labelBn: 'যোগাযোগ', labelEn: 'Contact' },
] as const;

export function TenantPublicShell({ children, site }: TenantPublicShellProps) {
  const { branding } = useBranding();
  const { locale, setLocale } = useI18n();
  const { user } = useAuth();
  const pathname = usePathname() ?? '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isBn = locale === 'bn';
  const institutionName = isBn
    ? site?.nameBn || site?.name || branding.nameBn || branding.name || 'স্মার্ট এডুকেশন পোর্টাল'
    : site?.nameEn || site?.name || branding.nameEn || branding.name || 'Smart Education Portal';
  const emblemChar = institutionName.trim().charAt(0).toUpperCase() || 'S';

  const portalHref =
    user?.role === 'SUPER_ADMIN'
      ? '/platform'
      : user?.role === 'STUDENT' || user?.role === 'GUARDIAN'
        ? '/portal'
        : '/dashboard';

  const navLinks = [
    ...DEFAULT_NAV_LINKS,
    ...(site?.navigationPages ?? []).map((p) => ({
      href: `/${p.slug}`,
      labelBn: p.titleBn || p.title,
      labelEn: p.title,
    })),
  ];

  const isLinkActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] font-bengali text-slate-800">
      {/* Top Institutional Bar (Dashboard Green Palette) */}
      <div className="bg-[#1B5E20] text-emerald-50 text-[11px] py-1.5 px-4 sm:px-6 border-b border-[#144718]">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-semibold text-white truncate">{institutionName}</span>
            {site?.contact?.phone ? (
              <span className="hidden sm:inline-flex items-center gap-1 text-emerald-100/90 font-mono">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                  />
                </svg>
                {site.contact.phone}
              </span>
            ) : null}
            {site?.isAdmissionOpen ? (
              <Link
                href="/admissions-info"
                className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                {isBn ? 'ভর্তি কার্যক্রম চলমান' : 'Admissions Open'}
              </Link>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLocale('bn')}
              data-testid="public-lang-bn"
              className={`px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                isBn ? 'bg-white text-[#1B5E20]' : 'text-emerald-100 hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              data-testid="public-lang-en"
              className={`px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                !isBn ? 'bg-white text-[#1B5E20]' : 'text-emerald-100 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Navigation Header (Matches Dashboard Header) */}
      <header className="border-b border-slate-200/80 bg-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Emblem & Institution Name */}
          <Link href="/" className="flex items-center gap-3 min-w-0 shrink-0">
            <div className="w-9 h-9 rounded-none bg-[#2E7D32] flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-2xs">
              {emblemChar}
            </div>
            <div className="overflow-hidden">
              <span className="font-bold text-slate-900 text-sm sm:text-base block leading-tight truncate max-w-[200px] sm:max-w-[260px]">
                {institutionName}
              </span>
              <span className="text-[11px] text-[#2E7D32] font-semibold block truncate">
                {isBn ? 'শিক্ষা ব্যবস্থাপনা পোর্টাল' : 'Education Management Portal'}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label={isBn ? 'প্রধান ন্যাভিগেশন' : 'Primary navigation'}
            data-testid="tenant-public-nav"
            className="hidden lg:flex items-center gap-1 text-[13px]"
          >
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 rounded-none transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2E7D32] text-white font-semibold'
                      : 'text-slate-700 font-medium hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                  }`}
                >
                  {isBn ? link.labelBn : link.labelEn}
                </Link>
              );
            })}
          </nav>

          {/* Right CTA & Mobile Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/verify/certificate"
              className="hidden xl:inline-flex items-center px-3 py-2 rounded-none border border-slate-200 bg-white hover:bg-[#EDF7EE] hover:border-emerald-200 hover:text-[#2E7D32] text-slate-700 text-xs font-semibold transition-colors"
            >
              {isBn ? 'সনদ যাচাই' : 'Verify Certificate'}
            </Link>

            {user ? (
              <Link
                href={portalHref}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <span>{isBn ? 'ড্যাশবোর্ড' : 'Dashboard'}</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                  />
                </svg>
                <span>{isBn ? 'লগইন' : 'Login'}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-none border border-slate-200 text-slate-600 hover:bg-[#EDF7EE] hover:text-[#2E7D32] transition-colors"
              aria-label={isBn ? 'মেনু খুলুন বা বন্ধ করুন' : 'Toggle navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
        {mobileMenuOpen ? (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-none text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#2E7D32] text-white'
                      : 'text-slate-700 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                  }`}
                >
                  {isBn ? link.labelBn : link.labelEn}
                </Link>
              );
            })}
            <Link
              href="/verify/certificate"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3.5 py-2.5 rounded-none text-xs font-semibold text-slate-700 hover:bg-[#EDF7EE] hover:text-[#2E7D32] border-t border-slate-100 mt-2 pt-2.5"
            >
              {isBn ? 'সার্টিফিকেট ও সনদ যাচাই' : 'Verify Certificate'}
            </Link>
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">{children}</main>

      {/* Institutional Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="w-7 h-7 rounded-none bg-[#2E7D32] text-white font-bold flex items-center justify-center text-xs shrink-0">
                {emblemChar}
              </div>
              <h4 className="font-bold text-slate-900 text-sm truncate">{institutionName}</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              {isBn
                ? 'আধুনিক, নিরাপদ ও ডিজিটাল শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা পোর্টাল।'
                : 'Modern, secure, and integrated digital campus management portal.'}
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2.5">
              {isBn ? 'প্রয়োজনীয় লিংক' : 'Quick Links'}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/admissions-info" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'ভর্তি আবেদন ও তথ্য' : 'Admissions & Info'}
                </Link>
              </li>
              <li>
                <Link href="/notices" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'সর্বশেষ নোটিশ বোর্ড' : 'Latest Notices'}
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'সংবাদ ও কার্যক্রম' : 'News & Events'}
                </Link>
              </li>
              <li>
                <Link href="/staff" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'শিক্ষক ও কর্মকর্তা' : 'Faculty & Staff'}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2.5">
              {isBn ? 'ডিজিটাল পোর্টাল' : 'Digital Portals'}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/login" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'স্টাফ ও শিক্ষক লগইন' : 'Staff & Teacher Login'}
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'শিক্ষার্থী ও অভিভাবক পোর্টাল' : 'Student & Guardian Portal'}
                </Link>
              </li>
              <li>
                <Link href="/verify/certificate" className="hover:text-[#2E7D32] transition-colors">
                  {isBn ? 'সার্টিফিকেট যাচাই' : 'Verify Certificate'}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2.5">
              {isBn ? 'যোগাযোগ' : 'Contact'}
            </h4>
            {site?.contact?.addressBn || site?.contact?.address ? (
              <p className="text-slate-500 leading-relaxed mb-1">
                {isBn
                  ? site.contact.addressBn || site.contact.address
                  : site.contact.address || site.contact.addressBn}
              </p>
            ) : (
              <p className="text-slate-500 leading-relaxed mb-1">
                {isBn
                  ? 'যেকোনো প্রয়োজনে আমাদের অফিসের সাথে যোগাযোগ করুন।'
                  : 'Reach out to our campus office for any inquiries.'}
              </p>
            )}
            {site?.contact?.phone ? (
              <p className="text-slate-600 font-mono text-[11px]">{site.contact.phone}</p>
            ) : null}
            <Link
              href="/contact"
              className="inline-block mt-2 text-[#2E7D32] font-semibold hover:underline"
            >
              {isBn ? 'যোগাযোগ ফর্ম' : 'Contact Form'} &rarr;
            </Link>
          </div>
        </div>

        <div className="border-t border-slate-200/80 max-w-7xl mx-auto px-4 sm:px-6 pt-4 flex flex-col sm:flex-row justify-between items-center text-slate-400 gap-2">
          <p>
            &copy; {new Date().getFullYear()} {institutionName}.{' '}
            {isBn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>
          <p>Powered by Smart Education Management Platform</p>
        </div>
      </footer>
    </div>
  );
}
