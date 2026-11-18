'use client';

import React from 'react';
import Link from 'next/link';
import { KgPickupGateScreen, VerificationResult } from '@/components/kg/kg-pickup-gate-screen';

export default function KgGatePickupPage() {
  const handleVerifyOtp = async (studentId: string, otp: string): Promise<VerificationResult> => {
    // Simulated backend call to POST /api/v1/kg/pickup/verify
    if (otp === '123456') {
      return {
        status: 'ALLOWED',
        message: 'ওটিপি কোড সফলভাবে যাচাইকৃত। শিক্ষার্থীকে নিরাপদ হস্তান্তর করা যেতে পারে।',
        verifiedPerson: {
          id: 'auth-1',
          name: 'মোহাম্মদ রফিকুল ইসলাম',
          relation: 'পিতা (Father)',
          phone: '01711000001',
          nidLast4: '4589',
        },
        timestamp: new Date().toLocaleTimeString('bn-BD'),
      };
    }

    if (otp === '999999') {
      return {
        status: 'BLOCKED',
        message:
          'সতর্কতা: এই ওটিপি কোডটি একজন নিষিদ্ধ/আদালত আদিষ্ট ব্যক্তির জন্য চিহ্নিত। শিক্ষার্থী হস্তান্তর সম্পূর্ণ নিষিদ্ধ!',
        timestamp: new Date().toLocaleTimeString('bn-BD'),
      };
    }

    return {
      status: 'NOT_ALLOWED',
      message:
        'প্রদত্ত ওটিপি কোড ভুল অথবা ১০ মিনিটের মেয়াদ উত্তীর্ণ হয়ে গেছে। অনুগ্রহ করে অভিভাবককে নতুন কোড জেনারেট করতে বলুন।',
      timestamp: new Date().toLocaleTimeString('bn-BD'),
    };
  };

  const handleManualVerify = async (
    studentId: string,
    personId: string,
  ): Promise<VerificationResult> => {
    return {
      status: 'ALLOWED',
      message: 'সশরীরে জাতীয় পরিচয়পত্র ও অনুমোদিত তালিকা মিলিয়ে শনাক্তকরণ নিশ্চিত হয়েছে।',
      verifiedPerson: {
        id: personId,
        name: 'সুলতানা রাজিয়া',
        relation: 'মাতা (Mother)',
        phone: '01711000002',
        nidLast4: '9921',
      },
      timestamp: new Date().toLocaleTimeString('bn-BD'),
    };
  };

  return (
    <div className="space-y-4">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/dashboard/kg" className="hover:text-slate-700">
          কেজি ড্যাশবোর্ড
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">গেইট পিকআপ ভেরিফিকেশন স্টেশন</span>
      </div>

      {/* Embedded Gate Screen */}
      <KgPickupGateScreen onVerifyOtp={handleVerifyOtp} onManualVerify={handleManualVerify} />
    </div>
  );
}
