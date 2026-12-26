'use client';

import React from 'react';
import Link from 'next/link';
import { HeroPhotoSlider } from './HeroPhotoSlider';
import {
  formatPublicDate,
  resolveTemplateStrings,
  type TemplateRenderContext,
} from './template-helpers';

/**
 * Engineering & Polytechnic Institute Style (inspired by ietrangpur.com)
 * - Clean white page with dark navy (#141B38) & maroon (#991B1B) highlights
 * - 70% Left / 30% Right layout:
 *   - Left: Wide Campus Cover Slider + Bordered Notice Marquee + Tabular Notice Board (Serial | Description | Date | View)
 *           + Quick Feature/Department Cards + Horizontal Photo Gallery Strip
 *   - Right: Stacked Chairman Speech & Principal Speech with portrait photos + Campus Photo + Contact Box
 */
export function TechPolytechnicTemplate(ctx: TemplateRenderContext) {
  const { site, config, notices, news, galleryPhotos, staffCount, isBn } = ctx;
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

  const primary = config.primaryColor; // Dark Navy #141B38
  const accent = config.accentColor; // Maroon #991B1B
  const vis = config.sectionVisibility;

  return (
    <div
      data-testid="tenant-template-tech-polytechnic"
      className="bg-white py-5 sm:py-7 px-4 sm:px-6"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Main Column (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* 1. Wide Campus Cover Slider */}
            <section
              data-testid="tenant-home-hero"
              className="border border-slate-200 overflow-hidden shadow-2xs"
            >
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
            </section>

            {/* 2. Bordered Grey Notice Marquee */}
            {vis.notices ? (
              <div className="border border-slate-300 bg-slate-50 px-4 py-2.5 flex items-center gap-3 overflow-x-auto whitespace-nowrap text-xs font-semibold text-slate-800">
                <span
                  className="px-2.5 py-0.5 text-white text-[11px] font-bold uppercase shrink-0"
                  style={{ backgroundColor: accent }}
                >
                  {bi('Update', 'বিজ্ঞপ্তি')}
                </span>
                {notices.length > 0 ? (
                  notices.map((n) => (
                    <Link key={n.id} href="/notices" className="hover:underline">
                      &bull; {n.title}
                    </Link>
                  ))
                ) : (
                  <span>
                    {tagline} &mdash;{' '}
                    {site?.isAdmissionOpen
                      ? bi('Admissions Open Now', 'ভর্তি কার্যক্রম চলমান')
                      : heroTitle}
                  </span>
                )}
              </div>
            ) : null}

            {/* 3. Tabular Notice Board (ietrangpur.com signature layout) */}
            {vis.notices ? (
              <section className="space-y-3">
                <div
                  className="flex items-center justify-between border-b-2 pb-2"
                  style={{ borderColor: primary }}
                >
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    {bi('Notice Board', 'নোটিশ বোর্ড')}
                  </h2>
                  <Link
                    href="/notices"
                    className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors"
                  >
                    {bi('See All', 'সব দেখুন')}
                  </Link>
                </div>

                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-white" style={{ backgroundColor: primary }}>
                        <th className="py-2.5 px-3 font-bold w-14">{bi('SL', 'ক্রমিক')}</th>
                        <th className="py-2.5 px-3 font-bold">{bi('Description', 'বিবরণ')}</th>
                        <th className="py-2.5 px-3 font-bold w-32">
                          {bi('Publish Date', 'তারিখ')}
                        </th>
                        <th className="py-2.5 px-3 font-bold w-24 text-center">
                          {bi('Action', 'দেখুন')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {notices.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-500">
                            {bi('No notices published yet.', 'এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}
                          </td>
                        </tr>
                      ) : (
                        notices.map((notice, index) => (
                          <tr key={notice.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-500">
                              {String(index + 1).padStart(2, '0')}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-800">
                              {notice.title}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              {formatPublicDate(notice.publishedAt, isBn) || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <Link
                                href="/notices"
                                className="inline-block px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold"
                              >
                                {bi('View', 'দেখুন')}
                              </Link>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {/* 4. Stats & Quick Campus Cards */}
            {vis.stats && stats.length > 0 ? (
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {stats.map((st, idx) => (
                  <div
                    key={`${st.labelEn}-${idx}`}
                    className="border border-slate-200 bg-slate-50 p-4 text-center"
                  >
                    <p className="text-2xl font-extrabold font-mono" style={{ color: primary }}>
                      {st.value}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                      {isBn ? st.labelBn || st.labelEn : st.labelEn}
                    </p>
                  </div>
                ))}
              </section>
            ) : null}

            {/* 5. Quick Access / Academic Portals Grid (4-column cards) */}
            {vis.portals ? (
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    href: '/admissions-info',
                    title: bi('Admissions', 'ভর্তি তথ্য'),
                    sub: bi('Apply Online', 'অনলাইন আবেদন'),
                  },
                  {
                    href: '/portal',
                    title: bi('Results & Portal', 'ফলাফল ও পোর্টাল'),
                    sub: bi('Student Portal', 'শিক্ষার্থী পোর্টাল'),
                  },
                  {
                    href: '/staff',
                    title: bi('Faculty', 'শিক্ষকমণ্ডলী'),
                    sub: `${staffCount}+ ${bi('Members', 'জন')}`,
                  },
                  {
                    href: '/verify/certificate',
                    title: bi('Verify Cert', 'সনদ যাচাই'),
                    sub: bi('QR / Code', 'তাৎক্ষণিক যাচাই'),
                  },
                ].map((card) => (
                  <Link
                    key={card.href + card.title}
                    href={card.href}
                    className="border border-slate-200 bg-white p-4 hover:border-slate-400 transition-colors"
                  >
                    <div className="h-1 w-8 mb-2.5" style={{ backgroundColor: accent }} />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">{card.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{card.sub}</p>
                  </Link>
                ))}
              </section>
            ) : null}

            {/* 6. Recent News */}
            {vis.news && news.length > 0 ? (
              <section className="border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {bi('Latest News & Workshops', 'সংবাদ, সেমিনার ও কার্যক্রম')}
                  </h2>
                  <Link href="/news" className="text-xs font-bold" style={{ color: accent }}>
                    {bi('All News', 'সব সংবাদ')} &rarr;
                  </Link>
                </div>
                <ul className="divide-y divide-slate-100 text-xs">
                  {news.map((item) => (
                    <li key={item.id} className="py-2 flex items-start justify-between gap-3">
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

            {/* 7. Bottom Horizontal Photo Gallery Strip */}
            {vis.gallery && galleryPhotos.length > 0 ? (
              <section className="space-y-3">
                <div
                  className="flex items-center justify-between border-b-2 pb-2"
                  style={{ borderColor: primary }}
                >
                  <h2 className="text-base font-extrabold text-slate-900">
                    {bi('Campus Photo Gallery', 'ফটোগ্যালারি')}
                  </h2>
                  <Link href="/gallery" className="text-xs font-bold" style={{ color: accent }}>
                    {bi('View All', 'সব ছবি')} &rarr;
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
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {/* Right Sidebar Column (4 cols): Chairman Speech, Principal Speech, Campus Photo */}
          <aside className="lg:col-span-4 space-y-5">
            {vis.principalMessage ? (
              <>
                <section className="border border-slate-200 bg-slate-50/70 p-5 space-y-3">
                  <h3
                    className="text-sm font-extrabold pb-2 border-b-2"
                    style={{ color: primary, borderColor: accent }}
                  >
                    {bi('Chairman Speech', 'চেয়ারম্যান / সভাপতির বাণী')}
                  </h3>
                  <div className="flex items-center gap-3">
                    {config.chairmanPhotoUrl ? (
                      <img
                        src={config.chairmanPhotoUrl}
                        alt={chairmanName}
                        className="w-20 h-20 object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-16 h-16 flex items-center justify-center text-white text-xl font-bold shrink-0"
                        style={{ backgroundColor: primary }}
                      >
                        {chairmanName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-900">{chairmanName}</p>
                      <p className="text-[11px] text-slate-500">{chairmanTitle}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {chairmanMessage}
                  </p>
                </section>

                <section
                  data-testid="principal-message-section"
                  className="border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                >
                  <h3
                    className="text-sm font-extrabold pb-2 border-b-2"
                    style={{ color: primary, borderColor: accent }}
                  >
                    {bi('Principal Speech', 'অধ্যক্ষের বাণী')}
                  </h3>
                  <div className="flex items-center gap-3">
                    {config.principalPhotoUrl ? (
                      <img
                        src={config.principalPhotoUrl}
                        alt={principalName}
                        className="w-20 h-20 object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-16 h-16 flex items-center justify-center text-white text-xl font-bold shrink-0"
                        style={{ backgroundColor: accent }}
                      >
                        {principalName.trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-900">{principalName}</p>
                      <p className="text-[11px] text-slate-500">{principalTitle}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {principalMessage}
                  </p>
                </section>
              </>
            ) : null}

            {/* Campus Photo & About Card */}
            <section className="border border-slate-200 bg-white overflow-hidden">
              {config.aboutImageUrl ? (
                <img
                  src={config.aboutImageUrl}
                  alt={heroTitle}
                  className="w-full h-44 object-cover border-b border-slate-200"
                />
              ) : null}
              <div className="p-4 space-y-2 text-xs">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {bi('About Campus', 'প্রতিষ্ঠান পরিচিতি')}
                </h3>
                <p className="text-slate-600 leading-relaxed line-clamp-5">{aboutBody}</p>
                <div className="pt-2 border-t border-slate-100 space-y-0.5 text-slate-600">
                  <p>{address}</p>
                  <p>{officeHours}</p>
                  <p className="font-mono font-bold text-slate-900">{phone}</p>
                </div>
                <Link
                  href="/contact"
                  className="inline-block mt-2 px-4 py-1.5 text-white text-xs font-bold"
                  style={{ backgroundColor: accent }}
                >
                  {bi('Call / Contact Us', 'যোগাযোগ করুন')}
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
