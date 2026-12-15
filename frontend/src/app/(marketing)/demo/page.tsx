'use client';

import React, { useState, useEffect } from 'react';
import { useMarketingLanguage } from '../context/language-context';
import { getTenantBaseDomain, getTenantOrigin } from '@/lib/host-config';

export default function DemoPage() {
  const { locale } = useMarketingLanguage();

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

  // Guided demo form state
  const [instName, setInstName] = useState('');
  const [instType, setInstType] = useState('school');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const demoAccounts = [
    {
      roleBn: 'অধ্যক্ষ ও প্রধান প্রশাসক',
      roleEn: 'Principal / Super Administrator',
      icon: '🏛️',
      email: `principal@demo.${getTenantBaseDomain()}`,
      scopeBn: 'সম্পূর্ণ ড্যাশবোর্ড, শিক্ষক-কর্মচারী উপস্থিতি, আর্থিক রিপোর্ট ও নোটিশ প্রদান।',
      scopeEn: 'Executive analytics, attendance, fee collection, staff payroll, and governance.',
      portalUrl,
    },
    {
      roleBn: 'শিক্ষক ও শ্রেণি শিক্ষক',
      roleEn: 'Subject & Class Teacher',
      icon: '👨‍🏫',
      email: `teacher@demo.${getTenantBaseDomain()}`,
      scopeBn: 'দৈনিক ক্লাসরুম হাজিরা, পরীক্ষা নম্বর ইনপুট, মার্কশিট তৈরি ও হোমওয়ার্ক।',
      scopeEn: 'Classroom attendance, exam grading, tabulation sheet, and dynamic routine.',
      portalUrl,
    },
    {
      roleBn: 'হিসাবরক্ষক ও ক্যাশিয়ার',
      roleEn: 'Accountant & Finance Officer',
      icon: '💳',
      email: `accountant@demo.${getTenantBaseDomain()}`,
      scopeBn: 'কাউন্টার ফি গ্রহণ, অনলাইন পেমেন্ট রিকনসিলিয়েশন ও ব্যালেন্স শীট।',
      scopeEn: 'Fee invoices, counter receipts, waiver allocation, and expense vouchers.',
      portalUrl,
    },
    {
      roleBn: 'অভিভাবক ও শিক্ষার্থী',
      roleEn: 'Guardian & Student Portal',
      icon: '🎒',
      email: `guardian@demo.${getTenantBaseDomain()}`,
      scopeBn: 'মোবাইল থেকে ফলাফল দর্শন, হাজিরা এলার্ট ও অনলাইন বিকাশ ফি পরিশোধ।',
      scopeEn: 'Result cards, daily gate arrival logs, fee payment, and digital notices.',
      portalUrl,
    },
  ];

  const handleGuidedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName || !contactName || !contactPhone) return;
    setSubmitted(true);
  };

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {locale === 'bn' ? '🖥️ সরাসরি ডেমো টেস্ট' : '🖥️ Live Interactive Sandbox'}
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mt-4 mb-4">
          {locale === 'bn'
            ? 'স্মার্ট এডুকেশন প্ল্যাটফর্ম স্বচক্ষে যাচাই করুন'
            : 'Explore Smart Education Live'}
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          {locale === 'bn'
            ? 'ডেমো পোর্টালে ডামি ডাটা দিয়ে স্কুল, শিক্ষক, অ্যাকাউন্টস ও অভিভাবক হিসেবে লগইন করে যেকোনো ফিচার নিজে পরীক্ষা করুন।'
            : 'Explore sample students, period routines, fee registers, and grading rubrics in a dedicated sandbox.'}
        </p>

        {/* Notice Box */}
        <div className="mt-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs inline-flex items-center space-x-2 text-left">
          <span className="text-base shrink-0">ℹ️</span>
          <span>
            {locale === 'bn'
              ? 'ডেমো পরিবেশের ডাটা প্রতি রাতে স্বয়ংক্রিয়ভাবে রিসেট হয়। অনুগ্রহ করে ডেমোতে কোনো আসল এনআইডি বা গোপন তথ্য ইনপুট করবেন না।'
              : 'Sample database resets automatically every night at 00:00 UTC. Never input real student PII or credentials.'}
          </span>
        </div>
      </div>

      {/* 2. Interactive Role Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
        {demoAccounts.map((account, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-2xl shadow-xs">
                  {account.icon}
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    {locale === 'bn' ? account.roleBn : account.roleEn}
                  </h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">
                    {locale === 'bn' ? 'ডেমো অ্যাকাউন্ট' : 'Sample Credentials Ready'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed mb-6">
                {locale === 'bn' ? account.scopeBn : account.scopeEn}
              </p>

              {/* Credential pills */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 text-xs space-y-2 mb-6">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">
                    {locale === 'bn' ? 'ইউজার আইডি:' : 'Demo User:'}
                  </span>
                  <code className="text-slate-800 font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                    {account.email}
                  </code>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">
                    {locale === 'bn' ? 'পাসওয়ার্ড:' : 'Password:'}
                  </span>
                  <code className="text-slate-800 font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                    DemoPassword123!
                  </code>
                </div>
              </div>
            </div>

            <a
              href={account.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-all text-center block shadow-xs"
            >
              🚀 {locale === 'bn' ? 'ডেমো পোর্টালে প্রবেশ করুন' : 'Launch Demo Portal'} &rarr;
            </a>
          </div>
        ))}
      </div>

      {/* 3. Guided Demo Request Section */}
      <div className="bg-gradient-to-b from-slate-50 to-white rounded-3xl border border-slate-200 p-8 sm:p-12 max-w-3xl mx-auto shadow-xs">
        <div className="text-center mb-8">
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
            {locale === 'bn' ? '📞 লাইভ গাইড ও প্রেজেন্টেশন' : '📞 Personalized 1-on-1 Walkthrough'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 mb-2">
            {locale === 'bn'
              ? 'প্রতিষ্ঠানের জন্য অনলাইন গাইড ডেমো শিডিউল করুন'
              : 'Schedule a Guided Demo Session'}
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            {locale === 'bn'
              ? 'আমাদের সল্যুশন স্পেশালিস্ট আপনার সুবিধাজনক সময়ে গুগল মিট অথবা প্রতিষ্ঠানে সশরীরে উপস্থিত হয়ে বিস্তারিত প্রেজেন্টেশন দেবেন।'
              : 'Our product specialist will demonstrate the system matching your exact school or madrasa workflows.'}
          </p>
        </div>

        {submitted ? (
          <div className="text-center py-8">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-2xl mx-auto mb-4 font-bold">
              ✓
            </div>
            <h3 className="font-bold text-base text-slate-900 mb-2">
              {locale === 'bn' ? 'ধন্যবাদ! আপনার অনুরোধ গ্রহণ করা হয়েছে।' : 'Request Submitted!'}
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {locale === 'bn'
                ? 'আমাদের প্রতিনিধি খুব শীঘ্রই কল করে ডেমোর সময় চূড়ান্ত করবেন।'
                : 'Our solutions engineer will call you shortly to confirm the session time and link.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleGuidedSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'প্রতিষ্ঠানের নাম *' : 'Institution Name *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: আইডিয়াল হাই স্কুল"
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'প্রতিষ্ঠানের ধরন' : 'Institution Type'}
                </label>
                <select
                  value={instType}
                  onChange={(e) => setInstType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 bg-white"
                >
                  <option value="school">সাধারণ স্কুল (School)</option>
                  <option value="kg">কিন্ডারগার্টেন (KG)</option>
                  <option value="madrasa">মাদ্রাসা (Madrasa)</option>
                  <option value="college">কলেজ (College)</option>
                  <option value="polytechnic">পলিটেকনিক (Polytechnic)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'আপনার নাম *' : 'Contact Person *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: ড. রফিকুল ইসলাম"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="017xxxxxxxx"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'পছন্দের সম্ভাব্য তারিখ' : 'Preferred Date'}
                </label>
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all mt-4"
            >
              📅 {locale === 'bn' ? 'গাইড ডেমোর জন্য অনুরোধ পাঠান' : 'Request Guided Walkthrough'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
