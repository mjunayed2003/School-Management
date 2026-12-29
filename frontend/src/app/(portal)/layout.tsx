'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { apiClient } from '@/lib/api-client';
import { InactivityTracker } from '@/components/auth/inactivity-tracker';
import { PortalChildProvider, usePortalChild } from '@/lib/portal/portal-child-context';
import { PwaInstallBanner } from '@/components/portal/pwa-install-banner';
import { NotificationBellDropdown } from '@/components/notifications/notification-bell-dropdown';
import {
  AlertTriangleIcon,
  BarChartIcon,
  BookOpenIcon,
  CalendarIcon,
  ClipboardCheckIcon,
  ClockIcon,
  CreditCardIcon,
  EditIcon,
  FileTextIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  HomeIcon,
  LaptopIcon,
  LockIcon,
  MegaphoneIcon,
  MenuIcon,
  MessageSquareIcon,
  SparklesIcon,
  TrendingUpIcon,
  UserIcon,
  XIcon,
} from '@/components/ui/icons';
import { RealtimeNotificationsProvider } from '@/lib/notifications/realtime-notifications-context';
import { BrandLogo } from '@/components/ui/brand-logo';
import { registerServiceWorker, clearClientCachesAndStorage } from '@/lib/pwa/pwa-utils';

type NavIconComponent = React.ComponentType<{ className?: string }>;

interface PortalNavItem {
  id: string;
  href: string;
  label: string;
  icon: NavIconComponent;
  section: 'OVERVIEW' | 'ACADEMICS' | 'FINANCE_COMM' | 'ACCOUNT';
  guardianOnly?: boolean;
  requiredFeature?: string;
  institutionTypes?: string[];
  matchPrefix?: boolean;
}

const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { id: 'home', href: '/portal', label: 'হোম', icon: HomeIcon, section: 'OVERVIEW' },
  {
    id: 'notices',
    href: '/portal/notices',
    label: 'নোটিশ বোর্ড',
    icon: MegaphoneIcon,
    section: 'OVERVIEW',
    matchPrefix: true,
  },
  {
    id: 'calendar',
    href: '/portal/calendar',
    label: 'একাডেমিক ক্যালেন্ডার',
    icon: CalendarIcon,
    section: 'OVERVIEW',
    matchPrefix: true,
  },
  {
    id: 'attendance',
    href: '/portal/attendance',
    label: 'উপস্থিতি',
    icon: CalendarIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'timetable',
    href: '/portal/timetable',
    label: 'ক্লাস রুটিন',
    icon: ClockIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'homework',
    href: '/portal/homework',
    label: 'হোমওয়ার্ক',
    icon: BookOpenIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'courses',
    href: '/portal/courses',
    label: 'অনলাইন কোর্স (LMS)',
    icon: LaptopIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'online-exams',
    href: '/portal/online-exams',
    label: 'অনলাইন পরীক্ষা',
    icon: ClipboardCheckIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'results',
    href: '/portal/results',
    label: 'ফলাফল ও মার্কশিট',
    icon: BarChartIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'guardian-progress',
    href: '/portal/guardian/progress',
    label: 'সন্তানের অগ্রগতি',
    icon: TrendingUpIcon,
    section: 'ACADEMICS',
    guardianOnly: true,
    matchPrefix: true,
  },
  {
    id: 'form-fillup',
    href: '/portal/form-fillup',
    label: 'ফরম ফিলাপ',
    icon: FileTextIcon,
    section: 'ACADEMICS',
    matchPrefix: true,
  },
  {
    id: 'semester',
    href: '/portal/semester',
    label: 'কোর্স ও সিজিপিএ',
    icon: GraduationCapIcon,
    section: 'ACADEMICS',
    requiredFeature: 'SEMESTER_SYSTEM',
    institutionTypes: ['COLLEGE', 'POLYTECHNIC'],
    matchPrefix: true,
  },
  {
    id: 'kg',
    href: '/portal/kg',
    label: 'কেজি ও বিকাশ',
    icon: SparklesIcon,
    section: 'ACADEMICS',
    requiredFeature: 'KG',
    institutionTypes: ['KG', 'SCHOOL'],
    matchPrefix: true,
  },
  {
    id: 'madrasa',
    href: '/portal/madrasa',
    label: 'হিফজ ও ছাত্রাবাস',
    icon: BookOpenIcon,
    section: 'ACADEMICS',
    requiredFeature: 'MADRASA',
    institutionTypes: ['MADRASA'],
    matchPrefix: true,
  },
  {
    id: 'fees',
    href: '/portal/fees',
    label: 'ফি ও বকেয়া',
    icon: CreditCardIcon,
    section: 'FINANCE_COMM',
    matchPrefix: true,
  },
  {
    id: 'messaging',
    href: '/portal/messaging',
    label: 'মেসেজিং',
    icon: MessageSquareIcon,
    section: 'FINANCE_COMM',
    matchPrefix: true,
  },
  {
    id: 'complaints',
    href: '/portal/complaints',
    label: 'অভিযোগ সেল',
    icon: AlertTriangleIcon,
    section: 'FINANCE_COMM',
    matchPrefix: true,
  },
  {
    id: 'feedback',
    href: '/portal/feedback',
    label: 'মতামত',
    icon: EditIcon,
    section: 'FINANCE_COMM',
    matchPrefix: true,
  },
  {
    id: 'welfare',
    href: '/portal/welfare',
    label: 'স্বাস্থ্য ও সনদ',
    icon: HeartPulseIcon,
    section: 'FINANCE_COMM',
    matchPrefix: true,
  },
  {
    id: 'profile',
    href: '/portal/profile',
    label: 'প্রোফাইল',
    icon: UserIcon,
    section: 'ACCOUNT',
  },
  {
    id: 'sessions',
    href: '/portal/sessions',
    label: 'সক্রিয় ডিভাইস',
    icon: LockIcon,
    section: 'ACCOUNT',
    matchPrefix: true,
  },
];

const SECTION_META: Array<{ key: PortalNavItem['section']; label: string }> = [
  { key: 'OVERVIEW', label: 'ওভারভিউ' },
  { key: 'ACADEMICS', label: 'একাডেমিক' },
  { key: 'FINANCE_COMM', label: 'ফি ও যোগাযোগ' },
  { key: 'ACCOUNT', label: 'অ্যাকাউন্ট' },
];

function PortalNavigationInner({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = rawPathname ?? '';
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { branding } = useBranding();
  const { childrenList, activeChild, setActiveChildId, isGuardian } = usePortalChild();
  const [isOnline, setIsOnline] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      await clearClientCachesAndStorage();
      setUser(null);
      router.push('/login');
    }
  };

  const visibleNavItems = useMemo(() => {
    const enabledFeatures = Array.isArray(user?.enabledFeatures)
      ? user.enabledFeatures.map((f) => f.toUpperCase())
      : null;
    const instType = user?.institutionType?.toUpperCase() ?? null;

    return PORTAL_NAV_ITEMS.filter((item) => {
      if (item.guardianOnly && !isGuardian) return false;
      if (item.requiredFeature && enabledFeatures && enabledFeatures.length > 0) {
        if (!enabledFeatures.includes(item.requiredFeature.toUpperCase())) {
          return false;
        }
      }
      if (item.institutionTypes && instType) {
        if (!item.institutionTypes.includes(instType)) {
          return false;
        }
      }
      return true;
    });
  }, [isGuardian, user?.enabledFeatures, user?.institutionType]);

  const groupedNav = useMemo(
    () =>
      SECTION_META.map((sec) => ({
        ...sec,
        items: visibleNavItems.filter((item) => item.section === sec.key),
      })).filter((g) => g.items.length > 0),
    [visibleNavItems],
  );

  const isItemActive = (item: PortalNavItem) =>
    item.matchPrefix
      ? pathname === item.href || pathname.startsWith(`${item.href}/`)
      : pathname === item.href;

  const activeNavItem = visibleNavItems.find((item) => isItemActive(item));

  const mobileBottomItems: Array<{
    href: string;
    label: string;
    icon: NavIconComponent;
    active: boolean;
  }> = [
    { href: '/portal', label: 'হোম', icon: HomeIcon, active: pathname === '/portal' },
    {
      href: '/portal/attendance',
      label: 'উপস্থিতি',
      icon: CalendarIcon,
      active: pathname.startsWith('/portal/attendance'),
    },
    {
      href: '/portal/fees',
      label: 'ফি',
      icon: CreditCardIcon,
      active: pathname.startsWith('/portal/fees'),
    },
    {
      href: '/portal/results',
      label: 'ফলাফল',
      icon: BarChartIcon,
      active: pathname.startsWith('/portal/results'),
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white text-slate-700">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-4 border-b border-slate-200/80 space-x-3 rtl:space-x-reverse">
        <BrandLogo
          src={branding.logoUrl}
          alt={branding.nameBn || branding.shortName || 'স্মার্ট এডুকেশন'}
          fallbackText={branding.shortName.charAt(0) || 'S'}
          className="w-12 h-12"
          testId="portal-brand-logo"
        />
        <div className="overflow-hidden">
          <span className="font-bold text-sm block leading-tight text-slate-900 truncate">
            {branding.nameBn || branding.shortName || 'স্মার্ট এডুকেশন'}
          </span>
          <span className="text-[11px] text-[#2E7D32] font-semibold block truncate">
            {isGuardian ? 'অভিভাবক পোর্টাল' : 'শিক্ষার্থী পোর্টাল'}
          </span>
        </div>
      </div>

      {/* Grouped Navigation Links */}
      <nav aria-label="পোর্টাল নেভিগেশন" className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {groupedNav.map((group) => (
          <div key={group.key}>
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(item);
                const IconComp = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-none text-[13px] transition-all min-h-[40px] ${
                      active
                        ? 'bg-[#2E7D32] text-white font-semibold shadow-2xs'
                        : 'text-slate-700 font-medium hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                    }`}
                  >
                    <IconComp
                      className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User & Logout Footer */}
      <div className="p-3.5 border-t border-slate-200/80 flex items-center justify-between text-xs bg-slate-50/70">
        <div className="flex items-center gap-2.5 overflow-hidden mr-2">
          <div className="w-8 h-8 rounded-none bg-[#2E7D32] text-white font-bold flex items-center justify-center text-xs shrink-0">
            {(activeChild?.nameBn || user?.name || 'U').charAt(0)}
          </div>
          <div className="overflow-hidden">
            <p className="font-semibold text-slate-900 truncate max-w-[115px]">
              {user?.name || activeChild?.nameBn || 'ব্যবহারকারী'}
            </p>
            <p className="text-[10px] text-[#2E7D32] font-semibold truncate">
              {isGuardian ? 'অভিভাবক' : 'শিক্ষার্থী'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="text-rose-600 hover:text-rose-700 font-semibold px-2.5 py-1.5 rounded-none hover:bg-rose-50 transition-colors flex-shrink-0"
        >
          লগআউট
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-slate-900 pb-20 md:pb-0">
      <InactivityTracker enabled={false} />
      <PwaInstallBanner />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200/80 flex-col flex-shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white text-slate-900 shadow-xl z-10">
            <div className="absolute top-2 right-2 rtl:right-auto rtl:left-2 z-20">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-none text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="মেনু বন্ধ করুন"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Offline Status Warning Banner */}
        {!isOnline && (
          <div className="bg-amber-500 text-white text-center py-1.5 px-4 text-xs font-semibold flex items-center justify-center gap-1.5">
            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
            <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন। আপনি অফলাইন মোডে আছেন।</span>
          </div>
        )}

        {/* Sticky Top Header */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-none text-slate-600 hover:text-slate-900 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="মেনু খুলুন"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {activeNavItem && activeNavItem.href !== '/portal'
                ? activeNavItem.label
                : isGuardian
                  ? 'অভিভাবক ড্যাশবোর্ড'
                  : 'শিক্ষার্থী ড্যাশবোর্ড'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 text-xs">
            {/* Children Switcher (if Guardian has multiple children) */}
            {isGuardian && childrenList.length > 1 && (
              <div className="flex items-center space-x-1 rtl:space-x-reverse bg-slate-100 p-1 rounded-none border border-slate-200">
                {childrenList.map((c) => {
                  const isSelected = activeChild?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveChildId(c.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-none transition-all min-h-[34px] ${
                        isSelected
                          ? 'bg-[#2E7D32] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-[#2E7D32]'
                      }`}
                    >
                      {c.nameBn.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            )}

            <span className="hidden lg:inline text-slate-400" suppressHydrationWarning>
              ঢাকা: {new Date().toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })}
            </span>
            <NotificationBellDropdown />
            <Link
              href="/portal/profile"
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-none border border-slate-200 bg-white hover:border-[#2E7D32] hover:bg-[#EDF7EE]/50 transition-colors"
            >
              <div className="w-6 h-6 rounded-none bg-[#2E7D32] text-white font-bold flex items-center justify-center text-xs">
                {(activeChild?.nameBn || user?.name || 'U').charAt(0)}
              </div>
              <span className="text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                {activeChild?.nameBn || user?.name || 'প্রোফাইল'}
              </span>
            </Link>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile-First Bottom Navigation Bar (5 clean tabs) */}
      <nav
        aria-label="মোবাইল নেভিগেশন বার"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 flex items-center justify-around h-16 shadow-lg px-2"
      >
        {mobileBottomItems.map((item) => {
          const IconComp = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center flex-1 py-1 h-full min-h-[48px] transition-colors ${
                item.active ? 'text-[#2E7D32] font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <IconComp className="w-5 h-5 mb-1" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center flex-1 py-1 h-full min-h-[48px] rounded-none text-slate-500 hover:text-[#2E7D32] transition-colors"
        >
          <MenuIcon className="w-5 h-5 mb-1" />
          <span className="text-[10px] leading-none">আরও</span>
        </button>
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
