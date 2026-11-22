'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PlatformProvider, usePlatformAuth } from '@/lib/platform/platform-context';
import { ImpersonationBanner } from '@/components/platform/impersonation-banner';
import { Button } from '@/components/ui/button';

export function PlatformLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isForbidden, remainingInactivityMs, logout } = usePlatformAuth();

  // If user is logged in as non-super-admin (e.g. TEACHER, ADMIN, GUARDIAN), show 403 Access Denied
  if (isForbidden) {
    return (
      <div
        data-testid="platform-forbidden-state"
        className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center"
      >
        <div className="max-w-md w-full bg-slate-900 border border-rose-900/60 p-8 rounded-2xl shadow-2xl space-y-4">
          <div className="w-16 h-16 bg-rose-950/80 border border-rose-800 text-rose-400 rounded-full flex items-center justify-center text-3xl mx-auto">
            🚫
          </div>
          <h2 className="text-xl font-bold text-white">অননুমোদিত এক্সেস (403 Forbidden)</h2>
          <p className="text-xs text-rose-300 leading-relaxed">
            এই প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন কনসোল শুধুমাত্র সুপার অ্যাডমিনিস্ট্রেটরদের জন্য সংরক্ষিত। আপনার বর্তমান
            একাউন্টে এই সুবিধা নেই।
          </p>
          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={logout}
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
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
    <div className="min-h-screen flex flex-col bg-slate-900 text-slate-100 font-sans">
      {/* Impersonation Banner: Always on top across all platform views */}
      <ImpersonationBanner />

      <div className="flex-1 flex overflow-hidden">
        {/* Super Admin Dark Sidebar */}
        <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col flex-shrink-0">
          <div className="h-16 flex items-center px-6 border-b border-slate-800 space-x-3 rtl:space-x-reverse">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-sm">
              ⚡
            </div>
            <div>
              <span className="font-bold text-sm block text-white">সুপার অ্যাডমিন</span>
              <span className="text-[10px] text-indigo-400 block font-mono">PLATFORM ROOT</span>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors space-x-2.5 rtl:space-x-reverse ${
                    isActive
                      ? 'bg-indigo-600 text-white font-semibold shadow'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Inactivity Timer Display & User Footer */}
          <div className="p-4 border-t border-slate-800 space-y-3">
            <div className="bg-slate-900/90 rounded-lg p-2.5 border border-slate-800 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <span>সেশন টাইমআউট:</span>
                <span
                  data-testid="platform-inactivity-timer"
                  className="font-mono text-amber-400 font-bold"
                >
                  {formattedInactivity}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 leading-tight">
                ১০ মিনিট নিষ্ক্রিয় থাকলে স্বয়ংক্রিয়ভাবে লগআউট হবে।
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <div className="truncate max-w-[120px]">
                <p className="font-semibold text-white truncate">{user?.name || 'Super Admin'}</p>
                <p className="text-[10px] text-indigo-400 font-mono">SUPER_ADMIN</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="text-rose-400 hover:text-rose-300 font-medium px-2 py-1 rounded hover:bg-slate-900 transition-colors"
                data-testid="platform-logout-btn"
              >
                লগআউট
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-900">
          <header className="h-16 bg-slate-950/80 border-b border-slate-800 px-6 flex items-center justify-between">
            <h1 className="text-base sm:text-lg font-bold text-white">প্ল্যাটফর্ম ম্যানেজমেন্ট কনসোল</h1>
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono flex items-center space-x-1.5 rtl:space-x-reverse">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>System Operational</span>
              </span>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <PlatformProvider>
      <PlatformLayoutInner>{children}</PlatformLayoutInner>
    </PlatformProvider>
  );
}
