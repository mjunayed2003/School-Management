'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Input, Button } from '../../../components/ui/index.js';
import { apiClient, ApiClientError } from '../../../lib/api-client.js';

export default function ResetPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage('ইমেইল বা ফোন নম্বর প্রদান করুন');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/api/auth/reset-password', {
        identifier: identifier.trim(),
      });
      setIsSuccess(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('অনুরোধ প্রক্রিয়া করতে ব্যর্থ হয়েছে। পরে চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">পাসওয়ার্ড রিসেট</h1>
        <p className="text-sm text-slate-500 mt-1">আপনার অ্যাকাউন্টের সাথে যুক্ত ইমেইল বা ফোন দিন</p>
      </div>

      {isSuccess ? (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-3">
          <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <p className="text-sm text-emerald-900 font-medium">
            পাসওয়ার্ড রিসেট নির্দেশাবলী পাঠানো হয়েছে। আপনার ইনবক্স অথবা এসএমএস চেক করুন।
          </p>
          <Link
            href="/login"
            className="inline-block text-xs font-semibold text-brand-primary hover:underline mt-2"
          >
            লগইন পেজে ফিরে যান
          </Link>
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
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="admin@school.edu.bd বা 017XXXXXXXX"
            required
            autoComplete="username"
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
            <Link href="/login" className="text-xs text-slate-600 hover:text-slate-900 font-medium">
              লগইন পেজে ফিরে যান
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
