'use client';

import React from 'react';
import Link from 'next/link';
import { MARKETING_CONFIG } from '../config';
import { useMarketingLanguage } from '../context/language-context';
import { WhatsAppFloatingButton } from './whatsapp-floating-button';

export function MarketingFooter() {
  const { locale, t } = useMarketingLanguage();
  const isBn = locale === 'bn';

  return (
    <footer className="bg-white text-slate-600 border-t border-slate-200 font-bengali">
      {/* Embedded SoftDhara Office Map Strip above Footer */}
      <div className="bg-[#F9FAFB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {isBn ? 'আমাদের অফিসের অবস্থান (SoftDhara)' : 'Our Office Location (SoftDhara)'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isBn ? MARKETING_CONFIG.CONTACT.ADDRESS_BN : MARKETING_CONFIG.CONTACT.ADDRESS_EN}
              </p>
            </div>
            <a
              href={MARKETING_CONFIG.CONTACT.MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E20] hover:underline shrink-0"
            >
              <span>
                {isBn
                  ? `Google Maps-এ বড় করে দেখুন (${MARKETING_CONFIG.CONTACT.MAPS_PLUS_CODE})`
                  : `Open in Google Maps (${MARKETING_CONFIG.CONTACT.MAPS_PLUS_CODE})`}
              </span>
              <span aria-hidden="true">&rarr;</span>
            </a>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
            <iframe
              title="SoftDhara Office Location Map"
              src={MARKETING_CONFIG.CONTACT.MAPS_EMBED_URL}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="w-full h-56 sm:h-64 border-0 block"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Brand Summary */}
          <div className="lg:col-span-2 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5 text-slate-950">
              <div className="w-7 h-7 rounded bg-[#1B5E20] text-white flex items-center justify-center font-bold text-xs">
                SE
              </div>
              <span className="font-bold text-base tracking-tight">{t.brandName}</span>
            </Link>
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-500 max-w-sm">
              {t.footerDesc}
            </p>
            <div className="text-xs text-slate-500 space-y-1 pt-1">
              <p>
                {isBn ? MARKETING_CONFIG.CONTACT.ADDRESS_BN : MARKETING_CONFIG.CONTACT.ADDRESS_EN}
              </p>
              <p className="text-[#1B5E20] font-medium">{t.trustRls}</p>
            </div>
          </div>

          {/* Product */}
          <div>
            <h3 className="text-slate-950 font-semibold text-xs uppercase tracking-wider mb-3.5">
              {t.footerQuickLinks}
            </h3>
            <ul className="space-y-2 text-xs sm:text-[13px]">
              <li>
                <Link href="/features" className="hover:text-slate-950 transition-colors">
                  {t.navFeatures}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.navInstitutions}
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-slate-950 transition-colors">
                  {t.navPricing}
                </Link>
              </li>
              <li>
                <Link href="/demo" className="hover:text-slate-950 transition-colors">
                  {t.navDemo}
                </Link>
              </li>
              <li>
                <Link href="/find-institution" className="hover:text-slate-950 transition-colors">
                  {t.navFindInstitution}
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-slate-950 font-semibold text-xs uppercase tracking-wider mb-3.5">
              {isBn ? 'প্রতিষ্ঠানের ধরন' : 'Institutions'}
            </h3>
            <ul className="space-y-2 text-xs sm:text-[13px]">
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.kgTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.schoolTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.madrasaTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.collegeTitle}
                </Link>
              </li>
              <li>
                <Link href="/institutions" className="hover:text-slate-950 transition-colors">
                  {t.polytechnicTitle}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div>
            <h3 className="text-slate-950 font-semibold text-xs uppercase tracking-wider mb-3.5">
              {t.footerSupport}
            </h3>
            <ul className="space-y-2 text-xs sm:text-[13px]">
              <li>
                <a
                  href={MARKETING_CONFIG.CONTACT.PHONE_HREF}
                  className="hover:text-slate-950 transition-colors font-mono"
                >
                  {MARKETING_CONFIG.CONTACT.PHONE}
                </a>
              </li>
              <li>
                <a
                  href={MARKETING_CONFIG.CONTACT.WHATSAPP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#1B5E20] transition-colors"
                >
                  WhatsApp: {MARKETING_CONFIG.CONTACT.WHATSAPP}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${MARKETING_CONFIG.CONTACT.EMAIL}`}
                  className="hover:text-slate-950 transition-colors"
                >
                  {MARKETING_CONFIG.CONTACT.EMAIL}
                </a>
              </li>
              <li className="pt-2 border-t border-slate-100">
                <Link href="/contact" className="hover:text-slate-950 transition-colors block">
                  {t.navContact}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-slate-950 transition-colors block">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-slate-950 transition-colors block">
                  {t.termsOfService}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <p>{t.copyright}</p>
          <div className="flex items-center gap-4">
            <span>Zero Third-Party Trackers</span>
            <span>·</span>
            <span>Bangladesh</span>
          </div>
        </div>
      </div>
      <WhatsAppFloatingButton />
    </footer>
  );
}
