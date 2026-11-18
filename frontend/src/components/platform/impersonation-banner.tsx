'use client';

import React, { useState, useEffect } from 'react';
import { usePlatformAuth } from '../../lib/platform/platform-context';
import { Button } from '../ui/button';

export function ImpersonationBanner() {
  const { impersonation, endImpersonation } = usePlatformAuth();
  const [timeLeftStr, setTimeLeftStr] = useState<string>('00:00');
  const [isEnding, setIsEnding] = useState<boolean>(false);

  useEffect(() => {
    if (!impersonation.isImpersonating || !impersonation.expiresAt) {
      return;
    }

    const updateTimer = () => {
      const now = Date.now();
      const remainingSec = Math.max(0, Math.floor((impersonation.expiresAt! - now) / 1000));

      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      setTimeLeftStr(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);

      if (remainingSec <= 0) {
        endImpersonation();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [impersonation.isImpersonating, impersonation.expiresAt, endImpersonation]);

  if (!impersonation.isImpersonating) {
    return null;
  }

  const handleEnd = async () => {
    setIsEnding(true);
    try {
      await endImpersonation();
    } finally {
      setIsEnding(false);
    }
  };

  return (
    <aside
      data-testid="impersonation-banner"
      role="alert"
      aria-label="সক্রিয় ইম্পারসনেশন সেশন ব্যানার"
      className="sticky top-0 z-50 w-full bg-amber-500 text-slate-950 font-sans shadow-md border-b-2 border-amber-600 px-4 py-2.5 transition-all duration-200"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
        {/* Warning Indicator & Details */}
        <div className="flex items-center space-x-3 rtl:space-x-reverse flex-wrap gap-y-1">
          <div className="flex items-center space-x-1.5 rtl:space-x-reverse font-bold text-amber-950">
            <span className="text-base animate-pulse">⚠️</span>
            <span className="uppercase tracking-wider">ইম্পারসনেশন সেশন চলছে</span>
          </div>

          <div className="h-4 w-px bg-amber-700 hidden sm:block" />

          {/* Tenant Name */}
          <span className="font-semibold text-slate-900 bg-amber-400/80 px-2 py-0.5 rounded">
            {impersonation.tenantName || impersonation.tenantId}
          </span>

          {/* Read-Only Indicator */}
          {impersonation.isReadOnly ? (
            <span
              data-testid="impersonation-readonly-badge"
              className="inline-flex items-center px-2 py-0.5 rounded font-bold bg-amber-950 text-amber-300 border border-amber-800"
            >
              🔒 শুধুমাত্র পাঠযোগ্য মোড (Read-Only Mode)
            </span>
          ) : (
            <span
              data-testid="impersonation-rw-badge"
              className="inline-flex items-center px-2 py-0.5 rounded font-bold bg-rose-900 text-rose-100 border border-rose-700 animate-pulse"
            >
              ⚠️ পূর্ণ নিয়ন্ত্রণ মোড (Write Mode)
            </span>
          )}

          {/* Reason */}
          {impersonation.reason && (
            <span className="text-slate-800 italic truncate max-w-xs sm:max-w-md">
              কারণ: &ldquo;{impersonation.reason}&rdquo;
            </span>
          )}
        </div>

        {/* Countdown Timer & End Button */}
        <div className="flex items-center space-x-4 rtl:space-x-reverse flex-shrink-0">
          <div className="flex items-center space-x-1.5 rtl:space-x-reverse font-mono text-xs font-bold bg-amber-600/30 px-2.5 py-1 rounded border border-amber-700/40">
            <span className="text-amber-950">অবশিষ্ট সময়:</span>
            <span data-testid="impersonation-countdown" className="text-slate-950 text-sm">
              {timeLeftStr}
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={handleEnd}
            disabled={isEnding}
            className="bg-rose-900 hover:bg-rose-950 text-white font-semibold text-xs px-3 py-1 shadow"
            data-testid="end-impersonation-btn"
          >
            {isEnding ? 'সমাপ্ত হচ্ছে...' : 'ইম্পারসনেশন সমাপ্ত করুন'}
          </Button>
        </div>
      </div>
    </aside>
  );
}
