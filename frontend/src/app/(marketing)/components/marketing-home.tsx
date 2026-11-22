'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';
import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';

export function MarketingHome() {
  const { locale, t } = useMarketingLanguage();

  const audienceCards = [
    {
      icon: '🧸',
      title: t.kgTitle,
      desc: t.kgDesc,
      tag: 'KG & Pre-School',
      color: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      icon: '🏫',
      title: t.schoolTitle,
      desc: t.schoolDesc,
      tag: 'General School',
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      icon: '🕌',
      title: t.madrasaTitle,
      desc: t.madrasaDesc,
      tag: 'Madrasa (Qawmi/Alia)',
      color: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      icon: '🏛️',
      title: t.collegeTitle,
      desc: t.collegeDesc,
      tag: 'College (HSC/Degree)',
      color: 'bg-blue-50 text-blue-800 border-blue-200',
    },
    {
      icon: '⚙️',
      title: t.polytechnicTitle,
      desc: t.polytechnicDesc,
      tag: 'Polytechnic & BTEB',
      color: 'bg-purple-50 text-purple-800 border-purple-200',
    },
  ];

  const featureCards = [
    { icon: '📝', title: t.featAdmission, desc: t.featAdmissionDesc },
    { icon: '⏱️', title: t.featAttendance, desc: t.featAttendanceDesc },
    { icon: '💳', title: t.featFees, desc: t.featFeesDesc },
    { icon: '📊', title: t.featResults, desc: t.featResultsDesc },
    { icon: '💬', title: t.featSms, desc: t.featSmsDesc },
    { icon: '📱', title: t.featParentApp, desc: t.featParentAppDesc },
    { icon: '📈', title: t.featReports, desc: t.featReportsDesc },
    { icon: '🔐', title: t.featHardware, desc: t.featHardwareDesc },
  ];

  const faqs = [
    { q: t.faq1Q, a: t.faq1A },
    { q: t.faq2Q, a: t.faq2A },
    { q: t.faq3Q, a: t.faq3A },
    { q: t.faq4Q, a: t.faq4A },
    { q: t.faq5Q, a: t.faq5A },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      <MarketingHeader />

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50 to-emerald-50/20 border-b border-slate-200 py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto text-center">
            {/* Top pill */}
            <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-6">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {locale === 'bn'
                  ? 'মাল্টি-টেন্যান্ট ক্লাউড এডুকেশন ওএস'
                  : 'Multi-Tenant Cloud Campus OS'}
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.15] mb-6">
              {t.heroTitle}
            </h1>

            {/* Subtitle */}
            <p className="text-slate-600 text-sm sm:text-base lg:text-lg max-w-3xl mx-auto leading-relaxed mb-10">
              {t.heroSubtitle}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto mb-12">
              <Link
                href="/apply"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all text-center"
              >
                📝 {t.heroApplyCta}
              </Link>
              <Link
                href="/demo"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm shadow-xs transition-all text-center"
              >
                👀 {t.heroDemoCta}
              </Link>
            </div>

            {/* Trust Badges Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto pt-8 border-t border-slate-200 text-xs font-semibold text-slate-600">
              <div className="flex items-center justify-center space-x-1.5 p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                <span>🛡️</span>
                <span>{t.trustRls}</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5 p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                <span>🔐</span>
                <span>{t.trustEncryption}</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5 p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                <span>☁️</span>
                <span>{t.trustBackup}</span>
              </div>
              <div className="flex items-center justify-center space-x-1.5 p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                <span>🇧🇩</span>
                <span>{t.trustBangla}</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Who it is for (Institution Categories) */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
              {t.audienceTitle}
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">{t.audienceSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {audienceCards.map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl">{card.icon}</span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${card.color}`}
                    >
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                  <Link
                    href="/institutions"
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                  >
                    {locale === 'bn' ? 'বিস্তারিত দেখুন' : 'Learn more'} &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Key Features Grid */}
        <section className="py-16 sm:py-20 bg-slate-100/70 border-y border-slate-200 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
                {t.featuresTitle}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">{t.featuresSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {featureCards.map((feat) => (
                <div
                  key={feat.title}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-emerald-300 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl mb-3">
                    {feat.icon}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1.5">
                    {feat.title}
                  </h3>
                  <p className="text-slate-500 text-xs leading-relaxed">{feat.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/features"
                className="inline-flex items-center space-x-2 text-sm font-bold text-emerald-700 hover:text-emerald-800"
              >
                <span>
                  {locale === 'bn'
                    ? 'সকল ফিচারের বিস্তারিত তালিকা দেখুন'
                    : 'Explore full features breakdown'}
                </span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Trust & Security Section */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-8 sm:p-12 text-white shadow-xl">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider block mb-2">
                Enterprise Security
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {t.trustSectionTitle}
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm mt-3 leading-relaxed">
                {t.trustSectionSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-800/80 border border-slate-700 p-6 rounded-2xl">
                <div className="text-2xl mb-3">🛡️</div>
                <h3 className="font-bold text-sm text-white mb-2">{t.trustRule1Title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{t.trustRule1Desc}</p>
              </div>

              <div className="bg-slate-800/80 border border-slate-700 p-6 rounded-2xl">
                <div className="text-2xl mb-3">🔒</div>
                <h3 className="font-bold text-sm text-white mb-2">{t.trustRule2Title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{t.trustRule2Desc}</p>
              </div>

              <div className="bg-slate-800/80 border border-slate-700 p-6 rounded-2xl">
                <div className="text-2xl mb-3">📜</div>
                <h3 className="font-bold text-sm text-white mb-2">{t.trustRule3Title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{t.trustRule3Desc}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. FAQ Section */}
        <section className="py-16 sm:py-20 bg-white border-t border-slate-200 px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 text-center mb-10">
              {t.faqTitle}
            </h2>

            <div className="space-y-4">
              {faqs.map((faq) => (
                <div key={faq.q} className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                  <h3 className="font-bold text-sm sm:text-base text-slate-900 mb-2">{faq.q}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Bottom CTA Banner */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 bg-emerald-600 text-white text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              {locale === 'bn'
                ? 'আপনার প্রতিষ্ঠানকে আজই ডিজিটাল ক্যাম্পাসে রূপান্তর করুন'
                : 'Transform Your Campus into a Digital Smart Campus Today'}
            </h2>
            <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
              {locale === 'bn'
                ? 'অনলাইন ভর্তি, উপস্থিতি ও ডিজিটাল পেমেন্ট চালু করতে এখনই আবেদন করুন।'
                : 'Get started with online admissions, biometric attendance, and digital tuition fees.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/apply"
                className="px-6 py-3.5 rounded-xl bg-white text-emerald-800 font-bold text-sm hover:bg-slate-100 shadow-md transition-all"
              >
                {t.heroApplyCta}
              </Link>
              <Link
                href="/demo"
                className="px-6 py-3.5 rounded-xl border border-emerald-300 text-white hover:bg-emerald-700 font-semibold text-sm transition-all"
              >
                {t.heroDemoCta}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
