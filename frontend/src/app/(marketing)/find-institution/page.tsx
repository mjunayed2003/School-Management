'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function FindInstitutionPage() {
  const { locale } = useMarketingLanguage();
  const [subdomain, setSubdomain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<number[]>([]);

  const isValidSubdomain = (str: string) => {
    if (str.length < 2 || str.length > 63) return false;
    if (!/^[a-z0-9]/.test(str) || !/[a-z0-9]$/.test(str)) return false;
    return /^[a-z0-9-]+$/.test(str);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const now = Date.now();
    // Sliding window: filter attempts in last 60 seconds
    const recentAttempts = attempts.filter((timestamp) => now - timestamp < 60000);
    if (recentAttempts.length >= 5) {
      setError(
        locale === 'bn'
          ? 'খুব বেশি চেষ্টা করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।'
          : 'Too many search attempts. Please wait 1 minute before trying again.',
      );
      return;
    }
    setAttempts([...recentAttempts, now]);

    const cleanSubdomain = subdomain.trim().toLowerCase();

    if (!cleanSubdomain) {
      setError(
        locale === 'bn'
          ? 'অনুগ্রহ করে প্রতিষ্ঠানের সাবডোমেন লিখুন।'
          : 'Please enter your institution subdomain.',
      );
      return;
    }

    if (!isValidSubdomain(cleanSubdomain)) {
      setError(
        locale === 'bn'
          ? 'সাবডোমেনটিতে শুধুমাত্র ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করা যাবে।'
          : 'Subdomain must contain only lowercase letters, numbers, and hyphens (no spaces or special symbols).',
      );
      return;
    }

    // Zero-enumeration: Navigate directly to the tenant's own login URL without probing
    const isLocal =
      process.env.NODE_ENV === 'development' ||
      (typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' ||
          window.location.hostname.endsWith('.localhost') ||
          window.location.hostname === '127.0.0.1'));

    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
    const port =
      typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : ':3000';
    const baseHost = isLocal ? `localhost${port}` : 'smartcampus.com.bd';
    const targetUrl = `${protocol}//${cleanSubdomain}.${baseHost}/login`;

    window.location.href = targetUrl;
  };

  return (
    <div className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-xl mx-auto text-center">
      <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl mx-auto mb-6 shadow-xs">
        🔍
      </div>

      <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
        {locale === 'bn' ? 'প্রতিষ্ঠান খুঁজুন ও লগইন করুন' : 'Find Your Institution Portal'}
      </h1>

      <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-8">
        {locale === 'bn'
          ? 'আপনার স্কুল, মাদ্রাসা বা কলেজের জন্য নির্ধারিত ডিজিটাল পোর্টালে সরাসরি প্রবেশ করুন।'
          : 'Enter your unique campus subdomain to proceed directly to your institution authentication portal.'}
      </p>

      {/* Input Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs text-left">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="subdomain-input"
              className="block text-xs font-bold text-slate-700 mb-2"
            >
              {locale === 'bn' ? 'প্রতিষ্ঠানের সাবডোমেন' : 'Institution Subdomain'}
            </label>
            <div className="relative flex items-center">
              <input
                id="subdomain-input"
                type="text"
                autoComplete="off"
                spellCheck="false"
                required
                placeholder="school-name"
                value={subdomain}
                onChange={(e) => {
                  setSubdomain(e.target.value.toLowerCase());
                  if (error) setError(null);
                }}
                className="w-full pl-3.5 pr-36 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
              <span className="absolute right-3.5 text-xs font-semibold text-slate-400 select-none">
                .smartcampus.com.bd
              </span>
            </div>
            {error && <p className="text-[11px] text-rose-600 mt-2 font-medium">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2"
          >
            <span>🔐 {locale === 'bn' ? 'লগইন পেজে যান' : 'Go to Login Portal'}</span>
            <span>&rarr;</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-2">
          <p className="font-semibold text-slate-700">
            {locale === 'bn' ? '💡 সাবডোমেন কোথায় পাবেন?' : '💡 Where to find your subdomain?'}
          </p>
          <p className="leading-relaxed">
            {locale === 'bn'
              ? 'শিক্ষার্থী বা স্টাফ আইডি কার্ড, ফি রসিদ বা স্কুল কর্তৃপক্ষ থেকে পাঠানো নোটিশে সাবডোমেন উল্লেখ থাকে (যেমন: dhanmondi.smartcampus.com.bd হলে dhanmondi লিখুন)।'
              : 'Refer to your student/staff ID card, payment receipts, or the official welcome SMS from your institution.'}
          </p>
        </div>
      </div>

      <div className="mt-8 text-xs text-slate-500">
        <span>{locale === 'bn' ? 'প্রতিষ্ঠান এখনো নিবন্ধিত নয়?' : 'Not yet on Smart Campus?'} </span>
        <Link href="/apply" className="text-emerald-700 font-bold hover:underline">
          {locale === 'bn' ? 'এখানে নিবন্ধন আবেদন করুন' : 'Apply for Registration'} &rarr;
        </Link>
      </div>
    </div>
  );
}
