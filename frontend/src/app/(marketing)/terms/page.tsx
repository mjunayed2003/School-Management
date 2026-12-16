'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function TermsOfServicePage() {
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
              ? 'এই ব্যবহারের শর্তাবলীটি একটি কার্যকরী খসড়া যা বাংলাদেশের প্রচলিত চুক্তি আইন ও ডিজিটাল নিরাপত্তা কাঠামোর আলোকে চূড়ান্ত পর্যালোচনার অধীন।'
              : 'This document is an active operational draft pending final legal ratification under Bangladesh Contract and IT statutes.'}
          </div>

          <p className="text-xs font-mono text-slate-500 pt-2">
            {isBn
              ? 'সংস্করণ: ২০২৬-১.০ · কার্যকরী তারিখ: ১ জানুয়ারি ২০২৬'
              : 'Version 2026-v1.0 · Effective Jan 1, 2026'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
            {isBn ? 'ব্যবহারের শর্তাবলী (Terms of Service)' : 'Terms of Service'}
          </h1>
          <p className="text-slate-600 text-sm">
            {isBn
              ? 'স্মার্ট এডুকেশন প্ল্যাটফর্ম সাবস্ক্রিপশন, সেবামূল্য, দায়বদ্ধতা ও আইনি অধিকার সংক্রান্ত নীতিমালা।'
              : 'Operational agreement governing Smart Education SaaS subscriptions, uptime commitments, and tenant rights.'}
          </p>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-xs sm:text-sm leading-relaxed space-y-8 text-slate-700">
          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '১. সেবার শর্তাবলীর গ্রহণযোগ্যতা' : '1. Acceptance of Terms'}
            </h2>
            <p>
              {isBn
                ? 'স্মার্ট এডুকেশন প্ল্যাটফর্মে কোনো প্রতিষ্ঠান নিবন্ধন বা অ্যাকাউন্ট ব্যবহারের মাধ্যমে প্রতিষ্ঠান কর্তৃপক্ষ এই শর্তাবলীতে সম্মতি প্রদান করছেন। অনুমোদিত প্রধান প্রশাসক প্রতিষ্ঠানের পক্ষ থেকে চুক্তি সম্পাদনের ক্ষমতা রাখেন বলে গণ্য হবেন।'
                : 'By registering an institution or using Smart Education, the institution agrees to these terms and affirms that the submitting administrator is authorized to bind the entity.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '২. সাবস্ক্রিপশন বিলিং ও ট্রায়াল পিরিয়ড' : '2. Subscriptions & Trial Evaluation'}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-slate-900">{isBn ? 'ফ্রি ট্রায়াল:' : '14-Day Trial:'}</strong>{' '}
                {isBn
                  ? 'অনুমোদনের পর প্রতিষ্ঠান ১৪ দিনের জন্য নির্ধারিত প্ল্যানের সব ফিচার বিনামূল্যে ব্যবহার করতে পারবে।'
                  : 'Provisioned tenants receive 14 days of unrestricted access to evaluate the selected tier.'}
              </li>
              <li>
                <strong className="text-slate-900">
                  {isBn ? 'মাসিক/বার্ষিক বিলিং:' : 'Billing Cadence:'}
                </strong>{' '}
                {isBn
                  ? 'প্রতি মাসের প্রথম ৫ কার্যদিবসের মধ্যে সক্রিয় শিক্ষার্থী সংখ্যার ভিত্তিতে ইনভয়েস ইস্যু করা হয়।'
                  : 'Invoices are issued at the beginning of each billing cycle reflecting active enrolled student headcount.'}
              </li>
              <li>
                <strong className="text-slate-900">
                  {isBn ? 'বকেয়া ও গ্রেস পিরিয়ড:' : 'Grace Period:'}
                </strong>{' '}
                {isBn
                  ? 'বিল পরিশোধে ১৫ দিনের গ্রেস পিরিয়ড দেওয়া হয় এবং একাধিক বিজ্ঞপ্তি ছাড়া সেবা স্থগিত করা হয় না।'
                  : 'A 15-day grace period applies, and services are never suspended without prior automated notices.'}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৩. আপটাইম এসএলএ (৯৯.৯%) ও ব্যাকআপ' : '3. Service Level Agreement (SLA)'}
            </h2>
            <p>
              {isBn
                ? 'স্মার্ট এডুকেশন ন্যূনতম ৯৯.৯% আপটাইম বজায় রাখতে প্রতিশ্রুতিবদ্ধ। প্রতিদিনের ডেটা এনক্রিপ্টেড ক্লাউড ব্যাকআপ হিসেবে সংরক্ষিত থাকে।'
                : 'Smart Education targets 99.9% monthly uptime supported by automated encrypted backups and continuous infrastructure monitoring.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn
                ? '৪. প্রাতিষ্ঠানিক ডেটার মালিকানা'
                : '4. Intellectual Property & Tenant Data Ownership'}
            </h2>
            <p>
              {isBn
                ? 'প্রতিষ্ঠান কর্তৃক আপলোডকৃত বা উৎপন্ন সকল শিক্ষার্থী, শিক্ষক, আর্থিক ও একাডেমিক তথ্যের পূর্ণ মালিকানা সংশ্লিষ্ট শিক্ষাপ্রতিষ্ঠানের।'
                : 'Tenants retain 100% legal ownership of all student records, academic curricula, financial ledgers, and institutional assets.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৫. গ্রহণযোগ্য ব্যবহার নীতি' : '5. Acceptable Use'}
            </h2>
            <p>
              {isBn
                ? 'প্ল্যাটফর্মের মাধ্যমে অননুমোদিত বাল্ক স্প্যাম, ক্ষতিকর কোড ইনজেকশন বা অন্য কোনো প্রতিষ্ঠানের তথ্যে অনুপ্রবেশের চেষ্টা কঠোরভাবে নিষিদ্ধ।'
                : 'Users must not misuse the platform for unapproved mass spam, malicious payloads, or probing multi-tenant boundaries.'}
            </p>
          </section>

          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-950 mb-2">
              {isBn ? '৬. বিরোধ নিষ্পত্তি ও আইন' : '6. Governing Law & Dispute Resolution'}
            </h2>
            <p>
              {isBn
                ? 'এই চুক্তি গণপ্রজাতন্ত্রী বাংলাদেশের প্রচলিত আইন দ্বারা পরিচালিত ও ব্যাখ্যায়িত হবে। যেকোনো বিরোধ পারস্পরিক আলোচনার মাধ্যমে সমাধান করা হবে।'
                : 'This agreement is governed by the laws of the People’s Republic of Bangladesh, with disputes subject to arbitration in Dhaka.'}
            </p>
          </section>

          <div className="pt-8 border-t border-slate-200 flex justify-between text-xs font-semibold text-slate-600">
            <Link href="/privacy" className="hover:text-[#1B5E20]">
              &larr; {isBn ? 'গোপনীয়তা নীতিমালা দেখুন' : 'View Privacy Policy'}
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
