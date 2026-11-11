'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  GraduationCap,
  LayoutDashboard,
  CalendarCheck,
  BarChart3,
  CreditCard,
  Bus,
  Sparkles,
  ExternalLink,
  LogOut,
  Bell,
  Menu,
  X,
  School,
  UserCheck,
} from 'lucide-react';

export default function ErpLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigation = [
    { name: 'ওভারভিউ ড্যাশবোর্ড', href: '/erp/dashboard', icon: LayoutDashboard },
    { name: 'স্মার্ট ও বায়োমেট্রিক হাজিরা', href: '/erp/attendance', icon: CalendarCheck },
    { name: 'পরীক্ষা ও ফলাফল (GPA ৫.০০)', href: '/erp/exam', icon: BarChart3 },
    { name: 'ফি কালেকশন ও হিসাববিজ্ঞান', href: '/erp/finance', icon: CreditCard },
    { name: 'অপারেশনস (GPS, লাইব্রেরি, ক্যান্টিন)', href: '/erp/operations', icon: Bus },
    { name: 'গুগল জেমিনি AI স্টুডিও', href: '/erp/ai', icon: Sparkles, badge: 'AI' },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-slate-950 border-r border-slate-800 shrink-0">
        {/* Brand & Active School Indicator */}
        <div className="p-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <School className="w-5 h-5 text-white" />
            </div>
            <div className="overflow-hidden">
              <h2 className="font-extrabold text-sm text-white truncate">আইডিয়াল স্কুল অ্যান্ড কলেজ</h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[11px] text-slate-400 font-mono">ideal.schoolos.app</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <item.icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <div className="pt-4 border-t border-slate-800 mt-4">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              পাবলিক ও সেলফ সার্ভিস ভিউ
            </div>
            <Link
              href="/public-school"
              target="_blank"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-900 transition-all"
            >
              <ExternalLink className="w-4 h-4 text-sky-400" />
              <span>পাবলিক স্কুল ওয়েবসাইট</span>
            </Link>
            <Link
              href="/portal"
              target="_blank"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-900 transition-all"
            >
              <GraduationCap className="w-4 h-4 text-emerald-400" />
              <span>স্টুডেন্ট ও প্যারেন্ট পোর্টাল</span>
            </Link>
          </div>
        </nav>

        {/* User Badge & Logout */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60">
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">প্রফেসর এ. কে. আজাদ</p>
                <p className="text-[10px] text-indigo-400 font-medium truncate">অধ্যক্ষ (Principal)</p>
              </div>
            </div>
            <Link href="/login" className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors" title="লগআউট">
              <LogOut className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main App Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-slate-800 bg-slate-950/80 backdrop-blur px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden text-slate-400 hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                সেশন ২০২৬ • প্রভাতী ও দিবা শিফট
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              className="relative p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            </button>
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-white">বাংলাদেশ স্ট্যান্ডার্ড টাইম</p>
              <p className="text-[11px] text-slate-400 font-mono">ঢাকা, বাংলাদেশ</p>
            </div>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

