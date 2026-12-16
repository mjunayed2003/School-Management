'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { PublicSubscriptionPlan } from '../types';
import { useMarketingLanguage } from '../context/language-context';
import { PricingEstimator } from '../components/pricing-estimator';

interface PricingViewProps {
  plans: PublicSubscriptionPlan[];
}

export function PricingView({ plans }: PricingViewProps) {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';
  const [isAnnual, setIsAnnual] = useState(false);

  const formatTaka = (amount: number) => {
    return amount.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  };

  const faqs = [
    {
      qBn: 'কোনো লুকানো বা অতিরিক্ত মাসিক চার্জ আছে কি?',
      qEn: 'Are there any hidden monthly charges?',
      aBn: 'না, কোনো গোপন চার্জ নেই। শুধুমাত্র সক্রিয় শিক্ষার্থীর সংখ্যা অনুযায়ী মাসিক সাবস্ক্রিপশন এবং আপনি অতিরিক্ত যে পরিমাণ SMS ব্যবহার করবেন তার খরচ প্রযোজ্য।',
      aEn: 'No hidden charges. Billing covers only your per-student subscription tier and pay-as-you-go SMS usage.',
    },
    {
      qBn: 'শিক্ষার্থী সংখ্যা কমলে বা বাড়লে বিল কীভাবে হিসাব হয়?',
      qEn: 'How does billing adjust as enrollment changes?',
      aBn: 'প্রতি মাসের শুরুতে কেবল সক্রিয় (Active) শিক্ষার্থীর সংখ্যার ওপর ভিত্তি করে ইনভয়েস তৈরি হয়, সর্বনিম্ন মাসিক ফি সাপেক্ষে।',
      aEn: 'Monthly invoices are calculated strictly from active enrolled students at the start of the cycle, subject to the tier minimum.',
    },
    {
      qBn: 'পরবর্তীতে কি প্ল্যান আপগ্রেড করা যাবে?',
      qEn: 'Can our institution upgrade plans later?',
      aBn: 'হ্যাঁ, যেকোনো সময় আপনার ড্যাশবোর্ড থেকে প্ল্যান আপগ্রেড অনুরোধ পাঠাতে পারবেন; কোনো ডেটা হারানো ছাড়াই নতুন মডিউল সক্রিয় হবে।',
      aEn: 'Yes. Request a plan upgrade from your admin dashboard at any time—new modules unlock seamlessly without data migration.',
    },
  ];

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header */}
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
              {isBn ? 'স্বচ্ছ ও সহজ সাবস্ক্রিপশন মূল্য' : 'Transparent Subscription Pricing'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.16]">
              {isBn
                ? 'প্রতিষ্ঠানের আকার অনুযায়ী সাশ্রয়ী সাবস্ক্রিপশন প্ল্যান'
                : 'Predictable Pricing Scaled by Enrollment'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'কোনো গোপন চার্জ নেই। সক্রিয় শিক্ষার্থী অনুযায়ী মাসিক বা বার্ষিক বিলিং নির্বাচন করুন। প্রতিটি প্ল্যানে রয়েছে ১৪ দিনের ফ্রি ট্রায়াল।'
                : 'No hidden fees. Choose monthly or annual billing based on active student headcount, backed by a 14-day free trial.'}
            </p>
          </div>

          {/* Segmented Billing Cycle Switch */}
          <div className="inline-flex items-center p-1 rounded border border-slate-300 bg-[#F9FAFB] self-start lg:self-end shrink-0">
            <button
              type="button"
              onClick={() => setIsAnnual(false)}
              className={`px-4 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
                !isAnnual
                  ? 'bg-white text-slate-950 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-950 border border-transparent'
              }`}
            >
              {isBn ? 'মাসিক বিলিং' : 'Monthly'}
            </button>
            <button
              type="button"
              onClick={() => setIsAnnual(true)}
              className={`px-4 py-2 text-xs font-semibold rounded-sm transition-colors flex items-center gap-2 cursor-pointer ${
                isAnnual ? 'bg-[#1B5E20] text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <span>{isBn ? 'বার্ষিক বিলিং' : 'Annual'}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-sm ${
                  isAnnual ? 'bg-white/15 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {isBn ? '-১৫%' : '-15%'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Flat Hairline 3-Column Plan Matrix */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-slate-200 bg-white">
            {plans.map((plan) => {
              const isStandard = plan.code.toUpperCase() === 'STANDARD';
              const perStudentTaka = Math.round(plan.perStudentMonthlyPoisha / 100);
              const minMonthlyTaka = Math.round(plan.minimumMonthlyFeePoisha / 100);
              const setupFeeTaka = Math.round(plan.oneTimeSetupFeePoisha / 100);

              const discountMultiplier = isAnnual
                ? (10000 - plan.annualDiscountBasisPoints) / 10000
                : 1;
              const effectivePerStudent = Math.round(perStudentTaka * discountMultiplier);
              const effectiveMinMonthly = Math.round(minMonthlyTaka * discountMultiplier);

              return (
                <div
                  key={plan.code}
                  className={`p-6 sm:p-8 border-r border-b border-slate-200 flex flex-col justify-between ${
                    isStandard ? 'border-t-2 border-t-[#1B5E20] bg-white' : 'bg-white'
                  }`}
                >
                  <div>
                    {/* Plan Header */}
                    <div className="pb-5 mb-6 border-b border-slate-200">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <h2 className="text-lg font-bold text-slate-950">
                          {isBn ? plan.nameBn : plan.name}
                        </h2>
                        {isStandard ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#1B5E20] bg-[#1B5E20]/10 px-2 py-0.5 rounded-sm">
                            {isBn ? 'প্রস্তাবিত' : 'Recommended'}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-600 min-h-[34px] leading-relaxed">
                        {plan.description ||
                          (isBn
                            ? 'প্রতিষ্ঠানের নিয়মিত একাডেমিক ও প্রশাসনিক কার্যক্রমের জন্য আদর্শ'
                            : 'Structured plan for institutional operations')}
                      </p>
                    </div>

                    {/* Price Block */}
                    <div className="mb-6 pb-6 border-b border-slate-200">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-4xl font-bold font-mono text-slate-950 tracking-tight">
                          ৳{formatTaka(effectivePerStudent)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {isBn ? '/ শিক্ষার্থী / মাস' : '/ student / mo'}
                        </span>
                      </div>
                      {isAnnual ? (
                        <p className="text-[11px] text-[#1B5E20] font-medium mt-1.5">
                          {isBn
                            ? `মূল হার ৳${formatTaka(perStudentTaka)} (বার্ষিক ১৫% ছাড় প্রযোজ্য)`
                            : `Standard ৳${formatTaka(perStudentTaka)} (15% annual discount applied)`}
                        </p>
                      ) : null}

                      <dl className="mt-4 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">
                            {isBn ? 'সর্বনিম্ন মাসিক ফি' : 'Minimum monthly fee'}
                          </dt>
                          <dd className="font-mono font-semibold text-slate-900">
                            ৳{formatTaka(effectiveMinMonthly)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">
                            {isBn ? 'এককালীন সেটআপ ফি' : 'One-time setup fee'}
                          </dt>
                          <dd className="font-mono text-slate-700">৳{formatTaka(setupFeeTaka)}</dd>
                        </div>
                      </dl>
                    </div>

                    {/* Included Modules */}
                    <div className="space-y-2.5 mb-8">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {isBn ? 'অন্তর্ভুক্ত মডিউলসমূহ' : 'Included Modules'}
                      </p>
                      <ul className="space-y-2">
                        {plan.includedModules.map((mod) => (
                          <li key={mod} className="flex items-start gap-2 text-xs text-slate-700">
                            <svg
                              className="w-3.5 h-3.5 text-[#1B5E20] shrink-0 mt-0.5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2.2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                            <span>{mod}</span>
                          </li>
                        ))}
                        <li className="flex items-start gap-2 text-xs text-slate-700">
                          <svg
                            className="w-3.5 h-3.5 text-[#1B5E20] shrink-0 mt-0.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2.2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                          <span>
                            {plan.trialPeriodDays} {isBn ? 'দিনের ফ্রি ট্রায়াল' : 'days free trial'}
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <Link
                    href={`/apply?plan=${plan.code}`}
                    className={`w-full py-2.5 px-4 rounded font-semibold text-xs sm:text-sm text-center block transition-colors ${
                      isStandard
                        ? 'bg-[#1B5E20] hover:bg-[#154A19] text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isBn ? 'এই প্ল্যানে আবেদন করুন' : 'Select Plan'} &rarr;
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Interactive Cost Estimator */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto">
          <PricingEstimator plans={plans} isAnnual={isAnnual} />
        </div>
      </section>

      {/* 4. Understated Charcoal Add-ons & Hardware Band */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-slate-950 text-white">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              {isBn ? 'অতিরিক্ত সেবা ও হার্ডওয়্যার' : 'Optional Add-Ons & Hardware'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isBn
                ? 'এসএমএস প্যাকেজ ও বায়োমেট্রিক হার্ডওয়্যার'
                : 'SMS Gateway Credits & Biometric Devices'}
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              {isBn
                ? 'প্রয়োজন অনুযায়ী যেকোনো সময় এসএমএস রিচার্জ করুন। কোনো লুকানো চার্জ বা ক্রেডিট মেয়াদোত্তীর্ণের ঝামেলা নেই।'
                : 'Top up SMS credits on demand with no expiration. Compatible biometric and RFID terminals integrate directly with cloud attendance.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-slate-800">
            <div className="p-6 sm:p-8 border-r border-b border-slate-800 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                <span>ADD-ON 01</span>
                <span className="text-emerald-400">PAY-AS-YOU-GO</span>
              </div>
              <h3 className="text-lg font-bold text-white">
                {isBn ? 'মাস্কিং ও নন-মাস্কিং SMS' : 'Branded & Non-Masking SMS'}
              </h3>
              <p className="text-slate-400 text-xs leading-relaxed">
                {isBn
                  ? 'হাজিরা এলার্ট, ফি রসিদ ও জরুরি ঘোষণার জন্য তাৎক্ষণিক বাংলা ও ইংরেজি এসএমএস।'
                  : 'Automated Bangla and English notifications for attendance, fee receipts, and notices.'}
              </p>
              <dl className="text-xs text-slate-300 divide-y divide-slate-800 border-t border-slate-800 pt-2">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">{isBn ? 'নন-মাস্কিং SMS' : 'Non-masking SMS'}</dt>
                  <dd className="font-mono font-semibold text-white">
                    {isBn ? '৳০.৩৫ / SMS' : '৳0.35 / SMS'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">
                    {isBn ? 'অফিসিয়াল মাস্কিং (প্রতিষ্ঠানের নামসহ)' : 'Official Masking (Sender ID)'}
                  </dt>
                  <dd className="font-mono font-semibold text-white">
                    {isBn ? '৳০.৫৫ / SMS' : '৳0.55 / SMS'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">{isBn ? 'মেয়াদ' : 'Credit validity'}</dt>
                  <dd className="font-semibold text-emerald-400">
                    {isBn ? 'আজীবন (মেয়াদোত্তীর্ণ নয়)' : 'Lifetime (No expiry)'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="p-6 sm:p-8 border-r border-b border-slate-800 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                <span>ADD-ON 02</span>
                <span className="text-slate-400">OPTIONAL HARDWARE</span>
              </div>
              <h3 className="text-lg font-bold text-white">
                {isBn ? 'বায়োমেট্রিক ও RFID ডিভাইস' : 'Biometric & RFID Attendance Hardware'}
              </h3>
              <p className="text-slate-400 text-xs leading-relaxed">
                {isBn
                  ? 'আঙুলের ছাপ ও ফেস রিকগনিশন টার্মিনাল; গেটে পাঞ্চ করার সাথে সাথেই ক্লাউড সিঙ্ক ও অভিভাবক SMS।'
                  : 'Fingerprint, card, and facial terminals with automatic cloud sync and instant parent SMS triggers.'}
              </p>
              <dl className="text-xs text-slate-300 divide-y divide-slate-800 border-t border-slate-800 pt-2">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">
                    {isBn ? 'ফিঙ্গারপ্রিন্ট ও RFID মেশিন' : 'Fingerprint + Card Terminal'}
                  </dt>
                  <dd className="font-mono font-semibold text-white">
                    {isBn ? '৳৮,৫০০ - ১২,৫০০' : '৳8,500 - 12,500'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">
                    {isBn ? 'ফেস রিকগনিশন গেট টার্মিনাল' : 'Face Recognition Gate Terminal'}
                  </dt>
                  <dd className="font-mono font-semibold text-white">
                    {isBn ? '৳১৮,০০০ - ২৫,০০০' : '৳18,000 - 25,000'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-400">
                    {isBn ? 'কাস্টম প্রিন্টেড RFID কার্ড' : 'Custom Printed RFID Cards'}
                  </dt>
                  <dd className="font-mono font-semibold text-white">
                    {isBn ? '৳৩৫ / কার্ড' : '৳35 / card'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Pricing FAQ */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B5E20]">
              {isBn ? 'প্রশ্নোত্তর' : 'Billing FAQ'}
            </p>
            <h2 className="text-2xl font-bold text-slate-950 tracking-tight">
              {isBn ? 'সাবস্ক্রিপশন সংক্রান্ত সাধারণ প্রশ্ন' : 'Frequently Asked Questions'}
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {faqs.map((item) => (
              <div key={item.qEn} className="py-5">
                <h3 className="font-bold text-slate-950 text-sm mb-1.5">
                  {isBn ? item.qBn : item.qEn}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {isBn ? item.aBn : item.aEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
