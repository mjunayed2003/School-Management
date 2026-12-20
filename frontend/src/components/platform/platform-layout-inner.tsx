'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { ImpersonationBanner } from '@/components/platform/impersonation-banner';
import { Button } from '@/components/ui/button';
import { apiClient, clearApiCache } from '@/lib/api-client';

interface PlatformLayoutInnerProps {
  children: React.ReactNode;
  initialPendingAppsCount?: number | null;
  initialPendingSmsTopupsCount?: number | null;
  countsHydratedFromServer?: boolean;
}

export function PlatformLayoutInner({
  children,
  initialPendingAppsCount = null,
  initialPendingSmsTopupsCount = null,
  countsHydratedFromServer = false,
}: PlatformLayoutInnerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isForbidden, remainingInactivityMs, enableInactivityTimeout, logout } =
    usePlatformAuth();
  const [headerSearch, setHeaderSearch] = useState('');

  const pageTitleMap: Record<string, string> = {
    '/platform': 'Dashboard',
    '/platform/tenants': 'শিক্ষাপ্রতিষ্ঠান (Tenants)',
    '/platform/onboarding': 'আবেদন ও অনবোর্ডিং',
    '/platform/subscriptions': 'সাবস্ক্রিপশন ও বিলিং',
    '/platform/invoices': 'ইনভয়েস অনুমোদন',
    '/platform/sms-topups': 'SMS টপ-আপ অনুমোদন',
    '/platform/support': 'সাপোর্ট কিউ (SLA)',
    '/platform/plans': 'প্ল্যান ও প্যাকেজ',
    '/platform/usage': 'ব্যবহার ও মেট্রিক্স',
    '/platform/audit': 'প্ল্যাটফর্ম অডিট লগ',
  };
  const currentPageTitle = pageTitleMap[pathname] || 'Dashboard';

  const [pendingAppsCount, setPendingAppsCount] = useState<number | null>(initialPendingAppsCount);
  const [pendingSmsTopupsCount, setPendingSmsTopupsCount] = useState<number | null>(
    initialPendingSmsTopupsCount,
  );
  const totalPendingAlerts = (pendingAppsCount ?? 0) + (pendingSmsTopupsCount ?? 0);

  const fetchPendingCounts = useCallback(async (bustCache = false) => {
    try {
      if (bustCache) {
        clearApiCache('/api/v1/platform/applications');
        clearApiCache('/api/v1/platform/sms-topup-requests');
      }
      const [appsRes, smsTopupsRes] = await Promise.allSettled([
        apiClient.get<{
          items?: Array<{ status: string }>;
          pagination?: { total: number };
        }>('/api/v1/platform/applications?status=PENDING&limit=1', { skipAuthRefresh: true }),
        apiClient.get<{
          summary?: { pendingCount: number };
        }>('/api/v1/platform/sms-topup-requests?status=PENDING&limit=1', {
          skipAuthRefresh: true,
        }),
      ]);
      if (appsRes.status === 'fulfilled' && appsRes.value?.pagination?.total !== undefined) {
        setPendingAppsCount(appsRes.value.pagination.total);
      }
      if (
        smsTopupsRes.status === 'fulfilled' &&
        smsTopupsRes.value?.summary?.pendingCount !== undefined
      ) {
        setPendingSmsTopupsCount(smsTopupsRes.value.summary.pendingCount);
      }
    } catch {
      // Ignore fallback
    }
  }, []);

  useEffect(() => {
    if (pathname === '/platform/login' || isForbidden) {
      return;
    }
    if (!countsHydratedFromServer) {
      void fetchPendingCounts(false);
    }

    const handleCountsChanged = () => {
      void fetchPendingCounts(true);
    };
    window.addEventListener('platform:counts-changed', handleCountsChanged);
    return () => {
      window.removeEventListener('platform:counts-changed', handleCountsChanged);
    };
  }, [countsHydratedFromServer, fetchPendingCounts, isForbidden, pathname]);

  // On login page, render full screen without the platform sidebar/header
  if (pathname === '/platform/login') {
    return <>{children}</>;
  }

  // If user is logged in as non-super-admin (e.g. TEACHER, ADMIN, GUARDIAN), show 403 Access Denied
  if (isForbidden) {
    return (
      <div
        data-testid="platform-forbidden-state"
        className="min-h-screen bg-[#f4f7fc] flex flex-col items-center justify-center p-6 text-center"
      >
        <div className="max-w-md w-full bg-white border border-rose-200 p-8 rounded-3xl shadow-xl shadow-rose-950/5 space-y-4">
          <div className="w-16 h-16 bg-rose-50 border border-rose-200 text-rose-600 rounded-full flex items-center justify-center text-3xl mx-auto shadow-xs">
            🚫
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">অননুমোদিত এক্সেস (403 Forbidden)</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            এই প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন কনসোল শুধুমাত্র সুপার অ্যাডমিনিস্ট্রেটরদের জন্য সংরক্ষিত। আপনার বর্তমান
            একাউন্টে এই সুবিধা নেই।
          </p>
          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={logout}
              className="border-slate-300 text-slate-700 hover:bg-slate-50 font-bold rounded-xl"
            >
              লগআউট করে প্রস্থান করুন
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Format inactivity countdown for display (MM:SS)
  const remainingMinutes = Math.floor(remainingInactivityMs / (60 * 1000));
  const remainingSeconds = Math.floor((remainingInactivityMs % (60 * 1000)) / 1000);
  const formattedInactivity = `${String(remainingMinutes).padStart(2, '0')}:${String(
    remainingSeconds,
  ).padStart(2, '0')}`;

  const mainNavItems = [
    {
      href: '/platform',
      label: 'ড্যাশবোর্ড (Dashboard)',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      href: '/platform/tenants',
      label: 'শিক্ষাপ্রতিষ্ঠান (Tenants)',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M3 21h18M3 7v14M21 7v14M6 11h4M6 15h4M14 11h4M14 15h4M12 3l9 4H3l9-4z" />
        </svg>
      ),
    },
    {
      href: '/platform/onboarding',
      label: 'আবেদন ও অনবোর্ডিং',
      badge:
        pendingAppsCount !== null && pendingAppsCount > 0
          ? pendingAppsCount.toLocaleString('bn-BD')
          : undefined,
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
          <path d="M9 14l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: '/platform/subscriptions',
      label: 'সাবস্ক্রিপশন ও বিলিং',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      ),
    },
    {
      href: '/platform/invoices',
      label: 'ইনভয়েস অনুমোদন',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      ),
    },
    {
      href: '/platform/sms-topups',
      label: 'SMS টপ-আপ অনুমোদন',
      badge:
        pendingSmsTopupsCount !== null && pendingSmsTopupsCount > 0
          ? pendingSmsTopupsCount.toLocaleString('bn-BD')
          : undefined,
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      ),
    },
  ];

  const secondaryNavItems = [
    {
      href: '/platform/support',
      label: 'সাপোর্ট কিউ (SLA)',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      href: '/platform/plans',
      label: 'প্ল্যান ও প্যাকেজ',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
    },
    {
      href: '/platform/usage',
      label: 'ব্যবহার ও মেট্রিক্স',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
      ),
    },
    {
      href: '/platform/audit',
      label: 'প্ল্যাটফর্ম অডিট লগ',
      icon: (
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f7fc] text-slate-800 font-sans">
      {/* Impersonation Banner: Always on top across all platform views */}
      <ImpersonationBanner />

      <div className="flex-1 flex overflow-hidden">
        {/* Modern Super Admin Sidebar Matching Image Style */}
        <aside className="w-64 bg-white border-r border-slate-200/70 flex flex-col flex-shrink-0 shadow-sm z-20">
          {/* Logo Header */}
          <div className="h-20 flex items-center px-6 border-b border-slate-100 space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l2.4 7.2h7.6l-6 4.8 2.4 7.2-6.4-4.8-6.4 4.8 2.4-7.2-6-4.8h7.6z" />
              </svg>
            </div>
            <div>
              <span className="font-black text-lg block text-slate-900 tracking-tight">
                Smart Education
              </span>
              <span className="text-[10px] text-blue-600 block font-mono font-bold tracking-wider">
                ADMIN CONSOLE
              </span>
            </div>
          </div>

          <nav className="flex-1 px-4 py-5 space-y-6 overflow-y-auto">
            {/* Primary Menu Group */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase px-3 block mb-2">
                MENU
              </span>
              {mainNavItems.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center space-x-3 rtl:space-x-reverse truncate">
                      <span className={isActive ? 'text-white' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isActive ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Profile & System Settings Group */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase px-3 block mb-2">
                SYSTEM & PROFILE
              </span>
              {secondaryNavItems.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center space-x-3 rtl:space-x-reverse px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Inactivity Timer Display & User Footer */}
          <div className="p-4 border-t border-slate-100 space-y-3 bg-[#fbfcfe]">
            <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/60 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-slate-600">
                <span className="font-medium text-[10px]">
                  {enableInactivityTimeout ? 'নিষ্ক্রিয়তা কাউন্টডাউন:' : 'সেশন স্থিতি:'}
                </span>
                <span
                  data-testid="platform-inactivity-timer"
                  className={`font-mono font-bold text-xs ${
                    enableInactivityTimeout ? 'text-blue-600' : 'text-emerald-600'
                  }`}
                >
                  {enableInactivityTimeout ? formattedInactivity : 'সক্রিয় (সীমাহীন)'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center space-x-2.5 rtl:space-x-reverse truncate max-w-[140px]">
                <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-200 text-blue-700 font-bold flex items-center justify-center text-xs flex-shrink-0">
                  {user?.name ? user.name.slice(0, 1).toUpperCase() : 'S'}
                </div>
                <div className="truncate">
                  <p className="font-bold text-slate-800 text-xs truncate">
                    {user?.name || 'Super Admin'}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium">Platform Root</p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-[11px] font-bold px-2 py-1 rounded-lg transition-colors border border-rose-200"
                data-testid="platform-logout-btn"
              >
                লগআউট
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#f4f7fc]">
          {/* Top Modern Header with Search and Profile */}
          <header className="h-20 bg-white border-b border-slate-200/70 px-8 flex items-center justify-between shadow-xs">
            {/* Title on left */}
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  {currentPageTitle}
                </h1>
                <span className="text-[10px] text-blue-600 bg-blue-50 border border-blue-100 font-bold px-2 py-0.5 rounded-full">
                  সুপার অ্যাডমিন
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                <span>প্ল্যাটফর্ম ম্যানেজমেন্ট কনসোল</span>
              </p>
            </div>

            {/* Right Controls: Search, Notifications, Avatar */}
            <div className="flex items-center space-x-4 rtl:space-x-reverse">
              {/* Rounded Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = headerSearch.trim();
                  router.push(
                    q ? `/platform/tenants?search=${encodeURIComponent(q)}` : '/platform/tenants',
                  );
                }}
                className="hidden sm:flex items-center relative"
              >
                <svg
                  className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="প্রতিষ্ঠান খুঁজুন..."
                  className="bg-[#f8fafd] border border-slate-200/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all w-56"
                />
              </form>

              {/* Action Buttons: Support Messages, Pending Notifications */}
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Link
                  href="/platform/support"
                  className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/60 flex items-center justify-center text-slate-500 transition-colors"
                  title="সাপোর্ট কিউ (Support)"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </Link>
                <Link
                  href={
                    (pendingSmsTopupsCount ?? 0) > 0 && (pendingAppsCount ?? 0) === 0
                      ? '/platform/sms-topups'
                      : '/platform/onboarding?tab=applications'
                  }
                  className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/60 flex items-center justify-center text-slate-500 relative transition-colors"
                  title="পেন্ডিং আবেদন ও টপ-আপ নোটিফিকেশন"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {totalPendingAlerts > 0 && (
                    <span className="w-2 h-2 rounded-full bg-blue-600 absolute top-2 right-2 ring-2 ring-white" />
                  )}
                </Link>
              </div>

              {/* User Profile Chip */}
              <div className="flex items-center space-x-3 rtl:space-x-reverse pl-2 border-l border-slate-200">
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-sm shadow-blue-500/30">
                  {user?.name ? user.name.slice(0, 1).toUpperCase() : 'S'}
                </div>
                <div className="hidden md:block text-left">
                  <span className="text-xs font-bold text-slate-900 block leading-tight">
                    {user?.name || 'Super Administrator'}
                  </span>
                  <span className="text-[10px] text-slate-400 block font-medium">
                    Administrator
                  </span>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
