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
 * Royal Indigo Public School & College Style (inspired by rccipsc.edu.bd)
 * - Red "Latest News" ticker bar
 * - Full-width interactive Hero Photo Carousel with caption bar
 * - 70% / 30% split: Notice Board + Welcome/About on Left; Chairman & Principal gradient portrait cards on Right
 * - 4-column Recent News & Events photo cards + Photo Gallery + Important Board Links
 */
export function ModernCampusTemplate(ctx: TemplateRenderContext) {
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

  const primary = config.primaryColor;
  const accent = config.accentColor;
  const vis = config.sectionVisibility;

  return (
    <div
      data-testid="tenant-template-modern-campus"
      className="bg-[#F2F4F8] py-4 sm:py-6 px-4 sm:px-6"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 1. Red-Badged Latest News / Notice Ticker */}
        {vis.notices ? (
          <div
            className="bg-white border-2 flex items-stretch overflow-hidden shadow-2xs"
            style={{ borderColor: accent }}
          >
            <div
              className="px-4 py-2 text-white text-xs font-extrabold uppercase tracking-wider shrink-0 flex items-center"
              style={{ backgroundColor: accent }}
            >
              {bi('Latest News', 'সর্বশেষ বিজ্ঞপ্তি')}
            </div>
            <div className="px-4 py-2 text-xs text-slate-800 font-semibold flex items-center gap-6 overflow-x-auto whitespace-nowrap">
              {notices.length > 0 ? (
                notices.map((n) => (
                  <Link key={n.id} href="/notices" className="hover:underline">
                    &raquo; {n.title}
                  </Link>
                ))
              ) : (
                <span>
                  {heroTitle} &mdash; {tagline}
                </span>
              )}
            </div>
          </div>
        ) : null}

        {/* 2. Full-Width Interactive Hero Photo Carousel */}
        <section
          data-testid="tenant-home-hero"
          className="bg-white shadow-sm border border-slate-200"
        >
          <HeroPhotoSlider
            slides={slides}
            fallbackTitle={heroTitle}
            fallbackSubtitle={heroSubtitle}
            primaryColor={primary}
            accentColor={accent}
            isBn={isBn}
            captionBarColor={primary}
          />
        </section>

        {/* 3. Main 70/30 Split: Notice Board + Welcome (Left) | Chairman & Principal Gradient Cards (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns */}
          <div className="lg:col-span-8 space-y-6">
            {/* Notice Board Card */}
            {vis.notices ? (
              <section className="bg-white border border-slate-200 shadow-2xs">
                <div
                  className="px-5 py-3 text-white flex items-center justify-between"
                  style={{ backgroundColor: primary }}
                >
                  <h2 className="text-sm sm:text-base font-bold uppercase tracking-wide">
                    {bi('Notice Board', 'নোটিশ বোর্ড')}
                  </h2>
                  {site?.isAdmissionOpen && vis.admissions ? (
                    <Link
                      href="/admissions-info"
                      className="px-3 py-1 rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      {bi('Admissions Open', 'ভর্তি চলছে')}
                    </Link>
                  ) : null}
                </div>
                <div className="p-5">
                  {notices.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      {bi('No official notices published yet.', 'এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {notices.map((notice) => (
                        <li
                          key={notice.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs sm:text-sm"
                        >
                          <Link
                            href="/notices"
                            className="font-semibold text-slate-800 hover:underline flex items-start gap-2"
                          >
                            <span style={{ color: accent }}>&raquo;</span>
                            <span>{notice.title}</span>
                          </Link>
                          {notice.publishedAt ? (
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {formatPublicDate(notice.publishedAt, isBn)}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                    <Link
                      href="/notices"
                      className="px-5 py-2 rounded-full text-white text-xs font-bold hover:opacity-90 transition-opacity"
                      style={{ backgroundColor: accent }}
                    >
                      {bi('View All Notice', 'সকল নোটিশ দেখুন')}
                    </Link>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Welcome / Greeting Card with Campus Photo */}
            <section className="bg-white border border-slate-200 shadow-2xs p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h2 className="text-lg sm:text-xl font-extrabold" style={{ color: primary }}>
                  {bi('Warm Greetings & Welcome', 'আন্তরিক শুভেচ্ছা ও স্বাগতম')}
                </h2>
                <p className="text-xs italic text-slate-500 mt-0.5">{tagline}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                {config.aboutImageUrl ? (
                  <div className="sm:col-span-5">
                    <img
                      src={config.aboutImageUrl}
                      alt={heroTitle}
                      className="w-full h-44 object-cover border border-slate-200"
                    />
                  </div>
                ) : null}
                <div
                  className={
                    config.aboutImageUrl ? 'sm:col-span-7 space-y-3' : 'sm:col-span-12 space-y-3'
                  }
                >
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {aboutBody}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {config.eiinNumber ? (
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-mono font-semibold border border-slate-200">
                        EIIN: {config.eiinNumber}
                      </span>
                    ) : null}
                    {config.schoolCode ? (
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-mono font-semibold border border-slate-200">
                        {bi('School Code', 'স্কুল কোড')}: {config.schoolCode}
                      </span>
                    ) : null}
                    {config.collegeCode ? (
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-mono font-semibold border border-slate-200">
                        {bi('College Code', 'কলেজ কোড')}: {config.collegeCode}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            {/* Campus Stats Strip */}
            {vis.stats && stats.length > 0 ? (
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {stats.map((st, idx) => (
                  <div
                    key={`${st.labelEn}-${idx}`}
                    className="bg-white border border-slate-200 p-4 text-center shadow-2xs"
                  >
                    <p className="text-2xl font-extrabold" style={{ color: primary }}>
                      {st.value}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600 mt-1">
                      {isBn ? st.labelBn || st.labelEn : st.labelEn}
                    </p>
                  </div>
                ))}
              </section>
            ) : null}
          </div>

          {/* Right 4 Columns: Chairman & Principal Rounded Gradient Profile Cards */}
          <aside className="lg:col-span-4 space-y-5">
            {vis.principalMessage ? (
              <>
                {/* Chairman Card */}
                <div
                  className="rounded-xl p-5 text-white text-center shadow-md space-y-3"
                  style={{
                    background: `linear-gradient(160deg, ${primary} 0%, #0F172A 100%)`,
                  }}
                >
                  <p className="text-[11px] font-bold uppercase tracking-widest text-white/80">
                    {chairmanTitle}
                  </p>
                  {config.chairmanPhotoUrl ? (
                    <img
                      src={config.chairmanPhotoUrl}
                      alt={chairmanName}
                      className="w-28 h-28 mx-auto rounded-lg object-cover border-2 border-white/60 shadow"
                    />
                  ) : (
                    <div className="w-24 h-24 mx-auto rounded-lg bg-white/15 border border-white/30 flex items-center justify-center text-3xl font-extrabold">
                      {chairmanName.trim().charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-extrabold">{chairmanName}</h3>
                    <p className="text-xs text-white/85 mt-1.5 line-clamp-4 leading-relaxed">
                      {chairmanMessage}
                    </p>
                  </div>
                </div>

                {/* Principal Card */}
                <div
                  data-testid="principal-message-section"
                  className="rounded-xl p-5 text-white text-center shadow-md space-y-3"
                  style={{
                    background: `linear-gradient(160deg, ${primary} 0%, #0F172A 100%)`,
                  }}
                >
                  <p className="text-[11px] font-bold uppercase tracking-widest text-white/80">
                    {principalTitle}
                  </p>
                  {config.principalPhotoUrl ? (
                    <img
                      src={config.principalPhotoUrl}
                      alt={principalName}
                      className="w-28 h-28 mx-auto rounded-lg object-cover border-2 border-white/60 shadow"
                    />
                  ) : (
                    <div className="w-24 h-24 mx-auto rounded-lg bg-white/15 border border-white/30 flex items-center justify-center text-3xl font-extrabold">
                      {principalName.trim().charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-extrabold">{principalName}</h3>
                    <p className="text-xs text-white/85 mt-1.5 line-clamp-5 leading-relaxed">
                      {principalMessage}
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </aside>
        </div>

        {/* 4. Recent News & Events (4-column bordered cards) */}
        {vis.news && news.length > 0 ? (
          <section className="bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base sm:text-lg font-extrabold" style={{ color: primary }}>
                {bi('Recent News & Upcoming Events', 'সাম্প্রতিক সংবাদ ও অনুষ্ঠান')}
              </h2>
              <Link
                href="/news"
                className="text-xs font-bold hover:underline"
                style={{ color: accent }}
              >
                {bi('View All', 'সব দেখুন')} &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {news.map((item) => (
                <div
                  key={item.id}
                  className="border-2 rounded-lg overflow-hidden flex flex-col justify-between text-white"
                  style={{ borderColor: accent, backgroundColor: primary }}
                >
                  <div className="p-4 space-y-2">
                    <p className="text-[10px] font-mono text-white/75">
                      {formatPublicDate(item.publishedAt, isBn)}
                    </p>
                    <h3 className="text-xs sm:text-sm font-bold leading-snug line-clamp-2">
                      {isBn ? item.titleBn || item.title : item.title}
                    </h3>
                    {item.summary ? (
                      <p className="text-[11px] text-white/80 line-clamp-2">{item.summary}</p>
                    ) : null}
                  </div>
                  <div className="px-4 pb-4">
                    <Link
                      href="/news"
                      className="inline-block px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      {bi('Read More', 'বিস্তারিত')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* 5. Campus Photo Gallery Strip */}
        {vis.gallery && galleryPhotos.length > 0 ? (
          <section className="bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-extrabold" style={{ color: primary }}>
                {bi('Campus Photo Gallery', 'ক্যাম্পাস ফটোগ্যালারি')}
              </h2>
              <Link href="/gallery" className="text-xs font-bold" style={{ color: accent }}>
                {bi('Full Gallery', 'সকল ছবি')} &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {galleryPhotos.slice(0, 8).map((photo) => (
                <Link
                  key={photo.id}
                  href="/gallery"
                  className="group relative aspect-[4/3] overflow-hidden border border-slate-200 bg-slate-100"
                >
                  <img
                    src={photo.thumbnailUrl || photo.mediaUrl}
                    alt={photo.captionBn || photo.caption || heroTitle}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* 6. Important Links, Office Hours & Digital Portals */}
        {vis.portals ? (
          <section
            className="text-white p-6 grid grid-cols-1 md:grid-cols-3 gap-6"
            style={{ backgroundColor: primary }}
          >
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/80 mb-3">
                {bi('Important Education Links', 'গুরুত্বপূর্ণ সরকারি লিংক')}
              </h3>
              <ul className="space-y-1.5 text-xs">
                {BD_IMPORTANT_LINKS.map((lnk) => (
                  <li key={lnk.href}>
                    <a
                      href={lnk.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/90 hover:underline"
                    >
                      &raquo; {bi(lnk.labelEn, lnk.labelBn)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/80 mb-3">
                {bi('Digital Campus Portals', 'ডিজিটাল পোর্টাল')}
              </h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link href="/portal" className="hover:underline">
                    &raquo; {bi('Student & Guardian Portal', 'শিক্ষার্থী ও অভিভাবক পোর্টাল')}
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:underline">
                    &raquo; {bi('Teacher & Staff Login', 'শিক্ষক ও স্টাফ ড্যাশবোর্ড')}
                  </Link>
                </li>
                <li>
                  <Link href="/verify/certificate" className="hover:underline">
                    &raquo; {bi('Online Certificate Verification', 'অনলাইন সনদ যাচাই')}
                  </Link>
                </li>
              </ul>
            </div>
            <div className="space-y-1.5 text-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/80 mb-3">
                {bi('Office & Opening Hours', 'অফিস সময় ও যোগাযোগ')}
              </h3>
              <p className="text-white/90">{address}</p>
              <p className="text-white/90">{officeHours}</p>
              <p className="font-mono font-bold text-white">{phone}</p>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
