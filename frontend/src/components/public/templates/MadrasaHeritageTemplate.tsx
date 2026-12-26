'use client';

import React from 'react';
import Link from 'next/link';
import { HeroPhotoSlider } from './HeroPhotoSlider';
import {
  BD_IMPORTANT_LINKS,
  formatPublicDate,
  resolveTemplateStrings,
  type TemplateRenderContext,
} from './template-helpers';

/**
 * Cantonment & Madrasa Crest Formal Style (inspired by cpscr.edu.bd)
 * - Centered formal institutional crest banner with Bismillah, Arabic name, EIIN/School/College codes
 * - Latest Notice marquee strip
 * - 68% Left: Hero/Campus Slider + "Welcome to [Institution]" History + Photo Gallery
 * - 32% Right Sidebar: Dark-navy-header Chairman & Principal portrait cards + Notices + Important Links
 */
export function MadrasaHeritageTemplate(ctx: TemplateRenderContext) {
  const { site, config, notices, news, galleryPhotos, isBn } = ctx;
  const {
    bi,
    heroTitle,
    tagline,
    heroSubtitle,
    chairmanName,
    chairmanTitle,
    chairmanMessage,
    principalName,
    principalTitle,
    principalMessage,
    aboutBody,
    slides,
    stats,
    officeHours,
    address,
    phone,
  } = resolveTemplateStrings(ctx);

  const primary = config.primaryColor; // Deep Navy #1E3A5F
  const accent = config.accentColor; // Forest Green #2E7D32
  const vis = config.sectionVisibility;

  return (
    <div
      data-testid="tenant-template-madrasa-heritage"
      className="bg-white py-5 sm:py-7 px-4 sm:px-6"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* 1. Formal Institutional Crest Banner (CPSCR / Madrasa Style) */}
        <section
          data-testid="tenant-home-hero"
          className="border-2 bg-slate-50/70 p-6 sm:p-8 text-center space-y-2.5"
          style={{ borderColor: primary }}
        >
          <p className="text-sm sm:text-base font-bold tracking-wide" style={{ color: accent }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          {site?.nameAr ? (
            <p dir="rtl" className="text-xl sm:text-2xl font-bold text-slate-800">
              {site.nameAr}
            </p>
          ) : null}
          <h1
            className="text-2xl sm:text-4xl font-extrabold tracking-tight"
            style={{ color: accent }}
          >
            {heroTitle}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-700">{tagline}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-mono font-semibold text-slate-600 pt-1">
            {config.eiinNumber ? <span>EIIN: {config.eiinNumber}</span> : null}
            {config.schoolCode ? (
              <span>
                {bi('School Code', 'স্কুল কোড')}: {config.schoolCode}
              </span>
            ) : null}
            {config.collegeCode ? (
              <span>
                {bi('College Code', 'কলেজ কোড')}: {config.collegeCode}
              </span>
            ) : null}
            {config.establishedYear ? (
              <span>
                {bi('Est.', 'স্থাপিত')}: {config.establishedYear}
              </span>
            ) : null}
          </div>
        </section>

        {/* 2. Latest Notice Bar */}
        {vis.notices ? (
          <div className="border border-slate-300 flex items-stretch overflow-hidden bg-white">
            <div
              className="px-4 py-2 text-white text-xs font-bold shrink-0 flex items-center"
              style={{ backgroundColor: primary }}
            >
              {bi('Latest Notice', 'সর্বশেষ নোটিশ')}
            </div>
            <div className="px-4 py-2 text-xs font-medium text-slate-800 flex items-center gap-6 overflow-x-auto whitespace-nowrap">
              {notices.length > 0 ? (
                notices.map((n) => (
                  <Link key={n.id} href="/notices" className="hover:underline">
                    &bull; {n.title}
                  </Link>
                ))
              ) : (
                <span>{heroSubtitle}</span>
              )}
            </div>
          </div>
        ) : null}

        {/* 3. Main 68% / 32% Asymmetric Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns */}
          <div className="lg:col-span-8 space-y-6">
            {slides.length > 0 ? (
              <div className="border border-slate-300">
                <HeroPhotoSlider
                  slides={slides}
                  fallbackTitle={heroTitle}
                  fallbackSubtitle={heroSubtitle}
                  primaryColor={primary}
                  accentColor={accent}
                  isBn={isBn}
                  heightClass="h-64 sm:h-80"
                  captionBarColor={primary}
                />
              </div>
            ) : null}

            {/* Welcome / Institutional History */}
            <section className="border border-slate-200 bg-white p-6 space-y-4">
              <h2
                className="text-xl font-extrabold pb-2 border-b-2"
                style={{ color: accent, borderColor: accent }}
              >
                {bi('Welcome to', 'স্বাগতম')} {heroTitle}
              </h2>
              {config.aboutImageUrl ? (
                <img
                  src={config.aboutImageUrl}
                  alt={heroTitle}
                  className="w-full max-h-64 object-cover border border-slate-200"
                />
              ) : null}
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {aboutBody}
              </p>
              {vis.stats && stats.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {stats.map((st, idx) => (
                    <div
                      key={`${st.labelEn}-${idx}`}
                      className="border border-slate-200 bg-slate-50 p-3.5 text-center"
                    >
                      <p className="text-xl font-extrabold" style={{ color: primary }}>
                        {st.value}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                        {isBn ? st.labelBn || st.labelEn : st.labelEn}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            {/* Recent News */}
            {vis.news && news.length > 0 ? (
              <section className="border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h2 className="text-base font-bold" style={{ color: primary }}>
                    {bi('News & Achievements', 'সংবাদ ও অর্জন')}
                  </h2>
                  <Link href="/news" className="text-xs font-bold" style={{ color: accent }}>
                    {bi('View All', 'সব দেখুন')} &rarr;
                  </Link>
                </div>
                <ul className="divide-y divide-slate-100">
                  {news.map((item) => (
                    <li key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href="/news"
                          className="text-xs sm:text-sm font-bold text-slate-900 hover:underline"
                        >
                          {isBn ? item.titleBn || item.title : item.title}
                        </Link>
                        {item.summary ? (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {item.summary}
                          </p>
                        ) : null}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {formatPublicDate(item.publishedAt, isBn)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Photo Gallery */}
            {vis.gallery && galleryPhotos.length > 0 ? (
              <section className="border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h2 className="text-base font-bold" style={{ color: primary }}>
                    {bi('Campus Gallery', 'ক্যাম্পাস গ্যালারি')}
                  </h2>
                  <Link href="/gallery" className="text-xs font-bold" style={{ color: accent }}>
                    {bi('See All', 'সব দেখুন')} &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {galleryPhotos.slice(0, 8).map((p) => (
                    <Link
                      key={p.id}
                      href="/gallery"
                      className="aspect-[4/3] overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={p.thumbnailUrl || p.mediaUrl}
                        alt={p.captionBn || p.caption || heroTitle}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {/* Right 4 Columns: Stacked Dark-Navy-Header Leadership Cards + Notices + Links */}
          <aside className="lg:col-span-4 space-y-5">
            {vis.principalMessage ? (
              <>
                {/* Message From Chairman */}
                <section className="border border-slate-300 bg-white">
                  <div
                    className="px-4 py-2 text-white text-xs font-bold uppercase tracking-wide"
                    style={{ backgroundColor: primary }}
                  >
                    {bi('Message From Chairman', 'সভাপতির বাণী')}
                  </div>
                  <div className="p-4 flex gap-3.5 items-start">
                    {config.chairmanPhotoUrl ? (
                      <img
                        src={config.chairmanPhotoUrl}
                        alt={chairmanName}
                        className="w-20 h-24 object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-20 h-24 flex items-center justify-center text-white text-xl font-bold shrink-0"
                        style={{ backgroundColor: primary }}
                      >
                        {chairmanName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-xs font-bold text-slate-900">{chairmanName}</h3>
                      <p className="text-[11px] text-slate-500">{chairmanTitle}</p>
                      <p className="text-[11px] text-slate-600 line-clamp-4 leading-relaxed">
                        {chairmanMessage}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Message From Principal */}
                <section
                  data-testid="principal-message-section"
                  className="border border-slate-300 bg-white"
                >
                  <div
                    className="px-4 py-2 text-white text-xs font-bold uppercase tracking-wide"
                    style={{ backgroundColor: primary }}
                  >
                    {bi('Message From Principal', 'অধ্যক্ষ / মুহতামিমের বাণী')}
                  </div>
                  <div className="p-4 flex gap-3.5 items-start">
                    {config.principalPhotoUrl ? (
                      <img
                        src={config.principalPhotoUrl}
                        alt={principalName}
                        className="w-20 h-24 object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-20 h-24 flex items-center justify-center text-white text-xl font-bold shrink-0"
                        style={{ backgroundColor: accent }}
                      >
                        {principalName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-xs font-bold text-slate-900">{principalName}</h3>
                      <p className="text-[11px] text-slate-500">{principalTitle}</p>
                      <p className="text-[11px] text-slate-600 line-clamp-5 leading-relaxed">
                        {principalMessage}
                      </p>
                    </div>
                  </div>
                </section>
              </>
            ) : null}

            {/* Sidebar Notices */}
            {vis.notices ? (
              <section className="border border-slate-300 bg-white">
                <div
                  className="px-4 py-2 text-white text-xs font-bold uppercase tracking-wide flex justify-between"
                  style={{ backgroundColor: primary }}
                >
                  <span>{bi('Notices', 'নোটিশ বোর্ড')}</span>
                  <Link href="/notices" className="underline text-[11px]">
                    {bi('View All', 'সব দেখুন')}
                  </Link>
                </div>
                <div className="p-3.5 space-y-2.5">
                  {notices.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">
                      {bi('No notices published yet.', 'কোনো নোটিশ নেই।')}
                    </p>
                  ) : (
                    notices.map((notice) => (
                      <Link
                        key={notice.id}
                        href="/notices"
                        className="block border border-slate-200 p-2.5 hover:bg-slate-50"
                      >
                        <p className="text-xs font-semibold text-slate-800 leading-snug">
                          {notice.title}
                        </p>
                        {notice.publishedAt ? (
                          <p className="text-[10px] font-mono text-rose-700 mt-1">
                            {formatPublicDate(notice.publishedAt, isBn)}
                          </p>
                        ) : null}
                      </Link>
                    ))
                  )}
                </div>
              </section>
            ) : null}

            {/* Important Links + Contact */}
            <section className="border border-slate-300 bg-white">
              <div
                className="px-4 py-2 text-white text-xs font-bold uppercase tracking-wide"
                style={{ backgroundColor: accent }}
              >
                {bi('Important Links', 'গুরুত্বপূর্ণ লিঙ্ক')}
              </div>
              <ul className="divide-y divide-slate-100 text-xs p-2">
                {BD_IMPORTANT_LINKS.map((lnk) => (
                  <li key={lnk.href}>
                    <a
                      href={lnk.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block px-2 py-1.5 text-slate-700 hover:underline"
                    >
                      &rarr; {bi(lnk.labelEn, lnk.labelBn)}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-200 p-3 text-xs text-slate-600 space-y-0.5 bg-slate-50">
                <p className="font-semibold text-slate-800">{address}</p>
                <p>{officeHours}</p>
                <p className="font-mono font-bold text-slate-900">{phone}</p>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
