'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { sanitizeReturnUrl } from '@/lib/auth/redirect-validator';
import type { CurrentUser } from '@/lib/auth/types';

function TwoFactorVerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const twoFactorToken = searchParams.get('token') || '';
  const returnUrl = searchParams.get('returnUrl') || '';

  const { setUser } = useAuth();

  const [code, setCode] = useState('');
  const [isUsingRecoveryCode, setIsUsingRecoveryCode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedCode = code.trim().replace(/\s+/g, '');
    if (!trimmedCode) {
      setErrorMessage(
        isUsingRecoveryCode
          ? 'অনুগ্রহ করে ব্যাকআপ রিকভারি কোড প্রদান করুন'
          : 'অনুগ্রহ করে ৬-সংখ্যার ২এফএ কোডটি প্রদান করুন',
      );
      return;
    }

    if (!twoFactorToken) {
      setErrorMessage('২এফএ সেশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।');
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiClient.post<{ user: CurrentUser }>('/api/auth/2fa/verify', {
        twoFactorToken,
        code: trimmedCode,
      });

      if (response && response.user) {
        setUser(response.user);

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
        if (err.status === 400 || err.status === 401) {
          setErrorMessage('ভুল ২এফএ ভেরিফিকেশন কোড। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
        } else {
          setErrorMessage(err.userMessage);
        }
      } else {
        setErrorMessage('ভেরিফিকেশন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-md mx-auto">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center font-bold text-xl mx-auto mb-3">
          🔒
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          দ্বি-স্তর বিশিষ্ট নিরাপত্তা (2FA)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isUsingRecoveryCode
            ? 'আপনার ১০-অক্ষরের ব্যাকআপ রিকভারি কোডটি লিখুন'
            : 'আপনার Google Authenticator অ্যাপে প্রদর্শিত ৬-সংখ্যার কোডটি দিন'}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center space-x-2 rtl:space-x-reverse"
        >
          <svg
            className="w-4 h-4 text-rose-600 flex-shrink-0"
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {isUsingRecoveryCode ? (
          <Input
            label="ব্যাকআপ রিকভারি কোড"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="XXXXX-XXXXX"
            autoComplete="off"
            autoFocus
            required
          />
        ) : (
          <Input
            label="ভেরিফিকেশন কোড (TOTP)"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="000000"
            autoComplete="one-time-code"
            autoFocus
            required
            className="text-center font-mono tracking-widest text-lg"
          />
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full mt-2"
          isLoading={isLoading}
        >
          যাচাই করুন
        </Button>

        <div className="flex items-center justify-between text-xs pt-2">
          <button
            type="button"
            onClick={() => {
              setIsUsingRecoveryCode(!isUsingRecoveryCode);
              setCode('');
              setErrorMessage(null);
            }}
            className="text-brand-primary hover:underline font-medium"
          >
            {isUsingRecoveryCode ? '← প্রমাণীকরণ অ্যাপের কোড ব্যবহার করুন' : 'রিকভারি কোড ব্যবহার করুন'}
          </button>

          <Link href="/login" className="text-slate-500 hover:text-slate-800">
            লগইন পেজে যান
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function TwoFactorVerifyPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm text-gray-500">লোড হচ্ছে...</div>}
    >
      <TwoFactorVerifyContent />
    </React.Suspense>
  );
}
