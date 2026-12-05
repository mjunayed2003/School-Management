'use client';

import React from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { KgPickupGateScreen, VerificationResult } from '@/components/kg/kg-pickup-gate-screen';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function KgGatePickupPage() {
  const { locale, bi } = useDashboardI18n();

  const handleVerifyOtp = async (studentId: string, otp: string): Promise<VerificationResult> => {
    const timestamp = new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US');

    // Simulated backend call to POST /api/v1/kg/pickup/verify
    if (otp === '123456') {
      return {
        status: 'ALLOWED',
        message: bi(
          'OTP code verified successfully. Safe student handover may proceed.',
          'ওটিপি কোড সফলভাবে যাচাইকৃত। শিক্ষার্থীকে নিরাপদ হস্তান্তর করা যেতে পারে।',
        ),
        verifiedPerson: {
          id: 'auth-1',
          name: bi('Mohammad Rafiqul Islam', 'মোহাম্মদ রফিকুল ইসলাম'),
          relation: bi('Father', 'পিতা (Father)'),
          phone: '01711000001',
          nidLast4: '4589',
        },
        timestamp,
      };
    }

    if (otp === '999999') {
      return {
        status: 'BLOCKED',
        message: bi(
          'Alert: This OTP code is flagged for a prohibited/court-restricted person. Student handover is strictly forbidden!',
          'সতর্কতা: এই ওটিপি কোডটি একজন নিষিদ্ধ/আদালত আদিষ্ট ব্যক্তির জন্য চিহ্নিত। শিক্ষার্থী হস্তান্তর সম্পূর্ণ নিষিদ্ধ!',
        ),
        timestamp,
      };
    }

    return {
      status: 'NOT_ALLOWED',
      message: bi(
        'The provided OTP code is invalid or expired after 10 minutes. Please ask the guardian to generate a new code.',
        'প্রদত্ত ওটিপি কোড ভুল অথবা ১০ মিনিটের মেয়াদ উত্তীর্ণ হয়ে গেছে। অনুগ্রহ করে অভিভাবককে নতুন কোড জেনারেট করতে বলুন।',
      ),
      timestamp,
    };
  };

  const handleManualVerify = async (
    studentId: string,
    personId: string,
  ): Promise<VerificationResult> => {
    return {
      status: 'ALLOWED',
      message: bi(
        'In-person verification confirmed by matching National ID and authorized pickup list.',
        'সশরীরে জাতীয় পরিচয়পত্র ও অনুমোদিত তালিকা মিলিয়ে শনাক্তকরণ নিশ্চিত হয়েছে।',
      ),
      verifiedPerson: {
        id: personId,
        name: bi('Sultana Razia', 'সুলতানা রাজিয়া'),
        relation: bi('Mother', 'মাতা (Mother)'),
        phone: '01711000002',
        nidLast4: '9921',
      },
      timestamp: new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US'),
    };
  };

  return (
    <div className="space-y-4">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG Pickup Gate API" />
      {/* Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/dashboard/kg" className="hover:text-slate-700">
          {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">
          {bi('Gate Pickup Verification Station', 'গেইট পিকআপ ভেরিফিকেশন স্টেশন')}
        </span>
      </div>

      {/* Embedded Gate Screen */}
      <KgPickupGateScreen onVerifyOtp={handleVerifyOtp} onManualVerify={handleManualVerify} />
    </div>
  );
}
