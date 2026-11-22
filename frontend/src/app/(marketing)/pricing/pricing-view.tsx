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
  const [isAnnual, setIsAnnual] = useState(false);

  const formatTaka = (amount: number) => {
    return amount.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US');
  };

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* 1. Page Header */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-4">
          <span>{locale === 'bn' ? '💎 সম্পূর্ণ স্বচ্ছ মূল্য' : '💎 Transparent Pricing'}</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
          {locale === 'bn'
            ? 'প্রতিষ্ঠান অনুযায়ী সাশ্রয়ী সাবস্ক্রিপশন প্ল্যান'
            : 'Affordable Subscription Plans'}
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          {locale === 'bn'
            ? 'কোনো গোপন চার্জ নেই। শিক্ষার্থী সংখ্যা অনুযায়ী মাসিক বা বার্ষিক সাবস্ক্রিপশন নির্বাচন করুন। ১৪ দিনের সম্পূর্ণ ফ্রি ট্রায়াল উপভোগ করুন।'
            : 'No hidden fees. Pay per student monthly or annually with generous discounts. Enjoy a 14-day free trial.'}
        </p>

        {/* Monthly / Annual Toggle */}
        <div className="mt-8 inline-flex items-center p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setIsAnnual(false)}
            className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all ${
              !isAnnual
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {locale === 'bn' ? 'মাসিক বিলিং' : 'Monthly Billing'}
          </button>
          <button
            type="button"
            onClick={() => setIsAnnual(true)}
            className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center space-x-1.5 ${
              isAnnual
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{locale === 'bn' ? 'বার্ষিক বিলিং' : 'Annual Billing'}</span>
            <span
              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                isAnnual ? 'bg-emerald-800 text-emerald-100' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {locale === 'bn' ? '১৫% ছাড়' : '15% OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 items-stretch">
        {plans.map((plan) => {
          const isStandard = plan.code.toUpperCase() === 'STANDARD';
          const perStudentTaka = Math.round(plan.perStudentMonthlyPoisha / 100);
          const minMonthlyTaka = Math.round(plan.minimumMonthlyFeePoisha / 100);
          const setupFeeTaka = Math.round(plan.oneTimeSetupFeePoisha / 100);

          // Discount if annual
          const discountMultiplier = isAnnual
            ? (10000 - plan.annualDiscountBasisPoints) / 10000
            : 1;
          const effectivePerStudent = Math.round(perStudentTaka * discountMultiplier);
          const effectiveMinMonthly = Math.round(minMonthlyTaka * discountMultiplier);

          return (
            <div
              key={plan.code}
              className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all ${
                isStandard
                  ? 'bg-white border-2 border-emerald-500 shadow-xl relative'
                  : 'bg-white border border-slate-200 shadow-xs hover:shadow-md'
              }`}
            >
              {isStandard && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-[11px] font-extrabold px-4 py-1 rounded-full uppercase tracking-wider shadow-sm">
                  {locale === 'bn' ? 'সবচেয়ে জনপ্রিয়' : 'Most Popular'}
                </div>
              )}

              <div>
                {/* Plan Header */}
                <div className="border-b border-slate-100 pb-5 mb-5">
                  <h3 className="text-xl font-bold text-slate-900 mb-1">
                    {locale === 'bn' ? plan.nameBn : plan.name}
                  </h3>
                  <p className="text-xs text-slate-500 min-h-[32px] leading-relaxed">
                    {plan.description ||
                      (locale === 'bn'
                        ? 'প্রতিষ্ঠানের জন্য আদর্শ প্যাকেজ'
                        : 'Ideal tier for your campus')}
                  </p>
                </div>

                {/* Price Display */}
                <div className="mb-6">
                  <div className="flex items-baseline space-x-1">
                    <span className="text-4xl font-extrabold text-slate-900">
                      ৳{formatTaka(effectivePerStudent)}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      {locale === 'bn' ? '/শিক্ষার্থী/মাস' : '/student/mo'}
                    </span>
                  </div>
                  {isAnnual && (
                    <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                      {locale === 'bn'
                        ? `মূল মূল্য ৳${formatTaka(perStudentTaka)} (১৫% বাৎসরিক ছাড় সহ)`
                        : `Orig. ৳${formatTaka(perStudentTaka)} (15% annual discount)`}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    {locale === 'bn' ? 'সর্বনিম্ন মাসিক ফি:' : 'Minimum monthly fee:'}{' '}
                    <strong className="text-slate-800">৳{formatTaka(effectiveMinMonthly)}</strong>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {locale === 'bn' ? 'এককালীন সেটআপ ও ডাটা মাইগ্রেশন ফি:' : 'One-time setup fee:'}{' '}
                    <span className="text-slate-600">৳{formatTaka(setupFeeTaka)}</span>
                  </p>
                </div>

                {/* Included Features */}
                <div className="space-y-2.5 mb-8">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {locale === 'bn' ? 'অন্তর্ভুক্ত মডিউলসমূহ:' : 'Included Modules:'}
                  </p>
                  {plan.includedModules.map((mod) => (
                    <div key={mod} className="flex items-start text-xs text-slate-600 space-x-2">
                      <span className="text-emerald-500 font-bold shrink-0">✓</span>
                      <span>{mod}</span>
                    </div>
                  ))}
                  <div className="flex items-start text-xs text-slate-600 space-x-2">
                    <span className="text-emerald-500 font-bold shrink-0">✓</span>
                    <span>
                      {plan.trialPeriodDays}{' '}
                      {locale === 'bn' ? 'দিনের ফ্রি ট্রায়াল' : 'days free trial'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <Link
                href={`/apply?plan=${plan.code}`}
                className={`w-full py-3.5 rounded-xl font-bold text-sm text-center block transition-all shadow-xs ${
                  isStandard
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {locale === 'bn' ? 'এই প্ল্যানে আবেদন করুন' : 'Apply for this Plan'} &rarr;
              </Link>
            </div>
          );
        })}
      </div>

      {/* 3. Estimator Section */}
      <div className="mb-16">
        <PricingEstimator plans={plans} isAnnual={isAnnual} />
      </div>

      {/* 4. SMS & Hardware Addons Section */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 sm:p-12 mb-16 shadow-xl">
        <div className="max-w-3xl mb-8">
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">
            {locale === 'bn' ? 'অতিরিক্ত সেবা ও হার্ডওয়্যার' : 'Optional Add-ons & Hardware'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-3">
            {locale === 'bn'
              ? 'এসএমএস প্যাকেজ এবং বায়োমেট্রিক হার্ডওয়্যার'
              : 'SMS Packages & Biometric Hardware'}
          </h2>
          <p className="text-slate-400 text-sm mt-2 leading-relaxed">
            {locale === 'bn'
              ? 'স্কুলের প্রয়োজন অনুযায়ী যেকোনো সময় রিচার্জ করুন। কোনো লুকানো চার্জ বা মেয়াদ শেষ হওয়ার ঝামেলা নেই।'
              : 'Recharge anytime according to school requirements. No hidden charges or arbitrary expirations.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* SMS Addon Card */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center text-xl mb-4">
              💬
            </div>
            <h3 className="text-lg font-bold mb-2">
              {locale === 'bn' ? 'ব্র্যান্ডেড / নন-মাস্কিং SMS' : 'Branded / Non-Masking SMS'}
            </h3>
            <p className="text-slate-400 text-xs leading-relaxed mb-4">
              {locale === 'bn'
                ? 'উপস্থিতি এলার্ট, ফি নোটিশ ও জরুরি ঘোষণার জন্য তাৎক্ষণিক ডায়নামিক বাংলা/ইংরেজি মেসেজ।'
                : 'Instant dynamic SMS alerts for attendance, fee receipts, and institutional notices.'}
            </p>
            <ul className="text-xs text-slate-300 space-y-2 mb-4 border-t border-slate-700/60 pt-4">
              <li className="flex justify-between">
                <span>{locale === 'bn' ? 'নন-মাস্কিং SMS:' : 'Non-masking SMS:'}</span>
                <strong className="text-white">৳০.৩৫ / SMS</strong>
              </li>
              <li className="flex justify-between">
                <span>
                  {locale === 'bn'
                    ? 'অফিসিয়াল মাস্কিং (স্কুলের নাম সহ):'
                    : 'Official Masking (Sender ID):'}
                </span>
                <strong className="text-white">৳০.৫৫ / SMS</strong>
              </li>
              <li className="flex justify-between">
                <span>{locale === 'bn' ? 'মেয়াদ:' : 'Validity:'}</span>
                <span className="text-emerald-400 font-semibold">
                  {locale === 'bn' ? 'আজীবন (আনলিমিটেড)' : 'Lifetime (No Expiry)'}
                </span>
              </li>
            </ul>
          </div>

          {/* Hardware Card */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-6">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-xl mb-4">
              🔒
            </div>
            <h3 className="text-lg font-bold mb-2">
              {locale === 'bn' ? 'বায়োমেট্রিক ও RFID ডিভাইস' : 'Biometric & RFID Hardware'}
            </h3>
            <p className="text-slate-400 text-xs leading-relaxed mb-4">
              {locale === 'bn'
                ? 'আঙুলের ছাপ ও ফেস রিকগনিশন মেশিন। গেট দিয়ে প্রবেশ করলেই অটোমেটিক রিয়েল-টাইম ক্লাউড সিঙ্ক ও অভিভাবকের ফোনে মেসেজ।'
                : 'Fingerprint & face recognition machines with automatic real-time cloud sync and parent SMS trigger.'}
            </p>
            <ul className="text-xs text-slate-300 space-y-2 mb-4 border-t border-slate-700/60 pt-4">
              <li className="flex justify-between">
                <span>
                  {locale === 'bn'
                    ? 'বায়োমেট্রিক ফিঙ্গারপ্রিন্ট ও কার্ড মেশিন:'
                    : 'Fingerprint + Card Device:'}
                </span>
                <strong className="text-white">৳৮,৫০০ - ১২,৫০০</strong>
              </li>
              <li className="flex justify-between">
                <span>
                  {locale === 'bn'
                    ? 'স্মার্ট ফেস রিকগনিশন গেট টার্মিনাল:'
                    : 'Face Recognition Terminal:'}
                </span>
                <strong className="text-white">৳১৮,০০০ - ২৫,০০০</strong>
              </li>
              <li className="flex justify-between">
                <span>
                  {locale === 'bn' ? 'কাস্টম প্রিন্টেড RFID স্মার্টকার্ড:' : 'Custom RFID Student Cards:'}
                </span>
                <strong className="text-white">৳৩৫ / কার্ড</strong>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* 5. Pricing FAQ */}
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-center text-slate-900 mb-8">
          {locale === 'bn' ? 'সাবস্ক্রিপশন সংক্রান্ত সাধারণ প্রশ্নোত্তর' : 'Frequently Asked Questions'}
        </h2>
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold text-slate-900 text-sm mb-1">
              {locale === 'bn'
                ? 'কোনো লুকানো বা অতিরিক্ত মাসিক চার্জ আছে কি?'
                : 'Are there any hidden monthly charges?'}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {locale === 'bn'
                ? 'না, কোনো গোপন চার্জ নেই। শুধুমাত্র প্রতি শিক্ষার্থীর জন্য নির্ধারিত মাসিক সাবস্ক্রিপশন এবং আপনি অতিরিক্ত যে পরিমাণ SMS ব্যবহার করবেন তার খরচ দিতে হবে।'
                : 'No hidden charges. You only pay the per-student subscription fee and pay-as-you-go SMS costs.'}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold text-slate-900 text-sm mb-1">
              {locale === 'bn'
                ? 'ট্রায়াল পিরিয়ডে কি সব ফিচার পরীক্ষা করা যায়?'
                : 'Can we test all features during the trial period?'}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {locale === 'bn'
                ? 'হ্যাঁ, ১৪ দিনের ফ্রি ট্রায়ালে আপনার পছন্দের প্ল্যানের সব ফিচার সম্পূর্ণ ফ্রিতে ব্যবহার করে দেখতে পারবেন। কোনো পেমেন্ট মেথড বা কার্ডের প্রয়োজন নেই।'
                : 'Yes! During the 14-day trial, you have full access to all features included in your chosen tier without entering credit card information.'}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold text-slate-900 text-sm mb-1">
              {locale === 'bn'
                ? 'বিকাশ, নগদ বা ব্যাংক ট্রান্সফারে ফি পরিশোধ করা যাবে কি?'
                : 'Can we pay via bKash, Nagad, or Bank Transfer?'}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {locale === 'bn'
                ? 'হ্যাঁ, বিকাশ, নগদ, রকেট এবং যেকোনো বাংলাদেশি ব্যাংক অ্যাকাউন্ট থেকে সরাসরি বা ইনভয়েসের মাধ্যমে ফি পরিশোধ করা যায়।'
                : 'Yes, bKash, Nagad, Rocket, debit/credit cards, and direct bank transfers are fully supported with instant digital invoice receipts.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
