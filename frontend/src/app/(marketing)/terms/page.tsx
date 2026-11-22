'use client';

import React from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function TermsOfServicePage() {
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
            ? 'এই ব্যবহারের শর্তাবলীটি একটি কার্যকরী খসড়া যা বাংলাদেশের প্রচলিত চুক্তি আইন এবং ডিজিটাল সিকিউরিটি ফ্রেমওয়ার্কের আলোকে চূড়ান্ত পর্যালোচনার অধীন।'
            : 'This document is an active operational draft pending final ratification by certified legal counsel under Bangladesh Contract and IT statutes.'}
        </div>
      </div>

      <header className="mb-10 pb-6 border-b border-slate-200">
        <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
          {locale === 'bn'
            ? 'সংস্করণ: ২০২৬-১.০ (কার্যকরী তারিখ: ১ জানুয়ারি ২০২৬)'
            : 'Version: 2026-v1.0 (Effective Jan 1, 2026)'}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-3 mb-2">
          {locale === 'bn' ? 'ব্যবহারের শর্তাবলী (Terms of Service)' : 'Terms of Service'}
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm">
          {locale === 'bn'
            ? 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম সাবস্ক্রিপশন, সেবামূল্য, দায়বদ্ধতা ও আইনি অধিকার সংক্রান্ত সুস্পষ্ট নীতিমালা।'
            : 'Operational agreement governing SaaS subscriptions, SLA uptime targets, and mutual commitments.'}
        </p>
      </header>

      <div className="prose prose-slate max-w-none text-xs sm:text-sm leading-relaxed space-y-8 text-slate-700">
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '১. সেবার শর্তাবলীর গ্রহণযোগ্যতা' : '1. Acceptance of Terms'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্মে কোনো প্রতিষ্ঠান নিবন্ধন বা অ্যাকাউন্ট ব্যবহারের মাধ্যমে প্রতিষ্ঠান কর্তৃপক্ষ এই শর্তাবলীতে সম্মতি প্রদান করছেন। অনুমোদিত প্রধান প্রশাসক হিসেবে যিনি সম্মতি দেবেন, তিনি প্রতিষ্ঠানের পক্ষ থেকে চুক্তি সম্পাদনের ক্ষমতা রাখেন বলে গণ্য হবে।'
              : 'By completing campus registration or accessing the SaaS platform, the institution agrees to abide by these terms. The submitting administrator affirms authority to bind the entity.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn'
              ? '২. সাবস্ক্রিপশন বিলিং ও ট্রায়াল পিরিয়ড'
              : '2. Subscriptions & Trial Evaluation'}
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>{locale === 'bn' ? 'ফ্রি ট্রায়াল:' : '14-Day Trial:'}</strong>{' '}
              {locale === 'bn'
                ? 'অনুমোদনের পর প্রতিষ্ঠান ১৪ দিনের জন্য সব ফিচার ফ্রিতে ব্যবহার করতে পারবে।'
                : 'Tenants enjoy 14 days of unrestricted access to the provisioned tier without mandatory pre-payment.'}
            </li>
            <li>
              <strong>{locale === 'bn' ? 'মাসিক/বার্ষিক বিলিং:' : 'Billing Cadence:'}</strong>{' '}
              {locale === 'bn'
                ? 'প্রতি মাসের প্রথম ৫ কার্যদিবসের মধ্যে পূর্ববর্তী মাসের সক্রিয় শিক্ষার্থী সংখ্যার ভিত্তিতে ইনভয়েস ইস্যু করা হবে।'
                : 'Invoices are generated on the 1st of each calendar month reflecting active enrolled student headcounts.'}
            </li>
            <li>
              <strong>{locale === 'bn' ? 'বকেয়া ও স্থগিতকরণ:' : 'Grace Period & Dunning:'}</strong>{' '}
              {locale === 'bn'
                ? 'বিল পরিশোধে ১৫ দিনের গ্রেস পিরিয়ড দেওয়া হবে। গ্রেস পিরিয়ড উত্তীর্ণ হলে সাময়িক স্থগিতকরণ নোটিশ পাঠানো হবে।'
                : 'A 15-day grace period is granted. Account services are not abruptly severed without multiple automated notices.'}
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn'
              ? '৩. আপটাইম এসএলএ (SLA - 99.9%) ও ব্যাকআপ'
              : '3. Service Level Agreement (SLA)'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'আমরা প্রতি মাসে ন্যূনতম ৯৯.৯% আপটাইম নিশ্চয়তা দিতে প্রতিশ্রুতিবদ্ধ। প্রতিদিনের ডেটা স্বয়ংক্রিয়ভাবে ক্লাউড ব্যাকআপ হিসেবে এনক্রিপ্ট করে ভৌগোলিকভাবে পৃথক স্থানে সংরক্ষণ করা হয়।'
              : 'Smart Campus targets 99.9% application uptime, backed by multi-region automated backups, point-in-time recovery, and 24/7 infrastructure monitoring.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn'
              ? '৪. প্রাতিষ্ঠানিক ডেটার মালিকানা'
              : '4. Intellectual Property & Tenant Data Ownership'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'প্রতিষ্ঠান কর্তৃক আপলোডকৃত বা উৎপন্ন সকল শিক্ষার্থী, শিক্ষক, আর্থিক ও একাডেমিক তথ্যের একক ও পূর্ণ মালিকানা সংশ্লিষ্ট শিক্ষাপ্রতিষ্ঠানের। প্ল্যাটফর্ম প্রোভাইডার হিসেবে আমাদের কোনো মালিকানা নেই।'
              : 'Tenants retain 100% unencumbered legal ownership of all student records, academic curricula, financial accounts, and institutional assets uploaded or processed.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '৫. গ্রহণযোগ্য ব্যবহার নীতি (Acceptable Use)' : '5. Acceptable Use'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'প্ল্যাটফর্মের মাধ্যমে কোনো অননুমোদিত বাল্ক স্প্যাম মেসেজ পাঠানো, ক্ষতিকর কোড ইনজেকশন বা অন্য কোনো প্রতিষ্ঠানের তথ্যে অনুপ্রবেশের চেষ্টা কঠোরভাবে নিষিদ্ধ।'
              : 'Users shall not misuse the platform for sending unapproved mass spam, fraudulent credentials, or conducting penetration scans against multi-tenant boundaries.'}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {locale === 'bn' ? '৬. বিরোধ নিষ্পত্তি ও আইন' : '6. Governing Law & Dispute Resolution'}
          </h2>
          <p>
            {locale === 'bn'
              ? 'এই চুক্তি গণপ্রজাতন্ত্রী বাংলাদেশের প্রচলিত আইন দ্বারা পরিচালিত ও ব্যাখ্যায়িত হবে। যেকোনো বিরোধ পারস্পরিক আলোচনার মাধ্যমে সমাধান করা হবে।'
              : 'This agreement shall be governed and interpreted under the laws of the People’s Republic of Bangladesh. Disputes shall be resolved under standard arbitration in Dhaka.'}
          </p>
        </section>
      </div>

      <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between text-xs font-semibold text-slate-500">
        <Link href="/privacy" className="hover:text-emerald-700">
          &larr; {locale === 'bn' ? 'গোপনীয়তা নীতিমালা দেখুন' : 'View Privacy Policy'}
        </Link>
        <Link href="/" className="hover:text-emerald-700">
          {locale === 'bn' ? 'মূলপাতায় ফিরে যান' : 'Back to Home'} &rarr;
        </Link>
      </div>
    </div>
  );
}
