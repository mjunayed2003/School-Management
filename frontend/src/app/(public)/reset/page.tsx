'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

function RequestPasswordResetContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromQuery = searchParams.get('token');

  // If token is present in query parameters, redirect to the confirmation page
  useEffect(() => {
    if (tokenFromQuery) {
      router.push(`/reset/${encodeURIComponent(tokenFromQuery)}`);
    }
  }, [tokenFromQuery, router]);

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage('ইমেইল বা ফোন নম্বর প্রদান করুন');
      return;
    }

    setIsLoading(true);
    try {
      // Backend guarantees timing equalization and always returns success to prevent user enumeration
      await apiClient.post('/api/auth/password-reset/request', {
        email: trimmed,
      });
      setIsSubmitted(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.status === 429) {
        setErrorMessage(err.userMessage);
      } else {
        // Even on error (other than rate-limit), display generic success to prevent email existence enumeration
        setIsSubmitted(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-md mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">পাসওয়ার্ড রিসেট</h1>
        <p className="text-sm text-slate-500 mt-1">আপনার অ্যাকাউন্টের সাথে যুক্ত ইমেইল দিন</p>
      </div>

      {isSubmitted ? (
        <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-3">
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
          <h2 className="text-base font-bold text-emerald-950">অনুরোধ গৃহীত হয়েছে</h2>
          <p className="text-xs text-emerald-800 leading-relaxed">
            যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে, তবে পাসওয়ার্ড রিসেট নির্দেশাবলী এবং লিঙ্ক
            পাঠানো হয়েছে। অনুগ্রহ করে ইনবক্স অথবা স্প্যাম ফোল্ডার চেক করুন।
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-block text-xs font-semibold text-brand-primary hover:underline"
            >
              লগইন পেজে ফিরে যান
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

          <Input
            label="ইমেইল বা ফোন নম্বর"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@school.edu.bd"
            required
            autoComplete="email"
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full mt-2"
            isLoading={isLoading}
          >
            রিসেট লিঙ্ক পাঠান
          </Button>

          <div className="text-center pt-2">
            <Link
              href="/login"
              className="text-xs text-slate-600 hover:text-slate-900 font-medium transition-colors"
            >
              লগইন পেজে ফিরে যান
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function RequestPasswordResetPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm text-gray-500">লোড হচ্ছে...</div>}
    >
      <RequestPasswordResetContent />
    </React.Suspense>
  );
}
