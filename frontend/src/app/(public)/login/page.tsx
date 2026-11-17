'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Button } from '../../../components/ui/index.js';
import { apiClient, ApiClientError } from '../../../lib/api-client.js';
import { useAuth } from '../../../lib/auth/auth-context.js';
import type { CurrentUser } from '../../../lib/auth/types.js';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get('returnUrl') || '';
  const reason = searchParams.get('reason');

  const { setUser } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    reason === 'inactivity' ? 'দীর্ঘক্ষণ নিষ্ক্রিয় থাকার কারণে লগআউট করা হয়েছে।' : null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!identifier.trim()) {
      errors.identifier = 'ইমেইল বা ফোন নম্বর প্রদান করুন';
    }
    if (!password) {
      errors.password = 'পাসওয়ার্ড প্রদান করুন';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);
    try {
      // Backend sets httpOnly SameSite cookies; NO tokens in localStorage/sessionStorage
      const response = await apiClient.post<{ user: CurrentUser }>('/api/auth/login', {
        identifier: identifier.trim(),
        password,
      });

      if (response && response.user) {
        setUser(response.user);

        // Redirect based on role or returnUrl
        if (returnUrl) {
          router.push(returnUrl);
        } else if (response.user.role === 'SUPER_ADMIN') {
          router.push('/platform');
        } else if (response.user.role === 'STUDENT' || response.user.role === 'GUARDIAN') {
          router.push('/portal');
        } else {
          router.push('/dashboard');
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        if (err.validationErrors) {
          const map: Record<string, string> = {};
          err.validationErrors.forEach((v) => {
            map[v.field] = v.message;
          });
          setFieldErrors(map);
        }
      } else {
        setErrorMessage('লগইন ব্যর্থ হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">লগইন</h1>
        <p className="text-sm text-slate-500 mt-1">আপনার অ্যাকাউন্টে প্রবেশ করতে তথ্য দিন</p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center space-x-2 rtl:space-x-reverse"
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="ইমেইল বা ফোন নম্বর"
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={fieldErrors.identifier}
          placeholder="admin@school.edu.bd বা 017XXXXXXXX"
          required
          autoComplete="username"
        />

        <Input
          label="পাসওয়ার্ড"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          placeholder="••••••••"
          required
          autoComplete="current-password"
        />

        <div className="flex items-center justify-between text-xs pt-1">
          <Link
            href="/reset"
            className="text-brand-primary hover:underline font-medium transition-colors"
          >
            পাসওয়ার্ড ভুলে গেছেন?
          </Link>
          <Link
            href="/admissions"
            className="text-slate-600 hover:text-slate-900 transition-colors"
          >
            ভর্তি আবেদন ফরম
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full mt-2"
          isLoading={isLoading}
        >
          প্রবেশ করুন
        </Button>
      </form>
    </div>
  );
}
