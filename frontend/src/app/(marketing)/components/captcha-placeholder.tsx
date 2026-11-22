'use client';

import React, { useState } from 'react';

interface CaptchaPlaceholderProps {
  onVerify: (token: string) => void;
  isVerified: boolean;
}

export function CaptchaPlaceholder({ onVerify, isVerified }: CaptchaPlaceholderProps) {
  const [loading, setLoading] = useState(false);

  const handleCheck = () => {
    if (isVerified || loading) return;
    setLoading(true);
    // Simulate brief client-side anti-bot verification challenge
    setTimeout(() => {
      setLoading(false);
      onVerify('valid-test-captcha-token');
    }, 400);
  };

  return (
    <div
      role="region"
      aria-label="Anti-bot CAPTCHA verification"
      className="p-3.5 bg-slate-50 border border-slate-300 rounded-xl flex items-center justify-between max-w-sm"
    >
      <div className="flex items-center space-x-3">
        <button
          type="button"
          onClick={handleCheck}
          disabled={isVerified || loading}
          aria-label="Verify you are human"
          className={`w-6 h-6 rounded border flex items-center justify-center transition-all ${
            isVerified
              ? 'bg-emerald-600 border-emerald-600 text-white cursor-default'
              : 'bg-white border-slate-400 hover:border-emerald-600 cursor-pointer'
          }`}
        >
          {loading && (
            <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          )}
          {isVerified && (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </button>
        <span className="text-xs font-semibold text-slate-800">
          {isVerified ? 'যাচাই সম্পন্ন হয়েছে (Verified)' : 'আমি রোবট নই (I am not a robot)'}
        </span>
      </div>

      <div className="flex flex-col items-center">
        <span className="text-[10px] text-slate-400 font-medium">Smart Shield</span>
        <span className="text-[8px] text-slate-400">Anti-Bot Protection</span>
      </div>
    </div>
  );
}
