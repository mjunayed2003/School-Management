'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { resolveCmsSiteConfig } from '@/lib/cms-templates';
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
  const resolvedConfig = resolveCmsSiteConfig(site?.siteConfig);
  const primaryColor = resolvedConfig.primaryColor;
  const accentColor = resolvedConfig.accentColor;
  const isRoundedTemplate = resolvedConfig.templateKey === 'vibrant-kg';
  const radiusClass = isRoundedTemplate ? 'rounded-full' : 'rounded-none';
  const emblemRadiusClass = isRoundedTemplate ? 'rounded-xl' : 'rounded-none';

  const institutionName = isBn
    ? site?.nameBn || site?.name || branding.nameBn || branding.name || 'স্মার্ট এডুকেশন পোর্টাল'
    : site?.nameEn || site?.name || branding.nameEn || branding.name || 'Smart Education';
  const emblemChar = institutionName.trim().charAt(0).toUpperCase() || 'S';
  const resolvedLogoUrl = site?.logoUrl || branding.logoUrl || null;

  const socialLinks = site?.contact?.socialLinks ?? null;
  const facebookUrl =
    typeof socialLinks?.facebook === 'string' && socialLinks.facebook.trim()
      ? socialLinks.facebook.trim()
      : null;
  const youtubeUrl =
    typeof socialLinks?.youtube === 'string' && socialLinks.youtube.trim()
      ? socialLinks.youtube.trim()
      : null;
  const rawWhatsapp =
    typeof socialLinks?.whatsapp === 'string' && socialLinks.whatsapp.trim()
      ? socialLinks.whatsapp.trim()
      : null;
  const whatsappUrl = rawWhatsapp
    ? rawWhatsapp.startsWith('https://')
      ? rawWhatsapp
      : `https://wa.me/${rawWhatsapp.replace(/[^0-9]/g, '').replace(/^0/, '880')}`
    : null;
  const contactEmail = site?.contact?.email?.trim() || null;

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
    <div
      data-template-key={resolvedConfig.templateKey}
      style={
        {
          '--cms-primary': primaryColor,
          '--cms-accent': accentColor,
        } as React.CSSProperties
      }
      className="min-h-screen flex flex-col bg-[#F8F9FB] font-bengali text-slate-800"
    >
      {/* Top Institutional Bar (Dynamic Template Palette) */}
      <div
        className="text-white/95 text-[11px] py-1.5 px-4 sm:px-6 border-b border-black/15"
        style={{ backgroundColor: accentColor }}
      >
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
            {resolvedLogoUrl ? (
              <img
                src={resolvedLogoUrl}
                alt={institutionName}
                className={`w-9 h-9 ${emblemRadiusClass} object-contain bg-white border border-slate-200 p-0.5 shrink-0`}
              />
            ) : (
              <div
                className={`w-9 h-9 ${emblemRadiusClass} flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-2xs`}
                style={{ backgroundColor: primaryColor }}
              >
                {emblemChar}
              </div>
            )}
            <div className="overflow-hidden">
              <span className="font-bold text-slate-900 text-sm sm:text-base block leading-tight truncate max-w-[200px] sm:max-w-[260px]">
                {institutionName}
              </span>
              <span
                className="text-[11px] font-semibold block truncate"
                style={{ color: primaryColor }}
              >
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
                  className={`px-3 py-2 ${radiusClass} transition-colors whitespace-nowrap ${
                    active
                      ? 'text-white font-semibold'
                      : 'text-slate-700 font-medium hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  style={active ? { backgroundColor: primaryColor } : undefined}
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
              className={`hidden xl:inline-flex items-center px-3 py-2 ${radiusClass} border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors`}
            >
              {isBn ? 'সনদ যাচাই' : 'Verify Certificate'}
            </Link>

            {user ? (
              <Link
                href={portalHref}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 ${radiusClass} text-white text-xs font-semibold transition-opacity hover:opacity-90 shadow-2xs`}
                style={{ backgroundColor: primaryColor }}
              >
                <span>{isBn ? 'ড্যাশবোর্ড' : 'Dashboard'}</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className={`inline-flex items-center gap-1.5 px-4 py-2 ${radiusClass} text-white text-xs font-semibold transition-opacity hover:opacity-90 shadow-2xs`}
                style={{ backgroundColor: primaryColor }}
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
              {resolvedLogoUrl ? (
                <img
                  src={resolvedLogoUrl}
                  alt={institutionName}
                  data-testid="footer-institution-logo"
                  className={`w-8 h-8 ${emblemRadiusClass} object-contain bg-white border border-slate-200 p-0.5 shrink-0`}
                />
              ) : (
                <div
                  data-testid="footer-institution-emblem"
                  className={`w-8 h-8 ${emblemRadiusClass} text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs`}
                  style={{ backgroundColor: primaryColor }}
                >
                  {emblemChar}
                </div>
              )}
              <h4 className="font-bold text-slate-900 text-sm truncate">{institutionName}</h4>
            </div>
            <p className="text-slate-500 leading-relaxed">
              {isBn
                ? 'আধুনিক, নিরাপদ ও ডিজিটাল শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা পোর্টাল।'
                : 'Modern, secure, and integrated digital campus management portal.'}
            </p>

            {/* Institution Social & Direct Contact Icons (Facebook, WhatsApp, Gmail/Email, YouTube) */}
            {facebookUrl || whatsappUrl || contactEmail || youtubeUrl ? (
              <div
                data-testid="footer-social-links"
                className="flex flex-wrap items-center gap-2 mt-3.5"
              >
                {facebookUrl ? (
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={isBn ? 'ফেসবুক পেজ' : 'Facebook Page'}
                    title={isBn ? 'ফেসবুক পেজ' : 'Facebook Page'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1877F2] hover:opacity-90 text-white text-[11px] font-semibold transition-opacity"
                  >
                    <svg
                      className="w-3.5 h-3.5 fill-current"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M22 12.07C22 6.51 17.52 2 12 2S2 6.51 2 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.77l-.44 2.9h-2.33V22c4.78-.75 8.43-4.91 8.43-9.93z" />
                    </svg>
                    <span>Facebook</span>
                  </a>
                ) : null}

                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={isBn ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
                    title={isBn ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#25D366] hover:opacity-90 text-white text-[11px] font-semibold transition-opacity"
                  >
                    <svg
                      className="w-3.5 h-3.5 fill-current"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.01c-.24.68-1.42 1.3-1.97 1.38-.5.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07s.77-2.18 1.04-2.48c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.05.91 2.2.08.15.13.32.03.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.1 1.33 2.4 1.48.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.39-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.57.35.07.12.07.72-.17 1.4z" />
                    </svg>
                    <span>WhatsApp</span>
                  </a>
                ) : null}

                {contactEmail ? (
                  <a
                    href={`mailto:${contactEmail}`}
                    aria-label={isBn ? 'ইমেইল / জিমেইল' : 'Email / Gmail'}
                    title={contactEmail}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#EA4335] hover:opacity-90 text-white text-[11px] font-semibold transition-opacity"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    <span>Email</span>
                  </a>
                ) : null}

                {youtubeUrl ? (
                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    title="YouTube"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#FF0000] hover:opacity-90 text-white text-[11px] font-semibold transition-opacity"
                  >
                    <svg
                      className="w-3.5 h-3.5 fill-current"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 00.5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 002.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 002.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
                    </svg>
                    <span>YouTube</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2.5">
              {isBn ? 'প্রয়োজনীয় লিংক' : 'Quick Links'}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/admissions-info" className="hover:text-slate-900 transition-colors">
                  {isBn ? 'ভর্তি আবেদন ও তথ্য' : 'Admissions & Info'}
                </Link>
              </li>
              <li>
                <Link href="/notices" className="hover:text-slate-900 transition-colors">
                  {isBn ? 'সর্বশেষ নোটিশ বোর্ড' : 'Latest Notices'}
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-slate-900 transition-colors">
                  {isBn ? 'সংবাদ ও কার্যক্রম' : 'News & Events'}
                </Link>
              </li>
              <li>
                <Link href="/staff" className="hover:text-slate-900 transition-colors">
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
                <Link href="/login" className="hover:text-slate-900 transition-colors">
                  {isBn ? 'স্টাফ ও শিক্ষক লগইন' : 'Staff & Teacher Login'}
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:text-slate-900 transition-colors">
                  {isBn ? 'শিক্ষার্থী ও অভিভাবক পোর্টাল' : 'Student & Guardian Portal'}
                </Link>
              </li>
              <li>
                <Link href="/verify/certificate" className="hover:text-slate-900 transition-colors">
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
              <p className="text-slate-700 font-mono text-[11px]">{site.contact.phone}</p>
            ) : null}
            {contactEmail ? (
              <p className="text-slate-700 font-mono text-[11px] mt-0.5">
                <a href={`mailto:${contactEmail}`} className="hover:underline">
                  {contactEmail}
                </a>
              </p>
            ) : null}
            <Link
              href="/contact"
              className="inline-block mt-2 font-semibold hover:underline"
              style={{ color: primaryColor }}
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
