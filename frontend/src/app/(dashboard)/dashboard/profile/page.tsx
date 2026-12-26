'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LockIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { clearClientCachesAndStorage } from '@/lib/pwa/pwa-utils';

interface AuthMeResponse {
  user?: {
    id?: string;
    email?: string | null;
    fullName?: string | null;
    name?: string | null;
    role?: string | null;
    status?: string | null;
    twoFactorEnabled?: boolean;
  };
  twoFactorEnabled?: boolean;
}

export default function DashboardProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, setUser } = useAuth();
  const { branding } = useBranding();
  const { locale, setLocale, bi } = useDashboardI18n();

  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(
    Boolean((user as { twoFactorEnabled?: boolean } | null)?.twoFactorEnabled),
  );
  const [accountStatus, setAccountStatus] = useState<string>('ACTIVE');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    void apiClient
      .get<AuthMeResponse>('/api/v1/auth/me')
      .then((res) => {
        if (!active || !res) return;
        const enabled = Boolean(res.user?.twoFactorEnabled ?? res.twoFactorEnabled);
        setTwoFactorEnabled(enabled);
        if (res.user?.status) {
          setAccountStatus(res.user.status);
        }
      })
      .catch(() => {
        // Keep existing session details if background refresh fails
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } finally {
      await clearClientCachesAndStorage();
      setUser(null);
      router.push('/login');
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="bg-white border border-slate-200 p-8 text-center space-y-2 max-w-xl mx-auto">
        <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
          <LockIcon className="w-5 h-5 text-slate-600" />
        </div>
        <h1 className="text-base font-bold text-slate-900">
          {bi('Authentication Required', 'লগইন প্রয়োজন')}
        </h1>
        <p className="text-xs text-slate-500">
          {bi('Please sign in to view your profile.', 'আপনার প্রোফাইল দেখতে অনুগ্রহ করে সাইন-ইন করুন।')}
        </p>
      </div>
    );
  }

  const displayName = user.name || user.email || bi('Staff', 'স্টাফ');
  const initials = displayName.charAt(0).toUpperCase();
  const activeBranch =
    user.branches?.find((b) => b.id === user.activeBranchId) || user.branches?.[0];
  const branchLabel = activeBranch
    ? locale === 'bn'
      ? activeBranch.nameBn || activeBranch.nameEn
      : activeBranch.nameEn || activeBranch.nameBn
    : bi('Main Campus', 'মূল ক্যাম্পাস');
  const institutionName =
    locale === 'bn'
      ? branding.nameBn || branding.name || 'স্মার্ট এডুকেশন'
      : branding.nameEn || branding.name || 'Smart Education';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header Summary Card */}
      <div className="bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-full bg-[#2E7D32] text-white font-bold text-xl flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {displayName}
                </h1>
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200">
                  {user.role || 'STAFF'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5">
                {user.email || bi('No email linked', 'কোনো ইমেইল যুক্ত নেই')}
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/settings/security"
            className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold transition-colors text-center shrink-0"
          >
            {bi('Security & Password', 'নিরাপত্তা ও পাসওয়ার্ড')}
          </Link>
        </div>

        {/* Account Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5 pt-5 border-t border-slate-100 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] text-slate-500 font-medium">
              {bi('Institution', 'শিক্ষাপ্রতিষ্ঠান')}
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
              {institutionName}
            </p>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] text-slate-500 font-medium">
              {bi('Active Campus / Branch', 'সক্রিয় শাখা / ক্যাম্পাস')}
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
              {branchLabel}
              {activeBranch?.code ? ` (${activeBranch.code})` : ''}
            </p>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] text-slate-500 font-medium">
              {bi('Account Status', 'অ্যাকাউন্ট স্ট্যাটাস')}
            </p>
            <p className="text-sm font-semibold text-emerald-700 mt-0.5">{accountStatus}</p>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] text-slate-500 font-medium">
              {bi('Two-Factor Authentication (2FA)', 'টু-ফ্যাক্টর নিরাপত্তা (2FA)')}
            </p>
            <p
              className={`text-sm font-semibold mt-0.5 ${
                twoFactorEnabled ? 'text-emerald-700' : 'text-slate-700'
              }`}
            >
              {twoFactorEnabled ? bi('Enabled', 'চালু আছে') : bi('Disabled', 'বন্ধ আছে')}
            </p>
          </div>
        </div>
      </div>

      {/* Security & Preferences Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-emerald-200 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Password & 2FA Settings', 'পাসওয়ার্ড ও ২FA সেটিংস')}
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {bi(
                  'Change your password, enable or disable 2FA, and review active devices.',
                  'পাসওয়ার্ড পরিবর্তন করুন, ২FA চালু বা বন্ধ করুন এবং সক্রিয় ডিভাইস দেখুন।',
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/settings/security"
              className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
            >
              {bi('Manage Security', 'নিরাপত্তা পরিচালনা')} &rarr;
            </Link>
            <Link
              href="/dashboard/settings/sessions"
              className="px-3.5 py-2 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              {bi('Active Sessions', 'সক্রিয় সেশন')}
            </Link>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Dashboard Language', 'ড্যাশবোর্ডের ভাষা')}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Choose your preferred display language for the admin dashboard.',
                'অ্যাডমিন ড্যাশবোর্ডের জন্য আপনার পছন্দের ভাষা নির্বাচন করুন।',
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`py-2 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                locale === 'en'
                  ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLocale('bn')}
              className={`py-2 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                locale === 'bn'
                  ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </div>

      {/* Sign Out Bar */}
      <div className="bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{bi('Sign Out', 'লগআউট')}</p>
          <p className="text-xs text-slate-500">
            {bi(
              'Sign out of your account on this browser and clear local cache.',
              'এই ব্রাউজার থেকে আপনার অ্যাকাউন্ট লগআউট করুন।',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void handleLogout();
          }}
          disabled={isLoggingOut}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          {isLoggingOut ? bi('Signing out...', 'লগআউট হচ্ছে...') : bi('Logout', 'লগআউট')}
        </button>
      </div>
    </div>
  );
}
