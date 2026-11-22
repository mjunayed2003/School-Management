'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function PrivacyPolicyPage() {
  const { locale } = useMarketingLanguage();

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      {/* Lawyer-Review Disclaimer Alert */}
      <div className="mb-8 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start space-x-3">
        <span className="text-xl shrink-0">⚠️</span>
        <div className="leading-relaxed">
          <strong>
            {locale === 'bn'
              ? 'খসড়া সংস্করণ (আইনি পর্যালোচনার অধীন):'
              : 'Draft Notice (Pending Legal Counsel):'}
          </strong>{' '}
          {locale === 'bn'
            ? 'এই গোপনীয়তা নীতিমালাটি একটি কার্যকরী খসড়া যা বাংলাদেশের তথ্য ও যোগাযোগ প্রযুক্তি আইন এবং সাইবার নিরাপত্তা বিধিমালার আলোকে চূড়ান্ত আইনি পর্যালোচনার অধীন।'
            : 'This document represents an active operational draft under review by legal counsel to ensure compliance with Bangladesh ICT laws and data privacy standards.'}
        </div>
      </div>

      <header className="mb-10 pb-6 border-b border-slate-200">
        <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
          {locale === 'bn'
            ? 'সংস্করণ: ২০২৬-১.০ (কার্যকরী তারিখ: ১ জানুয়ারি ২০২৬)'
            : 'Version: 2026-v1.0 (Effective Jan 1, 2026)'}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-3 mb-2">
          {locale === 'bn' ? 'গোপনীয়তা নীতিমালা (Privacy Policy)' : 'Privacy Policy'}
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm">
          {locale === 'bn'
            ? 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম নাবালক শিক্ষার্থী ও শিক্ষাপ্রতিষ্ঠানের তথ্যের সর্বোচ্চ সুরক্ষা ও গোপনীয়তা নিশ্চিত করতে প্রতিশ্রুতিবদ্ধ।'
            : 'Smart Campus Management Platform is deeply committed to protecting student minors and institutional data.'}
        </p>
      </header>

      <div className="prose prose-slate max-w-none text-xs sm:text-sm leading-relaxed space-y-8 text-slate-700">
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '১. ভূমিকা ও মূলনীতি' : '1. Overview & Principles'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম একটি মাল্টি-টেন্যান্ট এডুকেশন ক্লাউড সার্ভিস। আমরা বিশ্বাস করি শিক্ষার্থীদের ব্যক্তিগত তথ্যের ওপর শিক্ষাপ্রতিষ্ঠান ও তাদের অভিভাবকদের পূর্ণ অধিকার রয়েছে। আমরা কোনো বাণিজ্যিক স্বার্থে বা বিজ্ঞাপনের উদ্দেশ্যে ডেটা বিক্রি বা শেয়ার করি না।'
              : 'Smart Campus operates as a multi-tenant cloud SaaS. Institutional data and student records belong strictly to the tenant institution and parents. We never sell, rent, or monetize educational data.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '২. কোন তথ্য সংগ্রহ করা হয়' : '2. Information We Collect'}
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>{locale === 'bn' ? 'প্রাতিষ্ঠানিক ডেটা:' : 'Institutional Data:'}</strong>{' '}
              {locale === 'bn'
                ? 'প্রতিষ্ঠানের নাম, ঠিকানা, সরকারি নিবন্ধন/ইআইআইএন (EIIN) কোড, অনুমোদিত প্রতিনিধির যোগাযোগের তথ্য।'
                : 'Institution name, registration, EIIN, authorized administrative contacts.'}
            </li>
            <li>
              <strong>
                {locale === 'bn' ? 'শিক্ষার্থী ও অভিভাবক ডেটা:' : 'Student & Guardian Records:'}
              </strong>{' '}
              {locale === 'bn'
                ? 'শিক্ষার্থীর নাম, জন্মনিবন্ধন নম্বর, রক্তের গ্রুপ, জরুরি যোগাযোগ নম্বর, ফটো, হাজিরা ও একাডেমিক ফলাফল।'
                : 'Student full name, birth registration, blood group, emergency contacts, photos, attendance, grades.'}
            </li>
            <li>
              <strong>{locale === 'bn' ? 'হিসাবরক্ষণ ও লেনদেন:' : 'Financial Transactions:'}</strong>{' '}
              {locale === 'bn'
                ? 'ফি সংগ্রহের পরিমাণ, ডিজিটাল ইনভয়েস রসিদ, বকেয়া হিসাব। ক্রেডিট/ডেবিট কার্ড বা বিকাশ পিন আমরা কখনোই সংরক্ষণ করি না।'
                : 'Invoiced amounts, payment receipts, fee concessions. Credit card numbers or MFS PINs are never stored.'}
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn'
              ? '৩. ডেটা সুরক্ষা ও অ্যাপ্লিকেশন লেভেল এনক্রিপশন'
              : '3. Data Security & Encryption'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'যেহেতু প্ল্যাটফর্মে নাবালক শিক্ষার্থীদের সংবেদনশীল ডেটা সংরক্ষিত থাকে, তাই নিরাপত্তাকে সর্বোচ্চ অগ্রাধিকার দেওয়া হয়েছে। প্রতিটি প্রতিষ্ঠানের ডেটা ডাটাবেজ লেভেলে রো-লেভেল সিকিউরিটি (PostgreSQL RLS) দ্বারা সম্পূর্ণ বিচ্ছিন্ন। সংবেদনশীল তথ্যসমূহ (যেমন: জন্মনিবন্ধন, জাতীয় পরিচয়পত্র নম্বর, অভিভাবকের মোবাইল ও স্বাস্থ্য তথ্য) অ্যাপ্লিকেশন লেভেলে শক্তিশালী ক্রিপ্টোগ্রাফি দ্বারা এনক্রিপ্ট করে সংরক্ষণ করা হয়।'
              : 'Given the sensitive nature of minor data, all tenant data is strictly segregated using forced PostgreSQL Row-Level Security (RLS). High-risk fields (such as national IDs, birth certificates, phone numbers, and health records) are encrypted at application level before persistence.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn'
              ? '৪. কোনো থার্ড-পার্টি ট্র্যাকার বা কুকি নয়'
              : '4. Zero Third-Party Tracking'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'আমাদের সিস্টেমে কোনো গুগল এনালিটিক্স, ফেসবুক পিক্সেল বা বিদেশি অ্যাডভার্টাইজিং ট্র্যাকার ব্যবহার করা হয় না। সেশনের নিরাপত্তার জন্য শুধুমাত্র সুরক্ষিত httpOnly কুকি ব্যবহার করা হয়।'
              : 'Our platform contains zero third-party behavioral advertising trackers, pixels, or profiling scripts. Authentication strictly relies on modern, secure httpOnly cookies.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '৫. ডেটা সংরক্ষণ ও বিলোপ নীতিমালা' : '5. Data Retention & Deletion'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'কোনো প্রতিষ্ঠান সাবস্ক্রিপশন বাতিল করতে চাইলে সম্পূর্ণ ডেটা ব্যাকআপ এক্সপোর্ট করার সুযোগ পাবেন। চুক্তি সমাপ্তির ৩০ দিনের মধ্যে অনুরোধ সাপেক্ষে সক্রিয় সার্ভার থেকে সংশ্লিষ্ট ডেটা সম্পূর্ণ নিরাপদভাবে মুছে ফেলা হয়।'
              : 'Tenants retain the right to export all student, academic, and financial records upon subscription termination. Requested data wipes are permanently executed after a 30-day graceful retrieval window.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '৬. যোগাযোগ ও সহায়তা' : '6. Contact & Data Protection Officer'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'গোপনীয়তা নীতিমালা সংক্রান্ত যেকোনো প্রশ্নের জন্য সরাসরি যোগাযোগ করুন:'
              : 'For inquiries regarding this privacy statement or data security, please contact:'}
          </p>
          <p className="font-semibold text-slate-900 mt-2">
            ইমেইল:{' '}
            <a href="mailto:privacy@smartcampus.com.bd" className="text-emerald-700 underline">
              privacy@smartcampus.com.bd
            </a>
            <br />
            হটলাইন:{' '}
            <a href="tel:+8801700000000" className="text-emerald-700 underline">
              +880 1700-000000
            </a>
          </p>
        </section>
      </div>

      <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between text-xs font-semibold text-slate-500">
        <Link href="/terms" className="hover:text-emerald-700">
          &larr; {locale === 'bn' ? 'ব্যবহারের শর্তাবলী দেখুন' : 'View Terms of Service'}
        </Link>
        <Link href="/" className="hover:text-emerald-700">
          {locale === 'bn' ? 'মূলপাতায় ফিরে যান' : 'Back to Home'} &rarr;
        </Link>
      </div>
    </div>
  );
}
