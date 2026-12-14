'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';
import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
import { getTenantBaseDomain } from '@/lib/host-config';

export function MarketingHome() {
  const { locale, t } = useMarketingLanguage();
  const isBn = locale === 'bn';

  // 1. Core Platform Pillars (Multi-tenant SaaS Architecture)
  const platformPillars = [
    {
      icon: '🏢',
      title: isBn ? 'মাল্টি-টেন্যান্ট ক্লাউড আর্কিটেকচার' : 'Multi-Tenant Cloud Architecture',
      desc: isBn
        ? `প্রতিটি স্কুলের জন্য স্বতন্ত্র সাব-ডোমেন (যেমন: school.${getTenantBaseDomain()}), কাস্টম লোগো এবং আলাদা ব্র্যান্ডিং।`
        : 'Unique subdomain for each institution with custom theme, logo and institutional branding.',
      tag: isBn ? 'আইসোলেশন' : 'Isolation',
      color: 'bg-amber-50/80 text-amber-900 border-amber-200/80',
    },
    {
      icon: '🛡️',
      title: isBn ? 'রো-লেভেল সিকিউরিটি (RLS)' : 'Forced Row-Level Security',
      desc: isBn
        ? 'ডাটাবেজ লেভেলে PostgreSQL RLS প্রয়োগ থাকায় এক প্রতিষ্ঠানের ডেটা অন্য প্রতিষ্ঠানের দেখার কোনো সুযোগ নেই।'
        : 'Strict Postgres RLS ensures strict institutional data segregation with zero cross-tenant leakage.',
      tag: isBn ? 'সর্বোচ্চ নিরাপত্তা' : 'Bank-Grade',
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      icon: '⚡',
      title: isBn ? 'ইনস্ট্যান্ট অটো-প্রভিশনিং' : 'Instant Auto-Provisioning',
      desc: isBn
        ? 'অনলাইনে আবেদন অনুমোদনের সাথে সাথে স্বয়ংক্রিয়ভাবে ডাটাবেজ, অ্যাডমিন অ্যাকাউন্ট ও ব্রাঞ্চ তৈরি হয়ে যায়।'
        : 'Automated tenant database provisioning, master admin account setup, and branch initialization.',
      tag: isBn ? 'অটোমেশন' : 'Automation',
      color: 'bg-blue-50 text-blue-800 border-blue-200',
    },
    {
      icon: '🇧🇩',
      title: isBn ? 'বাংলাদেশের শিক্ষাব্যবস্থার উপযোগী' : 'Engineered for Bangladesh',
      desc: isBn
        ? 'NCTB জিপিএ-৫ গ্রেডিং, কওমি/আলিয়া মাদ্রাসা কাঠামো, কারিগরি বোর্ড এবং স্থানীয় মোবাইল পেমেন্ট গেটওয়ে।'
        : 'Built-in support for NCTB, Madrasa, BTEB semester models, Bangla SMS and local MFS payments.',
      tag: isBn ? 'স্থানীয়করণ' : 'Localized',
      color: 'bg-purple-50 text-purple-800 border-purple-200',
    },
  ];

  // 2. All-in-One SaaS Modules
  const saasModules = [
    {
      icon: '📝',
      title: isBn ? 'ভর্তি ও শিক্ষার্থী ম্যানেজমেন্ট' : 'Student Lifecycle & Admissions',
      desc: isBn
        ? 'অনলাইন ভর্তি ফরম, অটো রোল জেনারেশন, ডিজিটাল আইডি কার্ড এবং সম্পূর্ণ শিক্ষার্থী প্রোফাইল।'
        : 'Digital admission workflow, auto roll allocation, student ID cards and biodata tracking.',
    },
    {
      icon: '⏱️',
      title: isBn ? 'স্মার্ট বায়োমেট্রিক ও ডিজিটাল হাজিরা' : 'Smart Attendance System',
      desc: isBn
        ? 'RFID কার্ড, ফিঙ্গারপ্রিন্ট বা অ্যাপ দিয়ে হাজিরা এবং অনুপস্থিত শিক্ষার্থীদের অভিভাবকদের তাত্ক্ষণিক SMS।'
        : 'RFID, fingerprint & mobile attendance with instant absent SMS alerts to guardians.',
    },
    {
      icon: '💳',
      title: isBn ? 'ফি কালেকশন ও হিসাববিজ্ঞান' : 'Automated Billing & Accounts',
      desc: isBn
        ? 'বিকাশ, নগদ, রকেটে সরাসরি ব্যাংকে ফি গ্রহণ, স্বয়ংক্রিয় ইনভয়েস, বকেয়া হিসাব ও ক্যাশ লেজার।'
        : 'Direct bKash/Nagad fee collection, automated invoice vouchers and chart of accounts.',
    },
    {
      icon: '📊',
      title: isBn ? 'পরীক্ষা ও প্রগ্রেস রিপোর্ট কার্ড' : 'Exam Grading & Report Cards',
      desc: isBn
        ? 'জাতীয় শিক্ষাক্রমের নতুন নিয়ম ও জিপিএ-৫ গ্রেডিং স্কেলে স্বয়ংক্রিয় মার্কশিট ও মেধা তালিকা।'
        : 'NCTB grading engine, tabulation sheets, printable PDF marks cards with QR verification.',
    },
    {
      icon: '📅',
      title: isBn ? 'ক্লাস ও পরীক্ষা রুটিন ইঞ্জিন' : 'Timetable & Scheduling',
      desc: isBn
        ? 'কনফ্লিক্ট-মুক্ত ক্লাস রুটিন তৈরি, পরীক্ষার সিট প্ল্যানিং এবং বিকল্প শিক্ষক বণ্টন সুবিধা।'
        : 'Conflict-free period scheduling, exam seat layouts and substitute teacher allocation.',
    },
    {
      icon: '📱',
      title: isBn ? 'ডেডিকেটেড পোর্টাল ও যোগাযোগ' : 'Integrated Portals & SMS',
      desc: isBn
        ? 'শিক্ষার্থী, অভিভাবক, শিক্ষক ও প্রতিষ্ঠানের জন্য আলাদা ড্যাশবোর্ড এবং আনলিমিটেড বাংলা SMS।'
        : 'Dedicated dashboards for parents, teachers, and school admin with bulk Bangla SMS.',
    },
  ];

  // 3. Institution Categories Supported by SaaS
  const audienceCards = [
    {
      icon: '🧸',
      title: t.kgTitle,
      desc: t.kgDesc,
      tag: 'KG & Pre-School',
      color: 'bg-amber-50/80 text-amber-900 border-amber-200/80',
    },
    {
      icon: '🏫',
      title: t.schoolTitle,
      desc: t.schoolDesc,
      tag: 'General School (বাংলা ও ইংলিশ)',
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      icon: '🕌',
      title: t.madrasaTitle,
      desc: t.madrasaDesc,
      tag: 'Madrasa (কওমি ও আলিয়া)',
      color: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      icon: '🏛️',
      title: t.collegeTitle,
      desc: t.collegeDesc,
      tag: 'College (একাদশ-দ্বাদশ ও ডিগ্রি)',
      color: 'bg-blue-50 text-blue-800 border-blue-200',
    },
    {
      icon: '⚙️',
      title: t.polytechnicTitle,
      desc: t.polytechnicDesc,
      tag: 'Polytechnic (BTEB কারিগরি)',
      color: 'bg-purple-50 text-purple-800 border-purple-200',
    },
  ];

  // 4. Platform Security & SLA Stats
  const platformStats = [
    { number: '১০০%', label: isBn ? 'টেন্যান্ট ডেটা আইসোলেশন' : 'Tenant Data Isolation' },
    { number: '২৫৬-বিট', label: isBn ? 'AES ফিল্ড এনক্রিপশন' : 'AES Data Encryption' },
    { number: '৯৯.৯%', label: isBn ? 'ক্লাউড হাই-অ্যাভেইলেবিলিটি' : 'SLA Uptime Guarantee' },
    { number: '০+', label: isBn ? 'ম্যানুয়াল কনফিগারেশন' : 'Zero Setup Friction' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#fcfaf6] text-slate-900 font-bengali selection:bg-amber-100 selection:text-amber-900">
      <MarketingHeader />

      <main className="flex-1">
        {/* 1. Hero Section: Login Page Warm Canvas + Right Education Illustration */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] border-b border-amber-950/10 pt-12 pb-16 px-4 sm:px-6 lg:px-8">
          {/* Subtle Warm Top Glow like Login Card */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-64 bg-gradient-to-b from-amber-100/40 via-amber-50/20 to-transparent blur-3xl pointer-events-none" />

          <div className="max-w-7xl mx-auto relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left Column: SaaS Value Proposition */}
              <div className="lg:col-span-7 text-center lg:text-left space-y-6">
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-100/70 border border-amber-300/80 text-amber-900 text-xs font-semibold">
                  <span>🎓</span>
                  <span>
                    {isBn
                      ? 'মাল্টি-টেন্যান্ট ক্লাউড এডুকেশন সফটওয়্যার প্ল্যাটফর্ম'
                      : 'Enterprise Multi-Tenant SaaS Campus Platform'}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-medium tracking-normal text-slate-900 leading-[1.22]">
                  {isBn ? (
                    <>
                      বাংলাদেশের শিক্ষা প্রতিষ্ঠানের জন্য <br className="hidden sm:inline" />
                      <span className="text-amber-900 underline decoration-amber-300 underline-offset-8">
                        সম্পূর্ণ ক্লাউড ইকোসিস্টেম
                      </span>
                    </>
                  ) : (
                    <>
                      The Next-Generation Operating System for{' '}
                      <span className="text-amber-900">Educational Institutions</span>
                    </>
                  )}
                </h1>

                <p className="text-slate-600 text-sm sm:text-base lg:text-lg leading-relaxed max-w-2xl mx-auto lg:mx-0">
                  {isBn
                    ? 'স্মার্ট ক্যাম্পাস হলো একটি আধুনিক SaaS সলিউশন—যেখানে একটিমাত্র সাবস্ক্রিপশনে যেকোনো কিন্ডারগার্টেন, স্কুল, মাদ্রাসা বা কলেজ তাদের নিজস্ব ব্র্যান্ডেড সাব-ডোমেনে ভর্তি, উপস্থিতি, রেজাল্ট, পেমেন্ট ও অ্যাকাউন্টস স্বয়ংক্রিয়ভাবে পরিচালনা করতে পারে।'
                    : 'Smart Campus provides a dedicated multi-tenant cloud workspace for schools, madrasas, and colleges with student lifecycle management, billing, attendance, and exam grading out-of-the-box.'}
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-2">
                  <Link
                    href="/apply"
                    className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-medium text-base shadow-md hover:shadow-lg transition-all text-center flex items-center justify-center space-x-2"
                  >
                    <span>🚀</span>
                    <span>{isBn ? 'আপনার প্রতিষ্ঠানের জন্য চালু করুন' : 'Deploy for Your Campus'}</span>
                  </Link>
                  <Link
                    href="/demo"
                    className="w-full sm:w-auto px-7 py-3.5 rounded-2xl border border-amber-300 bg-white hover:bg-amber-50/50 text-slate-800 font-medium text-base shadow-xs transition-all text-center flex items-center justify-center space-x-2"
                  >
                    <span>👀</span>
                    <span>{isBn ? 'লাইভ সফটওয়্যার ডেমো দেখুন' : 'Explore Platform Demo'}</span>
                  </Link>
                </div>

                {/* SaaS Architecture Trust Highlights */}
                <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto lg:mx-0 border-t border-amber-900/10 text-xs text-slate-600">
                  <div className="p-2.5 bg-white/80 rounded-xl border border-amber-100 shadow-2xs">
                    <span className="font-semibold text-slate-900 block mb-0.5 text-xs">
                      🔒 RLS ডাটা নিরাপত্তা
                    </span>
                    <span className="text-[11px] text-slate-500">প্রতিটি স্কুলের ডাটা সুরক্ষিত</span>
                  </div>
                  <div className="p-2.5 bg-white/80 rounded-xl border border-amber-100 shadow-2xs">
                    <span className="font-semibold text-slate-900 block mb-0.5 text-xs">
                      🌐 ডেডিকেটেড সাবডোমেন
                    </span>
                    <span className="text-[11px] text-slate-500">
                      school.{getTenantBaseDomain()}
                    </span>
                  </div>
                  <div className="p-2.5 bg-white/80 rounded-xl border border-amber-100 shadow-2xs">
                    <span className="font-semibold text-slate-900 block mb-0.5 text-xs">
                      📱 মোবাইল পোর্টাল
                    </span>
                    <span className="text-[11px] text-slate-500">অভিভাবক ও শিক্ষক অ্যাক্সেস</span>
                  </div>
                  <div className="p-2.5 bg-white/80 rounded-xl border border-amber-100 shadow-2xs">
                    <span className="font-semibold text-slate-900 block mb-0.5 text-xs">
                      ⚡ ক্লাউড হোস্টেড
                    </span>
                    <span className="text-[11px] text-slate-500">স্বয়ংক্রিয় ব্যাকআপ ও অডিট</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Educational Visual Showcase Card matching Login Aesthetic */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-md bg-white border border-amber-100/90 p-8 sm:p-9 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
                  {/* Subtle decorative top warm glow */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-gradient-to-b from-amber-100/60 to-transparent blur-2xl pointer-events-none" />

                  {/* Academic Graduation Cap & Diploma Vector */}
                  <div className="flex flex-col items-center text-center mb-6">
                    <GraduationCapIllustration size={125} className="mb-2" />
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      Smart Campus Platform
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 font-medium">
                      Multi-tenant Educational Management Cloud
                    </p>
                  </div>

                  {/* Live Institutional Metrics Inside Education Badge */}
                  <div className="space-y-3 bg-[#fbf9f4] p-4 rounded-2xl border border-amber-100/80 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-amber-200/40">
                      <span className="text-slate-600 font-normal">
                        🎓 {isBn ? 'সাপোর্টেড কারিকুলাম:' : 'Curriculum:'}
                      </span>
                      <span className="font-semibold text-slate-800">NCTB / Madrasa / BTEB</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-amber-200/40">
                      <span className="text-slate-600 font-normal">
                        ⚡ {isBn ? 'অনবোর্ডিং স্পিড:' : 'Tenant Provisioning:'}
                      </span>
                      <span className="font-semibold text-emerald-800">স্বয়ংক্রিয় ইনস্ট্যান্ট রেডি</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-amber-200/40">
                      <span className="text-slate-600 font-normal">
                        💳 {isBn ? 'পেমেন্ট গেটওয়ে:' : 'Payment Gateways:'}
                      </span>
                      <span className="font-semibold text-slate-800">বিকাশ • নগদ • রকেট</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-slate-600 font-normal">
                        🛡️ {isBn ? 'ডাটাবেজ আইসোলেশন:' : 'Data Privacy:'}
                      </span>
                      <span className="font-semibold text-blue-800">RLS + AES-256</span>
                    </div>
                  </div>

                  {/* CTA button matching login page button */}
                  <div className="mt-6">
                    <Link
                      href="/apply"
                      className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 font-semibold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-xs hover:shadow active:scale-[0.99] transition-all text-sm flex items-center justify-center space-x-2 text-center"
                    >
                      <span>✨</span>
                      <span>{isBn ? 'নতুন প্রতিষ্ঠানের আবেদন করুন' : 'Apply for New Institution'}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. SaaS Architecture & Tech Advantage */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-amber-800 font-semibold text-xs uppercase tracking-wider block mb-2">
              SaaS Engine Architecture
            </span>
            <h2 className="text-2xl sm:text-4xl font-medium text-slate-900 tracking-normal mb-3">
              {isBn
                ? 'একটি আধুনিক ক্লাউড প্ল্যাটফর্মের পূর্ণ শক্তি'
                : 'Engineered for Scale, Security & Performance'}
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'ঐতিহ্যবাহী সফটওয়্যারের মতো কোনো লোকাল পিসি বা সার্ভার কেনার ঝামেলা নেই। আমাদের ক্লাউড আর্কিটেকচার প্রতিটি প্রতিষ্ঠানকে দেয় ব্যাঙ্ক-গ্রেড নিরাপত্তা।'
                : 'No legacy on-premise hardware required. Run your entire institution seamlessly in a secure multi-tenant cloud environment.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {platformPillars.map((pillar) => (
              <div
                key={pillar.title}
                className="bg-white rounded-2xl border border-amber-100/90 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl">{pillar.icon}</span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${pillar.color}`}
                    >
                      {pillar.tag}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base text-slate-900 mb-2">{pillar.title}</h3>
                  <p className="text-slate-500 text-xs sm:text-sm leading-relaxed">{pillar.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Comprehensive SaaS Modules */}
        <section className="py-16 bg-white border-y border-amber-950/10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-amber-800 font-semibold text-xs uppercase tracking-wider block mb-2">
                All-in-One Modules
              </span>
              <h2 className="text-2xl sm:text-4xl font-medium text-slate-900 tracking-normal mb-3">
                {isBn
                  ? 'প্রতিষ্ঠানের সকল কার্যক্রম পরিচালনার স্বয়ংক্রিয় মডিউল'
                  : 'Comprehensive Operational Modules'}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                {isBn
                  ? 'ভর্তি থেকে শুরু করে সার্টিফিকেট প্রদান—ক্যাম্পাসের প্রতিটি ধাপ স্বয়ংক্রিয়ভাবে পরিচালনার রেডিমেড সমাধান।'
                  : 'From admissions to transcript generation, streamline every departmental workflow with ease.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {saasModules.map((mod) => (
                <div
                  key={mod.title}
                  className="bg-[#fcfaf6] rounded-2xl border border-amber-100 p-6 hover:bg-white hover:border-amber-300 hover:shadow-xs transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center text-2xl mb-4">
                    {mod.icon}
                  </div>
                  <h3 className="font-semibold text-base text-slate-900 mb-2">{mod.title}</h3>
                  <p className="text-slate-500 text-xs sm:text-sm leading-relaxed">{mod.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/features"
                className="inline-flex items-center space-x-2 text-sm font-semibold text-amber-900 hover:text-amber-950"
              >
                <span>
                  {isBn
                    ? 'সকল ফিচার ও মডিউলের বিস্তারিত তালিকা দেখুন'
                    : 'Explore Full Feature Breakdown'}
                </span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Supported Institution Types */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-amber-800 font-semibold text-xs uppercase tracking-wider block mb-2">
              Institution Templates
            </span>
            <h2 className="text-2xl sm:text-4xl font-medium text-slate-900 tracking-normal mb-3">
              {isBn
                ? 'যেকোনো ধরনের শিক্ষা প্রতিষ্ঠানের সাথে মানানসই'
                : 'Tailored for Every Institution Category'}
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'সফটওয়্যারটির কনফিগারেশন প্রতিটি প্রতিষ্ঠানের স্বতন্ত্র একাডেমিক নিয়ম ও সিলেবাস অনুযায়ী কাস্টমাইজ হয়ে যায়।'
                : 'Configured out of the box to adapt to the specialized rules of different institutional formats.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {audienceCards.map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-amber-100/90 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl">{card.icon}</span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${card.color}`}
                    >
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base text-slate-900 mb-2">{card.title}</h3>
                  <p className="text-slate-500 text-xs sm:text-sm leading-relaxed">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Enterprise Security & Infrastructure Stats */}
        <section className="py-14 bg-slate-900 text-white px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-amber-400 font-semibold text-xs uppercase tracking-wider block mb-2">
                Security by Design
              </span>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-normal">
                {isBn
                  ? 'শিক্ষার্থীদের তথ্যের সুরক্ষা আমাদের প্রধান অগ্রাধিকার'
                  : 'Bank-Grade Data Protection'}
              </h2>
              <p className="text-slate-400 text-xs sm:text-sm mt-2">
                {isBn
                  ? 'অপ্রাপ্তবয়স্ক শিক্ষার্থীদের সংবেদনশীল তথ্য ও আর্থিক হিসাব সবসময় শক্তিশালী এনক্রিপশনে সুরক্ষিত থাকে।'
                  : 'Sensitive student records, birth IDs and financials remain encrypted at all times.'}
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center border-t border-slate-800 pt-8">
              {platformStats.map((s) => (
                <div key={s.label} className="p-3">
                  <div className="text-2xl sm:text-4xl font-bold text-amber-400 tracking-tight">
                    {s.number}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-400 font-medium mt-1">
                    {s.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Onboarding CTA Banner */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 bg-amber-700 text-white text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl sm:text-4xl font-medium tracking-normal">
              {isBn
                ? 'আপনার প্রতিষ্ঠানের জন্য ক্লাউড ক্যাম্পাস চালু করতে প্রস্তুত?'
                : 'Ready to Modernize Your Institution with Smart Campus?'}
            </h2>
            <p className="text-amber-100 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'আজই আপনার প্রতিষ্ঠানের নাম ও ডোমেন দিয়ে আবেদন করুন। মাত্র কয়েক ঘণ্টার মধ্যে সম্পূর্ণ রেডি ক্যাম্পাস পরিবেশ বুঝিয়ে দেওয়া হবে।'
                : 'Apply today for your dedicated institution portal. Fast onboarding with turnkey data migration.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/apply"
                className="px-7 py-3.5 rounded-2xl bg-white text-amber-900 font-semibold text-sm hover:bg-amber-50 shadow-md transition-all"
              >
                {t.heroApplyCta}
              </Link>
              <Link
                href="/find-institution"
                className="px-7 py-3.5 rounded-2xl border border-amber-300 text-white hover:bg-amber-800 font-semibold text-sm transition-all"
              >
                {isBn ? 'বিদ্যমান প্রতিষ্ঠানে লগইন' : 'Existing Campus Login'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
