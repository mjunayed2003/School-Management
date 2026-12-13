'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LockIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { ActiveSessionsCard } from './_components/ActiveSessionsCard';
import { ChangePasswordCard } from './_components/ChangePasswordCard';
import { TwoFactorCard } from './_components/TwoFactorCard';
import {
  AUTH_ME_ENDPOINT,
  CARD_CLASS,
  LOGOUT_ALL_ENDPOINT,
  SESSIONS_ENDPOINT,
  type SessionInfoItem,
} from './_components/types';

export default function SecuritySettingsPage() {
  const { user, isAuthenticated } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [sessions, setSessions] = useState<SessionInfoItem[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(isAuthenticated);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const loadSecurityState = useCallback(async () => {
    if (!isAuthenticated) {
      setIsLoadingSessions(false);
      return;
    }
    setIsLoadingSessions(true);
    try {
      const [meRes, sessionsRes] = await Promise.allSettled([
        apiClient.get<{ user?: { twoFactorEnabled?: boolean }; twoFactorEnabled?: boolean }>(
          AUTH_ME_ENDPOINT,
        ),
        apiClient.get<{ sessions?: SessionInfoItem[] }>(SESSIONS_ENDPOINT),
      ]);

      if (meRes.status === 'fulfilled') {
        const enabled = Boolean(
          meRes.value?.user?.twoFactorEnabled ?? meRes.value?.twoFactorEnabled,
        );
        setTwoFactorEnabled(enabled);
      }
      if (sessionsRes.status === 'fulfilled') {
        setSessions(Array.isArray(sessionsRes.value?.sessions) ? sessionsRes.value.sessions : []);
      } else {
        setSessions([]);
      }
    } finally {
      setIsLoadingSessions(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadSecurityState();
  }, [loadSecurityState]);

  const handleRefreshSessions = () => {
    clearApiCache(SESSIONS_ENDPOINT);
    clearApiCache(AUTH_ME_ENDPOINT);
    void loadSecurityState();
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      await apiClient.delete(`${SESSIONS_ENDPOINT}/${sessionId}`);
      clearApiCache(SESSIONS_ENDPOINT);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogoutAll = async () => {
    setSigningOutAll(true);
    try {
      await apiClient.post(LOGOUT_ALL_ENDPOINT, {});
      clearApiCache();
      setSessions([]);
    } finally {
      setSigningOutAll(false);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className={`${CARD_CLASS} p-8 text-center space-y-2 max-w-xl mx-auto`}>
        <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
          <LockIcon className="w-5 h-5 text-slate-600" />
        </div>
        <h1 className="text-base font-bold text-slate-900">
          {bi('Authentication Required', 'লগইন প্রয়োজন')}
        </h1>
        <p className="text-xs text-slate-500">
          {bi(
            'Please sign in to manage your password, 2FA, and active sessions.',
            'পাসওয়ার্ড, ২FA ও সক্রিয় সেশন পরিচালনার জন্য অনুগ্রহ করে সাইন-ইন করুন।',
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className={`${CARD_CLASS} p-5 flex items-start gap-3`}>
        <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
          <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {bi('Account Security, 2FA & Sessions', 'অ্যাকাউন্ট নিরাপত্তা, ২FA ও সেশন')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Manage your password, Two-Factor Authentication, and signed-in devices',
              'আপনার পাসওয়ার্ড, ২-ফ্যাক্টর অথেন্টিকেশন ও সাইন-ইন করা ডিভাইস পরিচালনা করুন',
            )}
          </p>
        </div>
      </div>

      <ChangePasswordCard bi={bi} onPasswordChanged={handleRefreshSessions} />

      <TwoFactorCard
        twoFactorEnabled={twoFactorEnabled}
        bi={bi}
        onStatusChanged={setTwoFactorEnabled}
      />

      <ActiveSessionsCard
        sessions={sessions}
        isLoading={isLoadingSessions}
        revokingId={revokingId}
        signingOutAll={signingOutAll}
        dateLocale={dateLocale}
        bi={bi}
        onRefresh={handleRefreshSessions}
        onRevokeSession={(id) => void handleRevokeSession(id)}
        onLogoutAll={() => void handleLogoutAll()}
      />
    </div>
  );
}
