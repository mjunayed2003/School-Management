'use client';

import React, { useMemo } from 'react';
import clsx from 'clsx';
import { useDashboardI18n, type DashboardLocale } from '../../lib/i18n/dashboard-i18n';

export interface PasswordRule {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: number; // 0 to 4
  level: 'weak' | 'fair' | 'good' | 'strong';
  label: string;
  rules: PasswordRule[];
  isCommon: boolean;
  isValid: boolean;
}

const COMMON_PASSWORDS = new Set([
  '1234567890',
  '12345678901',
  'password123',
  'password1234',
  'admin12345',
  'admin123456',
  'administrator',
  'bangladesh1',
  'bangladesh123',
  'dhakaschool',
  'school12345',
  'student1234',
  'teacher1234',
  'principal12',
  'qwerty12345',
  'qwertyuiop',
  'welcome1234',
  'changeme123',
]);

export function evaluatePasswordStrength(
  password: string,
  locale: DashboardLocale = 'bn',
): PasswordStrengthResult {
  const isBn = locale === 'bn';
  const trimmed = password || '';
  const lower = trimmed.toLowerCase();
  const isCommon = COMMON_PASSWORDS.has(lower);

  const rules: PasswordRule[] = [
    {
      id: 'length',
      label: isBn
        ? 'কমপক্ষে ১০ অক্ষর (১২+ অক্ষর বাঞ্ছনীয়)'
        : 'At least 10 characters (12+ recommended)',
      met: trimmed.length >= 10,
    },
    {
      id: 'uppercase',
      label: isBn
        ? 'কমপক্ষে একটি বড় হাতের অক্ষর (A-Z)'
        : 'At least one uppercase letter (A-Z)',
      met: /[A-Z]/.test(trimmed),
    },
    {
      id: 'lowercase',
      label: isBn
        ? 'কমপক্ষে একটি ছোট হাতের অক্ষর (a-z)'
        : 'At least one lowercase letter (a-z)',
      met: /[a-z]/.test(trimmed),
    },
    {
      id: 'number',
      label: isBn ? 'কমপক্ষে একটি সংখ্যা (০-৯)' : 'At least one number (0-9)',
      met: /[0-9]/.test(trimmed),
    },
    {
      id: 'special',
      label: isBn
        ? 'কমপক্ষে একটি বিশেষ চিহ্ন (@, #, $, %, ইত্যাদি)'
        : 'At least one special character (@, #, $, %, etc.)',
      met: /[^A-Za-z0-9]/.test(trimmed),
    },
  ];

  const metCount = rules.filter((r) => r.met).length;

  let score = 0;
  if (trimmed.length >= 10 && !isCommon) {
    if (metCount === 5 && trimmed.length >= 12) {
      score = 4;
    } else if (metCount >= 4) {
      score = 3;
    } else if (metCount >= 3) {
      score = 2;
    } else {
      score = 1;
    }
  } else if (trimmed.length > 0) {
    score = 1;
  }

  const levels: Array<{ level: 'weak' | 'fair' | 'good' | 'strong'; label: string }> = [
    { level: 'weak', label: isBn ? 'খুব দুর্বল' : 'Very Weak' },
    { level: 'weak', label: isBn ? 'দুর্বল' : 'Weak' },
    { level: 'fair', label: isBn ? 'মোটামুটি' : 'Fair' },
    { level: 'good', label: isBn ? 'ভালো' : 'Good' },
    { level: 'strong', label: isBn ? 'অত্যন্ত শক্তিশালী' : 'Very Strong' },
  ];

  const currentLevel = levels[score] || levels[0]!;

  return {
    score,
    level: currentLevel.level,
    label: currentLevel.label,
    rules,
    isCommon,
    isValid: metCount === 5 && !isCommon && trimmed.length >= 10,
  };
}

export function PasswordStrengthMeter({ password }: { password?: string }) {
  const { locale, bi } = useDashboardI18n();
  const result = useMemo(
    () => evaluatePasswordStrength(password || '', locale),
    [password, locale],
  );

  if (!password) {
    return (
      <div className="text-xs text-slate-500 mt-2 space-y-1">
        <p className="font-medium text-slate-700">
          {bi('Password Security Guidelines:', 'পাসওয়ার্ডের নিরাপত্তা নির্দেশিকা:')}
        </p>
        <ul className="list-disc list-inside space-y-0.5 text-slate-500">
          <li>
            {bi('Minimum 10 characters (12+ recommended)', 'কমপক্ষে ১০ অক্ষর (১২+ অক্ষর সুপারিশকৃত)')}
          </li>
          <li>
            {bi(
              'Mix of uppercase, lowercase, numbers & special characters',
              'বড় হাত, ছোট হাত, সংখ্যা ও বিশেষ চিহ্নের মিশ্রণ',
            )}
          </li>
        </ul>
      </div>
    );
  }

  const scoreBarColors = [
    'bg-slate-200',
    'bg-rose-500',
    'bg-amber-500',
    'bg-sky-500',
    'bg-emerald-500',
  ];

  return (
    <div className="space-y-3 mt-2.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
      {/* Strength Bar */}
      <div>
        <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
          <span className="text-slate-600">
            {bi('Password Strength:', 'পাসওয়ার্ডের নিরাপত্তা মাত্রা:')}
          </span>
          <span
            className={clsx(
              'font-semibold',
              result.score === 1 && 'text-rose-600',
              result.score === 2 && 'text-amber-600',
              result.score === 3 && 'text-sky-600',
              result.score === 4 && 'text-emerald-600',
            )}
          >
            {result.label}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 h-1.5">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={clsx(
                'rounded-full transition-all duration-300',
                step <= result.score ? scoreBarColors[result.score] : 'bg-slate-200',
              )}
            />
          ))}
        </div>
      </div>

      {result.isCommon && (
        <div className="p-2 rounded bg-rose-100 text-rose-800 text-xs font-medium">
          {bi(
            '⚠️ This password is too common and insecure. Please choose a different password.',
            '⚠️ এই পাসওয়ার্ডটি অত্যন্ত প্রচলিত ও অনিরাপদ। অনুগ্রহ করে একটি ভিন্ন পাসওয়ার্ড তৈরি করুন।',
          )}
        </div>
      )}

      {/* Rules Checklist */}
      <div className="space-y-1 text-xs">
        {result.rules.map((rule) => (
          <div
            key={rule.id}
            className={clsx(
              'flex items-center space-x-1.5 rtl:space-x-reverse transition-colors',
              rule.met ? 'text-emerald-700 font-medium' : 'text-slate-500',
            )}
          >
            <span className="text-sm leading-none">{rule.met ? '✓' : '○'}</span>
            <span>{rule.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
