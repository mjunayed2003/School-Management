'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { apiClient } from '@/lib/api-client';
import { InactivityTracker } from '@/components/auth/inactivity-tracker';
import { PortalChildProvider, usePortalChild } from '@/lib/portal/portal-child-context';
import { PwaInstallBanner } from '@/components/portal/pwa-install-banner';
import { NotificationBellDropdown } from '@/components/notifications/notification-bell-dropdown';
import { RealtimeNotificationsProvider } from '@/lib/notifications/realtime-notifications-context';
import { registerServiceWorker, clearClientCachesAndStorage } from '@/lib/pwa/pwa-utils';

function PortalNavigationInner({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = rawPathname ?? '';
  const router = useRouter();
  const { setUser } = useAuth();
  const { branding } = useBranding();
  const { childrenList, activeChild, setActiveChildId, isGuardian } = usePortalChild();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    registerServiceWorker();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true }).catch(() => {});
    } finally {
      if (typeof window !== 'undefined') {
        document.cookie =
          'auth_role=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
        document.cookie =
          'platform_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
      }
      // CLEAR EVERYTHING on logout (caches, storage, service worker)
      await clearClientCachesAndStorage();
      setUser(null);
      router.push('/login');
    }
  };

  const navItems = [
    { href: '/portal', label: 'হোম', icon: '🏠', active: pathname === '/portal' },
    {
      href: '/portal/attendance',
      label: 'উপস্থিতি',
      icon: '📅',
      active: pathname.startsWith('/portal/attendance'),
    },
    {
      href: '/portal/fees',
      label: 'ফি ও বকেয়া',
      icon: '💳',
      active: pathname.startsWith('/portal/fees'),
    },
    {
      href: '/portal/results',
      label: 'ফলাফল',
      icon: '📝',
      active: pathname.startsWith('/portal/results'),
    },
    {
      href: '/portal/courses',
      label: 'অনলাইন কোর্স (LMS)',
      icon: '💻',
      active: pathname.startsWith('/portal/courses'),
    },
    {
      href: '/portal/online-exams',
      label: 'অনলাইন পরীক্ষা',
      icon: '📝',
      active: pathname.startsWith('/portal/online-exams'),
    },
    ...(isGuardian
      ? [
          {
            href: '/portal/guardian/progress',
            label: 'সন্তানের অগ্রগতি',
            icon: '📊',
            active: pathname.startsWith('/portal/guardian/progress'),
          },
        ]
      : []),
    {
      href: '/portal/homework',
      label: 'হোমওয়ার্ক',
      icon: '📚',
      active: pathname.startsWith('/portal/homework'),
    },
    {
      href: '/portal/notices',
      label: 'নোটিশ',
      icon: '📢',
      active: pathname.startsWith('/portal/notices'),
    },
    {
      href: '/portal/calendar',
      label: 'ক্যালেন্ডার',
      icon: '📆',
      active: pathname.startsWith('/portal/calendar'),
    },
    {
      href: '/portal/messaging',
      label: 'মেসেজিং',
      icon: '💬',
      active: pathname.startsWith('/portal/messaging'),
    },
    {
      href: '/portal/complaints',
      label: 'অভিযোগ সেল',
      icon: '⚖️',
      active: pathname.startsWith('/portal/complaints'),
    },
    {
      href: '/portal/feedback',
      label: 'মতামত',
      icon: '✍️',
      active: pathname.startsWith('/portal/feedback'),
    },
    {
      href: '/portal/welfare',
      label: 'স্বাস্থ্য ও সনদ',
      icon: '🏥',
      active: pathname.startsWith('/portal/welfare'),
    },
    {
      href: '/portal/kg',
      label: 'কেজি ও বিকাশ',
      icon: '🧸',
      active: pathname.startsWith('/portal/kg'),
    },
    {
      href: '/portal/madrasa',
      label: 'হিফজ ও ছাত্রাবাস',
      icon: '🕌',
      active: pathname.startsWith('/portal/madrasa'),
    },
    {
      href: '/portal/semester',
      label: 'কোর্স ও সিজিপিএ',
      icon: '🎓',
      active: pathname.startsWith('/portal/semester'),
    },
    {
      href: '/portal/form-fillup',
      label: 'ফরম ফিলাপ',
      icon: '📄',
      active: pathname.startsWith('/portal/form-fillup'),
    },
    {
      href: '/portal/timetable',
      label: 'ক্লাস রুটিন',
      icon: '⏰',
      active: pathname.startsWith('/portal/timetable'),
    },
    {
      href: '/portal/employee',
      label: 'এমপ্লয়ি পোর্টাল',
      icon: '💼',
      active: pathname.startsWith('/portal/employee'),
    },
    {
      href: '/portal/profile',
      label: 'প্রোফাইল',
      icon: '👤',
      active:
        pathname === '/portal/profile' ||
        pathname.startsWith('/portal/sessions') ||
        pathname.startsWith('/portal/notices'),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 sm:pb-0">
      <InactivityTracker enabled={false} />
      <PwaInstallBanner />

      {/* Offline Status Warning Banner */}
      {!isOnline && (
        <div className="bg-amber-500 text-white text-center py-1.5 px-4 text-xs font-semibold">
          ⚠️ ইন্টারনেট সংযোগ বিচ্ছিন্ন। আপনি অফলাইন মোডে আছেন।
        </div>
      )}

      {/* App Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/portal" className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-8 h-8 rounded-lg bg-brand-primary flex items-center justify-center font-bold text-white shadow-xs">
              {branding.shortName.charAt(0) || 'S'}
            </div>
            <div>
              <span className="font-bold text-slate-900 text-sm block leading-tight">
                {branding.shortName} পোর্টাল
              </span>
              <span className="text-[10px] text-slate-500 block">
                {isGuardian ? 'অভিভাবক ড্যাশবোর্ড' : 'শিক্ষার্থী ড্যাশবোর্ড'}
              </span>
            </div>
          </Link>

          {/* Children Switcher (if Guardian has multiple children) */}
          {isGuardian && childrenList.length > 1 && (
            <div className="flex items-center space-x-1.5 rtl:space-x-reverse bg-slate-100 p-1 rounded-xl">
              {childrenList.map((c) => {
                const isSelected = activeChild?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveChildId(c.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all min-h-[36px] ${
                      isSelected
                        ? 'bg-brand-primary text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.nameBn.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          )}

          {/* Right Controls: Live Bell (mobile + desktop) & Desktop Nav Links */}
          <div className="flex items-center space-x-3 rtl:space-x-reverse text-xs">
            <NotificationBellDropdown />
            <div className="hidden sm:flex items-center space-x-4 rtl:space-x-reverse">
              <Link
                href="/portal/notices"
                className="text-slate-600 hover:text-slate-900 font-medium"
              >
                নোটিশ
              </Link>
              <Link
                href="/portal/sessions"
                className="text-slate-600 hover:text-slate-900 font-medium"
              >
                ডিভাইস
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="text-rose-600 hover:text-rose-700 font-medium px-2 py-1 rounded-none hover:bg-rose-50"
              >
                লগআউট
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6">{children}</main>

      {/* Mobile-First Bottom Navigation Bar (PWA Style, min 48px tap targets) */}
      <nav
        aria-label="মোবাইল নেভিগেশন বার"
        className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 flex items-center justify-around h-16 shadow-lg px-2"
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center flex-1 py-1 h-full min-h-[48px] transition-colors ${
              item.active ? 'text-brand-primary font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="text-lg leading-none mb-1">{item.icon}</span>
            <span className="text-[10px] leading-none">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalChildProvider>
      <RealtimeNotificationsProvider>
        <PortalNavigationInner>{children}</PortalNavigationInner>
      </RealtimeNotificationsProvider>
    </PortalChildProvider>
  );
}
