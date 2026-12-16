'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';
import { getTenantBaseDomain, getTenantHost } from '@/lib/host-config';

function FindInstitutionPageContent() {
  const { locale } = useMarketingLanguage();
  const [subdomain, setSubdomain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<number[]>([]);
  const isBn = locale === 'bn';
  const tenantBaseDomain = getTenantBaseDomain();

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
        isBn ? 'অনুগ্রহ করে প্রতিষ্ঠানের সাবডোমেইন লিখুন।' : 'Please enter your institution subdomain.',
      );
      return;
    }

    if (!isValidSubdomain(cleanSubdomain)) {
      setError(
        isBn
          ? 'সাবডোমেইনটিতে শুধুমাত্র ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করা যাবে।'
          : 'Subdomain must contain only lowercase letters, numbers, and hyphens.',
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
    <section className="min-h-[78vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-14 sm:px-6 font-bengali">
      <div className="max-w-lg w-full bg-white border border-slate-200 divide-y divide-slate-200">
        {/* Header & Form */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
              {isBn ? 'প্রতিষ্ঠান লগইন গেটওয়ে' : 'Institution Portal Access'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              {isBn ? 'আপনার প্রতিষ্ঠানে প্রবেশ করুন' : 'Sign In to Your Institution'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isBn
                ? 'স্কুল, মাদরাসা, কলেজ বা পলিটেকনিকের নিবন্ধিত সাবডোমেইন দিয়ে সরাসরি আপনার পোর্টাল লগইনে যান।'
                : 'Enter your registered institution subdomain to proceed directly to your isolated login workspace.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="subdomain-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {isBn ? 'প্রতিষ্ঠানের সাবডোমেইন (Subdomain)' : 'Institution Subdomain'}
              </label>
              <div className="flex rounded border border-slate-300 bg-white focus-within:border-[#1B5E20] focus-within:ring-1 focus-within:ring-[#1B5E20] overflow-hidden">
                <input
                  id="subdomain-input"
                  type="text"
                  autoComplete="off"
                  spellCheck="false"
                  required
                  placeholder="ideal-school"
                  value={subdomain}
                  onChange={(e) => {
                    setSubdomain(e.target.value.toLowerCase());
                    if (error) setError(null);
                  }}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <span className="px-3 py-2.5 bg-[#F9FAFB] border-l border-slate-200 text-xs font-mono text-slate-500 select-none shrink-0">
                  .{tenantBaseDomain}
                </span>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="mt-2 p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
                >
                  {error}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {isBn ? 'পোর্টাল লগইনে এগিয়ে যান' : 'Continue to Portal Login'} &rarr;
            </button>
          </form>
        </div>

        {/* Guidance & Registration Footer */}
        <div className="p-6 sm:px-8 bg-[#F9FAFB] space-y-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-900">
            {isBn ? 'সাবডোমেইন কোথায় পাবেন?' : 'Where do I find my subdomain?'}
          </p>
          <p className="leading-relaxed">
            {isBn
              ? `শিক্ষার্থী বা স্টাফ আইডি কার্ড, ফি রসিদ অথবা প্রতিষ্ঠান থেকে পাওয়া এসএমএসে আপনার সাবডোমেইন দেওয়া থাকে (যেমন: ideal.${tenantBaseDomain} হলে শুধু ideal লিখুন)।`
              : `Check your ID card, fee receipt, or official institution SMS (for example, enter "ideal" for ideal.${tenantBaseDomain}).`}
          </p>
          <div className="pt-2 border-t border-slate-200 text-slate-600">
            <span>
              {isBn ? 'আপনার প্রতিষ্ঠান এখনো নিবন্ধিত নয়?' : 'Institution not registered yet?'}{' '}
            </span>
            <Link href="/apply" className="text-[#1B5E20] font-semibold hover:underline">
              {isBn ? 'নিবন্ধনের জন্য আবেদন করুন' : 'Apply for Registration'} &rarr;
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function FindInstitutionPage() {
  return <FindInstitutionPageContent />;
}
