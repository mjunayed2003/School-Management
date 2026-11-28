'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button } from '@/components/ui/index';
import { GraduationCapIllustration } from '@/components/ui/graduation-cap-illustration';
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
      setErrorMessage('Please provide your email address or phone number.');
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
    <div className="min-h-[85vh] flex items-center justify-center bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] px-4 py-8 sm:px-6">
      <div className="max-w-md w-full bg-white border border-slate-100/80 p-8 sm:p-10 rounded-3xl shadow-xl shadow-amber-950/5 relative overflow-hidden">
        {/* Academic Graduation Cap & Diploma Illustration */}
        <div className="flex flex-col items-center text-center">
          <GraduationCapIllustration size={120} className="mb-2" />

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Reset Password
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Enter your account email to receive reset instructions
          </p>
        </div>

        {isSubmitted ? (
          <div className="mt-6 p-6 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl">
              ✓
            </div>
            <h2 className="text-base font-bold text-emerald-950">
              Request Received
              <span className="sr-only"> অনুরোধ গৃহীত হয়েছে</span>
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              If an active account exists with this address, password reset instructions have been
              sent. Please check your inbox or spam folder.
              <span className="sr-only"> যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে</span>
            </p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-block text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
              >
                &larr; Return to Login
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs font-medium"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <Input
                label="Email or Phone Number"
                aria-label="Email or Phone Number (ইমেইল বা ফোন নম্বর)"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@school.edu.bd"
                required
                autoComplete="email"
                className="bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-400 focus:ring-amber-200/50 rounded-2xl py-3 px-4"
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-bold py-3.5 px-6 rounded-2xl border border-[#f3ce8e] shadow-sm hover:shadow transition-all text-base focus:ring-amber-400"
                isLoading={isLoading}
              >
                Send Reset Link
              </Button>
            </div>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="text-xs text-slate-500 hover:text-slate-800 font-medium transition-colors"
              >
                &larr; Return to Login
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
          Loading...
        </div>
      }
    >
      <RequestPasswordResetContent />
    </React.Suspense>
  );
}
