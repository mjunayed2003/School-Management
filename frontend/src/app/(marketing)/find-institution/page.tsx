'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
import { getTenantBaseDomain, getTenantHost } from '@/lib/host-config';

function FindInstitutionPageContent() {
  const { locale } = useMarketingLanguage();
  const [subdomain, setSubdomain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<number[]>([]);
  const isBn = locale === 'bn';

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
        isBn
          ? 'খুব বেশি চেষ্টা করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।'
          : 'Too many search attempts. Please wait 1 minute before trying again.',
      );
      return;
    }
    setAttempts([...recentAttempts, now]);

    const cleanSubdomain = subdomain.trim().toLowerCase();

    if (!cleanSubdomain) {
      setError(
        isBn ? 'অনুগ্রহ করে প্রতিষ্ঠানের সাবডোমেন লিখুন।' : 'Please enter your institution subdomain.',
      );
      return;
    }

    if (!isValidSubdomain(cleanSubdomain)) {
      setError(
        isBn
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
    const targetUrl = `${protocol}//${getTenantHost(cleanSubdomain, isLocal, port)}/login`;

    window.location.href = targetUrl;
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-12 sm:px-6 relative overflow-hidden font-bengali">
      {/* Subtle Warm Top Glow like Login Card */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-48 bg-gradient-to-b from-amber-100/50 via-amber-50/20 to-transparent blur-3xl pointer-events-none" />

      {/* Central Login-Styled Portal Finder Card */}
      <div className="max-w-lg w-full bg-white border border-amber-100/90 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
        {/* Subtle decorative top warm glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-20 bg-gradient-to-b from-amber-100/60 to-transparent blur-2xl pointer-events-none" />

        {/* Academic Vector Illustration */}
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={120} className="mb-2" />

          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-[11px] font-semibold mb-3">
            <span>🔍</span>
            <span>{isBn ? 'ক্যাম্পাস লগইন গেটওয়ে' : 'Institution Portal Finder'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-medium tracking-normal text-slate-900 leading-tight">
            {isBn ? 'আপনার প্রতিষ্ঠান খুঁজুন' : 'Find Your Institution'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 font-normal max-w-sm leading-relaxed">
            {isBn
              ? 'স্কুল, মাদ্রাসা বা কলেজের সাবডোমেন দিয়ে সরাসরি ক্যাম্পাসের নির্দিষ্ট ড্যাশবোর্ডে প্রবেশ করুন'
              : 'Enter your unique campus subdomain to access your portal login directly'}
          </p>
        </div>

        {/* Subdomain Search Form */}
        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4">
          <div>
            <label
              htmlFor="subdomain-input"
              className="block text-xs font-semibold text-slate-700 mb-2 font-sans"
            >
              {isBn ? 'প্রতিষ্ঠানের সাবডোমেন (Subdomain)' : 'Institution Subdomain'}
            </label>
            <div className="relative flex items-center">
              <input
                id="subdomain-input"
                type="text"
                autoComplete="off"
                spellCheck="false"
                required
                placeholder="e.g. ideal-school"
                value={subdomain}
                onChange={(e) => {
                  setSubdomain(e.target.value.toLowerCase());
                  if (error) setError(null);
                }}
                className="w-full pl-4 pr-32 sm:pr-40 py-3.5 rounded-2xl border border-amber-200/90 text-sm font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400 bg-[#fbf9f4]/50"
              />
              <span className="absolute right-3.5 text-xs font-semibold text-slate-400 select-none font-sans bg-amber-50/80 px-2 py-1 rounded-lg border border-amber-100">
                .{getTenantBaseDomain()}
              </span>
            </div>
            {error && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-center space-x-2">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 font-semibold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-xs hover:shadow active:scale-[0.99] transition-all text-sm flex items-center justify-center space-x-2 cursor-pointer font-sans"
            >
              <span>🔐</span>
              <span>{isBn ? 'ক্যাম্পাস পোর্টালে যান' : 'Go to Campus Portal'}</span>
              <span>&rarr;</span>
            </button>
          </div>
        </form>

        {/* Helpful Guidance Box matching Login style */}
        <div className="mt-7 pt-5 border-t border-amber-950/10 text-xs text-slate-500 space-y-2 bg-[#fbf9f4]/60 p-4 rounded-2xl border border-amber-100/60">
          <p className="font-semibold text-amber-950 flex items-center space-x-1.5">
            <span>💡</span>
            <span>{isBn ? 'সাবডোমেন কিভাবে জানবেন?' : 'How to find your subdomain?'}</span>
          </p>
          <p className="leading-relaxed text-[11px] text-slate-600">
            {isBn
              ? `শিক্ষার্থী বা স্টাফ আইডি কার্ড, ফি রসিদ অথবা প্রতিষ্ঠান থেকে পাওয়া এসএমএসে আপনার সাবডোমেন দেওয়া থাকে (যেমন: ideal.${getTenantBaseDomain()} হলে শুধু ideal লিখুন)।`
              : `Refer to your ID card, fee receipt, or official SMS sent by your institution (e.g. enter "ideal" for ideal.${getTenantBaseDomain()}).`}
          </p>
        </div>

        {/* Footer Link */}
        <div className="mt-6 text-center text-xs text-slate-500">
          <span>{isBn ? 'আপনার প্রতিষ্ঠান এখনো যুক্ত হয়নি?' : 'Not yet on Smart Education?'} </span>
          <Link href="/apply" className="text-amber-800 font-semibold hover:underline">
            {isBn ? 'নতুন নিবন্ধনের জন্য আবেদন করুন' : 'Apply for Registration'} &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function FindInstitutionPage() {
  return <FindInstitutionPageContent />;
}
