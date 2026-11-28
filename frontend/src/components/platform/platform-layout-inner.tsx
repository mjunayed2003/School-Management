'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { ImpersonationBanner } from '@/components/platform/impersonation-banner';
import { Button } from '@/components/ui/button';

export function PlatformLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isForbidden, remainingInactivityMs, logout } = usePlatformAuth();

  // On login page, render full screen without the platform sidebar/header
  if (pathname === '/platform/login') {
    return <>{children}</>;
  }

  // If user is logged in as non-super-admin (e.g. TEACHER, ADMIN, GUARDIAN), show 403 Access Denied
  if (isForbidden) {
    return (
      <div
        data-testid="platform-forbidden-state"
        className="min-h-screen bg-gradient-to-b from-[#fbf8f2] via-white to-[#f6f2ea] flex flex-col items-center justify-center p-6 text-center"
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

  const navItems = [
    { href: '/platform', label: 'সার্বিক পরিস্থিতি (Overview)', icon: '📊' },
    { href: '/platform/tenants', label: 'শিক্ষাপ্রতিষ্ঠান (Tenants)', icon: '🏫' },
    { href: '/platform/subscriptions', label: 'সাবস্ক্রিপশন তালিকা', icon: '💳' },
    { href: '/platform/invoices', label: 'ইনভয়েস ও পেমেন্ট অনুমোদন', icon: '📑' },
    { href: '/platform/onboarding', label: 'অনবোর্ডিং ও ডেমো ম্যানেজার', icon: '🚀' },
    { href: '/platform/support', label: 'সাপোর্ট কিউ ও এসএলএ', icon: '🎧' },
    { href: '/platform/plans', label: 'প্ল্যান ও ভার্সন হিস্ট্রি', icon: '⚙️' },
    { href: '/platform/usage', label: 'ব্যবহার ও পরিসংখ্যান', icon: '📈' },
    { href: '/platform/audit', label: 'প্ল্যাটফর্ম অডিট লগ', icon: '🛡️' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#fbf9f5] text-slate-900 font-sans">
      {/* Impersonation Banner: Always on top across all platform views */}
      <ImpersonationBanner />

      <div className="flex-1 flex overflow-hidden">
        {/* Super Admin Light Theme Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col flex-shrink-0 shadow-sm">
          <div className="h-16 flex items-center px-6 border-b border-slate-200/80 space-x-3 rtl:space-x-reverse bg-[#fcfaf6]">
            <div className="w-8 h-8 rounded-xl bg-[#fce5b8] border border-[#f3ce8e] flex items-center justify-center font-bold text-amber-950 shadow-xs">
              ⚡
            </div>
            <div>
              <span className="font-extrabold text-sm block text-slate-900">সুপার অ্যাডমিন</span>
              <span className="text-[10px] text-amber-800 block font-mono font-bold tracking-wider">
                PLATFORM ROOT
              </span>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all space-x-2.5 rtl:space-x-reverse ${
                    isActive
                      ? 'bg-[#fce5b8] text-slate-900 font-bold border border-[#f3ce8e] shadow-xs'
                      : 'text-slate-600 hover:bg-amber-50/60 hover:text-slate-900'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Inactivity Timer Display & User Footer */}
          <div className="p-4 border-t border-slate-200/80 space-y-3 bg-[#fcfaf6]">
            <div className="bg-[#faf6ee] rounded-xl p-3 border border-amber-200/70 text-[11px] space-y-1 shadow-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="font-medium">সেশন টাইমআউট:</span>
                <span
                  data-testid="platform-inactivity-timer"
                  className="font-mono text-amber-900 font-extrabold text-xs"
                >
                  {formattedInactivity}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-tight">
                ১০ মিনিট নিষ্ক্রিয় থাকলে স্বয়ংক্রিয়ভাবে লগআউট হবে।
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <div className="truncate max-w-[120px]">
                <p className="font-bold text-slate-900 truncate">{user?.name || 'Super Admin'}</p>
                <p className="text-[10px] text-amber-800 font-mono font-bold">SUPER_ADMIN</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold px-2.5 py-1 rounded-lg transition-colors border border-rose-200/70"
                data-testid="platform-logout-btn"
              >
                লগআউট
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#fbf9f5]">
          <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-6 flex items-center justify-between shadow-xs">
            <div className="flex items-center space-x-2.5 rtl:space-x-reverse">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                প্ল্যাটফর্ম ম্যানেজমেন্ট কনসোল
              </h1>
            </div>
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <span className="text-xs px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-medium flex items-center space-x-1.5 rtl:space-x-reverse shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-semibold">System Operational</span>
              </span>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gradient-to-b from-[#fbf8f2] via-[#fbf9f5] to-[#f6f2ea] text-slate-800">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
