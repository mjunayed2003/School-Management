'use client';

import React, { useState } from 'react';
import type { PublicSubscriptionPlan } from '../types';
import { useMarketingLanguage } from '../context/language-context';

interface PricingEstimatorProps {
  plans: PublicSubscriptionPlan[];
  selectedTier?: string;
  isAnnual?: boolean;
}

export function PricingEstimator({
  plans,
  selectedTier: initialTier = 'STANDARD',
  isAnnual: initialAnnual = false,
}: PricingEstimatorProps) {
  const { locale } = useMarketingLanguage();
  const [studentCount, setStudentCount] = useState<number>(500);
  const [tier, setTier] = useState<string>(initialTier);
  const [isAnnual, setIsAnnual] = useState<boolean>(initialAnnual);

  const selectedPlan = plans.find((p) => p.code.toUpperCase() === tier.toUpperCase()) || plans[0];

  // Calculation matching backend rules (integer poisha / BDT minor units)
  // Monthly cost = max(minimumMonthlyFeePoisha, studentCount * perStudentMonthlyPoisha)
  const perStudentMonthlyPoisha = selectedPlan?.perStudentMonthlyPoisha ?? 1500;
  const minimumMonthlyFeePoisha = selectedPlan?.minimumMonthlyFeePoisha ?? 200000;
  const annualDiscountBasisPoints = selectedPlan?.annualDiscountBasisPoints ?? 1500; // 15%

  const rawMonthlyPoisha = Math.max(
    minimumMonthlyFeePoisha,
    studentCount * perStudentMonthlyPoisha,
  );

  const discountMultiplier = isAnnual ? (10000 - annualDiscountBasisPoints) / 10000 : 1;
  const effectiveMonthlyPoisha = Math.round(rawMonthlyPoisha * discountMultiplier);
  const effectiveMonthlyTaka = Math.round(effectiveMonthlyPoisha / 100);

  const formatTaka = (amount: number) => {
    return amount.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs max-w-2xl mx-auto">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            {locale === 'bn' ? '📊 মাসিক খরচ অনুমানকারী (Estimator)' : '📊 Monthly Cost Estimator'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {locale === 'bn'
              ? 'আপনার প্রতিষ্ঠানের আনুমানিক শিক্ষার্থী সংখ্যা দিয়ে হিসাব দেখুন'
              : 'Estimate monthly fee based on approximate student headcount'}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
          {locale === 'bn' ? 'আনুমানিক হিসাব' : 'Estimate'}
        </span>
      </div>

      <div className="space-y-6">
        {/* Tier Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            {locale === 'bn' ? 'প্যাকেজ নির্বাচন করুন' : 'Select Plan Tier'}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {plans.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setTier(p.code)}
                className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all ${
                  tier.toUpperCase() === p.code.toUpperCase()
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {locale === 'bn' ? p.nameBn : p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Student Count Slider & Input */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="student-count-input" className="text-xs font-bold text-slate-700">
              {locale === 'bn' ? 'শিক্ষার্থী সংখ্যা' : 'Approximate Student Count'}
            </label>
            <div className="flex items-center space-x-1">
              <input
                id="student-count-input"
                type="number"
                min={50}
                max={10000}
                step={50}
                value={studentCount}
                onChange={(e) => setStudentCount(Math.max(1, Number(e.target.value) || 0))}
                className="w-24 px-2.5 py-1 text-right text-sm font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <span className="text-xs text-slate-500">{locale === 'bn' ? 'জন' : 'students'}</span>
            </div>
          </div>
          <input
            type="range"
            min={50}
            max={5000}
            step={50}
            value={studentCount}
            onChange={(e) => setStudentCount(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 mt-1">
            <span>৫০</span>
            <span>১,০০০</span>
            <span>২,৫০০</span>
            <span>৫,০০০+</span>
          </div>
        </div>

        {/* Billing cycle toggle */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-xs font-semibold text-slate-700">
            {locale === 'bn'
              ? 'বাৎসরিক পেমেন্ট (১৫% অতিরিক্ত ছাড়)'
              : 'Annual Billing (15% Extra Discount)'}
          </span>
          <button
            type="button"
            onClick={() => setIsAnnual(!isAnnual)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              isAnnual ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isAnnual ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Calculated result display */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            <div className="text-xs text-emerald-800 font-medium">
              {locale === 'bn' ? 'আনুমানিক প্রদেয় ফি' : 'Estimated Monthly Fee'}
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-900 tracking-tight">
              ৳ {formatTaka(effectiveMonthlyTaka)}{' '}
              <span className="text-xs font-normal text-emerald-700">
                / {locale === 'bn' ? 'মাস' : 'month'}
              </span>
            </div>
            {isAnnual && (
              <div className="text-[11px] text-emerald-700 mt-0.5">
                {locale === 'bn'
                  ? 'বাৎসরিক ১৫% ছাড় সমন্বিত'
                  : 'Includes 15% upfront annual discount'}
              </div>
            )}
          </div>

          <div className="text-right text-[11px] text-slate-500 max-w-xs">
            <p>
              {locale === 'bn'
                ? `প্রতি শিক্ষার্থী: ৳${formatTaka(perStudentMonthlyPoisha / 100)}/মাস`
                : `Per student: ৳${formatTaka(perStudentMonthlyPoisha / 100)}/mo`}
            </p>
            <p>
              {locale === 'bn'
                ? `সর্বনিম্ন মাসিক ফি: ৳${formatTaka(minimumMonthlyFeePoisha / 100)}`
                : `Minimum monthly commitment: ৳${formatTaka(minimumMonthlyFeePoisha / 100)}`}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed text-center">
          {locale === 'bn'
            ? '* এটি একটি আনুমানিক হিসাব (Estimate)। প্রকৃত ইনভয়েস প্রতি মাসে প্রতিষ্ঠানে মোট সক্রিয় শিক্ষার্থীর সংখ্যা এবং অতিরিক্ত এসএমএস ব্যবহারের ওপর ভিত্তি করে স্বয়ংক্রিয়ভাবে প্রস্তুত হয়।'
            : '* This is an estimate only. Actual monthly invoices calculate strictly from active enrolled student headcounts plus any SMS consumption.'}
        </p>
      </div>
    </div>
  );
}
