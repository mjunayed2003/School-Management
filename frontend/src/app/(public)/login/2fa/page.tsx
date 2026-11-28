'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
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
          ? 'Please enter your backup recovery code.'
          : 'Please enter your 6-digit 2FA security code.',
      );
      return;
    }

    if (!twoFactorToken) {
      setErrorMessage('2FA session expired. Please log in again.');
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
          setErrorMessage('Invalid 2FA verification code. Please try again.');
        } else {
          setErrorMessage(err.userMessage);
        }
      } else {
        setErrorMessage('Verification failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-8 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-100/80 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
        {/* Academic Graduation Cap & Diploma Illustration */}
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={120} className="mb-2" />

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Two-Factor Authentication
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            {isUsingRecoveryCode
              ? 'Enter your 10-character backup recovery code'
              : 'Enter the 6-digit code shown in your Google Authenticator'}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-6 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-start space-x-2.5 rtl:space-x-reverse shadow-xs"
          >
            <span className="text-rose-500 font-bold text-sm leading-none mt-0.5">⚠️</span>
            <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {isUsingRecoveryCode ? (
            <Input
              label="Backup Recovery Code"
              aria-label="Backup Recovery Code (ব্যাকআপ রিকভারি কোড)"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXXX-XXXXX"
              autoComplete="off"
              autoFocus
              required
              className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-2xl py-3 px-4 text-center font-mono"
            />
          ) : (
            <Input
              label="Verification Code (TOTP)"
              aria-label="Verification Code (TOTP) (ভেরিফিকেশন কোড (TOTP))"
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
              className="bg-slate-50/80 border-slate-200 text-slate-900 font-mono tracking-widest text-center text-xl focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-2xl py-3 px-4"
            />
          )}

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-bold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-sm hover:shadow transition-all text-base focus:ring-amber-400"
              isLoading={isLoading}
            >
              Verify &amp; Continue
            </Button>
          </div>

          <div className="flex items-center justify-between text-xs pt-2">
            <button
              type="button"
              onClick={() => {
                setIsUsingRecoveryCode(!isUsingRecoveryCode);
                setCode('');
                setErrorMessage(null);
              }}
              className="text-amber-800/80 hover:text-amber-950 font-semibold hover:underline"
            >
              {isUsingRecoveryCode
                ? '← Use Authenticator App Code'
                : 'Use Recovery Code (রিকভারি কোড ব্যবহার করুন)'}
            </button>

            <Link href="/login" className="text-slate-500 hover:text-slate-800 font-medium">
              Back to Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TwoFactorVerifyPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[85vh] flex items-center justify-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <TwoFactorVerifyContent />
    </React.Suspense>
  );
}
