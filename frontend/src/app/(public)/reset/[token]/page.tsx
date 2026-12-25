'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { Input } from '@/components/ui/index';
import {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from '@/components/auth/password-strength-meter';
import { apiClient, ApiClientError } from '@/lib/api-client';

export default function ConfirmPasswordResetPage() {
  const router = useRouter();
  const params = useParams();
  const token = (params?.token as string) || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setErrorMessage('পাসওয়ার্ডটি অবশ্যই সকল নিরাপত্তা শর্ত পূরণ করতে হবে।');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('উভয় পাসওয়ার্ড হুবহু এক হতে হবে।');
      return;
    }

    if (!token) {
      setErrorMessage('পাসওয়ার্ড রিসেট টোকেন অনুপস্থিত বা অবৈধ।');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/password-reset/confirm', {
        token,
        newPassword,
      });

      setIsSuccess(true);
      setTimeout(() => {
        router.push('/login?reset_success=1');
      }, 2500);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('পাসওয়ার্ড সেট করা সম্ভব হয়নি। লিঙ্কটির মেয়াদ শেষ হয়ে থাকতে পারে।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center bg-[#F9FAFB] px-4 py-10 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-xs">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">নতুন পাসওয়ার্ড নির্ধারণ</h1>
          <p className="text-sm text-slate-500 mt-1">
            আপনার অ্যাকাউন্টের জন্য একটি নিরাপদ পাসওয়ার্ড তৈরি করুন।
          </p>
        </div>

        {isSuccess ? (
          <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2.5">
            <h2 className="text-sm font-semibold text-emerald-950">
              পাসওয়ার্ড সফলভাবে সংরক্ষিত হয়েছে
            </h2>
            <p className="text-xs text-emerald-800">আপনাকে লগইন পেজে নিয়ে যাওয়া হচ্ছে...</p>
            <div className="pt-1">
              <Link href="/login" className="text-xs font-semibold text-[#1B5E20] hover:underline">
                এখনই লগইন করুন &rarr;
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <Input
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
              {isLoading ? 'সংরক্ষণ হচ্ছে...' : 'পাসওয়ার্ড সংরক্ষণ করুন'}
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
