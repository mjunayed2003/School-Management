'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/index';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { sanitizeReturnUrl } from '@/lib/auth/redirect-validator';
import type { CurrentUser } from '@/lib/auth/types';

interface LoginApiResponse {
  success: boolean;
  user?: CurrentUser;
  requireTwoFactor?: boolean;
  twoFactorToken?: string;
  requireTwoFactorEnrollment?: boolean;
  setupToken?: string;
}

const ALLOWED_DEMO_ROLES = new Set(['PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'GUARDIAN']);
type AllowedDemoRole = 'PRINCIPAL' | 'TEACHER' | 'ACCOUNTANT' | 'GUARDIAN';

function isDemoSubdomainHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase().trim();
  return normalized === 'demo.localhost' || normalized.startsWith('demo.');
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get('returnUrl') || '';
  const reason = searchParams.get('reason');
  const sessionExpired = searchParams.get('session_expired');
  const rawDemoRole = (searchParams.get('demoRole') || '').toUpperCase();
  const demoRole: AllowedDemoRole | null = ALLOWED_DEMO_ROLES.has(rawDemoRole)
    ? (rawDemoRole as AllowedDemoRole)
    : null;

  const { setUser } = useAuth();
  const demoLaunchAttemptedRef = useRef<string | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDemoLaunching, setIsDemoLaunching] = useState<boolean>(() => {
    if (!demoRole) return false;
    if (typeof window === 'undefined') return true;
    return isDemoSubdomainHost(window.location.hostname);
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(
    reason === 'inactivity'
      ? 'নিষ্ক্রিয়তার কারণে আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।'
      : sessionExpired
        ? 'আপনার সেশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।'
        : null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!demoRole || typeof window === 'undefined') {
      return;
    }
    if (!isDemoSubdomainHost(window.location.hostname)) {
      setIsDemoLaunching(false);
      return;
    }
    if (demoLaunchAttemptedRef.current === demoRole) {
      return;
    }
    demoLaunchAttemptedRef.current = demoRole;

    let isCancelled = false;
    setIsDemoLaunching(true);
    setErrorMessage(null);

    async function launchDemoPortal() {
      try {
        const response = await apiClient.post<LoginApiResponse>('/api/auth/demo-login', {
          role: demoRole,
        });

        if (isCancelled) return;

        if (response && response.user) {
          setUser(response.user);
          const defaultTarget =
            response.user.role === 'STUDENT' || response.user.role === 'GUARDIAN'
              ? '/portal'
              : '/dashboard';
          const destination = returnUrl
            ? sanitizeReturnUrl(returnUrl, defaultTarget)
            : defaultTarget;
          router.replace(destination);
          if (typeof (router as { refresh?: () => void }).refresh === 'function') {
            (router as { refresh?: () => void }).refresh?.();
          }
          return;
        }

        setErrorMessage('Demo portal is temporarily unavailable. Please try again.');
        setIsDemoLaunching(false);
      } catch (err: unknown) {
        if (isCancelled) return;
        if (err instanceof ApiClientError) {
          if (err.status === 429) {
            setErrorMessage('Too many requests. Please wait a few moments before trying again.');
          } else {
            setErrorMessage(err.userMessage);
          }
        } else {
          setErrorMessage('Demo portal is temporarily unavailable. Please try again.');
        }
        setIsDemoLaunching(false);
      }
    }

    void launchDemoPortal();
    return () => {
      isCancelled = true;
    };
  }, [demoRole, returnUrl, router, setUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const errors: Record<string, string | undefined> = {};
    if (!identifier.trim()) {
      errors.identifier = 'Please provide an email or phone number';
    }
    if (!password) {
      errors.password = 'Please provide your password';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);
    try {
      const trimmedIdentifier = identifier.trim();
      // Backend sets httpOnly SameSite cookies; NO tokens in localStorage/sessionStorage
      const response = await apiClient.post<LoginApiResponse>('/api/auth/login', {
        identifier: trimmedIdentifier,
        ...(trimmedIdentifier.includes('@') ? { email: trimmedIdentifier } : {}),
        password,
      });

      const safeForwardUrl = returnUrl ? sanitizeReturnUrl(returnUrl, '') : '';

      // Case 1: 2FA verified account requiring 6-digit TOTP code
      if (response && response.requireTwoFactor && response.twoFactorToken) {
        const target = `/login/2fa?token=${encodeURIComponent(response.twoFactorToken)}${
          safeForwardUrl ? `&returnUrl=${encodeURIComponent(safeForwardUrl)}` : ''
        }`;
        router.push(target);
        return;
      }

      // Case 2: Mandatory-2FA roles routed to enrollment until done
      if (response && response.requireTwoFactorEnrollment && response.setupToken) {
        const target = `/2fa/enroll?setupToken=${encodeURIComponent(response.setupToken)}${
          safeForwardUrl ? `&returnUrl=${encodeURIComponent(safeForwardUrl)}` : ''
        }`;
        router.push(target);
        return;
      }

      // Case 3: Standard authenticated login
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
        // Enforce: Never display whether an email exists
        // Identical message for unknown email and wrong password
        if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
          setErrorMessage('Invalid email/phone or password. Please try again.');
        } else if (err.status === 429) {
          setErrorMessage('Too many requests. Please wait a few moments before trying again.');
        } else {
          setErrorMessage(err.userMessage);
        }

        if (err.validationErrors) {
          const map: Record<string, string | undefined> = {};
          err.validationErrors.forEach((v) => {
            map[v.field] = v.message;
          });
          setFieldErrors(map);
        }
      } else {
        setErrorMessage('Invalid email/phone or password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isDemoLaunching) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-8 sm:px-6">
        <div
          role="status"
          aria-live="polite"
          className="max-w-md w-full bg-white border border-slate-100/80 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 text-center space-y-4"
        >
          <div className="flex justify-center">
            <svg className="animate-spin h-10 w-10 text-[#1B5E20]" fill="none" viewBox="0 0 24 24">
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
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">ডেমো পোর্টালে প্রবেশ করা হচ্ছে...</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Launching sandbox demo portal automatically without password...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-8 sm:px-6">
      {/* Central Card with Image 2 aesthetic */}
      <div className="max-w-md w-full bg-white border border-slate-100/80 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
        {/* Subtle decorative top glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-gradient-to-b from-amber-100/50 to-transparent blur-2xl pointer-events-none" />

        {/* Academic Graduation Cap & Diploma Illustration */}
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={135} className="mb-2" />

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Student &amp; Staff Login
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Enter your credentials to access your campus portal
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-6 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-start space-x-2.5 rtl:space-x-reverse shadow-xs"
          >
            <span className="text-rose-500 font-bold text-sm leading-none mt-0.5">⚠️</span>
            <div className="flex-1 font-medium leading-relaxed">
              {errorMessage}
              <span className="sr-only">
                {errorMessage.includes('Too many') || errorMessage.includes('429')
                  ? 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।'
                  : 'ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।'}
              </span>
            </div>
          </div>
        )}

        {/* Login Form matching Image 2 */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <Input
              id="identifier"
              label="Edu Email ID or Phone"
              aria-label="Edu Email ID or Phone (ইমেইল বা ফোন নম্বর)"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              error={fieldErrors.identifier}
              placeholder="e.g. 01711000000 or name@school.edu.bd"
              required
              autoComplete="username"
              className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-2xl py-3 px-4"
            />
          </div>

          <div>
            <Input
              id="password"
              label="Password"
              aria-label="Password (পাসওয়ার্ড)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              placeholder="••••••••••••"
              required
              autoComplete="current-password"
              className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-2xl py-3 px-4"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 font-extrabold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-sm hover:shadow active:scale-[0.99] transition-all text-base focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 cursor-pointer flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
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
                <span className="text-slate-900 font-extrabold tracking-wide">Log In</span>
              )}
            </button>
          </div>

          <div className="text-center pt-2">
            <Link
              href="/reset"
              className="text-amber-800/80 hover:text-amber-950 font-semibold text-xs sm:text-sm hover:underline transition-colors"
            >
              Forgot Password?
            </Link>
          </div>
        </form>

        {/* Subtle divider line as seen in Image 2 */}
        <div className="my-6 flex items-center justify-center">
          <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
        </div>

        {/* Bottom links */}
        <div className="text-center">
          <Link
            href="/admissions"
            className="text-xs text-slate-500 hover:text-slate-800 font-medium transition-colors"
          >
            Looking for admissions? Apply online &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[85vh] flex items-center justify-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </React.Suspense>
  );
}
