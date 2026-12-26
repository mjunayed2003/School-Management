'use client';

import React from 'react';
import Link from 'next/link';
import { HeroPhotoSlider } from './HeroPhotoSlider';
import {
  BD_EMERGENCY_HELPLINES,
  BD_IMPORTANT_LINKS,
  formatPublicDate,
  resolveTemplateStrings,
  type TemplateRenderContext,
} from './template-helpers';

/**
 * Bangladesh National Portal Boxed Style (inspired by lscs.edu.bd)
 * - Centered white boxed container over subtle light-grey backdrop
 * - Royal purple (#6B2D8F) + emerald green (#15803D) accents
 * - 75% Left: Campus Banner Slider + Notice Marquee + Notice Board + 2x3 Quick-Info Category Grid + Photo Gallery
 * - 25% Right Sidebar: Purple-headed Chairman & Principal Portrait Cards + Important Links + BD Emergency Helplines (333, 999, 109, 1098)
 */
export function VibrantKgTemplate(ctx: TemplateRenderContext) {
  const { config, notices, news, galleryPhotos, staffCount, isBn } = ctx;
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
    address,
    phone,
  } = resolveTemplateStrings(ctx);

  const primary = config.primaryColor; // Royal Purple #6B2D8F
  const accent = config.accentColor; // Emerald Green #15803D
  const vis = config.sectionVisibility;

  const infoBoxes = [
    {
      title: bi('Institution Information', 'প্রতিষ্ঠান সংক্রান্ত তথ্য'),
      links: [
        { href: '/contact', label: bi('History & Contact', 'ইতিহাস ও যোগাযোগ') },
        {
          href: '/staff',
          label: bi(`Teachers & Staff (${staffCount})`, `শিক্ষকমণ্ডলী (${staffCount})`),
        },
        { href: '/gallery', label: bi('Campus Photo Gallery', 'ক্যাম্পাস ফটোগ্যালারি') },
      ],
    },
    {
      title: bi('Academic Information', 'পাঠদান সংক্রান্ত তথ্য'),
      links: [
        { href: '/portal', label: bi('Class Routine & Syllabus', 'ক্লাস রুটিন ও সিলেবাস') },
        { href: '/notices', label: bi('Academic Notices', 'একাডেমিক নোটিশ') },
        { href: '/portal', label: bi('Attendance & Homework', 'উপস্থিতি ও হোমওয়ার্ক') },
      ],
    },
    {
      title: bi('Admission Information', 'ভর্তি সংক্রান্ত তথ্য'),
      links: [
        { href: '/admissions-info', label: bi('Admission Circular', 'ভর্তি বিজ্ঞপ্তি ও নির্দেশিকা') },
        { href: '/admissions', label: bi('Online Admission Form', 'অনলাইন ভর্তি আবেদন') },
        {
          href: '/admissions/status',
          label: bi('Check Application Status', 'আবেদনের অবস্থা যাচাই'),
        },
      ],
    },
    {
      title: bi('Examinations & Results', 'পরীক্ষা ও ফলাফল'),
      links: [
        { href: '/portal', label: bi('Student Exam Results', 'পরীক্ষার ফলাফল দেখুন') },
        {
          href: '/verify/certificate',
          label: bi('Certificate Verification', 'প্রশংসাপত্র ও সনদ যাচাই'),
        },
        { href: '/notices', label: bi('Exam Schedules', 'পরীক্ষার সময়সূচি') },
      ],
    },
    {
      title: bi('Co-Curricular & Events', 'কো-কারিকুলার ও অনুষ্ঠান'),
      links: [
        { href: '/news', label: bi('Campus News & Events', 'ক্যাম্পাস সংবাদ ও অনুষ্ঠান') },
        { href: '/gallery', label: bi('Sports & Cultural Photos', 'ক্রীড়া ও সাংস্কৃতিক ছবি') },
        { href: '/careers', label: bi('Careers & Circulars', 'নিয়োগ বিজ্ঞপ্তি') },
      ],
    },
    {
      title: bi('Online Services & Portals', 'ই-সেবা ও ডিজিটাল পোর্টাল'),
      links: [
        { href: '/portal', label: bi('Guardian & Student Portal', 'অভিভাবক ও শিক্ষার্থী পোর্টাল') },
        { href: '/portal', label: bi('Online Fee Payment', 'অনলাইন বেতন ও ফি পরিশোধ') },
        { href: '/login', label: bi('Teacher & Admin Login', 'শিক্ষক ও অফিস লগইন') },
      ],
    },
  ];

  return (
    <div data-testid="tenant-template-vibrant-kg" className="bg-[#ECEFF1] py-5 px-3 sm:px-6">
      <div className="max-w-6xl mx-auto bg-white border border-slate-300 shadow-sm p-4 sm:p-5 space-y-5">
        {/* 1. Campus Hero Banner Slider */}
        <section data-testid="tenant-home-hero" className="border border-slate-200 overflow-hidden">
          <HeroPhotoSlider
            slides={slides}
            fallbackTitle={heroTitle}
            fallbackSubtitle={tagline}
            primaryColor={primary}
            accentColor={accent}
            isBn={isBn}
            heightClass="h-56 sm:h-72"
            captionBarColor={primary}
          />
        </section>

        {/* 2. Green Scrolling Notice Marquee */}
        {vis.notices ? (
          <div
            className="border border-slate-300 bg-emerald-50/70 px-3.5 py-2 flex items-center gap-3 overflow-x-auto whitespace-nowrap text-xs font-bold"
            style={{ color: accent }}
          >
            <span className="px-2 py-0.5 text-white shrink-0" style={{ backgroundColor: accent }}>
              {bi('Notice', 'বিজ্ঞপ্তি')}
            </span>
            {notices.length > 0 ? (
              notices.map((n) => (
                <Link key={n.id} href="/notices" className="hover:underline">
                  &#9733; {n.title}
                </Link>
              ))
            ) : (
              <span>{heroSubtitle}</span>
            )}
          </div>
        ) : null}

        {/* 3. Classic 75% Left / 25% Right National Portal Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 9 Columns */}
          <div className="lg:col-span-9 space-y-5">
            {/* Notice Board Box */}
            {vis.notices ? (
              <section className="border border-slate-300 bg-slate-50/70 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full text-white text-xs font-extrabold flex items-center justify-center"
                      style={{ backgroundColor: accent }}
                    >
                      !
                    </span>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {bi('Notice Board', 'নোটিশ বোর্ড (বিজ্ঞপ্তি)')}
                    </h2>
                  </div>
                  <Link
                    href="/notices"
                    className="px-3 py-1 text-white text-xs font-bold"
                    style={{ backgroundColor: primary }}
                  >
                    {bi('Read All', 'আরও পড়ুন')}
                  </Link>
                </div>

                {notices.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {bi('No notices published yet.', 'কোনো নোটিশ প্রকাশিত হয়নি।')}
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs sm:text-sm">
                    {notices.map((notice) => (
                      <li key={notice.id} className="flex items-start justify-between gap-2">
                        <Link
                          href="/notices"
                          className="text-slate-800 hover:underline font-medium flex items-start gap-2"
                        >
                          <span style={{ color: accent }}>&#9656;</span>
                          <span>{notice.title}</span>
                        </Link>
                        {notice.publishedAt ? (
                          <span className="text-[11px] font-mono text-slate-500 shrink-0">
                            {formatPublicDate(notice.publishedAt, isBn)}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {/* About / Stats Box */}
            <section className="border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <h2
                className="text-sm font-extrabold pb-1.5 border-b border-slate-200"
                style={{ color: primary }}
              >
                {bi('About Our Institution', 'প্রতিষ্ঠান পরিচিতি')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {aboutBody}
              </p>
              {vis.stats && stats.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {stats.map((st, idx) => (
                    <div
                      key={`${st.labelEn}-${idx}`}
                      className="border border-slate-200 bg-slate-50 p-2.5 text-center"
                    >
                      <p className="text-lg font-extrabold" style={{ color: primary }}>
                        {st.value}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600">
                        {isBn ? st.labelBn || st.labelEn : st.labelEn}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            {/* 2x3 Classic BD Portal Quick-Info Category Grid (like lscs.edu.bd) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {infoBoxes.map((box) => (
                <div
                  key={box.title}
                  className="border border-slate-300 bg-white p-4 shadow-2xs space-y-2.5"
                >
                  <h3
                    className="text-xs sm:text-sm font-extrabold pb-1.5 border-b border-slate-200"
                    style={{ color: primary }}
                  >
                    {box.title}
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {box.links.map((lnk) => (
                      <li key={lnk.label}>
                        <Link
                          href={lnk.href}
                          className="text-slate-700 hover:underline flex items-center gap-1.5"
                        >
                          <span style={{ color: accent }}>&#9656;</span>
                          <span>{lnk.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            {/* Dense Photo Gallery Grid */}
            {vis.gallery && galleryPhotos.length > 0 ? (
              <section className="border border-slate-300 bg-white">
                <div
                  className="px-4 py-2 text-white text-xs sm:text-sm font-bold flex items-center justify-between"
                  style={{ backgroundColor: primary }}
                >
                  <span>{bi('Photo Gallery', 'ছবি গ্যালারি')}</span>
                  <Link href="/gallery" className="text-[11px] underline">
                    {bi('See More', 'আরও দেখুন')}
                  </Link>
                </div>
                <div className="p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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

            {/* Recent News Line */}
            {vis.news && news.length > 0 ? (
              <section className="border border-slate-300 bg-white p-4 space-y-2">
                <h2
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: primary }}
                >
                  {bi('Latest News', 'সাম্প্রতিক সংবাদ')}
                </h2>
                <ul className="divide-y divide-slate-100 text-xs">
                  {news.map((item) => (
                    <li key={item.id} className="py-1.5 flex justify-between gap-2">
                      <Link href="/news" className="font-semibold text-slate-800 hover:underline">
                        {isBn ? item.titleBn || item.title : item.title}
                      </Link>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {formatPublicDate(item.publishedAt, isBn)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          {/* Right 3 Columns: Purple-Headed Chairman & Principal Portrait Cards + Links + Helplines */}
          <aside className="lg:col-span-3 space-y-4">
            {vis.principalMessage ? (
              <>
                <div className="border border-slate-300 bg-white text-center">
                  <div
                    className="px-3 py-1.5 text-white text-xs font-bold"
                    style={{ backgroundColor: primary }}
                  >
                    {chairmanTitle}
                  </div>
                  <div className="p-3 space-y-2">
                    {config.chairmanPhotoUrl ? (
                      <img
                        src={config.chairmanPhotoUrl}
                        alt={chairmanName}
                        className="w-28 h-32 mx-auto object-cover border border-slate-200"
                      />
                    ) : (
                      <div
                        className="w-24 h-28 mx-auto flex items-center justify-center text-white text-2xl font-bold"
                        style={{ backgroundColor: primary }}
                      >
                        {chairmanName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <p className="text-xs font-bold text-slate-900">{chairmanName}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-3">{chairmanMessage}</p>
                  </div>
                </div>

                <div
                  data-testid="principal-message-section"
                  className="border border-slate-300 bg-white text-center"
                >
                  <div
                    className="px-3 py-1.5 text-white text-xs font-bold"
                    style={{ backgroundColor: primary }}
                  >
                    {principalTitle}
                  </div>
                  <div className="p-3 space-y-2">
                    {config.principalPhotoUrl ? (
                      <img
                        src={config.principalPhotoUrl}
                        alt={principalName}
                        className="w-28 h-32 mx-auto object-cover border border-slate-200"
                      />
                    ) : (
                      <div
                        className="w-24 h-28 mx-auto flex items-center justify-center text-white text-2xl font-bold"
                        style={{ backgroundColor: accent }}
                      >
                        {principalName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <p className="text-xs font-bold text-slate-900">{principalName}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-4">{principalMessage}</p>
                  </div>
                </div>
              </>
            ) : null}

            {/* Important Links */}
            <div className="border border-slate-300 bg-white">
              <div
                className="px-3 py-1.5 text-white text-xs font-bold"
                style={{ backgroundColor: primary }}
              >
                {bi('Important Links', 'গুরুত্বপূর্ণ লিঙ্ক')}
              </div>
              <ul className="divide-y divide-slate-100 text-[11px] p-2">
                {BD_IMPORTANT_LINKS.map((lnk) => (
                  <li key={lnk.href}>
                    <a
                      href={lnk.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block py-1.5 text-slate-700 hover:underline"
                    >
                      &#9656; {bi(lnk.labelEn, lnk.labelBn)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Bangladesh Emergency Helplines (333, 999, 109, 1098) */}
            <div className="border border-slate-300 bg-white">
              <div
                className="px-3 py-1.5 text-white text-xs font-bold"
                style={{ backgroundColor: accent }}
              >
                {bi('Emergency Helplines', 'জরুরি হেল্পলাইন')}
              </div>
              <div className="p-2.5 grid grid-cols-2 gap-2">
                {BD_EMERGENCY_HELPLINES.map((hl) => (
                  <div
                    key={hl.number}
                    className="border border-slate-200 bg-slate-50 p-2 text-center"
                  >
                    <p className="text-base font-extrabold font-mono" style={{ color: primary }}>
                      {hl.number}
                    </p>
                    <p className="text-[10px] text-slate-600 leading-tight mt-0.5">
                      {bi(hl.labelEn, hl.labelBn)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-slate-300 bg-slate-50 p-3 text-[11px] text-slate-600 space-y-0.5">
              <p className="font-bold text-slate-900">{address}</p>
              <p className="font-mono font-bold text-slate-800">{phone}</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
