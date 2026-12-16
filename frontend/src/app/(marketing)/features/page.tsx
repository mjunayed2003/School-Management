'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

type RoleTab = 'all' | 'management' | 'teachers' | 'accountants' | 'guardians';

export default function FeaturesPage() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';
  const [activeTab, setActiveTab] = useState<RoleTab>('all');

  const roles = [
    {
      id: 'management' as const,
      code: '01',
      kickerBn: 'প্রশাসন ও গভর্ন্যান্স',
      kickerEn: 'GOVERNANCE & ADMINISTRATION',
      titleBn: 'ম্যানেজমেন্ট ও অধ্যক্ষ',
      titleEn: 'Management & Principals',
      descriptionBn:
        'প্রতিষ্ঠানের সার্বিক পরিচালনা, রিয়েল-টাইম উপস্থিতি ও আর্থিক বিশ্লেষণ এবং অপরিবর্তনীয় অডিট লগ।',
      descriptionEn:
        'Institutional oversight, real-time attendance and financial visibility, and immutable audit trails.',
      features: [
        {
          titleBn: 'রিয়েল-টাইম এক্সিকিউটিভ ড্যাশবোর্ড',
          titleEn: 'Real-Time Executive Dashboard',
          descBn: 'এক নজরে শিক্ষার্থী-শিক্ষক দৈনিক উপস্থিতি, আজকের ফি আদায় ও মাসিক ব্যয়ের সার্বিক চিত্র।',
          descEn:
            'Live overview of daily student and staff attendance, fee collections, dues, and operating expenses.',
        },
        {
          titleBn: 'ডিজিটাল ভর্তি ও শিক্ষার্থী ডাটাবেজ',
          titleEn: 'Online Admissions & Student Records',
          descBn:
            'অনলাইন আবেদন গ্রহণ, যাচাই, লটারি বা মেধা তালিকা এবং জন্মনিবন্ধন/এনআইডি রেকর্ড সংরক্ষণ।',
          descEn:
            'Paperless admission cycles, applicant screening, merit lists, and encrypted identity records.',
        },
        {
          titleBn: 'কর্মচারী পেরোল ও ছুটি ব্যবস্থাপনা',
          titleEn: 'Staff Payroll & Leave Automation',
          descBn: 'বায়োমেট্রিক হাজিরার ভিত্তিতে স্বয়ংক্রিয় বেতন শিট, প্রভিডেন্ট ফান্ড ও ছুটির হিসাব।',
          descEn:
            'Automated monthly payroll derived from biometric attendance, leave balances, and printable payslips.',
        },
        {
          titleBn: 'রোল-বেসড এক্সেস, ২এফএ ও অডিট ট্রেইল',
          titleEn: 'RBAC, Mandatory 2FA & Audit Trails',
          descBn:
            'ন্যূনতম প্রয়োজনীয় অনুমতি নীতি, অ্যাডমিনদের জন্য বাধ্যতামূলক ২এফএ এবং প্রতিটি পরিবর্তনের লগ।',
          descEn:
            'Deny-by-default permissions, mandatory two-factor authentication for admins, and append-only audit logs.',
        },
      ],
    },
    {
      id: 'teachers' as const,
      code: '02',
      kickerBn: 'শিক্ষা ও মূল্যায়ন',
      kickerEn: 'ACADEMICS & ASSESSMENT',
      titleBn: 'শিক্ষকমণ্ডলী ও একাডেমিক স্টাফ',
      titleEn: 'Teachers & Academic Staff',
      descriptionBn:
        'দ্রুত পিরিয়ডভিত্তিক হাজিরা গ্রহণ, বোর্ডমানসম্মত ফলাফল মূল্যায়ন এবং কনফ্লিক্ট-মুক্ত ক্লাস রুটিন।',
      descriptionEn:
        'Rapid period-wise attendance, standardized grading and marksheets, and conflict-free class scheduling.',
      features: [
        {
          titleBn: 'দ্রুত পিরিয়ডভিত্তিক হাজিরা গ্রহণ',
          titleEn: 'Fast Period-Wise Attendance',
          descBn:
            'ক্লাসরুমে দাঁড়িয়ে ১ মিনিটের কম সময়ে মোবাইল বা ট্যাবলেট থেকে সেকশনভিত্তিক হাজিরা এন্ট্রি।',
          descEn:
            'Record section attendance in under 60 seconds from mobile or desktop with automated absence alerts.',
        },
        {
          titleBn: 'পরীক্ষা, ধারাবাহিক মূল্যায়ন ও গ্রেডিং',
          titleEn: 'Exams, Continuous Assessment & Grading',
          descBn:
            'NCTB, মাদরাসা ও BTEB নিয়ম অনুযায়ী নম্বর এন্ট্রি, জিপিএ হিসাব, মেধা তালিকা ও মার্কশিট।',
          descEn:
            'Configurable GPA scales, continuous assessment rubrics, tabulation sheets, and printable marksheets.',
        },
        {
          titleBn: 'ডায়নামিক ক্লাস রুটিন ও বদলি শিক্ষক',
          titleEn: 'Dynamic Timetable & Substitution',
          descBn: 'কনফ্লিক্ট-মুক্ত ক্লাস রুটিন এবং কোনো শিক্ষক ছুটিতে থাকলে তাৎক্ষণিক বিকল্প শিক্ষক নির্ধারণ।',
          descEn:
            'Conflict-free period allocation with automated substitute assignment and notifications during staff leave.',
        },
        {
          titleBn: 'পাঠ পরিকল্পনা ও হোমওয়ার্ক ট্র্যাকিং',
          titleEn: 'Lesson Planning & Homework Tracking',
          descBn: 'সিলেবাস অগ্রগতি, দৈনিক পাঠ পরিকল্পনা এবং শিক্ষার্থীদের জন্য নির্ধারিত হোমওয়ার্ক বিতরণ।',
          descEn:
            'Track syllabus completion, publish daily lesson plans, and distribute classroom assignments cleanly.',
        },
      ],
    },
    {
      id: 'accountants' as const,
      code: '03',
      kickerBn: 'অ্যাকাউন্টিং ও বিলিং',
      kickerEn: 'FINANCE & BILLING',
      titleBn: 'অ্যাকাউন্টস ও ফিন্যান্স',
      titleEn: 'Accountants & Cashiers',
      descriptionBn:
        'বকেয়া ফি নিয়ন্ত্রণ, অনলাইন গেটওয়ে অটো-রিকনসিলিয়েশন এবং স্বচ্ছ ডাবল-এন্ট্রি সাধারণ খতিয়ান।',
      descriptionEn:
        'Automated fee structures, online payment reconciliation, counter POS receipts, and double-entry ledgers.',
      features: [
        {
          titleBn: 'বিকাশ ও নগদে অনলাইন ফি সংগ্রহ',
          titleEn: 'bKash & Nagad Online Fee Collection',
          descBn:
            'অভিভাবকরা ঘরে বসেই অনলাইন পেমেন্ট করতে পারবেন; পেমেন্ট যাচাই হয়ে স্বয়ংক্রিয় রসিদ তৈরি হয়।',
          descEn:
            'Direct MFS integration with signature-verified webhooks, idempotent settlement, and digital receipts.',
        },
        {
          titleBn: 'স্বয়ংক্রিয় জরিমানা, ছাড় ও বৃত্তি',
          titleEn: 'Automated Fines, Waivers & Scholarships',
          descBn:
            'নির্দিষ্ট তারিখ পার হলে স্বয়ংক্রিয় বিলম্ব ফি, ভাই-বোন ছাড় এবং মেধাবৃত্তি নির্ভুলভাবে প্রয়োগ।',
          descEn:
            'Configurable grace periods, late-fee rules, sibling concessions, and approved scholarship adjustments.',
        },
        {
          titleBn: 'কাউন্টার ক্যাশ ও থার্মাল পিওএস রসিদ',
          titleEn: 'Counter POS & Thermal Receipts',
          descBn: 'শিক্ষার্থী আইডি বা বারকোড স্ক্যান করে মুহূর্তের মধ্যে বাংলা-ইংরেজি থার্মাল রসিদ প্রিন্ট।',
          descEn:
            'Fast student ID or barcode lookup at the counter with instant bilingual thermal receipt printing.',
        },
        {
          titleBn: 'ডাবল-এন্ট্রি জাবেদা ও আর্থিক প্রতিবেদন',
          titleEn: 'Double-Entry Ledger & Financial Reports',
          descBn:
            'চার্ট অব অ্যাকাউন্টস, দৈনিক আয়-ব্যয় ভাউচার, ট্রায়াল ব্যালেন্স এবং অডিট-প্রস্তুত ব্যালেন্স শিট।',
          descEn:
            'Structured chart of accounts, debit/credit vouchers, cashflow summaries, and audit-ready statements.',
        },
      ],
    },
    {
      id: 'guardians' as const,
      code: '04',
      kickerBn: 'অভিভাবক ও শিক্ষার্থী সেবা',
      kickerEn: 'FAMILY & STUDENT PORTAL',
      titleBn: 'অভিভাবক ও শিক্ষার্থী',
      titleEn: 'Parents & Students',
      descriptionBn:
        'সন্তানের নিরাপত্তা, প্রবেশ-প্রস্থানের এসএমএস, ডিজিটাল ফলাফল এবং সহজ অনলাইন ফি পরিশোধ।',
      descriptionEn:
        'Student safety, automated arrival alerts, verified report cards, and convenient online fee payment.',
      features: [
        {
          titleBn: 'প্রতিষ্ঠানে প্রবেশ ও প্রস্থানের SMS এলার্ট',
          titleEn: 'Instant Arrival & Departure SMS',
          descBn: 'শিক্ষার্থী গেটে পাঞ্চ করা মাত্রই অভিভাবকের নম্বরে স্বয়ংক্রিয় বাংলা এসএমএস পৌঁছে যায়।',
          descEn:
            'Automated Bangla SMS alerts dispatched to guardians as soon as attendance is scanned at the gate.',
        },
        {
          titleBn: 'অনলাইন ফলাফল ও মার্কশিট ডাউনলোড',
          titleEn: 'Online Result Portal & Marksheets',
          descBn:
            'ফলাফল প্রকাশের সাথে সাথেই বিষয়ভিত্তিক নম্বর, গ্রেড ও কিউআর-যাচাইযোগ্য পিডিএফ ডাউনলোড।',
          descEn:
            'Immediate access to subject-wise marks, class position, teacher remarks, and QR-verifiable PDFs.',
        },
        {
          titleBn: 'মোবাইল থেকে সরাসরি ফি পরিশোধ',
          titleEn: 'Direct Fee Payment via bKash & Nagad',
          descBn:
            'লাইনে দাঁড়ানো ছাড়াই যেকোনো স্থান থেকে বকেয়া টিউশন ও পরীক্ষার ফি পরিশোধ ও অফিসিয়াল রসিদ।',
          descEn:
            'Clear monthly tuition and examination dues remotely with instant downloadable official receipts.',
        },
        {
          titleBn: 'ডিজিটাল ছুটির আবেদন ও নোটিশ বোর্ড',
          titleEn: 'Digital Leave Requests & Notices',
          descBn:
            'অসুস্থতা বা জরুরি প্রয়োজনে পোর্টাল থেকে ছুটির আবেদন এবং প্রতিষ্ঠানের সব নোটিশ তাৎক্ষণিক দেখা।',
          descEn:
            'Submit leave notes directly to class teachers and receive official announcements in real time.',
        },
      ],
    },
  ];

  const filteredRoles = activeTab === 'all' ? roles : roles.filter((r) => r.id === activeTab);

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header */}
      <section
        data-testid="features-hero"
        className="bg-white border-b border-slate-200 pt-12 sm:pt-16 pb-0 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl space-y-4 pb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
              {isBn ? 'ভূমিকাভিত্তিক প্ল্যাটফর্ম ফিচার' : 'Platform Capabilities by Role'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.16]">
              {isBn
                ? 'প্রতিষ্ঠানের প্রতিটি অংশীদারের জন্য সুনির্দিষ্ট ওয়ার্কফ্লো'
                : 'Built for Every Role in Your Institution'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'ম্যানেজমেন্ট, শিক্ষক, হিসাবরক্ষক ও অভিভাবক—প্রতিটি ভূমিকার জন্য আলাদা নির্ধারিত টুলস, কঠোর এক্সেস কন্ট্রোল এবং একই সমন্বিত ডাটাবেজ।'
                : 'From governing bodies and teachers to finance officers and parents, every stakeholder gets a focused workspace backed by one unified system.'}
            </p>
          </div>

          {/* Underline Role Filter Bar */}
          <div
            role="tablist"
            aria-label={isBn ? 'ভূমিকা অনুযায়ী ফিল্টার' : 'Filter features by role'}
            className="flex flex-wrap gap-1 border-t border-slate-200 pt-2 -mb-px"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'all'
                  ? 'border-[#1B5E20] text-slate-950'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {isBn ? 'সকল ভূমিকা' : 'All Roles'}
            </button>
            {roles.map((r) => {
              const active = activeTab === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(r.id)}
                  className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B5E20] text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {isBn ? r.titleBn : r.titleEn}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Role Capability Sections */}
      <div className="divide-y divide-slate-200">
        {filteredRoles.map((role, sectionIdx) => (
          <section
            key={role.id}
            className={`py-14 sm:py-16 px-4 sm:px-6 lg:px-8 ${
              sectionIdx % 2 === 0 ? 'bg-white' : 'bg-[#F9FAFB]'
            }`}
          >
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* Left Sticky Role Column */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center gap-2.5 text-xs font-mono text-slate-400">
                  <span className="font-semibold text-[#1B5E20]">{role.code}</span>
                  <span>/</span>
                  <span className="font-sans font-semibold uppercase tracking-wider text-slate-500">
                    {isBn ? role.kickerBn : role.kickerEn}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-slate-950 tracking-tight">
                  {isBn ? role.titleBn : role.titleEn}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {isBn ? role.descriptionBn : role.descriptionEn}
                </p>
                <div className="pt-2">
                  <Link
                    href="/apply"
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1B5E20] hover:underline"
                  >
                    <span>{isBn ? '১৪ দিনের ফ্রি ট্রায়াল শুরু করুন' : 'Start 14-day free trial'}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </div>

              {/* Right Flat Hairline 2x2 Capability Grid */}
              <div className="lg:col-span-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-slate-200 bg-white">
                  {role.features.map((feat, idx) => (
                    <div
                      key={feat.titleEn}
                      className="p-6 border-r border-b border-slate-200 hover:bg-[#F9FAFB] transition-colors"
                    >
                      <span className="text-[11px] font-mono text-slate-400 block mb-2">
                        {role.code}.{String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-bold text-sm sm:text-[15px] text-slate-950 mb-2">
                        {isBn ? feat.titleBn : feat.titleEn}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                        {isBn ? feat.descBn : feat.descEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* 3. Restrained Horizontal CTA Strip */}
      <section className="py-12 sm:py-14 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-t border-slate-200">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight">
              {isBn
                ? 'আপনার প্রতিষ্ঠানে স্মার্ট এডুকেশন চালু করতে প্রস্তুত?'
                : 'Ready to standardize operations across your institution?'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {isBn
                ? 'সহজ সেটআপ, বাংলা সাপোর্ট এবং ১৪ দিনের ফ্রি ট্রায়াল—কোনো ক্রেডিট কার্ডের প্রয়োজন নেই।'
                : 'Guided onboarding, dedicated local support in Bangla, and a 14-day free trial with no card required.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/apply"
              className="px-6 py-2.5 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs sm:text-sm transition-colors"
            >
              {isBn ? 'প্রতিষ্ঠান নিবন্ধনের আবেদন' : 'Apply for Registration'}
            </Link>
            <Link
              href="/demo"
              className="px-5 py-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs sm:text-sm transition-colors"
            >
              {isBn ? 'লাইভ ডেমো দেখুন' : 'Explore Live Demo'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
