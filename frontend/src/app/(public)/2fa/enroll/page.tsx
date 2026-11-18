'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button, Checkbox } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { sanitizeReturnUrl } from '@/lib/auth/redirect-validator';
import { useToast } from '@/components/ui/toast';
import type { CurrentUser } from '@/lib/auth/types';

interface EnrollmentData {
  qrCodeDataUrl: string;
  secret: string;
  recoveryCodes: string[];
}

function TwoFactorEnrollContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setupToken = searchParams.get('setupToken') || '';
  const returnUrl = searchParams.get('returnUrl') || '';

  const { setUser } = useAuth();
  const toast = useToast();

  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);
  const [hasSavedCodes, setHasSavedCodes] = useState(false);
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 1. Fetch QR and Recovery Codes on component mount
  useEffect(() => {
    let isMounted = true;

    async function initEnrollment() {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const headers: Record<string, string> = {};
        if (setupToken) {
          headers['Authorization'] = `Bearer ${setupToken}`;
        }

        const data = await apiClient.post<EnrollmentData>('/api/auth/2fa/enroll', {}, { headers });
        if (isMounted && data) {
          setEnrollment(data);
        }
      } catch (err: unknown) {
        if (isMounted) {
          if (err instanceof ApiClientError) {
            setErrorMessage(err.userMessage);
          } else {
            setErrorMessage('২এফএ সেটআপ লোড করতে ব্যর্থ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
          }
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    initEnrollment();

    return () => {
      isMounted = false;
    };
  }, [setupToken]);

  // Copy recovery codes to clipboard
  const handleCopyCodes = () => {
    if (!enrollment?.recoveryCodes) return;
    const text = enrollment.recoveryCodes.join('\n');
    navigator.clipboard.writeText(text);
    toast.success('রিকভারি কোডগুলো ক্লিপবোর্ডে কপি করা হয়েছে।');
  };

  // Download recovery codes as a text file
  const handleDownloadCodes = () => {
    if (!enrollment?.recoveryCodes) return;
    const text = `স্মার্ট ক্যাম্পাস ২এফএ রিকভারি কোডসমূহ:\n\n${enrollment.recoveryCodes.join(
      '\n',
    )}\n\nসতর্কতা: প্রতিটি কোড শুধুমাত্র একবার ব্যবহার করা যাবে। নিরাপদে সংরক্ষণ করুন।\nতারিখ: ${new Date().toLocaleString(
      'bn-BD',
    )}`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-campus-2fa-recovery-codes-${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('রিকভারি কোড ফাইল ডাউনলোড হয়েছে।');
  };

  // Submit confirmation TOTP code
  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!hasSavedCodes) {
      setErrorMessage('নিশ্চিত করতে আপনাকে প্রথমে রিকভারি কোডগুলো সংরক্ষণ করতে হবে।');
      return;
    }

    const trimmed = code.trim().replace(/\s+/g, '');
    if (!trimmed || trimmed.length !== 6) {
      setErrorMessage('প্রমাণীকরণ অ্যাপ থেকে ৬-সংখ্যার কোডটি প্রবেশ করান।');
      return;
    }

    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = {};
      if (setupToken) {
        headers['Authorization'] = `Bearer ${setupToken}`;
      }

      const response = await apiClient.post<{ user: CurrentUser }>(
        '/api/auth/2fa/confirm',
        { code: trimmed },
        { headers },
      );

      if (response && response.user) {
        setUser(response.user);
        toast.success('২এফএ নিরাপত্তা সফলভাবে সক্রিয় হয়েছে!');

        const defaultTarget =
          response.user.role === 'SUPER_ADMIN'
            ? '/platform'
            : response.user.role === 'STUDENT' || response.user.role === 'GUARDIAN'
              ? '/portal'
              : '/dashboard';

        const destination = returnUrl ? sanitizeReturnUrl(returnUrl, defaultTarget) : defaultTarget;
        router.push(destination);
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ভুল কোড। প্রমাণীকরণ অ্যাপে প্রদর্শিত সঠিক ৬-সংখ্যার কোডটি দিন।');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl border border-slate-100 max-w-xl mx-auto space-y-6">
      <div className="text-center">
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-primary/10 text-brand-primary inline-block mb-2">
          বাধ্যতামূলক নিরাপত্তা পদক্ষেপ
        </span>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          ২এফএ নিরাপত্তা সক্রিয় করুন
        </h1>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          আপনার প্রশাসনিক দায়িত্ব ও গোপনীয় শিক্ষার্থী তথ্যের সুরক্ষায় দ্বি-স্তর বিশিষ্ট নিরাপত্তা (2FA) আবশ্যক।
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center space-x-2 rtl:space-x-reverse"
        >
          <svg
            className="w-5 h-5 text-rose-600 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-12 space-y-3">
          <div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">নিরাপদ কী ও কিউআর কোড প্রস্তুত হচ্ছে...</p>
        </div>
      ) : enrollment ? (
        <div className="space-y-6">
          {/* Step 1: QR Code display */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col items-center text-center">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              ১. Google Authenticator বা Microsoft Authenticator অ্যাপ দিয়ে স্ক্যান করুন
            </p>
            {/* Display QR image */}
            <div className="p-2 bg-white rounded-lg border border-slate-300 shadow-xs mb-3">
              <img
                src={enrollment.qrCodeDataUrl}
                alt="2FA Enrollment QR Code"
                className="w-44 h-44 object-contain"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              ক্যামেরা কাজ না করলে সিক্রেট কি ব্যবহার করুন:{' '}
              <code className="font-mono font-bold text-slate-800 bg-slate-200/80 px-1.5 py-0.5 rounded select-all">
                {enrollment.secret}
              </code>
            </p>
          </div>

          {/* Step 2: Recovery Codes */}
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
            <div className="flex items-center space-x-2 rtl:space-x-reverse text-amber-900 font-semibold text-xs">
              <span>⚠️</span>
              <span>গুরুত্বপূর্ণ সতর্কতা: ব্যাকআপ রিকভারি কোডসমূহ</span>
            </div>
            <p className="text-xs text-amber-800">
              আপনার ফোন হারিয়ে গেলে বা অ্যাপ কাজ না করলে এই কোডগুলো দিয়ে লগইন করতে হবে।{' '}
              <strong>এই কোডগুলো আর কখনোই পুনরায় দেখানো হবে না।</strong>
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 bg-white border border-amber-200 rounded-lg">
              {enrollment.recoveryCodes.map((rc, idx) => (
                <div
                  key={idx}
                  className="font-mono text-xs text-center p-1 bg-slate-50 rounded border border-slate-200 select-all font-semibold text-slate-800"
                >
                  {rc}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={handleCopyCodes}>
                কপি করুন
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleDownloadCodes}>
                ডাউনলোড করুন (TXT)
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                প্রিন্ট করুন
              </Button>
            </div>

            <div className="pt-2 border-t border-amber-200/60">
              <Checkbox
                label="আমি রিকভারি কোডগুলো নিরাপদ স্থানে কপি অথবা ডাউনলোড করেছি"
                checked={hasSavedCodes}
                onChange={(e) => setHasSavedCodes(e.target.checked)}
                required
              />
            </div>
          </div>

          {/* Step 3: Verification */}
          <form onSubmit={handleConfirm} className="space-y-4 pt-1" noValidate>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1">
                ২. প্রমাণীকরণ অ্যাপ থেকে কোড দিয়ে নিশ্চিত করুন
              </p>
              <Input
                label="৬-সংখ্যার কোড"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                autoComplete="one-time-code"
                required
                className="text-center font-mono tracking-widest text-lg"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isSubmitting}
              disabled={!hasSavedCodes || code.length !== 6}
            >
              নিরাপত্তা নিশ্চিত করে ড্যাশবোর্ডে প্রবেশ করুন
            </Button>
          </form>
        </div>
      ) : (
        <div className="text-center py-6">
          <Link href="/login" className="text-xs font-semibold text-brand-primary hover:underline">
            লগইন পেজে ফিরে যান
          </Link>
        </div>
      )}
    </div>
  );
}

export default function TwoFactorEnrollPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm text-gray-500">লোড হচ্ছে...</div>}
    >
      <TwoFactorEnrollContent />
    </React.Suspense>
  );
}
