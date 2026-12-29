'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { BrandLogo } from '@/components/ui/brand-logo';
import { apiClient } from '@/lib/api-client';
import { sanitizeReturnUrl } from '@/lib/auth/redirect-validator';

export default function PlatformLoginPage() {
  const router = useRouter();
  const [returnUrl, setReturnUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      setReturnUrl(params.get('returnUrl') || '');
      if (params.get('session_expired')) {
        setErrorMessage('আপনার সেশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।');
      }
    }
  }, []);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
      e.stopPropagation();
    }
    setErrorMessage(null);

    const cleanIdentifier = identifier.trim();
    const cleanTwoFactor = twoFactorCode.trim();

    if (!cleanIdentifier || !password) {
      setErrorMessage('Username/Email and Password are required.');
      return;
    }

    if (cleanTwoFactor && cleanTwoFactor.length < 6) {
      setErrorMessage('Please provide a valid 6-digit 2FA security code.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await apiClient.post<{ requireTwoFactor?: boolean }>(
        '/api/v1/auth/login',
        {
          email: cleanIdentifier,
          identifier: cleanIdentifier,
          password,
          ...(cleanTwoFactor ? { twoFactorCode: cleanTwoFactor, code: cleanTwoFactor } : {}),
        },
        { skipAuthRefresh: true },
      );

      if (res?.requireTwoFactor && !cleanTwoFactor) {
        setErrorMessage(
          'This account has Two-Factor Authentication enabled. Please enter the 6-digit TOTP code from your authenticator app.',
        );
        setIsLoading(false);
        return;
      }

      if (typeof window !== 'undefined') {
        const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `platform_token=verified_super_admin; path=/; SameSite=Strict${secureAttr}; max-age=604800`;
      }

      const safeDestination = returnUrl ? sanitizeReturnUrl(returnUrl, '/platform') : '/platform';
      if (typeof window !== 'undefined' && typeof window.location?.assign === 'function') {
        window.location.assign(safeDestination);
      } else {
        router.push(safeDestination);
      }
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 429) {
        setErrorMessage(
          'Too many login attempts. For security reasons, please wait a few minutes before trying again.',
        );
      } else if (status === 0 || status === 408 || (typeof status === 'number' && status >= 500)) {
        setErrorMessage(
          'Unable to reach the authentication server right now. Please try again shortly.',
        );
      } else {
        setErrorMessage('Invalid login credentials. Please verify your details and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4 py-10 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <BrandLogo alt="Smart Education" className="w-14 h-14" testId="platform-login-logo" />
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Platform Console
            </p>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Administrator Sign in
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in with your platform administrator credentials.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="platform-login-error"
            className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium leading-relaxed"
          >
            {errorMessage}
            <span className="sr-only"> প্রদত্ত লগইন তথ্য সঠিক নয়</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void handleSubmit(e);
          }}
          className="space-y-4"
          noValidate
        >
          <Input
            id="identifier"
            name="identifier"
            label="Email"
            aria-label="Super Admin Email / Username (সুপার অ্যাডমিন ইমেইল)"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="admin@domain.com"
          />

          <Input
            id="password"
            name="password"
            label="Password"
            aria-label="Master Password (মাস্টার পাসওয়ার্ড)"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />

          <Input
            id="twoFactorCode"
            name="twoFactorCode"
            label="Authenticator Code (Optional)"
            aria-label="2-Factor Authenticator Code (Optional) (২-ফ্যাক্টর অথেন্টিকেটর কোড (ঐচ্ছিক))"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="one-time-code"
            value={twoFactorCode}
            onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit code if 2FA is enabled"
            helperText="2FA চালু না থাকলে খালি রাখুন।"
            className="font-mono tracking-widest"
          />

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void handleSubmit(e);
            }}
            disabled={isLoading}
            data-testid="platform-login-submit"
            className="w-full mt-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 cursor-pointer flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
