'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../lib/auth/auth-context.js';
import { useBranding } from '../../lib/branding/branding-context.js';
import { filterNavItems } from '../../lib/auth/navigation.js';
import type { NavItem } from '../../lib/auth/types.js';
import { apiClient } from '../../lib/api-client.js';

const STAFF_NAV_ITEMS: NavItem[] = [
  { id: 'dash', titleKey: 'ড্যাশবোর্ড', href: '/dashboard' },
  { id: 'att', titleKey: 'উপস্থিতি', href: '/dashboard/attendance', permission: 'attendance.read' },
  { id: 'fin', titleKey: 'হিসাব ও ফি', href: '/dashboard/finance', permission: 'invoice.read' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { branding } = useBranding();

  const allowedNav = filterNavItems(STAFF_NAV_ITEMS, user?.permissions || [], user?.role);

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } finally {
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col flex-shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-slate-800 space-x-3 rtl:space-x-reverse">
          <div className="w-8 h-8 rounded-lg bg-brand-primary flex items-center justify-center font-bold text-white shadow-sm">
            {branding.shortName.charAt(0)}
          </div>
          <div>
            <span className="font-bold text-sm block leading-tight text-white">
              {branding.name}
            </span>
            <span className="text-[10px] text-slate-400 block">স্টাফ পোর্টাল</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {allowedNav.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-primary text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.titleKey}
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs">
          <div>
            <p className="font-semibold text-white truncate max-w-[120px]">
              {user?.name || 'স্টাফ'}
            </p>
            <p className="text-[11px] text-slate-400">{user?.role || 'TEACHER'}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-rose-400 hover:text-rose-300 font-medium px-2 py-1 rounded hover:bg-slate-800 transition-colors"
          >
            লগআউট
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-xs">
          <h1 className="text-lg font-bold text-slate-900">স্টাফ ম্যানেজমেন্ট ড্যাশবোর্ড</h1>
          <div className="text-xs text-slate-500">
            আজকের তারিখ: {new Date().toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
