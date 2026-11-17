'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../lib/auth/auth-context.js';
import { useBranding } from '../../lib/branding/branding-context.js';
import { apiClient } from '../../lib/api-client.js';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { branding } = useBranding();

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } finally {
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-6 rtl:space-x-reverse">
            <Link href="/portal" className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 rounded-lg bg-brand-primary flex items-center justify-center font-bold text-white shadow-sm">
                {branding.shortName.charAt(0)}
              </div>
              <span className="font-bold text-slate-900 text-sm">{branding.name} পোর্টাল</span>
            </Link>

            <nav className="hidden sm:flex items-center space-x-4 rtl:space-x-reverse text-sm font-medium">
              <Link
                href="/portal"
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  pathname === '/portal'
                    ? 'text-brand-primary font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                মূলপাতা
              </Link>
              <Link
                href="/portal/student"
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  pathname === '/portal/student'
                    ? 'text-brand-primary font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                শিক্ষার্থী প্রোফাইল
              </Link>
              <Link
                href="/portal/guardian"
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  pathname === '/portal/guardian'
                    ? 'text-brand-primary font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                অভিভাবক ড্যাশবোর্ড
              </Link>
            </nav>
          </div>

          <div className="flex items-center space-x-3 rtl:space-x-reverse text-xs">
            <span className="font-medium text-slate-700 hidden sm:inline">
              {user?.name || 'শিক্ষার্থী/অভিভাবক'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-rose-600 hover:text-rose-700 font-semibold px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50/50 hover:bg-rose-100 transition-colors"
            >
              লগআউট
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6">{children}</main>
    </div>
  );
}
