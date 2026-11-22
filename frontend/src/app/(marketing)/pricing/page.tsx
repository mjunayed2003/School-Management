import React from 'react';
import type { Metadata } from 'next';
import type { PublicSubscriptionPlan } from '../types';
import { PricingView } from './pricing-view';

export const metadata: Metadata = {
  title: 'মূল্যতালিকা ও প্যাকেজ | স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম',
  description:
    'কেজি, স্কুল, মাদ্রাসা, কলেজ ও পলিটেকনিকের জন্য সাশ্রয়ী সাবস্ক্রিপশন মূল্যতালিকা। কোনো গোপন চার্জ নেই। ১৪ দিনের ফ্রি ট্রায়াল।',
};

const FALLBACK_PLANS: PublicSubscriptionPlan[] = [
  {
    tier: 'BASIC',
    code: 'BASIC',
    name: 'Basic',
    nameBn: 'বেসিক',
    description: 'ছোট আকারের স্কুল ও কিন্ডারগার্টেনের জন্য প্রারম্ভিক ডিজিটাল প্যাকেজ।',
    perStudentMonthlyPoisha: 1000,
    minimumMonthlyFeePoisha: 200000,
    annualDiscountBasisPoints: 1500,
    oneTimeSetupFeePoisha: 500000,
    trialPeriodDays: 14,
    includedModules: [
      'ভর্তি ও শিক্ষার্থী ডাটাবেজ',
      'দৈনিক ডিজিটাল উপস্থিতি',
      'ফি কালেকশন ও রসিদ',
      'নোটিশ বোর্ড',
    ],
    notes: {
      sms: 'নন-মাস্কিং ও মাস্কিং SMS সুবিধা প্রযোজ্য',
      hardware: 'প্রয়োজন অনুযায়ী অতিরিক্ত ডিভাইস সংযোগ করা যায়',
    },
  },
  {
    tier: 'STANDARD',
    code: 'STANDARD',
    name: 'Standard',
    nameBn: 'স্ট্যান্ডার্ড',
    description: 'মাঝারি ও বড় প্রতিষ্ঠানের সম্পূর্ণ একাডেমিক ও প্রশাসনিক স্বয়ংক্রিয়করণ।',
    perStudentMonthlyPoisha: 1800,
    minimumMonthlyFeePoisha: 350000,
    annualDiscountBasisPoints: 1500,
    oneTimeSetupFeePoisha: 800000,
    trialPeriodDays: 14,
    includedModules: [
      'বেসিকের সব ফিচার',
      'পরীক্ষা ও ফলাফল প্রসেসিং (গ্রেডিং ও মার্কশিট)',
      'অভিভাবক ও শিক্ষার্থী পোর্টাল',
      'অটোমেটিক SMS এলার্ট সিস্টেম',
      'শিক্ষক ও কর্মচারী পে-রোল',
    ],
    notes: {
      sms: 'নন-মাস্কিং ও মাস্কিং SMS সুবিধা প্রযোজ্য',
      hardware: 'বায়োমেট্রিক ও RFID ডিভাইস ইন্টিগ্রেশন',
    },
  },
  {
    tier: 'PREMIUM',
    code: 'PREMIUM',
    name: 'Premium',
    nameBn: 'প্রিমিয়াম',
    description: 'উচ্চমাধ্যমিক, কলেজ ও পলিটেকনিকের জন্য পূর্ণাঙ্গ এন্টারপ্রাইজ এডুকেশন ওএস।',
    perStudentMonthlyPoisha: 2500,
    minimumMonthlyFeePoisha: 500000,
    annualDiscountBasisPoints: 2000,
    oneTimeSetupFeePoisha: 1200000,
    trialPeriodDays: 14,
    includedModules: [
      'স্ট্যান্ডার্ডের সব ফিচার',
      'অনলাইন ভর্তি ও ফি পেমেন্ট গেটওয়ে (bKash/Nagad)',
      'লাইব্রেরি ও হোস্টেল ব্যবস্থাপনা',
      'কাস্টম ডোমেন ইন্টিগ্রেশন',
      'ডেডিকেটেড ২৪/৭ প্রায়োরিটি সাপোর্ট ও অ্যাকাউন্ট ম্যানেজার',
    ],
    notes: {
      sms: 'নন-মাস্কিং ও মাস্কিং SMS সুবিধা প্রযোজ্য',
      hardware: 'মাল্টিপল গেট টার্মিনাল সাপোর্ট',
    },
  },
];

async function fetchPlans(): Promise<PublicSubscriptionPlan[]> {
  const apiUrl =
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:4000/api/v1';

  try {
    const res = await fetch(`${apiUrl}/public/v1/plans`, {
      next: { revalidate: 3600 },
      headers: {
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      return FALLBACK_PLANS;
    }

    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data;
    }
    return FALLBACK_PLANS;
  } catch {
    // Graceful fallback when backend API is unavailable during build/run
    return FALLBACK_PLANS;
  }
}

export default async function PricingPage() {
  const plans = await fetchPlans();

  return <PricingView plans={plans} />;
}
