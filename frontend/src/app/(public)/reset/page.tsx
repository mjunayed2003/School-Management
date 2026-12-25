'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input } from '@/components/ui/index';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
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

  const stepDescription =
    step === 'request'
      ? 'আপনার ইমেইল অথবা মোবাইল নম্বর দিয়ে ৬-ডিজিটের OTP নিন'
      : step === 'verify'
        ? 'ধাপ ২/৩: প্রাপ্ত ৬-ডিজিটের OTP কোড যাচাই করুন'
        : step === 'setPassword'
          ? 'ধাপ ৩/৩: এখন আপনার নতুন পাসওয়ার্ড সেট করুন'
          : 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে';

  return (
    <div className="min-h-[85vh] flex items-center justify-center bg-[#f4f7fc] px-4 py-8 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200/70 p-8 sm:p-10 rounded-2xl shadow-sm relative overflow-hidden">
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={110} className="mb-2" />

          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            পাসওয়ার্ড রিসেট (OTP)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">{stepDescription}</p>
        </div>

        {step === 'done' ? (
          <div className="mt-6 p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <h2 className="text-base font-bold text-emerald-950">
              পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              আপনার আগের সব সেশন লগআউট করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।
            </p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-block text-xs font-bold text-blue-700 hover:text-blue-900 hover:underline"
              >
                এখনই লগইন করুন &rarr;
              </Link>
            </div>
          </div>
        ) : step === 'setPassword' ? (
          <div className="mt-6 space-y-5">
            <div className="p-3.5 bg-emerald-50/90 border border-emerald-200 rounded-xl text-center space-y-0.5">
              <p className="text-xs font-bold text-emerald-900">✓ OTP যাচাই সফল হয়েছে</p>
              <p className="text-[11px] text-emerald-800">
                এখন আপনার অ্যাকাউন্টের জন্য একটি শক্তিশালী নতুন পাসওয়ার্ড সেট করুন।
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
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
                  placeholder="••••••••••••"
                  required
                  autoComplete="new-password"
                  className="bg-slate-50 border-slate-200 rounded-xl"
                />
                <PasswordStrengthMeter password={newPassword} />
              </div>

              <Input
                id="confirmPassword"
                label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                autoComplete="new-password"
                className="bg-slate-50 border-slate-200 rounded-xl"
                error={
                  confirmPassword && newPassword !== confirmPassword
                    ? 'পাসওয়ার্ড দুটি মিলছে না'
                    : undefined
                }
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl"
                isLoading={isLoading}
              >
                নতুন পাসওয়ার্ড সেট করুন
              </Button>
            </form>
          </div>
        ) : step === 'verify' ? (
          <div className="mt-6 space-y-5">
            <div className="p-4 bg-emerald-50/80 border border-emerald-200/80 rounded-xl text-center space-y-1">
              <h2 className="text-sm font-bold text-emerald-950">
                অনুরোধ গৃহীত হয়েছে
                <span className="sr-only"> Request Received</span>
              </h2>
              <p className="text-xs text-emerald-800 leading-relaxed">
                যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে, তবে ৬-ডিজিটের একটি OTP পাঠানো হয়েছে।
                আগে OTP যাচাই করুন, তারপর নতুন পাসওয়ার্ড সেট করার অপশন আসবে।
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleVerifyOtpSubmit} className="space-y-4" noValidate>
              <div>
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
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono tracking-[0.35em] text-center text-lg rounded-xl py-2.5"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl"
                isLoading={isLoading}
              >
                OTP যাচাই করুন &rarr;
              </Button>
            </form>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                disabled={isLoading || resendCooldownSec > 0}
                onClick={() => {
                  void requestOtp();
                }}
                className="font-semibold text-blue-600 hover:text-blue-800 disabled:text-slate-400"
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
                className="font-medium text-slate-500 hover:text-slate-800"
              >
                ইমেইল/নম্বর পরিবর্তন
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRequestSubmit} className="mt-6 space-y-4" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <Input
                id="identifier"
                label="ইমেইল বা মোবাইল নম্বর"
                aria-label="Email or Phone Number (ইমেইল বা ফোন নম্বর)"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@school.edu.bd বা 017XXXXXXXX"
                required
                autoComplete="username"
                className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 rounded-xl py-2.5 px-3.5"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                নিরাপত্তার স্বার্থে প্রতি মিনিটে সর্বোচ্চ ৩ বার OTP পাঠানো যাবে।
              </p>
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl shadow-xs transition-colors text-sm"
                isLoading={isLoading}
              >
                ৬-ডিজিটের OTP পাঠান
              </Button>
            </div>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="text-xs text-slate-500 hover:text-slate-800 font-medium transition-colors"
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
        <div className="min-h-[85vh] flex items-center justify-center text-sm text-slate-500">
          লোড হচ্ছে...
        </div>
      }
    >
      <RequestPasswordResetContent />
    </React.Suspense>
  );
}
