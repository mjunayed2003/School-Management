'use client';

import React from 'react';
import Link from 'next/link';
import { MARKETING_CONFIG } from '../config';
import { useMarketingLanguage } from '../context/language-context';

export function MarketingFooter() {
  const { locale, t } = useMarketingLanguage();

  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center space-x-3 text-white">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold text-lg">
                🎓
              </div>
              <span className="font-extrabold text-xl tracking-tight text-white">
                {t.brandName}
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-400 max-w-sm">{t.footerDesc}</p>
            <div className="text-xs text-slate-400 space-y-1 pt-2">
              <p>
                📍{' '}
                {locale === 'bn'
                  ? MARKETING_CONFIG.CONTACT.ADDRESS_BN
                  : MARKETING_CONFIG.CONTACT.ADDRESS_EN}
              </p>
              <p>
                🔒 <span className="text-emerald-400 font-semibold">{t.trustRls}</span>
              </p>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-bold text-sm tracking-wide mb-4">
              {t.footerQuickLinks}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/features" className="hover:text-white transition-colors">
                  {t.navFeatures}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.navInstitutions}
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-white transition-colors">
                  {t.navPricing}
                </Link>
              </li>
              <li>
                <Link href="/demo" className="hover:text-white transition-colors">
                  {t.navDemo}
                </Link>
              </li>
              <li>
                <Link href="/find-institution" className="hover:text-white transition-colors">
                  {t.navFindInstitution}
                </Link>
              </li>
            </ul>
          </div>

          {/* Institution Types */}
          <div>
            <h3 className="text-white font-bold text-sm tracking-wide mb-4">
              {locale === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.kgTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.schoolTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.madrasaTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.collegeTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-white transition-colors">
                  {t.polytechnicTitle}
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div>
            <h3 className="text-white font-bold text-sm tracking-wide mb-4">{t.footerSupport}</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href={`tel:${MARKETING_CONFIG.CONTACT.PHONE}`}
                  className="hover:text-white transition-colors"
                >
                  📞 {MARKETING_CONFIG.CONTACT.PHONE}
                </a>
              </li>
              <li>
                <a
                  href={MARKETING_CONFIG.CONTACT.WHATSAPP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-400 transition-colors"
                >
                  💬 WhatsApp: {MARKETING_CONFIG.CONTACT.WHATSAPP}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${MARKETING_CONFIG.CONTACT.EMAIL}`}
                  className="hover:text-white transition-colors"
                >
                  ✉️ {MARKETING_CONFIG.CONTACT.EMAIL}
                </a>
              </li>
              <li className="pt-2 border-t border-slate-800">
                <Link href="/privacy" className="hover:text-white transition-colors block">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors block">
                  {t.termsOfService}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="mt-12 pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>{t.copyright}</p>
          <div className="flex items-center space-x-4">
            <span className="text-slate-400">🛡️ Zero Third-party Trackers</span>
            <span>•</span>
            <span className="text-slate-400">🇧🇩 Made for Bangladesh</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
