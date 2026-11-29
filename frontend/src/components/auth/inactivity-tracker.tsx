'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { apiClient } from '../../lib/api-client';
import { toBengaliDigits } from '../../lib/i18n/formatters';

export interface InactivityTrackerProps {
  // Defaults: 15 minutes total, warning at 13 minutes (2 min warning window)
  idleTimeoutMs?: number;
  warningWindowMs?: number;
  onLogout?: () => void;
  enabled?: boolean;
}

export function InactivityTracker({
  idleTimeoutMs = 15 * 60 * 1000, // 15 mins
  warningWindowMs = 2 * 60 * 1000, // 2 mins warning
  onLogout,
  enabled = true,
}: InactivityTrackerProps) {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(
    Math.floor(warningWindowMs / 1000),
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const showWarningRef = useRef(showWarning);
  showWarningRef.current = showWarning;

  const handleLogout = useCallback(async () => {
    setShowWarning(false);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);

    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } catch {
      // Even if network fails, client must clear and redirect
    }

    if (onLogout) {
      onLogout();
    } else if (typeof window !== 'undefined') {
      document.cookie =
        'auth_role=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
      document.cookie =
        'platform_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
      window.dispatchEvent(new CustomEvent('auth:inactivity-logout'));
      const currentPath = window.location.pathname;
      const isPlatform = currentPath.startsWith('/platform');
      const targetBase = isPlatform ? '/platform/login' : '/login';
      const returnParam = `?returnUrl=${encodeURIComponent(currentPath)}&reason=inactivity&session_expired=1`;
      window.location.href = `${targetBase}${returnParam}`;
    }
  }, [onLogout]);

  const startWarningCountdown = useCallback(() => {
    setShowWarning(true);
    setSecondsRemaining(Math.max(1, Math.floor(warningWindowMs / 1000)));

    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    countdownIntervalRef.current = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          handleLogout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [warningWindowMs, handleLogout]);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowWarning(false);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);

    if (!enabled) return;

    const timeUntilWarning = Math.max(100, idleTimeoutMs - warningWindowMs);
    warningTimerRef.current = setTimeout(() => {
      startWarningCountdown();
    }, timeUntilWarning);
  }, [enabled, idleTimeoutMs, warningWindowMs, startWarningCountdown]);

  // Handle activity events
  useEffect(() => {
    if (!enabled) return;

    resetTimer();

    const activityEvents = ['mousemove', 'keydown', 'touchstart', 'scroll', 'click'];
    let throttleTimeout: NodeJS.Timeout | null = null;

    const onUserActivity = () => {
      // If warning modal is open, user must explicitly click "Stay Logged In"
      if (showWarningRef.current) return;

      if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          throttleTimeout = null;
          resetTimer();
        }, 1000); // Throttled to max once per second
      }
    };

    activityEvents.forEach((event) => {
      window.addEventListener(event, onUserActivity, { passive: true });
    });

    return () => {
      if (throttleTimeout) clearTimeout(throttleTimeout);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, onUserActivity);
      });
    };
  }, [enabled, resetTimer]);

  const handleStayLoggedIn = async () => {
    setIsRefreshing(true);
    try {
      // Ping refresh endpoint to renew httpOnly cookie
      await apiClient.post('/api/auth/refresh', {}, { skipAuthRefresh: true });
      resetTimer();
    } catch {
      // If refresh fails, session is already expired
      handleLogout();
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!enabled || !showWarning) return null;

  return (
    <Modal
      isOpen={showWarning}
      onClose={() => {}} // Cannot close by clicking outside
      closeOnBackdropClick={false}
      title="নিষ্ক্রিয়তার সতর্কতা"
      size="sm"
    >
      <div className="space-y-4">
        <div className="flex items-center space-x-3 rtl:space-x-reverse text-amber-600">
          <svg
            className="w-8 h-8 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div>
            <p className="text-sm text-slate-700 font-medium">আপনি অনেকক্ষণ নিষ্ক্রিয় রয়েছেন।</p>
            <p className="text-xs text-slate-500 mt-1">
              অ্যাকাউন্টের সুরক্ষার জন্য{' '}
              <span className="font-bold text-rose-600">{toBengaliDigits(secondsRemaining)}</span>{' '}
              সেকেন্ডের মধ্যে স্বয়ংক্রিয়ভাবে লগআউট করা হবে।
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-3 rtl:space-x-reverse pt-2">
          <Button variant="outline" size="sm" onClick={handleLogout}>
            এখনই লগআউট
          </Button>
          <Button variant="primary" size="sm" onClick={handleStayLoggedIn} isLoading={isRefreshing}>
            লগইন রাখুন
          </Button>
        </div>
      </div>
    </Modal>
  );
}
