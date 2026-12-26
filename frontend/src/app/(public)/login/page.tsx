'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/index';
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
  const resetSuccess = searchParams.get('reset_success');
  const invitationAccepted = searchParams.get('invitation_accepted');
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
      const response = await apiClient.post<LoginApiResponse>('/api/auth/login', {
        identifier: trimmedIdentifier,
        ...(trimmedIdentifier.includes('@') ? { email: trimmedIdentifier } : {}),
        password,
      });

      const safeForwardUrl = returnUrl ? sanitizeReturnUrl(returnUrl, '') : '';

      if (response && response.requireTwoFactor && response.twoFactorToken) {
        const target = `/login/2fa?token=${encodeURIComponent(response.twoFactorToken)}${
          safeForwardUrl ? `&returnUrl=${encodeURIComponent(safeForwardUrl)}` : ''
        }`;
        router.push(target);
        return;
      }

      if (response && response.requireTwoFactorEnrollment && response.setupToken) {
        const target = `/2fa/enroll?setupToken=${encodeURIComponent(response.setupToken)}${
          safeForwardUrl ? `&returnUrl=${encodeURIComponent(safeForwardUrl)}` : ''
        }`;
        router.push(target);
        return;
      }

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
      <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-10">
        <div
          role="status"
          aria-live="polite"
          className="max-w-md w-full bg-white border border-slate-200 p-8 rounded-xl text-center space-y-3"
        >
          <div
            className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin mx-auto"
            style={{ borderColor: 'var(--cms-primary, #1B5E20)', borderTopColor: 'transparent' }}
          />
          <h1 className="text-lg font-bold text-slate-900">ডেমো পোর্টালে প্রবেশ করা হচ্ছে...</h1>
          <p className="text-xs text-slate-500">Launching sandbox demo portal automatically...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-10 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Sign in</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter your email or mobile number to access your portal.
          </p>
        </div>

        {(resetSuccess || invitationAccepted) && !errorMessage && (
          <div
            role="status"
            className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
          >
            {resetSuccess
              ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।'
              : 'অ্যাকাউন্ট সক্রিয় হয়েছে। এখন আপনার পাসওয়ার্ড দিয়ে লগইন করুন।'}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium leading-relaxed"
          >
            {errorMessage}
            <span className="sr-only">
              {errorMessage.includes('Too many') || errorMessage.includes('429')
                ? 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।'
                : 'ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            id="identifier"
            label="Email or Mobile Number"
            aria-label="Email or Mobile Number (ইমেইল বা ফোন নম্বর)"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            error={fieldErrors.identifier}
            placeholder="017XXXXXXXX or name@school.edu.bd"
            required
            autoComplete="username"
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Password<span className="text-rose-500 ml-0.5">*</span>
              </label>
              <Link
                href="/reset"
                className="text-xs font-medium hover:underline"
                style={{ color: 'var(--cms-primary, #1B5E20)' }}
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              aria-label="Password (পাসওয়ার্ড)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            style={{ backgroundColor: 'var(--cms-primary, #1B5E20)' }}
            className="w-full mt-2 hover:opacity-90 text-white font-semibold py-2.5 px-4 rounded-none text-sm transition-opacity focus:outline-none focus:ring-2 focus:ring-offset-2 cursor-pointer flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 text-center">
          <Link
            href="/admissions"
            className="text-xs text-slate-600 hover:text-slate-900 font-medium"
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
        <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </React.Suspense>
  );
}
