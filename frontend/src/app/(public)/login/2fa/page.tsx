'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/index';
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
    <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-10 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Two-Factor Authentication
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isUsingRecoveryCode
              ? 'Enter your 10-character backup recovery code.'
              : 'Enter the 6-digit code from your authenticator app.'}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
              className="text-center font-mono"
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
              className="font-mono tracking-[0.3em] text-center text-lg"
            />
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Verifying...' : 'Verify & Continue'}
          </button>

          <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setIsUsingRecoveryCode(!isUsingRecoveryCode);
                setCode('');
                setErrorMessage(null);
              }}
              className="text-[#1B5E20] hover:underline font-medium cursor-pointer"
            >
              {isUsingRecoveryCode
                ? '← Use Authenticator App Code'
                : 'Use Recovery Code (রিকভারি কোড ব্যবহার করুন)'}
            </button>

            <Link href="/login" className="text-slate-600 hover:text-slate-900 font-medium">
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
        <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <TwoFactorVerifyContent />
    </React.Suspense>
  );
}
