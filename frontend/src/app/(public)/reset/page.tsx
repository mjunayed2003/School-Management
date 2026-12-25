'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/index';
import {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from '@/components/auth/password-strength-meter';
import { apiClient, ApiClientError } from '@/lib/api-client';

type ResetStep = 'request' | 'verify' | 'setPassword' | 'done';

function RequestPasswordResetContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromQuery = searchParams.get('token');

  // If a Set-Password link token is present in query parameters, redirect to /reset/[token]
  useEffect(() => {
    if (tokenFromQuery) {
      router.push(`/reset/${encodeURIComponent(tokenFromQuery)}`);
    }
  }, [tokenFromQuery, router]);

  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [verifiedResetToken, setVerifiedResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [step, setStep] = useState<ResetStep>('request');
  const [isLoading, setIsLoading] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setResendCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldownSec]);

  const requestOtp = async () => {
    setErrorMessage(null);
    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMessage('অনুগ্রহ করে আপনার ইমেইল অথবা মোবাইল নম্বর (01XXXXXXXXX) দিন।');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/password-reset/request', {
        identifier: trimmed,
      });
      setStep('verify');
      setResendCooldownSec(60);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.status === 429) {
        setErrorMessage(
          err.userMessage ||
            'প্রতি মিনিটে সর্বোচ্চ ৩ বার OTP পাঠানো যাবে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
        );
      } else {
        // Always move to generic confirmation step to prevent email/phone enumeration
        setStep('verify');
        setResendCooldownSec(60);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestOtp();
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage('অনুগ্রহ করে ৬-ডিজিটের সঠিক OTP কোড লিখুন।');
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.post<{ success?: boolean; resetToken?: string }>(
        '/api/auth/password-reset/verify-otp',
        {
          identifier: identifier.trim(),
          otp: cleanOtp,
        },
      );

      if (!res?.resetToken) {
        setErrorMessage('OTP যাচাই ব্যর্থ হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
        return;
      }

      setVerifiedResetToken(res.resetToken);
      setStep('setPassword');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!verifiedResetToken) {
      setErrorMessage('OTP যাচাইয়ের সেশন পাওয়া যায়নি। অনুগ্রহ করে পুনরায় OTP যাচাই করুন।');
      setStep('request');
      return;
    }

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setErrorMessage('পাসওয়ার্ডটি অবশ্যই সকল নিরাপত্তা শর্ত পূরণ করতে হবে।');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('উভয় পাসওয়ার্ড হুবহু এক হতে হবে।');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/password-reset/confirm', {
        token: verifiedResetToken,
        newPassword,
      });
      setStep('done');
      setTimeout(() => {
        router.push('/login?reset_success=1');
      }, 2500);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('পাসওয়ার্ড পরিবর্তন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const stepLabel =
    step === 'request'
      ? 'ধাপ ১/৩'
      : step === 'verify'
        ? 'ধাপ ২/৩'
        : step === 'setPassword'
          ? 'ধাপ ৩/৩'
          : null;

  const stepDescription =
    step === 'request'
      ? 'আপনার ইমেইল অথবা মোবাইল নম্বর দিয়ে ৬-ডিজিটের OTP নিন।'
      : step === 'verify'
        ? 'প্রাপ্ত ৬-ডিজিটের OTP কোড যাচাই করুন।'
        : step === 'setPassword'
          ? 'আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড সেট করুন।'
          : 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।';

  return (
    <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-10 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          {stepLabel && <p className="text-xs font-medium text-slate-500 mb-1">{stepLabel}</p>}
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">পাসওয়ার্ড রিসেট</h1>
          <p className="text-sm text-slate-500 mt-1">{stepDescription}</p>
        </div>

        {step === 'done' ? (
          <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2.5">
            <h2 className="text-sm font-semibold text-emerald-950">
              পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              আপনার আগের সব সেশন লগআউট করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।
            </p>
            <div className="pt-1">
              <Link
                href="/login"
                className="inline-block text-xs font-semibold text-[#1B5E20] hover:underline"
              >
                লগইন পেজে যান &rarr;
              </Link>
            </div>
          </div>
        ) : step === 'setPassword' ? (
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium">
              OTP যাচাই সম্পন্ন হয়েছে। এখন নতুন পাসওয়ার্ড সেট করুন।
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleConfirmPasswordSubmit} className="space-y-4" noValidate>
              <div>
                <Input
                  id="newPassword"
                  label="নতুন পাসওয়ার্ড"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড লিখুন"
                  required
                  autoComplete="new-password"
                />
                <PasswordStrengthMeter password={newPassword} />
              </div>

              <Input
                id="confirmPassword"
                label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                required
                autoComplete="new-password"
                error={
                  confirmPassword && newPassword !== confirmPassword
                    ? 'পাসওয়ার্ড দুটি মিলছে না'
                    : undefined
                }
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? 'সংরক্ষণ হচ্ছে...' : 'নতুন পাসওয়ার্ড সেট করুন'}
              </button>
            </form>
          </div>
        ) : step === 'verify' ? (
          <div className="space-y-4">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <h2 className="text-xs font-semibold text-slate-900">
                অনুরোধ গৃহীত হয়েছে
                <span className="sr-only"> Request Received</span>
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে, তবে ৬-ডিজিটের একটি OTP পাঠানো হয়েছে।
                আগে OTP যাচাই করুন, তারপর নতুন পাসওয়ার্ড সেট করার অপশন আসবে।
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleVerifyOtpSubmit} className="space-y-4" noValidate>
              <Input
                id="otp"
                label="৬-ডিজিটের OTP কোড"
                aria-label="৬-ডিজিটের OTP কোড (6-digit OTP)"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                required
                className="font-mono tracking-[0.3em] text-center text-base"
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? 'যাচাই হচ্ছে...' : 'OTP যাচাই করুন'}
              </button>
            </form>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
              <button
                type="button"
                disabled={isLoading || resendCooldownSec > 0}
                onClick={() => {
                  void requestOtp();
                }}
                className="font-medium text-[#1B5E20] hover:underline disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
              >
                {resendCooldownSec > 0 ? `পুনরায় OTP (${resendCooldownSec} সে.)` : 'পুনরায় OTP পাঠান'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setOtp('');
                  setVerifiedResetToken('');
                  setErrorMessage(null);
                }}
                className="font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                ইমেইল/নম্বর পরিবর্তন
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRequestSubmit} className="space-y-4" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <Input
              id="identifier"
              label="ইমেইল বা মোবাইল নম্বর"
              aria-label="Email or Phone Number (ইমেইল বা ফোন নম্বর)"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@school.edu.bd বা 017XXXXXXXX"
              helperText="প্রতি মিনিটে সর্বোচ্চ ৩ বার OTP পাঠানো যাবে।"
              required
              autoComplete="username"
            />

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isLoading ? 'পাঠানো হচ্ছে...' : '৬-ডিজিটের OTP পাঠান'}
            </button>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="text-xs text-slate-600 hover:text-slate-900 font-medium"
              >
                &larr; লগইন পেজে ফিরে যান
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function RequestPasswordResetPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] text-sm text-slate-500">
          লোড হচ্ছে...
        </div>
      }
    >
      <RequestPasswordResetContent />
    </React.Suspense>
  );
}
