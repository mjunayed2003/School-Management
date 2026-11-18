'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiClient } from '@/lib/api-client';

export default function PlatformLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier || !password || !twoFactorCode) {
      setErrorMessage('ইউজারনেম/ইমেইল, পাসওয়ার্ড এবং ২FA কোড পূরণ আবশ্যক');
      return;
    }

    if (twoFactorCode.length < 6) {
      setErrorMessage('সঠিক ৬ সংখ্যার ২FA নিরাপত্তা কোড প্রদান করুন');
      return;
    }

    setIsLoading(true);

    try {
      // Direct call to platform super admin login
      await apiClient.post(
        '/api/auth/login',
        {
          identifier: identifier.trim(),
          password,
          twoFactorCode: twoFactorCode.trim(),
        },
        { skipAuthRefresh: true },
      );

      // Set platform_token indicator cookie for middleware route protection
      if (typeof window !== 'undefined') {
        document.cookie =
          'platform_token=verified_super_admin; path=/; SameSite=Strict; max-age=600';
      }

      router.push('/platform');
    } catch (err: any) {
      // Strict Security: Always display generic error message
      // Never reveal whether email exists or which verification factor failed
      if (err?.status === 429) {
        setErrorMessage(
          'অত্যধিক লগইন প্রচেষ্টার কারণে সাময়িকভাবে স্থগিত। কয়েক মিনিট পর পুনরায় চেষ্টা করুন।',
        );
      } else {
        setErrorMessage('প্রদত্ত লগইন তথ্য সঠিক নয়। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 text-2xl font-bold shadow-inner">
            ⚡
          </div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            প্ল্যাটফর্ম সুপার অ্যাডমিন কনসোল
          </h2>
          <p className="text-xs text-slate-400">রুট ম্যানেজমেন্ট ও সিস্টেম কনফিগারেশন এক্সেস</p>
          <div className="inline-block mt-1">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
              MANDATORY 2FA &bull; STRICT ISOLATION
            </span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="platform-login-error"
            className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start space-x-2.5 rtl:space-x-reverse"
          >
            <span className="text-rose-400 font-bold">⚠️</span>
            <div className="flex-1">{errorMessage}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <Input
            id="identifier"
            label="সুপার অ্যাডমিন ইমেইল / ইউজারনেম"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="root@smartcampus.gov.bd"
            className="bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500"
          />

          <div>
            <Input
              id="password"
              label="মাস্টার পাসওয়ার্ড"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              ন্যূনতম ১২ অক্ষর, বড় ও ছোট হাতের বর্ণ, সংখ্যা ও বিশেষ চিহ্নের সমন্বয়
            </p>
          </div>

          <div>
            <Input
              id="twoFactorCode"
              label="২-ফ্যাক্টর অথেন্টিকেটর কোড (TOTP)"
              type="text"
              required
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="bg-slate-950 border-slate-800 text-white font-mono tracking-widest text-center text-lg focus:border-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-400 text-center">
              আপনার অথেন্টিকেটর অ্যাপ (Google Authenticator) এর ৬ অঙ্কের কোড
            </p>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              isLoading={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 shadow-lg shadow-indigo-600/30"
              data-testid="platform-login-submit"
            >
              নিরাপদ কনসোলে প্রবেশ করুন
            </Button>
          </div>
        </form>

        <div className="text-center pt-2 border-t border-slate-800/80">
          <p className="text-[11px] text-slate-400">
            প্ল্যাটফর্ম সেশন সময়সীমা ১০ মিনিট। নিষ্ক্রিয় অবস্থায় স্বয়ংক্রিয়ভাবে লগআউট হবে।
          </p>
        </div>
      </div>
    </div>
  );
}
