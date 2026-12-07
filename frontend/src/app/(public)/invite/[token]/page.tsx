'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from '@/components/auth/password-strength-meter';
import { apiClient, ApiClientError } from '@/lib/api-client';

export default function AcceptInvitationPage() {
  const router = useRouter();
  const params = useParams();
  const token = (params?.token as string) || '';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('অনুগ্রহ করে আপনার পূর্ণ নাম (কমপক্ষে ২ অক্ষর) লিখুন।');
      return;
    }

    const strength = evaluatePasswordStrength(password);
    if (!strength.isValid) {
      setErrorMessage('পাসওয়ার্ডটি অবশ্যই সকল নিরাপত্তা শর্ত পূরণ করতে হবে।');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('উভয় পাসওয়ার্ড হুবহু এক হতে হবে।');
      return;
    }

    if (!token) {
      setErrorMessage('আমন্ত্রণ টোকেন অনুপস্থিত বা অবৈধ।');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/invitations/accept', {
        token,
        fullName: fullName.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });

      setIsSuccess(true);
      setTimeout(() => {
        router.push('/login?invitation_accepted=1');
      }, 2500);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('আমন্ত্রণ গ্রহণ করা সম্ভব হয়নি। লিঙ্কটির মেয়াদ শেষ হয়ে থাকতে পারে।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-md mx-auto">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl mx-auto mb-3">
          ✉️
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          আমন্ত্রণ গ্রহণ ও পাসওয়ার্ড নির্ধারণ
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          ক্যাম্পাস সিস্টেমে যুক্ত হতে আপনার নতুন অ্যাকাউন্ট পাসওয়ার্ড নির্ধারণ করুন
        </p>
      </div>

      {isSuccess ? (
        <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-3">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-base font-bold text-emerald-950">আমন্ত্রণ সফলভাবে গৃহীত হয়েছে!</h2>
          <p className="text-xs text-emerald-800">
            আপনার অ্যাকাউন্ট সক্রিয় করা হয়েছে। লগইন পেজে নিয়ে যাওয়া হচ্ছে...
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              এখনই লগইন করুন
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center space-x-2 rtl:space-x-reverse"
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

          <div>
            <Input
              label="পূর্ণ নাম (Full Name)"
              type="text"
              placeholder="যেমন: মোঃ রফিকুল ইসলাম"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div>
            <Input
              label="মোবাইল নম্বর (ঐচ্ছিক)"
              type="tel"
              placeholder="যেমন: 01711000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div>
            <Input
              label="নতুন পাসওয়ার্ড"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              autoComplete="new-password"
            />
            <PasswordStrengthMeter password={password} />
          </div>

          <Input
            label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••••••"
            required
            autoComplete="new-password"
            error={
              confirmPassword && password !== confirmPassword ? 'পাসওয়ার্ড দুটি মিলছে না' : undefined
            }
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full mt-2"
            isLoading={isLoading}
          >
            অ্যাকাউন্ট নিশ্চিত করুন
          </Button>

          <div className="text-center pt-2">
            <Link href="/login" className="text-xs text-slate-600 hover:text-slate-900 font-medium">
              লগইন পেজে যান
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
