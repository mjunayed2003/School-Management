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
  const isBn = locale === 'bn';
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
    return amount.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  };

  return (
    <div className="border border-slate-200 bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Controls */}
      <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-200">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1B5E20]">
            {isBn ? 'খরচ অনুমানকারী' : 'Cost Calculator'}
          </p>
          <h3 className="text-xl font-bold text-slate-950 mt-1">
            {isBn ? 'মাসিক সাবস্ক্রিপশন খরচ হিসাব করুন' : 'Estimate Your Monthly Subscription'}
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            {isBn
              ? 'প্রতিষ্ঠানের সক্রিয় শিক্ষার্থী সংখ্যা ও প্যাকেজ নির্বাচন করে আনুমানিক মাসিক খরচ দেখুন।'
              : 'Select a plan tier and approximate enrollment headcount to preview monthly billing.'}
          </p>
        </div>

        {/* Tier Selector */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            {isBn ? 'প্যাকেজ নির্বাচন করুন' : 'Plan Tier'}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {plans.map((p) => {
              const active = tier.toUpperCase() === p.code.toUpperCase();
              return (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setTier(p.code)}
                  className={`py-2 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B5E20] bg-[#1B5E20] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isBn ? p.nameBn : p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Student Count Slider & Input */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="student-count-input" className="text-xs font-semibold text-slate-700">
              {isBn ? 'আনুমানিক শিক্ষার্থী সংখ্যা' : 'Approximate Active Students'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="student-count-input"
                type="number"
                min={50}
                max={10000}
                step={50}
                value={studentCount}
                onChange={(e) => setStudentCount(Math.max(1, Number(e.target.value) || 0))}
                className="w-24 px-2.5 py-1 text-right text-sm font-mono font-bold border border-slate-300 rounded focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20] focus:outline-none"
              />
              <span className="text-xs text-slate-500">{isBn ? 'জন' : 'students'}</span>
            </div>
          </div>
          <input
            type="range"
            min={50}
            max={5000}
            step={50}
            value={studentCount}
            onChange={(e) => setStudentCount(Number(e.target.value))}
            className="w-full accent-[#1B5E20] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
            <span>{isBn ? '৫০' : '50'}</span>
            <span>{isBn ? '১,০০০' : '1,000'}</span>
            <span>{isBn ? '২,৫০০' : '2,500'}</span>
            <span>{isBn ? '৫,০০০+' : '5,000+'}</span>
          </div>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="flex items-center justify-between p-3.5 rounded bg-[#F9FAFB] border border-slate-200">
          <span className="text-xs font-medium text-slate-800">
            {isBn ? 'বার্ষিক বিলিং (১৫% ছাড় প্রযোজ্য)' : 'Annual Billing (15% Upfront Discount)'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={isAnnual}
            onClick={() => setIsAnnual(!isAnnual)}
            className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
              isAnnual ? 'bg-[#1B5E20]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                isAnnual ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Right: Summary Output */}
      <div className="lg:col-span-5 p-6 sm:p-8 bg-[#F9FAFB] flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {isBn ? 'আনুমানিক প্রদেয় মাসিক ফি' : 'Estimated Monthly Commitment'}
          </p>
          <div>
            <div className="text-3xl sm:text-4xl font-bold font-mono text-slate-950 tracking-tight">
              ৳{formatTaka(effectiveMonthlyTaka)}
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                / {isBn ? 'মাস' : 'month'}
              </span>
            </div>
            {isAnnual ? (
              <p className="text-xs text-[#1B5E20] font-medium mt-1">
                {isBn ? 'বার্ষিক ১৫% ছাড় সমন্বিত' : 'Includes 15% annual billing discount'}
              </p>
            ) : null}
          </div>

          <dl className="divide-y divide-slate-200 border-t border-slate-200 pt-2 text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isBn ? 'প্রতি শিক্ষার্থী হার' : 'Per student rate'}</dt>
              <dd className="font-mono font-semibold text-slate-900">
                ৳{formatTaka(perStudentMonthlyPoisha / 100)} / {isBn ? 'মাস' : 'mo'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">
                {isBn ? 'সর্বনিম্ন মাসিক ফি' : 'Minimum monthly fee'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900">
                ৳{formatTaka(minimumMonthlyFeePoisha / 100)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isBn ? 'হিসাবকৃত শিক্ষার্থী' : 'Students modeled'}</dt>
              <dd className="font-mono font-semibold text-slate-900">{formatTaka(studentCount)}</dd>
            </div>
          </dl>
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          {isBn
            ? '* এটি একটি আনুমানিক হিসাব। প্রকৃত মাসিক ইনভয়েস প্রতি মাসে সক্রিয় শিক্ষার্থী সংখ্যা এবং ব্যবহৃত SMS-এর ওপর ভিত্তি করে স্বয়ংক্রিয়ভাবে প্রস্তুত হয়।'
            : '* Estimate only. Actual invoices calculate from active enrolled student headcounts plus pay-as-you-go SMS usage.'}
        </p>
      </div>
    </div>
  );
}
