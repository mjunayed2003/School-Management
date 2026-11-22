'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function FeaturesPage() {
  const { locale } = useMarketingLanguage();
  const [activeTab, setActiveTab] = useState<
    'all' | 'management' | 'teachers' | 'accountants' | 'guardians'
  >('all');

  const roles = [
    {
      id: 'management',
      titleBn: 'ম্যানেজমেন্ট ও অধ্যক্ষ',
      titleEn: 'Management & Principals',
      icon: '🏛️',
      color: 'border-emerald-500 bg-emerald-50/30 text-emerald-900',
      descriptionBn: 'প্রতিষ্ঠানের সম্পূর্ণ নিয়ন্ত্রণ, রিয়েল-টাইম উপস্থিতি ও অর্থনৈতিক অন্তর্দৃষ্টি।',
      descriptionEn:
        'Full campus governance, real-time analytics, daily financials, and strict audit logs.',
      features: [
        {
          titleBn: 'রিয়েল-টাইম ড্যাশবোর্ড ও রিপোর্ট',
          titleEn: 'Real-time Executive Dashboard',
          descBn: 'এক নজরে ছাত্র-শিক্ষক দৈনিক উপস্থিতি, আজকের ফি আদায় ও মাসিক খরচের সার্বিক চিত্র।',
          descEn:
            'Instant overview of daily student-teacher attendance, fees collected today, and expenses.',
        },
        {
          titleBn: 'ডিজিটাল ভর্তি ও শিক্ষার্থী ডাটাবেজ',
          titleEn: 'Online Admissions & Student Information',
          descBn: 'অনলাইন আবেদন গ্রহণ, স্ক্রুটিনি, লটারি বা মেধা তালিকা এবং এনআইডি/জন্মনিবন্ধন যাচাই।',
          descEn:
            'Paperless application workflow, applicant screening, and identity record tracking.',
        },
        {
          titleBn: 'কর্মচারী পে-রোল ও ছুটি ব্যবস্থাপনা',
          titleEn: 'Staff Payroll & Leave Automation',
          descBn: 'বায়োমেট্রিক উপস্থিতি অনুযায়ী স্বয়ংক্রিয় বেতন শীট, প্রভিডেন্ট ফান্ড ও ছুটির হিসাব।',
          descEn:
            'Automated salary calculation based on biometric punch-in, leave balances, and payslips.',
        },
        {
          titleBn: 'নিরাপত্তা, রোল-বেসড এক্সেস ও অডিট ট্রেইল',
          titleEn: 'RBAC, 2FA & Immutable Audit Trails',
          descBn: 'কাউকে অতিরিক্ত ক্ষমতা নয়। প্রতিটি পরিবর্তনের অপরিবর্তনীয় অডিট লগ সংরক্ষিত থাকে।',
          descEn:
            'Granular permissions, mandatory 2FA for admins, and append-only tamper-proof audit trails.',
        },
      ],
    },
    {
      id: 'teachers',
      titleBn: 'শিক্ষকমণ্ডলী',
      titleEn: 'Teachers & Academic Staff',
      icon: '👨‍🏫',
      color: 'border-blue-500 bg-blue-50/30 text-blue-900',
      descriptionBn: 'সহজেই পিরিয়ডভিত্তিক হাজিরা গ্রহণ, ফলাফল মূল্যায়ন এবং ক্লাস রুটিন পরিচালনা।',
      descriptionEn:
        'Fast period attendance, grading and marksheet generation, and automated routines.',
      features: [
        {
          titleBn: 'মোবাইল ফ্রেন্ডলি হাজিরা গ্রহণ',
          titleEn: 'Fast Period-wise Attendance',
          descBn: 'ক্লাসরুমে দাঁড়িয়ে ১ মিনিটে মোবাইল বা ট্যাবলেট দিয়ে সেকশনের শিক্ষার্থীদের হাজিরা গ্রহণ।',
          descEn:
            'Mark classroom attendance in under 60 seconds with offline-resilient local sync.',
        },
        {
          titleBn: 'পরীক্ষা ও ফলাফল প্রসেসিং',
          titleEn: 'Exams, Continuous Assessment & Grading',
          descBn:
            'বোর্ড কারিকুলাম ও মাদ্রাসার নিয়ম অনুযায়ী নম্বর ইনপুট, জিপিএ এবং স্বয়ংক্রিয় গ্রেড শীট তৈরি।',
          descEn:
            'Continuous assessment (PI/BI), GPA calculation, merit lists, and auto-generated marksheets.',
        },
        {
          titleBn: 'ডায়নামিক ক্লাস রুটিন ও সাবস্টিটিউট শিক্ষক',
          titleEn: 'Dynamic Timetable & Teacher Substitution',
          descBn: 'কোনো শিক্ষক ছুটিতে থাকলে স্বয়ংক্রিয়ভাবে বদলি শিক্ষকের কাছে নোটিফিকেশন পৌঁছে যায়।',
          descEn:
            'Conflict-free period scheduling and instant replacement assignment when teachers take leave.',
        },
        {
          titleBn: 'ডিজিটাল লেসন প্ল্যান ও হোমওয়ার্ক',
          titleEn: 'Lesson Planning & Homework Tracking',
          descBn: 'দৈনিক পাঠ পরিকল্পনা আপলোড এবং শিক্ষার্থীদের জন্য হোমওয়ার্ক ও পড়ার শিট তৈরি।',
          descEn:
            'Daily lesson plans, student assignment distribution, and classroom progress records.',
        },
      ],
    },
    {
      id: 'accountants',
      titleBn: 'অ্যাকাউন্টস ও ফিন্যান্স',
      titleEn: 'Accountants & Cashiers',
      icon: '💳',
      color: 'border-amber-500 bg-amber-50/30 text-amber-900',
      descriptionBn: 'বকেয়া ফি নিয়ন্ত্রণ, অনলাইন গেটওয়ে অটোমেশন এবং স্বচ্ছ ডাবল-এন্ট্রি হিসাবরক্ষণ।',
      descriptionEn:
        'Automated fee heads, online payment reconciliation, counter receipts, and cashflow.',
      features: [
        {
          titleBn: 'অনলাইন ফি পেমেন্ট ও অটো-রিকনসিলিয়েশন',
          titleEn: 'bKash/Nagad Online Fee Collection',
          descBn:
            'বিকাশ, নগদ বা কার্ডে অভিভাবকরা ঘরে বসেই ফি দিতে পারেন; টাকা সরাসরি ব্যাংকে চলে যায়।',
          descEn:
            'Direct integration with MFS and payment gateways. Instant digital counter-receipt generation.',
        },
        {
          titleBn: 'স্বয়ংক্রিয় জরিমানা ও ওয়েভার নির্ধারণ',
          titleEn: 'Automated Fines, Concessions & Waivers',
          descBn:
            'নির্দিষ্ট তারিখ পার হলে স্বয়ংক্রিয় বিলম্ব ফি যোগ এবং স্কলারশিপ ডিসকাউন্ট এক ক্লিকে প্রয়োগ।',
          descEn:
            'Configurable grace periods, late payment rules, sibling discounts, and merit scholarships.',
        },
        {
          titleBn: 'কাউন্টার ক্যাশ কালেকশন ও পিওএস রসিদ',
          titleEn: 'Counter POS & Fast Thermal Receipts',
          descBn: 'স্কুল কাউন্টারে দ্রুত বারকোড বা আইডি স্ক্যান করে মুহূর্তের মধ্যে থার্মাল রসিদ প্রিন্ট।',
          descEn:
            'Barcode or student ID lookup with instant POS thermal receipt printing in Bengali.',
        },
        {
          titleBn: 'ডাবল এন্ট্রি সাধারণ জাবেদা ও ক্যাশ বুক',
          titleEn: 'Double-entry Accounting & Financial Reports',
          descBn:
            'প্রতিদিনের আয়-ব্যয় ভাউচার, লেজার, ট্রায়াল ব্যালেন্স এবং ইনকাম স্টেটমেন্ট স্বয়ংক্রিয় তৈরি।',
          descEn:
            'Full standard chart of accounts, debit/credit vouchers, cash flow, and audit-ready balance sheets.',
        },
      ],
    },
    {
      id: 'guardians',
      titleBn: 'অভিভাবক ও শিক্ষার্থী',
      titleEn: 'Parents & Students',
      icon: '🎒',
      color: 'border-purple-500 bg-purple-50/30 text-purple-900',
      descriptionBn: 'সন্তানের সুরক্ষা, ডিজিটাল ফলাফল, ফি পেমেন্ট ও উপস্থিতি এখন আঙুলের ডগায়।',
      descriptionEn:
        'Child safety, instant gate arrival SMS, progress cards, and simple fee payments.',
      features: [
        {
          titleBn: 'সন্তান স্কুলে প্রবেশ ও প্রস্থানের SMS এলার্ট',
          titleEn: 'Instant Arrival & Departure SMS',
          descBn: 'শিক্ষার্থী ক্যাম্পাসে পা রাখা মাত্রই অভিভাবকের ফোনে স্বয়ংক্রিয় বাংলা এসএমএস পৌঁছে যায়।',
          descEn:
            'Automated Bengali SMS delivered to parents immediately when child scans at school gate.',
        },
        {
          titleBn: 'ডিজিটাল প্রগ্রেস রিপোর্ট ও ফলাফল যাচাই',
          titleEn: 'Online Result Portal & Marksheet Download',
          descBn: 'পরীক্ষা শেষ হতেই ঘরে বসেই প্রতি বিষয়ে নম্বর ও গ্রেড সহ ডিজিটাল মার্কশীট দেখা যায়।',
          descEn:
            'Instant access to subject-wise marks, remarks, position in class, and verified PDF download.',
        },
        {
          titleBn: 'মোবাইল থেকে সরাসরি স্কুল ফি পরিশোধ',
          titleEn: 'Hassle-free Fee Payment via bKash/Nagad',
          descBn: 'লাইনে না দাঁড়িয়ে যেকোনো স্থান থেকে বকেয়া মাসের বেতন ও পরীক্ষার ফি পরিশোধের সুবিধা।',
          descEn:
            'No waiting in bank queues. Pay all dues directly with instant downloadable official receipt.',
        },
        {
          titleBn: 'ছুটির আবেদন ও শিক্ষক যোগাযোগ',
          titleEn: 'Digital Leave Applications & Notice Board',
          descBn: 'অসুস্থতা বা প্রয়োজনে অ্যাপ থেকে ছুটির আবেদন এবং জরুরি ছুটির বিজ্ঞপ্তি দেখার সুযোগ।',
          descEn:
            'Submit medical or emergency leave notes to the class teacher and receive real-time approval.',
        },
      ],
    },
  ];

  const filteredRoles = activeTab === 'all' ? roles : roles.filter((r) => r.id === activeTab);

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {locale === 'bn' ? '🌟 পূর্ণাঙ্গ প্ল্যাটফর্ম ফিচার' : '🌟 Platform Features by Role'}
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mt-4 mb-4">
          {locale === 'bn'
            ? 'প্রতিষ্ঠানের প্রতিটি অংশীদারদের জন্য আধুনিক ফিচার'
            : 'Designed for Every Campus Stakeholder'}
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          {locale === 'bn'
            ? 'ম্যানেজমেন্ট থেকে শুরু করে শিক্ষক, হিসাবরক্ষক ও অভিভাবক—সবার প্রয়োজন অনুযায়ী তৈরি একটি সমন্বিত ক্লাউড সল্যুশন।'
            : 'From governing bodies and teachers to finance officers and parents, every role has dedicated tools.'}
        </p>

        {/* Role Tabs */}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === 'all'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {locale === 'bn' ? 'সব ফিচার' : 'All Roles'}
          </button>
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setActiveTab(r.id as typeof activeTab)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center space-x-1.5 ${
                activeTab === r.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{r.icon}</span>
              <span>{locale === 'bn' ? r.titleBn : r.titleEn}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Feature Sections by Role */}
      <div className="space-y-16 mb-16">
        {filteredRoles.map((role) => (
          <div
            key={role.id}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-8 border-b border-slate-100 gap-4">
              <div className="flex items-center space-x-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl shadow-xs">
                  {role.icon}
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {locale === 'bn' ? role.titleBn : role.titleEn}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {locale === 'bn' ? role.descriptionBn : role.descriptionEn}
                  </p>
                </div>
              </div>
              <Link
                href="/apply"
                className="inline-flex items-center justify-center px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-all self-start sm:self-auto"
              >
                {locale === 'bn' ? 'ফ্রি ট্রায়াল শুরু করুন' : 'Start Free Trial'} &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {role.features.map((feat, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-slate-50 border border-slate-100 hover:border-emerald-200 transition-all group"
                >
                  <div className="flex items-start space-x-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 transition-colors">
                        {locale === 'bn' ? feat.titleBn : feat.titleEn}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {locale === 'bn' ? feat.descBn : feat.descEn}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 3. Bottom CTA */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-8 sm:p-12 text-center shadow-xl">
        <h2 className="text-2xl sm:text-4xl font-extrabold mb-4">
          {locale === 'bn'
            ? 'আপনার ক্যাম্পাসেও চালু করুন স্মার্ট ডিজিটালাইজেশন'
            : 'Ready to Transform Your Campus Operations?'}
        </h2>
        <p className="text-emerald-100 text-sm sm:text-base max-w-2xl mx-auto mb-8 leading-relaxed">
          {locale === 'bn'
            ? 'সহজ সেটআপ, ২৪/৭ বাংলা সাপোর্ট এবং ১৪ দিনের সম্পূর্ণ ফ্রি ট্রায়াল। কোনো ক্রেডিট কার্ডের প্রয়োজন নেই।'
            : 'Fast onboarding, 24/7 dedicated local support in Bengali, and a 14-day free trial. No credit card required.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/apply"
            className="px-6 py-3.5 rounded-xl bg-white text-emerald-900 font-bold text-sm hover:bg-slate-100 shadow-md transition-all"
          >
            📝 {locale === 'bn' ? 'প্রতিষ্ঠান নিবন্ধনের আবেদন' : 'Apply for Registration'}
          </Link>
          <Link
            href="/demo"
            className="px-6 py-3.5 rounded-xl border border-emerald-300 text-white hover:bg-emerald-800 font-semibold text-sm transition-all"
          >
            🖥️ {locale === 'bn' ? 'ডেমো পোর্টাল দেখুন' : 'Explore Live Demo'}
          </Link>
        </div>
      </div>
    </div>
  );
}
