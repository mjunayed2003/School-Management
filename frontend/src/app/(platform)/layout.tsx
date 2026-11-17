'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../lib/auth/auth-context.js';
import { apiClient } from '../../lib/api-client.js';

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } finally {
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-900 text-slate-100">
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
          <Link
            href="/platform"
            className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              pathname === '/platform'
                ? 'bg-indigo-600 text-white font-semibold'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            সার্বিক পরিস্থিতি
          </Link>
          <Link
            href="/platform/tenants"
            className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              pathname === '/platform/tenants'
                ? 'bg-indigo-600 text-white font-semibold'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            শিক্ষাপ্রতিষ্ঠান (Tenants)
          </Link>
        </nav>

        <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs">
          <div>
            <p className="font-semibold text-white truncate max-w-[120px]">
              {user?.name || 'Super Admin'}
            </p>
            <p className="text-[10px] text-indigo-400 font-mono">SUPER_ADMIN</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-rose-400 hover:text-rose-300 font-medium px-2 py-1 rounded hover:bg-slate-900 transition-colors"
          >
            লগআউট
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-900">
        <header className="h-16 bg-slate-950/80 border-b border-slate-800 px-6 flex items-center justify-between">
          <h1 className="text-lg font-bold text-white">প্ল্যাটফর্ম ম্যানেজমেন্ট কনসোল</h1>
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
            System Healthy
          </span>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
