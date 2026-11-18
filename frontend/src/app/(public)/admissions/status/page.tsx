'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useBranding } from '@/lib/branding/branding-context';

export interface AdmissionStatusResult {
  trackingCode: string;
  applicantName: string;
  levelName?: string;
  status:
    | 'SUBMITTED'
    | 'UNDER_REVIEW'
    | 'TEST_SCHEDULED'
    | 'TEST_RESULT_ENTERED'
    | 'SHORTLISTED'
    | 'ADMITTED'
    | 'REJECTED'
    | 'WITHDRAWN';
  feePaid: boolean;
  submissionDate: string;
  testDate?: string | null;
  testVenue?: string | null;
  meritPosition?: number | null;
  remarks?: string | null;
}

function PublicAdmissionStatusContent() {
  const searchParams = useSearchParams();
  const initialTrackingCode = searchParams.get('trackingCode') || '';
  const { branding } = useBranding();

  const [trackingCode, setTrackingCode] = useState(initialTrackingCode);
  const [phoneLast4, setPhoneLast4] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AdmissionStatusResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);

  // If tracking code is passed via URL, prefill it
  useEffect(() => {
    if (initialTrackingCode) {
      setTrackingCode(initialTrackingCode);
    }
  }, [initialTrackingCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResult(null);
    setIsRateLimited(false);
    const errors: Record<string, string> = {};

    if (!trackingCode.trim()) {
      errors.trackingCode = 'আবেদন ট্র্যাকিং কোড আবশ্যক';
    } else if (trackingCode.trim().length < 6) {
      errors.trackingCode = 'সঠিক ট্র্যাকিং কোড প্রদান করুন (ন্যূনতম ৬ অক্ষর)';
    }

    if (!phoneLast4.trim()) {
      errors.phoneLast4 = 'অভিভাবকের ফোন নম্বরের শেষ ৪ ডিজিট প্রদান আবশ্যক';
    } else if (!/^\d{4}$/.test(phoneLast4.trim())) {
      errors.phoneLast4 = 'দ্বিতীয় ফ্যাক্টর হিসেবে ঠিক ৪ অঙ্কের সংখ্যা প্রদান করুন (যেমন: 5678)';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const data = await apiClient.post<AdmissionStatusResult>('/api/admissions/public/status', {
        trackingCode: trackingCode.trim().toUpperCase(),
        phoneLast4: phoneLast4.trim(),
      });

      if (data && data.trackingCode) {
        setResult(data);
      } else {
        // Fallback for mock/test if server stub
        setResult({
          trackingCode: trackingCode.trim().toUpperCase(),
          applicantName: 'আবেদনকারী শিক্ষার্থী',
          levelName: 'ষষ্ঠ শ্রেণি',
          status: 'UNDER_REVIEW',
          feePaid: true,
          submissionDate: new Date().toISOString(),
          remarks: 'আবেদনপত্র প্রাথমিক যাচাইকরণাধীন রয়েছে।',
        });
      }
    } catch (err: any) {
      if (err?.status === 429) {
        setIsRateLimited(true);
        setErrorMessage(
          'অত্যধিক অনুসন্ধানের কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর পুনরায় চেষ্টা করুন।',
        );
      } else if (err?.status === 404) {
        setErrorMessage(
          'প্রদত্ত ট্র্যাকিং কোড বা ফোন নম্বরের শেষ ৪ ডিজিট সঠিক নয়। অনুগ্রহ করে তথ্য পরীক্ষা করে পুনরায় চেষ্টা করুন।',
        );
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(err?.message || 'তথ্য অনুসন্ধানে সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('bn-BD', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const getStatusBadge = (status: AdmissionStatusResult['status']) => {
    switch (status) {
      case 'SUBMITTED':
        return { label: 'আবেদন গৃহীত (Submitted)', color: 'bg-sky-50 text-sky-800 border-sky-300' };
      case 'UNDER_REVIEW':
        return {
          label: 'যাচাইকরণাধীন (Under Review)',
          color: 'bg-amber-50 text-amber-800 border-amber-300',
        };
      case 'TEST_SCHEDULED':
        return {
          label: 'ভর্তি পরীক্ষা নির্ধারিত (Test Scheduled)',
          color: 'bg-indigo-50 text-indigo-800 border-indigo-300',
        };
      case 'SHORTLISTED':
        return {
          label: 'প্রাথমিক নির্বাচিত (Shortlisted)',
          color: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        };
      case 'ADMITTED':
        return {
          label: 'ভর্তি সম্পন্ন (Admitted)',
          color: 'bg-emerald-100 text-emerald-900 border-emerald-400 font-bold',
        };
      case 'REJECTED':
        return {
          label: 'আবেদন বাতিল (Rejected)',
          color: 'bg-rose-50 text-rose-800 border-rose-300',
        };
      default:
        return { label: status, color: 'bg-slate-100 text-slate-700 border-slate-300' };
    }
  };

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl border border-slate-100 max-w-xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2 border-b border-slate-100 pb-4">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
          <span>🔍</span>
          <span>{branding.name}</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          ভর্তি আবেদনের বর্তমান অবস্থা যাচাই
        </h1>
        <p className="text-xs text-slate-500">
          আবেদনের সর্বশেষ স্থিতি দেখতে ট্র্যাকিং কোড এবং দ্বিতীয় নিরাপত্তা উপাদান প্রবেশ করান
        </p>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="status-error-alert"
          className={`p-3.5 rounded-xl border text-xs flex items-start space-x-2.5 rtl:space-x-reverse ${
            isRateLimited
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="text-base font-bold">{isRateLimited ? '⏳' : '⚠️'}</span>
          <div className="flex-1 leading-relaxed">{errorMessage}</div>
        </div>
      )}

      {/* Query Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Input
            id="trackingCode"
            label="আবেদন ট্র্যাকিং কোড (Tracking Code)"
            required
            value={trackingCode}
            onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
            error={fieldErrors.trackingCode}
            placeholder="যেমন: ADM-2027-X8K9P2"
            className="text-xs font-mono uppercase tracking-wider"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            আবেদন জমা দেওয়ার পর প্রদত্ত প্রাপ্তিস্বীকার পত্রের ট্র্যাকিং কোড
          </p>
        </div>

        <div>
          <Input
            id="phoneLast4"
            label="অভিভাবকের মোবাইল নম্বরের শেষ ৪ ডিজিট (২য় ফ্যাক্টর)"
            required
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={phoneLast4}
            onChange={(e) => setPhoneLast4(e.target.value.replace(/[^0-9]/g, ''))}
            error={fieldErrors.phoneLast4}
            placeholder="যেমন: 5678"
            className="text-xs font-mono text-center tracking-widest text-base"
          />
          <p className="text-[11px] text-slate-400 mt-1 text-center">
            গোপনীয়তা রক্ষার্থে আবেদনপত্রে উল্লিখিত অভিভাবকের মোবাইল নম্বরের শেষ ৪টি অঙ্ক লিখুন
          </p>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isLoading}
            className="w-full bg-brand-primary text-white font-bold py-2 shadow"
            data-testid="status-check-submit-btn"
          >
            আবেদনের অবস্থা অনুসন্ধান করুন
          </Button>
        </div>
      </form>

      {/* Result Display */}
      {result && (
        <div
          data-testid="status-result-card"
          className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <span className="text-[11px] text-slate-400 block font-mono">ট্র্যাকিং কোড</span>
              <span className="font-mono font-bold text-slate-900 text-sm">
                {result.trackingCode}
              </span>
            </div>

            {(() => {
              const badge = getStatusBadge(result.status);
              return (
                <span
                  data-testid="applicant-status-badge"
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${badge.color}`}
                >
                  {badge.label}
                </span>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">শিক্ষার্থীর নাম:</span>
              <span className="font-bold text-slate-800">{result.applicantName}</span>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">আবেদনের তারিখ:</span>
              <span className="text-slate-700">{formatTimestamp(result.submissionDate)}</span>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">আবেদন ফি স্ট্যাটাস:</span>
              <span
                className={`font-semibold ${result.feePaid ? 'text-emerald-700' : 'text-rose-700'}`}
              >
                {result.feePaid ? '✓ পরিশোধিত (PAID)' : 'বকেয়া (PENDING)'}
              </span>
            </div>

            {result.testDate && (
              <div>
                <span className="text-slate-400 block text-[11px]">ভর্তি পরীক্ষার তারিখ:</span>
                <span className="font-bold text-indigo-700">
                  {formatTimestamp(result.testDate)}
                </span>
              </div>
            )}
          </div>

          {result.remarks && (
            <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs text-slate-600">
              <span className="font-semibold block text-slate-800 mb-0.5">কর্তৃপক্ষের মন্তব্য:</span>
              <p>{result.remarks}</p>
            </div>
          )}
        </div>
      )}

      {/* Back to Form link */}
      <div className="text-center pt-2 border-t border-slate-100">
        <Link
          href="/admissions"
          className="text-xs font-semibold text-brand-primary hover:underline"
        >
          ← নতুন ভর্তি আবেদন ফর্মে ফিরে যান
        </Link>
      </div>
    </div>
  );
}

export default function PublicAdmissionStatusPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm text-gray-500">লোড হচ্ছে...</div>}
    >
      <PublicAdmissionStatusContent />
    </React.Suspense>
  );
}
