'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function PrivacyPolicyPage() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';

  return (
    <div className="bg-white text-slate-900">
      <section className="border-b border-slate-200 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="border-l-2 border-amber-500 bg-[#F9FAFB] border-y border-r border-slate-200 p-4 text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-950">
              {isBn
                ? 'খসড়া সংস্করণ (আইনি পর্যালোচনার অধীন):'
                : 'Draft Notice (Pending Legal Counsel):'}
            </strong>{' '}
            {isBn
              ? 'এই গোপনীয়তা নীতিমালাটি একটি কার্যকরী খসড়া যা বাংলাদেশের তথ্য ও যোগাযোগ প্রযুক্তি আইন এবং সাইবার নিরাপত্তা বিধিমালার আলোকে চূড়ান্ত আইনি পর্যালোচনার অধীন।'
              : 'This document represents an active operational draft under review by legal counsel to align with Bangladesh ICT and data privacy statutes.'}
          </div>

          <p className="text-xs font-mono text-slate-500 pt-2">
            {isBn
              ? 'সংস্করণ: ২০২৬-১.০ · কার্যকরী তারিখ: ১ জানুয়ারি ২০২৬'
              : 'Version 2026-v1.0 · Effective Jan 1, 2026'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
            {isBn ? 'গোপনীয়তা নীতিমালা (Privacy Policy)' : 'Privacy Policy'}
          </h1>
          <p className="text-slate-600 text-sm">
            {isBn
              ? 'স্মার্ট এডুকেশন প্ল্যাটফর্ম নাবালক শিক্ষার্থী ও শিক্ষাপ্রতিষ্ঠানের তথ্যের সর্বোচ্চ সুরক্ষা ও গোপনীয়তা নিশ্চিত করতে প্রতিশ্রুতিবদ্ধ।'
              : 'Smart Education Management Platform is committed to protecting minor student and institutional records.'}
          </p>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-xs sm:text-sm leading-relaxed space-y-8 text-slate-700">
          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '১. ভূমিকা ও মূলনীতি' : '1. Overview & Principles'}
            </h2>
            <p>
              {isBn
                ? 'স্মার্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম একটি মাল্টি-টেন্যান্ট এডুকেশন ক্লাউড সার্ভিস। শিক্ষার্থীদের ব্যক্তিগত তথ্যের ওপর শিক্ষাপ্রতিষ্ঠান ও তাদের অভিভাবকদের পূর্ণ অধিকার রয়েছে। আমরা কোনো বাণিজ্যিক স্বার্থে বা বিজ্ঞাপনের উদ্দেশ্যে ডেটা বিক্রি বা শেয়ার করি না।'
                : 'Smart Education operates as a multi-tenant cloud SaaS. Institutional data and student records belong strictly to the tenant institution and parents. We never sell, rent, or monetize educational data.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '২. কোন তথ্য সংগ্রহ করা হয়' : '2. Information We Collect'}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-slate-900">
                  {isBn ? 'প্রাতিষ্ঠানিক ডেটা:' : 'Institutional Data:'}
                </strong>{' '}
                {isBn
                  ? 'প্রতিষ্ঠানের নাম, ঠিকানা, সরকারি নিবন্ধন/ইআইআইএন (EIIN) কোড এবং অনুমোদিত প্রতিনিধির যোগাযোগের তথ্য।'
                  : 'Institution name, registration, EIIN, and authorized administrative contacts.'}
              </li>
              <li>
                <strong className="text-slate-900">
                  {isBn ? 'শিক্ষার্থী ও অভিভাবক ডেটা:' : 'Student & Guardian Records:'}
                </strong>{' '}
                {isBn
                  ? 'শিক্ষার্থীর নাম, জন্মনিবন্ধন নম্বর, রক্তের গ্রুপ, জরুরি যোগাযোগ নম্বর, ফটো, হাজিরা ও একাডেমিক ফলাফল।'
                  : 'Student full name, birth registration, blood group, emergency contacts, photos, attendance, and grades.'}
              </li>
              <li>
                <strong className="text-slate-900">
                  {isBn ? 'হিসাবরক্ষণ ও লেনদেন:' : 'Financial Transactions:'}
                </strong>{' '}
                {isBn
                  ? 'ফি সংগ্রহের পরিমাণ, ডিজিটাল ইনভয়েস রসিদ ও বকেয়া হিসাব। কার্ড নম্বর বা এমএফএস পিন কখনোই সংরক্ষণ করা হয় না।'
                  : 'Invoiced amounts, payment receipts, and fee concessions. Card numbers or MFS PINs are never stored.'}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৩. ডেটা সুরক্ষা ও অ্যাপ্লিকেশন লেভেল এনক্রিপশন' : '3. Data Security & Encryption'}
            </h2>
            <p>
              {isBn
                ? 'প্রতিটি প্রতিষ্ঠানের ডেটা ডাটাবেজ লেভেলে রো-লেভেল সিকিউরিটি (PostgreSQL RLS) দ্বারা সম্পূর্ণ বিচ্ছিন্ন। জন্মনিবন্ধন, জাতীয় পরিচয়পত্র নম্বর, অভিভাবকের মোবাইল ও স্বাস্থ্য তথ্য অ্যাপ্লিকেশন লেভেলে AES-256 এনক্রিপ্ট করে সংরক্ষণ করা হয়।'
                : 'All tenant records are strictly segregated using forced PostgreSQL Row-Level Security (RLS). Sensitive fields (NID, birth registration, phone numbers, health records) are encrypted at the application layer before persistence.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn
                ? '৪. কোনো থার্ড-পার্টি ট্র্যাকার বা বিজ্ঞাপন কুকি নয়'
                : '4. Zero Third-Party Tracking'}
            </h2>
            <p>
              {isBn
                ? 'আমাদের সিস্টেমে কোনো থার্ড-পার্টি অ্যাডভার্টাইজিং ট্র্যাকার বা পিক্সেল ব্যবহার করা হয় না। সেশন নিরাপত্তার জন্য শুধুমাত্র সুরক্ষিত httpOnly কুকি ব্যবহৃত হয়।'
                : 'The platform uses zero third-party advertising trackers, pixels, or profiling scripts. Authentication relies strictly on secure httpOnly cookies.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৫. ডেটা সংরক্ষণ ও বিলোপ নীতিমালা' : '5. Data Retention & Deletion'}
            </h2>
            <p>
              {isBn
                ? 'সাবস্ক্রিপশন বাতিল করলে প্রতিষ্ঠান সম্পূর্ণ ডেটা ব্যাকআপ এক্সপোর্ট করতে পারবে। চুক্তি সমাপ্তির ৩০ দিনের মধ্যে অনুরোধ সাপেক্ষে সক্রিয় সার্ভার থেকে সংশ্লিষ্ট ডেটা নিরাপদে মুছে ফেলা হয়।'
                : 'Tenants retain full rights to export student, academic, and financial records upon termination. Requested permanent data wipes execute after a 30-day retrieval window.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৬. যোগাযোগ ও সহায়তা' : '6. Contact & Data Protection'}
            </h2>
            <p>
              {isBn
                ? 'গোপনীয়তা নীতিমালা সংক্রান্ত যেকোনো প্রশ্নের জন্য যোগাযোগ করুন:'
                : 'For inquiries regarding this privacy policy or data security, contact:'}
            </p>
            <p className="font-mono text-xs text-slate-900 mt-2 space-y-1">
              <span className="block">
                Email:{' '}
                <a href="mailto:info@softdhara.com" className="text-[#1B5E20] underline">
                  info@softdhara.com
                </a>
              </span>
              <span className="block">
                Hotline &amp; WhatsApp:{' '}
                <a href="tel:+8801886177667" className="text-[#1B5E20] underline">
                  +880 1886-177667
                </a>
              </span>
            </p>
          </section>

          <div className="pt-8 border-t border-slate-200 flex justify-between text-xs font-semibold text-slate-600">
            <Link href="/terms" className="hover:text-[#1B5E20]">
              &larr; {isBn ? 'ব্যবহারের শর্তাবলী দেখুন' : 'View Terms of Service'}
            </Link>
            <Link href="/" className="hover:text-[#1B5E20]">
              {isBn ? 'মূলপাতায় ফিরে যান' : 'Back to Home'} &rarr;
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
