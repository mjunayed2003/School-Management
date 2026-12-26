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
 * Heritage Maroon Govt. High School Style (inspired by ggbhs.edu.bd)
 * - Soft sky-blue outer backdrop with white boxed container
 * - Orange-badged "News:" ticker strip
 * - Split Hero Row: Campus Photo Slider (66% Left) + Live Notice Board with Date Pills (34% Right)
 * - Stacked horizontal Chairman & Headmaster Message cards with maroon headers + School History
 * - Right sidebar Quick Action Maroon Bars (Class Routine, Exam Routine, Result, Admission) + Important Links
 */
export function ClassicAcademicTemplate(ctx: TemplateRenderContext) {
  const { config, notices, news, galleryPhotos, isBn } = ctx;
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
      data-testid="tenant-template-classic-academic"
      className="bg-gradient-to-b from-sky-100/80 via-sky-50/40 to-slate-100 py-5 px-3 sm:px-6"
    >
      <div className="max-w-7xl mx-auto bg-white border border-slate-300 shadow-sm p-4 sm:p-6 space-y-5">
        {/* 1. Orange News Ticker */}
        {vis.notices ? (
          <div className="border border-slate-300 bg-slate-50 flex items-stretch overflow-hidden">
            <div
              className="px-3.5 py-2 text-white text-xs font-extrabold shrink-0 flex items-center"
              style={{ backgroundColor: accent }}
            >
              {bi('News:', 'সংবাদ ও নোটিশ:')}
            </div>
            <div className="px-4 py-2 text-xs font-semibold text-slate-800 flex items-center gap-6 overflow-x-auto whitespace-nowrap">
              {notices.length > 0 ? (
                notices.map((n) => (
                  <Link key={n.id} href="/notices" className="hover:underline">
                    &#9679; {n.title}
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

        {/* 2. Split Hero Row: Left Campus Slider (8 cols) + Right Notice Board (4 cols) */}
        <section
          data-testid="tenant-home-hero"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          <div className="lg:col-span-8 border border-slate-300 overflow-hidden">
            <HeroPhotoSlider
              slides={slides}
              fallbackTitle={heroTitle}
              fallbackSubtitle={heroSubtitle}
              primaryColor={primary}
              accentColor={accent}
              isBn={isBn}
              heightClass="h-60 sm:h-80"
              captionBarColor={primary}
            />
          </div>

          {vis.notices ? (
            <div className="lg:col-span-4 border border-slate-300 flex flex-col bg-white">
              <div
                className="px-4 py-2.5 text-white text-sm font-bold flex items-center justify-between"
                style={{ backgroundColor: primary }}
              >
                <span>{bi('Notice Board', 'নোটিশ বোর্ড')}</span>
                <Link href="/notices" className="text-[11px] underline text-white/95">
                  {bi('View All', 'সবগুলো')} &raquo;
                </Link>
              </div>
              <div className="p-3.5 flex-1 overflow-y-auto max-h-80">
                {notices.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    {bi('No notices published yet.', 'কোনো নোটিশ প্রকাশিত হয়নি।')}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {notices.map((notice) => (
                      <li key={notice.id} className="py-2.5 first:pt-0 space-y-1">
                        {notice.publishedAt ? (
                          <span className="inline-block px-2 py-0.5 text-[10px] font-mono font-semibold bg-sky-600 text-white rounded-xs">
                            {formatPublicDate(notice.publishedAt, isBn)}
                          </span>
                        ) : null}
                        <Link
                          href="/notices"
                          className="block text-xs font-semibold text-slate-800 hover:underline leading-snug"
                        >
                          {notice.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </section>

        {/* 3. Main 2-Column Content (8 cols Left | 4 cols Right Sidebar) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 Columns: Chairman & Headmaster Horizontal Message Cards + School History + Gallery */}
          <div className="lg:col-span-8 space-y-5">
            {vis.principalMessage ? (
              <>
                {/* Chairman Message Card */}
                <section className="border border-slate-300 bg-white">
                  <div
                    className="px-4 py-2 text-white text-xs sm:text-sm font-bold"
                    style={{ backgroundColor: primary }}
                  >
                    {bi('Message from the Chairman', 'সভাপতি মহোদয়ের বার্তা')}
                  </div>
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start">
                    <div className="shrink-0 text-center">
                      {config.chairmanPhotoUrl ? (
                        <img
                          src={config.chairmanPhotoUrl}
                          alt={chairmanName}
                          className="w-24 h-28 object-cover border border-slate-300 mx-auto"
                        />
                      ) : (
                        <div
                          className="w-24 h-28 flex items-center justify-center text-white text-2xl font-bold mx-auto"
                          style={{ backgroundColor: primary }}
                        >
                          {chairmanName.trim().charAt(0).toUpperCase()}
                        </div>
                      )}
                      <p className="text-xs font-bold text-slate-900 mt-1.5 max-w-[110px]">
                        {chairmanName}
                      </p>
                      <p className="text-[10px] text-slate-500 max-w-[110px]">{chairmanTitle}</p>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {chairmanMessage}
                    </p>
                  </div>
                </section>

                {/* Headmaster / Principal Message Card */}
                <section
                  data-testid="principal-message-section"
                  className="border border-slate-300 bg-white"
                >
                  <div
                    className="px-4 py-2 text-white text-xs sm:text-sm font-bold"
                    style={{ backgroundColor: primary }}
                  >
                    {bi("Headmaster / Principal's Message", 'প্রধান শিক্ষক / অধ্যক্ষের বাণী')}
                  </div>
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start">
                    <div className="shrink-0 text-center">
                      {config.principalPhotoUrl ? (
                        <img
                          src={config.principalPhotoUrl}
                          alt={principalName}
                          className="w-24 h-28 object-cover border border-slate-300 mx-auto"
                        />
                      ) : (
                        <div
                          className="w-24 h-28 flex items-center justify-center text-white text-2xl font-bold mx-auto"
                          style={{ backgroundColor: primary }}
                        >
                          {principalName.trim().charAt(0).toUpperCase()}
                        </div>
                      )}
                      <p className="text-xs font-bold text-slate-900 mt-1.5 max-w-[110px]">
                        {principalName}
                      </p>
                      <p className="text-[10px] text-slate-500 max-w-[110px]">{principalTitle}</p>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {principalMessage}
                    </p>
                  </div>
                </section>
              </>
            ) : null}

            {/* Institution History */}
            <section className="border border-slate-300 bg-white">
              <div
                className="px-4 py-2 text-white text-xs sm:text-sm font-bold"
                style={{ backgroundColor: primary }}
              >
                {bi('Institution History & Overview', 'প্রতিষ্ঠানের ইতিহাস ও পরিচিতি')}
              </div>
              <div className="p-5 space-y-4">
                {config.aboutImageUrl ? (
                  <img
                    src={config.aboutImageUrl}
                    alt={heroTitle}
                    className="w-full max-h-60 object-cover border border-slate-200"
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
                        className="border border-slate-200 bg-slate-50 p-3 text-center"
                      >
                        <p className="text-xl font-extrabold" style={{ color: primary }}>
                          {st.value}
                        </p>
                        <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                          {isBn ? st.labelBn || st.labelEn : st.labelEn}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Gallery Grid */}
            {vis.gallery && galleryPhotos.length > 0 ? (
              <section className="border border-slate-300 bg-white">
                <div
                  className="px-4 py-2 text-white text-xs sm:text-sm font-bold flex items-center justify-between"
                  style={{ backgroundColor: primary }}
                >
                  <span>{bi('Photo Gallery', 'ফটোগ্যালারি')}</span>
                  <Link href="/gallery" className="text-[11px] underline">
                    {bi('All Photos', 'সকল ছবি')}
                  </Link>
                </div>
                <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {galleryPhotos.slice(0, 8).map((p) => (
                    <Link
                      key={p.id}
                      href="/gallery"
                      className="aspect-[4/3] overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={p.thumbnailUrl || p.mediaUrl}
                        alt={p.captionBn || p.caption || heroTitle}
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {/* Right 4 Columns: Quick Action Maroon Bars + Important Links + Contact */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Quick Action Maroon Bars (like ggbhs.edu.bd) */}
            <div className="space-y-2">
              {[
                {
                  href: '/admissions-info',
                  label: bi('Online Admission Info', 'ভর্তি তথ্য ও আবেদন'),
                },
                { href: '/portal', label: bi('Class Routine & Results', 'ক্লাস রুটিন ও ফলাফল') },
                { href: '/staff', label: bi('Teachers & Staff Directory', 'শিক্ষকমণ্ডলী ও কর্মচারী') },
                {
                  href: '/verify/certificate',
                  label: bi('Certificate Verification', 'সার্টিফিকেট যাচাই'),
                },
                { href: '/login', label: bi('Teacher / Office Login', 'শিক্ষক ও অফিস লগইন') },
              ].map((btn) => (
                <Link
                  key={btn.href}
                  href={btn.href}
                  className="flex items-center justify-between px-4 py-2.5 text-white text-xs font-bold hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: primary }}
                >
                  <span>{btn.label}</span>
                  <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[11px]">
                    &rarr;
                  </span>
                </Link>
              ))}
            </div>

            {/* Latest News Box */}
            {vis.news && news.length > 0 ? (
              <section className="border border-slate-300 bg-white">
                <div
                  className="px-4 py-2 text-white text-xs font-bold"
                  style={{ backgroundColor: accent }}
                >
                  {bi('Recent Campus News', 'সাম্প্রতিক সংবাদ')}
                </div>
                <ul className="p-3.5 divide-y divide-slate-200 text-xs">
                  {news.map((item) => (
                    <li key={item.id} className="py-2 first:pt-0">
                      <Link href="/news" className="font-semibold text-slate-800 hover:underline">
                        {isBn ? item.titleBn || item.title : item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Important Government Links */}
            <section className="border border-slate-300 bg-white">
              <div
                className="px-4 py-2 text-white text-xs font-bold"
                style={{ backgroundColor: primary }}
              >
                {bi('Important Links', 'গুরুত্বপূর্ণ লিঙ্কসমূহ')}
              </div>
              <ul className="divide-y divide-slate-200 text-xs">
                {BD_IMPORTANT_LINKS.map((lnk) => (
                  <li key={lnk.href}>
                    <a
                      href={lnk.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block px-3.5 py-2 text-slate-700 hover:bg-slate-50 font-medium"
                    >
                      &raquo; {bi(lnk.labelEn, lnk.labelBn)}
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            {/* Campus Contact Card */}
            <section className="border border-slate-300 bg-slate-50 p-4 text-xs space-y-1">
              <h3 className="font-bold text-slate-900 pb-1 border-b border-slate-200">
                {bi('Campus Contact', 'যোগাযোগ')}
              </h3>
              <p className="text-slate-700">{address}</p>
              <p className="text-slate-600">{officeHours}</p>
              <p className="font-mono font-bold text-slate-900">{phone}</p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
