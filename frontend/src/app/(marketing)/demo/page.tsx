'use client';

import React, { useState, useEffect } from 'react';
import { useMarketingLanguage } from '../context/language-context';
import { getTenantBaseDomain, getTenantOrigin } from '@/lib/host-config';

export default function DemoPage() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';

  // Safely detect local development across both SSR and client hydration
  const [portalUrl, setPortalUrl] = useState<string>(() => {
    if (process.env.NODE_ENV === 'development') {
      return `${getTenantOrigin('demo', true, ':3000')}/login`;
    }
    return `${getTenantOrigin('demo', false)}/login`;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      const isLocal =
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname === '127.0.0.1' ||
        process.env.NODE_ENV === 'development';

      if (isLocal) {
        const protocol = window.location.protocol;
        const port = window.location.port ? `:${window.location.port}` : '';
        setPortalUrl(`${protocol}//demo.localhost${port}/login`);
      } else {
        setPortalUrl(`${getTenantOrigin('demo', false)}/login`);
      }
    }
  }, []);

  const [instName, setInstName] = useState('');
  const [instType, setInstType] = useState('school');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const demoAccounts = [
    {
      code: '01',
      demoRole: 'PRINCIPAL' as const,
      roleBn: 'অধ্যক্ষ ও প্রধান প্রশাসক',
      roleEn: 'Principal / Institution Admin',
      email: `principal@demo.${getTenantBaseDomain()}`,
      scopeBn: 'সম্পূর্ণ ড্যাশবোর্ড, শিক্ষক-কর্মচারী উপস্থিতি, আর্থিক প্রতিবেদন ও নোটিশ ব্যবস্থাপনা।',
      scopeEn:
        'Executive analytics, attendance summaries, fee ledgers, staff payroll, and governance.',
      portalUrl: `${portalUrl}?demoRole=PRINCIPAL`,
    },
    {
      code: '02',
      demoRole: 'TEACHER' as const,
      roleBn: 'শিক্ষক ও শ্রেণি শিক্ষক',
      roleEn: 'Subject & Class Teacher',
      email: `teacher@demo.${getTenantBaseDomain()}`,
      scopeBn: 'দৈনিক ক্লাসরুম হাজিরা, পরীক্ষার নম্বর এন্ট্রি, মার্কশিট তৈরি ও ক্লাস রুটিন।',
      scopeEn: 'Classroom attendance, exam grading, tabulation sheets, and dynamic routines.',
      portalUrl: `${portalUrl}?demoRole=TEACHER`,
    },
    {
      code: '03',
      demoRole: 'ACCOUNTANT' as const,
      roleBn: 'হিসাবরক্ষক ও ক্যাশিয়ার',
      roleEn: 'Accountant & Finance Officer',
      email: `accountant@demo.${getTenantBaseDomain()}`,
      scopeBn: 'কাউন্টার ফি গ্রহণ, অনলাইন পেমেন্ট রিকনসিলিয়েশন, বকেয়া তালিকা ও ব্যালেন্স শিট।',
      scopeEn:
        'Fee invoices, counter receipts, waiver allocation, and double-entry expense vouchers.',
      portalUrl: `${portalUrl}?demoRole=ACCOUNTANT`,
    },
    {
      code: '04',
      demoRole: 'GUARDIAN' as const,
      roleBn: 'অভিভাবক ও শিক্ষার্থী',
      roleEn: 'Guardian & Student Portal',
      email: `guardian@demo.${getTenantBaseDomain()}`,
      scopeBn: 'মোবাইল থেকে ফলাফল দেখা, হাজিরা রেকর্ড ও অনলাইন বিকাশ/নগদ ফি পরিশোধ।',
      scopeEn: 'Result cards, daily arrival logs, online fee payment, and institutional notices.',
      portalUrl: `${portalUrl}?demoRole=GUARDIAN`,
    },
  ];

  const handleGuidedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName || !contactName || !contactPhone) return;
    setSubmitted(true);
  };

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header */}
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
              {isBn ? 'লাইভ স্যান্ডবক্স পরিবেশ' : 'Live Interactive Sandbox'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.16]">
              {isBn ? 'স্মার্ট এডুকেশন প্ল্যাটফর্ম সরাসরি যাচাই করুন' : 'Evaluate Smart Education Live'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-2xl">
              {isBn
                ? 'ডামি ডেটাসহ ডেমো পোর্টালে অধ্যক্ষ, শিক্ষক, হিসাবরক্ষক ও অভিভাবক হিসেবে লগইন করে প্রতিটি মডিউল নিজে পরীক্ষা করুন।'
                : 'Sign into the dedicated demo workspace with sample students, timetables, fee ledgers, and grading sheets across all four roles.'}
            </p>
          </div>

          <div className="lg:col-span-4">
            <div className="border-l-2 border-amber-500 bg-[#F9FAFB] border-y border-r border-slate-200 p-4 text-xs text-slate-700 leading-relaxed">
              <p className="font-semibold text-slate-950 mb-1">
                {isBn ? 'স্যান্ডবক্স ডেটা রিসেট নীতি' : 'Sandbox Data Reset Policy'}
              </p>
              <p>
                {isBn
                  ? 'ডেমো ডাটাবেজ প্রতি রাতে ০:০০ UTC-তে স্বয়ংক্রিয়ভাবে রিসেট হয়। অনুগ্রহ করে এখানে কোনো আসল এনআইডি বা ব্যক্তিগত তথ্য ইনপুট করবেন না।'
                  : 'Sample data resets automatically every night at 00:00 UTC. Never enter real student PII or personal credentials.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Role Sandbox Matrix */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-slate-200 bg-white">
            {demoAccounts.map((account) => (
              <div
                key={account.code}
                className="p-6 sm:p-8 border-r border-b border-slate-200 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span className="font-semibold text-[#1B5E20]">ROLE {account.code}</span>
                    <span>{isBn ? 'ডামি অ্যাকাউন্ট প্রস্তুত' : 'SANDBOX READY'}</span>
                  </div>

                  <div>
                    <h2 className="font-bold text-lg text-slate-950">
                      {isBn ? account.roleBn : account.roleEn}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1.5">
                      {isBn ? account.scopeBn : account.scopeEn}
                    </p>
                  </div>

                  <dl className="bg-[#F9FAFB] border border-slate-200 divide-y divide-slate-200 text-xs">
                    <div className="px-4 py-2.5 flex justify-between items-center gap-3">
                      <dt className="text-slate-500 font-medium">
                        {isBn ? 'ইউজার আইডি' : 'Demo User'}
                      </dt>
                      <dd className="font-mono font-semibold text-slate-900 break-all text-right">
                        {account.email}
                      </dd>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between items-center gap-3">
                      <dt className="text-slate-500 font-medium">
                        {isBn ? 'প্রবেশ মাধ্যম' : 'Access'}
                      </dt>
                      <dd className="font-semibold text-[#1B5E20] text-right">
                        {isBn ? 'পাসওয়ার্ড ছাড়াই সরাসরি প্রবেশ' : 'One-Click Instant Access'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={account.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs text-center block transition-colors"
                >
                  {isBn ? 'ডেমো পোর্টালে প্রবেশ করুন' : 'Launch Demo Portal'} &rarr;
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Guided Walkthrough Request */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B5E20]">
              {isBn ? 'লাইভ গাইড ও প্রেজেন্টেশন' : '1-on-1 Walkthrough'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              {isBn ? 'প্রতিষ্ঠানের জন্য গাইড ডেমো শিডিউল করুন' : 'Schedule a Guided Walkthrough'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isBn
                ? 'আমাদের সল্যুশন স্পেশালিস্ট আপনার সুবিধাজনক সময়ে অনলাইনে অথবা প্রতিষ্ঠানে উপস্থিত হয়ে আপনার কারিকুলাম অনুযায়ী বিস্তারিত প্রেজেন্টেশন দেবেন।'
                : 'Our product specialist will demonstrate workflows tailored to your school, madrasa, college, or polytechnic requirements.'}
            </p>
          </div>

          <div className="lg:col-span-7 border border-slate-200 bg-[#F9FAFB] p-6 sm:p-8">
            {submitted ? (
              <div className="py-8 text-center space-y-3 bg-white border border-slate-200 p-6">
                <div className="w-10 h-10 bg-[#1B5E20] text-white rounded flex items-center justify-center mx-auto">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="font-bold text-base text-slate-950">
                  {isBn ? 'আপনার অনুরোধ গ্রহণ করা হয়েছে' : 'Walkthrough Request Received'}
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  {isBn
                    ? 'আমাদের প্রতিনিধি খুব শীঘ্রই কল করে ডেমোর সময় ও মিটিং লিংক চূড়ান্ত করবেন।'
                    : 'Our solutions team will contact you shortly to confirm your session date and meeting link.'}
                </p>
              </div>
            ) : (
              <form onSubmit={handleGuidedSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="demo-inst-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'প্রতিষ্ঠানের নাম *' : 'Institution Name *'}
                    </label>
                    <input
                      id="demo-inst-name"
                      type="text"
                      required
                      placeholder={isBn ? 'উদা: আইডিয়াল হাই স্কুল' : 'e.g. Ideal High School'}
                      value={instName}
                      onChange={(e) => setInstName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-inst-type"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'প্রতিষ্ঠানের ধরন' : 'Institution Type'}
                    </label>
                    <select
                      id="demo-inst-type"
                      value={instType}
                      onChange={(e) => setInstType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    >
                      <option value="school">সাধারণ স্কুল (School)</option>
                      <option value="kg">কিন্ডারগার্টেন (KG)</option>
                      <option value="madrasa">মাদরাসা (Madrasa)</option>
                      <option value="college">কলেজ (College)</option>
                      <option value="polytechnic">পলিটেকনিক (Polytechnic)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="demo-contact-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'আপনার নাম *' : 'Contact Person *'}
                    </label>
                    <input
                      id="demo-contact-name"
                      type="text"
                      required
                      placeholder={isBn ? 'উদা: ড. রফিকুল ইসলাম' : 'e.g. Dr. Rafiqul Islam'}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-contact-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                    </label>
                    <input
                      id="demo-contact-phone"
                      type="tel"
                      required
                      placeholder="017xxxxxxxx"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="demo-pref-date"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'পছন্দের সম্ভাব্য তারিখ' : 'Preferred Date'}
                    </label>
                    <input
                      id="demo-pref-date"
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  {isBn ? 'গাইড ডেমোর জন্য অনুরোধ পাঠান' : 'Request Guided Walkthrough'} &rarr;
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
