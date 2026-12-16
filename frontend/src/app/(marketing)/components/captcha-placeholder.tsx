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
    setTimeout(() => {
      setLoading(false);
      onVerify('valid-test-captcha-token');
    }, 400);
  };

  return (
    <div
      role="region"
      aria-label="Anti-bot CAPTCHA verification"
      className="p-3.5 bg-[#F9FAFB] border border-slate-300 rounded flex items-center justify-between max-w-sm"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleCheck}
          disabled={isVerified || loading}
          aria-label="Verify you are human"
          className={`w-5 h-5 rounded-sm border flex items-center justify-center transition-colors ${
            isVerified
              ? 'bg-[#1B5E20] border-[#1B5E20] text-white cursor-default'
              : 'bg-white border-slate-400 hover:border-[#1B5E20] cursor-pointer'
          }`}
        >
          {loading ? (
            <div className="w-3 h-3 border-2 border-[#1B5E20] border-t-transparent rounded-full animate-spin" />
          ) : null}
          {isVerified ? (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M5 13l4 4L19 7"
              />
            </svg>
          ) : null}
        </button>
        <span className="text-xs font-semibold text-slate-800">
          {isVerified ? 'যাচাই সম্পন্ন হয়েছে (Verified)' : 'আমি রোবট নই (I am not a robot)'}
        </span>
      </div>

      <div className="text-right">
        <span className="text-[10px] font-mono text-slate-500 block">Smart Shield</span>
        <span className="text-[9px] text-slate-400 block">Anti-Bot Check</span>
      </div>
    </div>
  );
}
