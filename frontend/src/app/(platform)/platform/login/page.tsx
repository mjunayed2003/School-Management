'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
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
      // Direct call to platform super admin login
      // Passes both email and identifier so backend loginSchema is fully satisfied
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

      // Set platform_token indicator cookie for middleware route protection (persistent session)
      if (typeof window !== 'undefined') {
        const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `platform_token=verified_super_admin; path=/; SameSite=Strict${secureAttr}; max-age=604800`;
      }

      const safeDestination = returnUrl ? sanitizeReturnUrl(returnUrl, '/platform') : '/platform';
      // Full navigation forces Server Components (PlatformLayout + overview page) to re-hydrate with fresh httpOnly cookies
      if (typeof window !== 'undefined' && typeof window.location?.assign === 'function') {
        window.location.assign(safeDestination);
      } else {
        router.push(safeDestination);
      }
    } catch (err: unknown) {
      // Strict Security: Always display generic error message
      // Never reveal whether email exists or which verification factor failed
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-8 sm:px-6 lg:px-8">
      {/* Central Card with Image 2 aesthetic */}
      <div className="max-w-md w-full bg-white border border-slate-100/80 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
        {/* Subtle decorative top glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-gradient-to-b from-amber-100/50 to-transparent blur-2xl pointer-events-none" />

        {/* Academic Graduation Cap & Diploma Illustration */}
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={135} className="mb-2" />

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Platform Login
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Root Management &amp; System Configuration
          </p>

          <div className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full bg-amber-50/80 border border-amber-200/70 text-amber-900 text-[10px] font-semibold tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            <span>SECURE ROOT ACCESS &bull; STRICT ISOLATION</span>
          </div>
        </div>

        {/* Error Alert with SR compatibility */}
        {errorMessage && (
          <div
            role="alert"
            data-testid="platform-login-error"
            className="mt-6 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-start space-x-2.5 rtl:space-x-reverse shadow-xs"
          >
            <span className="text-rose-500 font-bold text-sm leading-none mt-0.5">⚠️</span>
            <div className="flex-1 font-medium leading-relaxed">
              {errorMessage}
              <span className="sr-only"> প্রদত্ত লগইন তথ্য সঠিক নয়</span>
            </div>
          </div>
        )}

        {/* Login Form: Pure React client submission, absolutely no native HTTP POST or action */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleSubmit(e);
          }}
          className="mt-6 space-y-4"
          noValidate
        >
          <div>
            <Input
              id="identifier"
              name="identifier"
              label="Super Admin Email / Username"
              aria-label="Super Admin Email / Username (সুপার অ্যাডমিন ইমেইল)"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="root@smartcampus.gov.bd"
              className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-xl py-2.5"
            />
          </div>

          <div>
            <Input
              id="password"
              name="password"
              label="Master Password"
              aria-label="Master Password (মাস্টার পাসওয়ার্ড)"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-xl py-2.5"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Min. 12 characters with uppercase, lowercase, numbers &amp; symbols
            </p>
          </div>

          <div>
            <Input
              id="twoFactorCode"
              name="twoFactorCode"
              label="2-Factor Authenticator Code (Optional)"
              aria-label="2-Factor Authenticator Code (Optional) (২-ফ্যাক্টর অথেন্টিকেটর কোড (ঐচ্ছিক))"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456 (ঐচ্ছিক / Optional)"
              className="bg-slate-50/80 border-slate-200 text-slate-900 font-mono tracking-widest text-center text-lg focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-xl py-2"
            />
            <p className="mt-1 text-[11px] text-slate-400 text-center">
              Enter 6-digit code only if 2FA is enabled on your account (চালু না থাকলে খালি রাখুন)
            </p>
          </div>

          {/* Action Button styled as Image 2's warm pastel button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSubmit(e);
              }}
              disabled={isLoading}
              data-testid="platform-login-submit"
              className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 font-extrabold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-sm hover:shadow active:scale-[0.99] transition-all text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 cursor-pointer flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2 text-slate-900">
                  <svg
                    className="animate-spin h-5 w-5 text-slate-900"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Logging in...</span>
                </span>
              ) : (
                <span className="text-slate-900 font-extrabold tracking-wide">
                  Log In to Secure Console
                </span>
              )}
            </button>
          </div>
        </form>

        {/* Subtle divider line as seen in Image 2 */}
        <div className="my-6 flex items-center justify-center">
          <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
        </div>

        {/* Security / Session Disclaimer */}
        <div className="text-center">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Platform root console • Secure session with protected isolation
          </p>
        </div>
      </div>
    </div>
  );
}
