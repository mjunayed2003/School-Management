'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';
import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';
import { getTenantBaseDomain, getTenantOrigin } from '@/lib/host-config';

type CategoryKey = 'school' | 'madrasa' | 'college' | 'kg' | 'polytechnic';

export function MarketingHome() {
  const { locale, t } = useMarketingLanguage();
  const isBn = locale === 'bn';
  const tenantBaseDomain = getTenantBaseDomain();

  const [portalSlug, setPortalSlug] = useState('');
  const [slugError, setSlugError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('school');

  const handlePortalJump = (e: React.FormEvent) => {
    e.preventDefault();
    const rawHost =
      portalSlug
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0] ?? '';
    const strippedHost = rawHost.split(':')[0] ?? '';
    const withoutBaseDomain = strippedHost.endsWith(`.${tenantBaseDomain}`)
      ? strippedHost.slice(0, -`.${tenantBaseDomain}`.length)
      : strippedHost.endsWith('.localhost')
        ? strippedHost.slice(0, -'.localhost'.length)
        : strippedHost;
    const cleaned = withoutBaseDomain.replace(/[^a-z0-9-]/g, '');

    if (cleaned.length < 2) {
      setSlugError(
        isBn
          ? 'প্রতিষ্ঠানের সঠিক সাবডোমেইন লিখুন (যেমন: ideal-school)।'
          : 'Enter a valid institution subdomain (e.g. ideal-school).',
      );
      return;
    }

    setSlugError(null);
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const port =
      typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : '';
    const targetOrigin = getTenantOrigin(cleaned, isLocal, port);
    window.location.assign(`${targetOrigin}/login`);
  };

  const pillars = [
    {
      label: isBn ? 'আইসোলেশন' : 'ISOLATION',
      title: isBn ? 'প্রতিষ্ঠানের নিজস্ব সাবডোমেইন' : 'Dedicated Campus Subdomain',
      desc: isBn
        ? `প্রতিটি প্রতিষ্ঠান পায় আলাদা ওয়েব ঠিকানা (school.${tenantBaseDomain}), নিজস্ব লোগো ও পাবলিক ওয়েবসাইট।`
        : `Each institution operates on its own verified address (school.${tenantBaseDomain}) with custom branding and public portal.`,
    },
    {
      label: isBn ? 'নিরাপত্তা' : 'SECURITY',
      title: isBn ? 'ডাটাবেজ লেভেল RLS সুরক্ষা' : 'Enforced Row-Level Security',
      desc: isBn
        ? 'PostgreSQL RLS এবং AES-256 এনক্রিপশন নিশ্চিত করে যে এক প্রতিষ্ঠানের ডেটা অন্য কেউ কখনো দেখতে পারবে না।'
        : 'PostgreSQL RLS policies and AES-256 field encryption guarantee strict segregation of minor student records.',
    },
    {
      label: isBn ? 'অটোমেশন' : 'PROVISIONING',
      title: isBn ? 'দ্রুত ক্লাউড অনবোর্ডিং' : 'Turnkey Cloud Provisioning',
      desc: isBn
        ? 'কোনো লোকাল সার্ভার ছাড়াই আবেদন অনুমোদনের সাথে সাথে ডাটাবেজ, ব্রাঞ্চ ও অ্যাডমিন অ্যাকাউন্ট প্রস্তুত হয়ে যায়।'
        : 'Zero on-premise hardware. Workspaces, roles, academic structures, and branches initialize automatically upon approval.',
    },
    {
      label: isBn ? 'স্থানীয়করণ' : 'LOCALIZATION',
      title: isBn ? 'বাংলাদেশের শিক্ষাক্রম উপযোগী' : 'Built for Bangladesh Standards',
      desc: isBn
        ? 'NCTB জিপিএ-৫, কওমি ও আলিয়া মাদরাসা, BTEB সেমিস্টার এবং বিকাশ-নগদ-রকেট ফি কালেকশন বিল্ট-ইন।'
        : 'Native support for NCTB GPA-5 grading, Alia & Qaumi Madrasa structures, BTEB semesters, Bangla SMS, and local MFS.',
    },
  ];

  const modules = [
    {
      title: isBn ? 'ভর্তি ও শিক্ষার্থী ব্যবস্থাপনা' : 'Admissions & Student Records',
      desc: isBn
        ? 'অনলাইন ভর্তি আবেদন, অটো রোল বরাদ্দ, ডিজিটাল আইডি কার্ড, প্রমোশন ও পূর্ণাঙ্গ শিক্ষার্থী প্রোফাইল।'
        : 'Online admissions, automated roll assignment, digital ID cards, class promotion, and complete student dossiers.',
    },
    {
      title: isBn ? 'বায়োমেট্রিক ও ডিজিটাল হাজিরা' : 'Biometric & Digital Attendance',
      desc: isBn
        ? 'RFID, ফিঙ্গারপ্রিন্ট ও ক্লাসরুম হাজিরার সাথে অনুপস্থিত শিক্ষার্থীর অভিভাবককে তাৎক্ষণিক বাংলা SMS।'
        : 'RFID, fingerprint, and daily classroom attendance with automated Bangla SMS alerts to parents.',
    },
    {
      title: isBn ? 'ফি কালেকশন ও অ্যাকাউন্টিং' : 'Fee Billing & General Ledger',
      desc: isBn
        ? 'বিকাশ, নগদ ও রকেট পেমেন্ট, মাসিক ইনভয়েস, বকেয়া তালিকা, বেতন পেরোল ও ডাবল-এন্ট্রি ক্যাশ লেজার।'
        : 'bKash, Nagad, and Rocket collections, automated invoices, due tracking, payroll, and immutable cash ledgers.',
    },
    {
      title: isBn ? 'পরীক্ষা ও ফলাফল প্রক্রিয়াকরণ' : 'Examinations & Report Cards',
      desc: isBn
        ? 'NCTB গ্রেডিং, ট্যাবুলেশন শিট, মেধা তালিকা এবং কিউআর কোড ভেরিফিকেশনসহ প্রিন্টযোগ্য মার্কশিট ও সনদ।'
        : 'Configurable GPA scales, tabulation sheets, merit lists, and QR-verifiable printable transcripts and certificates.',
    },
    {
      title: isBn ? 'ক্লাস রুটিন ও একাডেমিক প্ল্যানিং' : 'Timetable & Academic Planning',
      desc: isBn
        ? 'কনফ্লিক্ট-মুক্ত ক্লাস রুটিন, পরীক্ষার আসন বিন্যাস, সিলেবাস, হোমওয়ার্ক ও বিকল্প শিক্ষক বণ্টন।'
        : 'Conflict-free class routines, exam seating plans, syllabus tracking, homework, and substitute teacher assignment.',
    },
    {
      title: isBn ? 'অভিভাবক ও শিক্ষক পোর্টাল' : 'Guardian & Faculty Portals',
      desc: isBn
        ? 'শিক্ষক, শিক্ষার্থী ও অভিভাবকদের জন্য ভূমিকা-ভিত্তিক আলাদা ড্যাশবোর্ড, নোটিশ বোর্ড ও বাল্ক SMS।'
        : 'Role-based portals for teachers, parents, and students with real-time notices, leave requests, and bulk SMS.',
    },
  ];

  const categories: Record<
    CategoryKey,
    {
      label: string;
      heading: string;
      summary: string;
      curriculum: string;
      highlights: string[];
    }
  > = {
    school: {
      label: isBn ? 'সাধারণ স্কুল' : 'General School',
      heading: t.schoolTitle,
      summary: t.schoolDesc,
      curriculum: isBn ? 'NCTB (বাংলা ও ইংলিশ ভার্সন)' : 'NCTB (Bangla & English Version)',
      highlights: isBn
        ? [
            'শ্রেণি, শাখা, শিফট ও গ্রুপভিত্তিক শিক্ষার্থী ব্যবস্থাপনা',
            'জিপিএ-৫ স্কেল ও চতুর্থ বিষয়সহ স্বয়ংক্রিয় ফলাফল ও ট্যাবুলেশন',
            'দৈনিক উপস্থিতি, অভিভাবক SMS ও মাসিক টিউশন ফি কালেকশন',
            'সরকারি ও বোর্ড রিপোর্ট (BANBEIS / EMIS) এক্সপোর্ট সুবিধা',
          ]
        : [
            'Class, section, shift, and group-based student directory',
            'Automated GPA-5 grading with optional/4th subject rules',
            'Daily attendance, guardian SMS alerts, and tuition billing',
            'Board & statutory report exports (BANBEIS / EMIS ready)',
          ],
    },
    madrasa: {
      label: isBn ? 'মাদরাসা' : 'Madrasa',
      heading: t.madrasaTitle,
      summary: t.madrasaDesc,
      curriculum: isBn ? 'আলিয়া (মাদরাসা বোর্ড) ও কওমি কাঠামো' : 'Alia (BMET) & Qaumi Frameworks',
      highlights: isBn
        ? [
            'বাংলা, ইংরেজি ও আরবি ইউনিকোড (RTL) পূর্ণ সাপোর্ট',
            'হিফজ ও নাজেরা সবক, পারা ও দৈনিক অগ্রগতি ট্র্যাকিং',
            'আবাসিক হোস্টেল, সিট বরাদ্দ, মিল ম্যানেজমেন্ট ও আউটপাস অনুমোদন',
            'দান, যাকাত ও লিল্লাহ বোর্ডিং ফান্ডের আলাদা খতিয়ান ব্যবস্থাপনা',
          ]
        : [
            'First-class Bangla, English, and Arabic Unicode support',
            'Hifz & Nazera daily progress, para, and revision tracking',
            'Residential hostel beds, meal plans, and guardian outpass approval',
            'Dedicated ledger tracking for donations, zakat, and lillah funds',
          ],
    },
    college: {
      label: isBn ? 'কলেজ' : 'College',
      heading: t.collegeTitle,
      summary: t.collegeDesc,
      curriculum: isBn ? 'উচ্চ মাধ্যমিক (HSC) ও স্নাতক/ডিগ্রি' : 'Higher Secondary (HSC) & Degree',
      highlights: isBn
        ? [
            'বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষা বিভাগ এবং বিষয় কম্বিনেশন',
            'থিউরি ও প্র্যাকটিক্যাল নম্বর আলাদাভাবে এন্ট্রি ও ফর্ম ফিলাপ যাচাই',
            'সেশন ফি, ল্যাব ফি ও অনলাইন পেমেন্ট গেটওয়ে সমন্বয়',
            'বোর্ড রেজিস্ট্রেশন তালিকা ও কিউআর-ভেরিফায়েড প্রশংসাপত্র',
          ]
        : [
            'Science, Humanities, and Business Studies subject combinations',
            'Separate theory/practical marks entry and form fill-up review',
            'Session fees, lab charges, and online payment reconciliation',
            'Board registration lists and QR-verified testimonials',
          ],
    },
    kg: {
      label: isBn ? 'কিন্ডারগার্টেন' : 'Kindergarten',
      heading: t.kgTitle,
      summary: t.kgDesc,
      curriculum: isBn ? 'প্লে, নার্সারি ও প্রাক-প্রাথমিক' : 'Playgroup, Nursery & Pre-Primary',
      highlights: isBn
        ? [
            'দৈনিক ডায়েরি, হোমওয়ার্ক ও আচরণিক মূল্যায়ন রিপোর্ট',
            'নিরাপদ চাইল্ড পিকআপ ভেরিফিকেশন ও অনুমোদিত অভিভাবক তালিকা',
            'ছোট শিক্ষার্থীদের জন্য সহজ ভিজ্যুয়াল প্রগ্রেস রিপোর্ট কার্ড',
            'অভিভাবকদের সাথে তাৎক্ষণিক নোটিশ ও ফটো গ্যালারি শেয়ারিং',
          ]
        : [
            'Daily diary updates, homework notes, and behavioral milestones',
            'Verified child pickup authorization and guardian safety cards',
            'Visual progress reports tailored for early childhood learners',
            'Instant parent notices and private classroom media sharing',
          ],
    },
    polytechnic: {
      label: isBn ? 'পলিটেকনিক' : 'Polytechnic',
      heading: t.polytechnicTitle,
      summary: t.polytechnicDesc,
      curriculum: isBn ? 'BTEB ডিপ্লোমা ও সেমিস্টার সিস্টেম' : 'BTEB Diploma & Semester System',
      highlights: isBn
        ? [
            'ডিপার্টমেন্ট, প্রোগ্রাম, ক্রেডিট আওয়ার ও সেমিস্টার কোর্স রেজিস্ট্রেশন',
            'CGPA (৪.০০ স্কেল) হিসাব, রেফার্ড/রিটেক ট্র্যাকিং ও ট্রান্সক্রিপ্ট',
            'ল্যাব, ওয়ার্কশপ ইনভেন্টরি ও যন্ত্রপাতি ব্যবস্থাপনা',
            'সেমিস্টারভিত্তিক টিউশন ফি ও স্কলারশিপ/বৃত্তি হিসাব',
          ]
        : [
            'Department, program, credit-hour, and semester course registration',
            '4.00 CGPA calculation, referred/retake tracking, and transcripts',
            'Workshop, lab equipment inventory, and room booking',
            'Semester-based fee structures and stipend/scholarship tracking',
          ],
    },
  };

  const selectedCategory = categories[activeCategory];

  const securityMetrics = [
    {
      value: isBn ? '১০০%' : '100%',
      label: isBn ? 'টেন্যান্ট ডেটা আইসোলেশন' : 'Tenant Data Isolation',
      sub: 'PostgreSQL FORCE RLS',
    },
    {
      value: 'AES-256',
      label: isBn ? 'ফিল্ড-লেভেল এনক্রিপশন' : 'Sensitive Field Encryption',
      sub: isBn ? 'এনআইডি, জন্মনিবন্ধন ও ফোন' : 'NID, Birth ID & Phone',
    },
    {
      value: 'Argon2id',
      label: isBn ? 'পাসওয়ার্ড ও ২এফএ সুরক্ষা' : 'Password & Mandatory 2FA',
      sub: isBn ? 'অ্যাডমিন ও হিসাবরক্ষকের জন্য' : 'Admin & Accountant Roles',
    },
    {
      value: isBn ? '৯৯.৯%' : '99.9%',
      label: isBn ? 'ক্লাউড আপটাইম লক্ষ্যমাত্রা' : 'Cloud Uptime Target',
      sub: isBn ? 'অটো ব্যাকআপ ও অডিট লগ' : 'Automated Backups & Audit',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-bengali">
      <MarketingHeader />

      <main className="flex-1">
        {/* 1. Editorial Enterprise Hero */}
        <section
          data-testid="marketing-hero"
          className="bg-white border-b border-slate-200 py-14 sm:py-20 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left Column: Clear Value Proposition */}
              <div className="lg:col-span-7 space-y-6 pt-1">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
                  {isBn
                    ? 'মাল্টি-টেন্যান্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম'
                    : 'Multi-Tenant Education Management Platform'}
                </p>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.16]">
                  {isBn
                    ? 'বাংলাদেশের শিক্ষাপ্রতিষ্ঠানের জন্য নির্ভরযোগ্য ও পূর্ণাঙ্গ ক্লাউড ব্যবস্থাপনা'
                    : 'Institutional Management Software Built for Bangladeshi Campuses'}
                </h1>

                <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-2xl">
                  {isBn
                    ? 'কেজি, স্কুল, মাদরাসা, কলেজ ও পলিটেকনিক—প্রতিটি প্রতিষ্ঠানের নিজস্ব সাবডোমেইনে ভর্তি, দৈনিক হাজিরা, পরীক্ষা ও ফলাফল, ফি কালেকশন এবং অ্যাকাউন্টিং পরিচালনা করুন এক নিরাপদ সিস্টেমে।'
                    : 'Manage admissions, daily attendance, NCTB & BTEB examinations, MFS fee billing, and accounting from a dedicated, isolated cloud workspace for KG, schools, madrasas, colleges, and polytechnics.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/apply"
                    className="px-6 py-3 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2"
                  >
                    <span>{isBn ? 'আপনার প্রতিষ্ঠানের জন্য চালু করুন' : 'Deploy for Your Campus'}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                  <Link
                    href="/demo"
                    className="px-6 py-3 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors"
                  >
                    {isBn ? 'লাইভ ডেমো দেখুন' : 'View Live Demo'}
                  </Link>
                  <Link
                    href="/pricing"
                    className="px-4 py-3 text-sm font-semibold text-slate-600 hover:text-slate-950 transition-colors"
                  >
                    {isBn ? 'মূল্যতালিকা দেখুন' : 'See Pricing'} &rarr;
                  </Link>
                </div>

                {/* Clean Technical Spec Strip */}
                <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-800">
                    {isBn ? 'কারিকুলাম:' : 'Curricula:'}{' '}
                    <span className="text-slate-600 font-normal">NCTB · Madrasa · BTEB</span>
                  </span>
                  <span className="text-slate-300 hidden sm:inline">|</span>
                  <span className="font-medium text-slate-800">
                    {isBn ? 'পেমেন্ট:' : 'Payments:'}{' '}
                    <span className="text-slate-600 font-normal">
                      {isBn ? 'বিকাশ · নগদ · রকেট' : 'bKash · Nagad · Rocket'}
                    </span>
                  </span>
                  <span className="text-slate-300 hidden sm:inline">|</span>
                  <span className="font-medium text-slate-800">
                    {isBn ? 'নিরাপত্তা:' : 'Security:'}{' '}
                    <span className="text-slate-600 font-normal">PostgreSQL RLS + AES-256</span>
                  </span>
                </div>
              </div>

              {/* Right Column: Functional Campus Portal Access & Platform Spec Panel */}
              <div className="lg:col-span-5">
                <div className="border border-slate-200 rounded-md bg-[#F9FAFB] divide-y divide-slate-200">
                  {/* Direct Portal Access Form */}
                  <div className="p-6 bg-white rounded-t-md space-y-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {isBn ? 'নিবন্ধিত প্রতিষ্ঠান পোর্টাল' : 'Registered Institution Access'}
                      </p>
                      <h2 className="text-base font-bold text-slate-950 mt-1">
                        {isBn
                          ? 'আপনার প্রতিষ্ঠানের পোর্টালে সরাসরি প্রবেশ করুন'
                          : 'Sign in to your campus workspace'}
                      </h2>
                    </div>

                    <form onSubmit={handlePortalJump} noValidate className="space-y-3">
                      <div>
                        <label
                          htmlFor="hero-subdomain-input"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          {isBn ? 'প্রতিষ্ঠানের সাবডোমেইন' : 'Institution Subdomain'}
                        </label>
                        <div className="flex rounded border border-slate-300 bg-white focus-within:border-[#1B5E20] focus-within:ring-1 focus-within:ring-[#1B5E20] overflow-hidden">
                          <input
                            id="hero-subdomain-input"
                            type="text"
                            value={portalSlug}
                            onChange={(e) => {
                              setPortalSlug(e.target.value);
                              if (slugError) setSlugError(null);
                            }}
                            placeholder={isBn ? 'যেমন: ideal-school' : 'e.g. ideal-school'}
                            className="flex-1 min-w-0 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none font-mono"
                          />
                          <span className="px-3 py-2 bg-slate-50 border-l border-slate-200 text-xs font-mono text-slate-500 select-none shrink-0">
                            .{tenantBaseDomain}
                          </span>
                        </div>
                        {slugError ? (
                          <p role="alert" className="mt-1.5 text-[11px] font-medium text-red-600">
                            {slugError}
                          </p>
                        ) : null}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {isBn ? 'পোর্টালে প্রবেশ করুন' : 'Continue to Campus Login'} &rarr;
                      </button>
                    </form>
                  </div>

                  {/* Platform Specification Table */}
                  <div className="p-6 space-y-3 text-xs">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isBn ? 'প্ল্যাটফর্ম স্পেসিফিকেশন' : 'Platform Specifications'}
                    </p>
                    <dl className="divide-y divide-slate-200/80">
                      <div className="py-2 flex items-center justify-between gap-4">
                        <dt className="text-slate-500">
                          {isBn ? 'ডেটা আইসোলেশন' : 'Data Isolation'}
                        </dt>
                        <dd className="font-mono font-semibold text-slate-900 text-right">
                          PostgreSQL RLS + AES-256
                        </dd>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-4">
                        <dt className="text-slate-500">{isBn ? 'ভাষা ও সময়' : 'Locale & Time'}</dt>
                        <dd className="font-semibold text-slate-900 text-right">
                          {isBn
                            ? 'বাংলা · English · আরবি (BST)'
                            : 'Bangla · English · Arabic (BST)'}
                        </dd>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-4">
                        <dt className="text-slate-500">
                          {isBn ? 'অ্যাকাউন্টিং ও বিলিং' : 'Billing & MFS'}
                        </dt>
                        <dd className="font-semibold text-slate-900 text-right">
                          {isBn ? 'বিকাশ · নগদ · রকেট' : 'bKash · Nagad · Rocket'}
                        </dd>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-4">
                        <dt className="text-slate-500">{isBn ? 'ফ্রি ট্রায়াল' : 'Onboarding'}</dt>
                        <dd className="font-semibold text-[#1B5E20] text-right">
                          {isBn ? '১৪ দিনের ফ্রি ট্রায়াল' : '14-Day Guided Trial'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Swiss-Grid Platform Pillars (Flat Hairline Divided) */}
        <section className="bg-[#F9FAFB] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {pillars.map((pillar) => (
                <div key={pillar.title} className="py-8 md:px-6 first:md:pl-0 last:md:pr-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20] mb-2">
                    {pillar.label}
                  </p>
                  <h3 className="text-sm sm:text-base font-bold text-slate-950 mb-2">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Operational Modules (Asymmetric Sticky Intro + Flat Bordered Grid) */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B5E20]">
                {isBn ? 'সমন্বিত মডিউল' : 'Core Modules'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight leading-snug">
                {isBn
                  ? 'প্রতিষ্ঠানের প্রতিটি বিভাগের জন্য নির্ধারিত ওয়ার্কফ্লো'
                  : 'Purpose-built workflows for every campus department'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isBn
                  ? 'একাধিক আলাদা সফটওয়্যার বা স্প্রেডশিট বাদ দিয়ে ভর্তি, হাজিরা, পরীক্ষা, পেরোল ও হিসাবরক্ষণ একই ডাটাবেজ থেকে পরিচালনা করুন।'
                  : 'Replace disconnected spreadsheets with a unified system covering admissions, attendance, exams, payroll, and double-entry accounting.'}
              </p>
              <div className="pt-2">
                <Link
                  href="/features"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20] hover:underline"
                >
                  <span>{isBn ? 'সব মডিউলের বিস্তারিত দেখুন' : 'Explore full module breakdown'}</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-slate-200">
                {modules.map((mod, idx) => (
                  <div
                    key={mod.title}
                    className="p-6 border-r border-b border-slate-200 bg-white hover:bg-[#F9FAFB] transition-colors"
                  >
                    <span className="text-[11px] font-mono text-slate-400 block mb-2">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-950 mb-2">
                      {mod.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Institution Categories (Clean Interactive Tabbed Specification) */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-b border-slate-200">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1B5E20]">
                  {isBn ? 'প্রতিষ্ঠান টেমপ্লেট' : 'Institution Templates'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                  {isBn
                    ? 'প্রতিষ্ঠানের ধরন অনুযায়ী প্রস্তুত একাডেমিক কাঠামো'
                    : 'Pre-configured for every institutional structure'}
                </h2>
              </div>
              <Link
                href="/institutions"
                className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-[#1B5E20] transition-colors shrink-0"
              >
                {isBn ? 'সকল ক্যাটাগরি তুলনা করুন' : 'Compare all categories'} &rarr;
              </Link>
            </div>

            {/* Clean Underline Tab Bar */}
            <div
              role="tablist"
              aria-label={isBn ? 'প্রতিষ্ঠানের ধরন' : 'Institution types'}
              className="flex flex-wrap border-b border-slate-200 gap-1"
            >
              {(Object.keys(categories) as CategoryKey[]).map((key) => {
                const active = activeCategory === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(key)}
                    className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1B5E20] text-slate-950 bg-white'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {categories[key].label}
                  </button>
                );
              })}
            </div>

            {/* Active Category Detail Panel */}
            <div className="bg-white border-x border-b border-slate-200 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {selectedCategory.curriculum}
                </p>
                <h3 className="text-xl font-bold text-slate-950">{selectedCategory.heading}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{selectedCategory.summary}</p>
                <div className="pt-3">
                  <Link
                    href={`/apply?type=${activeCategory}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white text-xs font-semibold transition-colors"
                  >
                    <span>
                      {isBn
                        ? `${selectedCategory.label} এর জন্য আবেদন করুন`
                        : `Apply for ${selectedCategory.label}`}
                    </span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-slate-200 pt-6 lg:pt-0 lg:pl-8">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  {isBn ? 'অন্তর্ভুক্ত মূল সুবিধাসমূহ' : 'Included Operational Capabilities'}
                </p>
                <ul className="space-y-3">
                  {selectedCategory.highlights.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                    >
                      <svg
                        className="w-4 h-4 text-[#1B5E20] shrink-0 mt-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Understated Charcoal Security & Governance Section */}
        <section className="py-16 bg-slate-950 text-white px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                {isBn ? 'নিরাপত্তা ও ডেটা গভর্নেন্স' : 'Security & Data Governance'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
                {isBn
                  ? 'অপ্রাপ্তবয়স্ক শিক্ষার্থীদের তথ্যের নিরাপত্তায় আপসহীন আর্কিটেকচার'
                  : 'Architected to protect minor student records'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {isBn
                  ? 'প্রতিটি কোয়েরি টেন্যান্ট-স্কোপড ট্রানজেকশনে চলে, প্রতিটি গুরুত্বপূর্ণ পরিবর্তনের ইমিউটেবল অডিট লগ সংরক্ষিত থাকে এবং অ্যাডমিন অ্যাকাউন্টে ২এফএ বাধ্যতামূলক।'
                  : 'Every database query executes inside a tenant-scoped transaction with append-only audit logging, strict RBAC, and mandatory 2FA for administrative roles.'}
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 border-t border-l border-slate-800">
              {securityMetrics.map((metric) => (
                <div key={metric.label} className="p-5 sm:p-6 border-r border-b border-slate-800">
                  <div className="text-xl sm:text-2xl font-bold font-mono text-white">
                    {metric.value}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-200 mt-1">
                    {metric.label}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{metric.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Restrained Horizontal CTA Strip */}
        <section className="py-12 sm:py-14 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-t border-slate-200">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight">
                {isBn
                  ? 'আপনার শিক্ষাপ্রতিষ্ঠানের জন্য স্মার্ট এডুকেশন চালু করতে প্রস্তুত?'
                  : 'Ready to onboard your institution onto Smart Education?'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                {isBn
                  ? '১৪ দিনের ফ্রি ট্রায়াল ও সহায়ক ডেটা মাইগ্রেশনসহ আজই আপনার প্রতিষ্ঠানের নিবন্ধন আবেদন জমা দিন।'
                  : 'Submit an onboarding application today with a 14-day guided trial and assisted student data import.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/apply"
                className="px-6 py-2.5 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                {t.heroApplyCta}
              </Link>
              <Link
                href="/find-institution"
                className="px-5 py-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs sm:text-sm transition-colors"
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
