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
  Search,
  ChevronDown,
  Building2,
  BookOpen,
  Receipt,
  Users,
  ShieldCheck,
  Briefcase,
  Baby,
  Moon,
} from 'lucide-react';

export default function ErpLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuSections = [
    {
      title: 'মূল ড্যাশবোর্ড',
      items: [
        { name: 'অধ্যক্ষ ওভারভিউ', href: '/erp/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'প্রতিষ্ঠান বিশেষ স্যুট (All-in-One)',
      items: [
        { name: '🧸 কিন্ডারগার্টেন ও প্রি-স্কুল', href: '/erp/kindergarten', icon: Baby, badge: 'KG' },
        { name: '🕌 মাদ্রাসা ও হিফজ ট্র্যাকার', href: '/erp/madrasa', icon: Moon, badge: 'মাদ্রাসা' },
        { name: '🎓 কলেজ ও এইচএসসি বোর্ড', href: '/erp/college', icon: GraduationCap, badge: 'কলেজ' },
      ],
    },
    {
      title: 'রোল-বেজড প্যানেল',
      items: [
        { name: 'শিক্ষক প্যানেল', href: '/erp/teacher', icon: UserCheck },
        { name: 'হিসাবরক্ষক ড্যাশবোর্ড', href: '/erp/accountant', icon: Receipt },
        { name: 'লাইব্রেরিয়ান প্যানেল', href: '/erp/librarian', icon: BookOpen },
        { name: 'রিসেপশন ও ভিজিটর ডেস্ক', href: '/erp/receptionist', icon: Users },
        { name: 'ব্রাঞ্চ ম্যানেজার প্যানেল', href: '/erp/branch-manager', icon: Building2 },
      ],
    },
    {
      title: 'কোর একাডেমিক ও স্টুডেন্ট',
      items: [
        { name: 'স্মার্ট ও বায়োমেট্রিক হাজিরা', href: '/erp/attendance', icon: CalendarCheck },
        { name: 'পরীক্ষা ও ফলাফল (GPA ৫.০০)', href: '/erp/exam', icon: BarChart3 },
        { name: 'ফি কালেকশন ও অ্যাকাউন্টিং', href: '/erp/finance', icon: CreditCard },
      ],
    },
    {
      title: 'অপারেশনস ও লজিস্টিকস',
      items: [
        { name: 'অপারেশনস (GPS, লাইব্রেরি, ক্যান্টিন)', href: '/erp/operations', icon: Bus },
      ],
    },
    {
      title: 'AI পাওয়ার-আপস',
      items: [
        { name: 'গুগল জেমিনি AI স্টুডিও', href: '/erp/ai', icon: Sparkles, badge: 'AI Pro' },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex font-sans antialiased">
      {/* Desktop Sidebar - PeopleDesk Style Clean White */}
      <aside className="hidden lg:flex w-72 flex-col bg-white border-r border-slate-200/90 shadow-[1px_0_4px_rgba(0,0,0,0.02)] shrink-0 z-30">
        {/* Brand & Active School Indicator */}
        <div className="p-5 border-b border-slate-100 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
            <School className="w-6 h-6 text-white" />
          </div>
          <div className="overflow-hidden">
            <h2 className="font-bold text-sm text-slate-900 truncate tracking-tight">আইডিয়াল স্কুল অ্যান্ড কলেজ</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-medium text-slate-500 font-mono truncate">ideal.schoolos.app</span>
            </div>
          </div>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 px-4 py-5 space-y-6 overflow-y-auto">
          {menuSections.map((sec, sIdx) => (
            <div key={sIdx} className="space-y-1.5">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {sec.title}
              </p>
              <div className="space-y-1">
                {sec.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100/80 font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon
                          className={`w-4 h-4 transition-colors ${
                            isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                          }`}
                        />
                        <span>{item.name}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* External Public & Portal Links */}
          <div className="pt-4 border-t border-slate-100 space-y-1">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              পাবলিক ভিউ ও সেলফ সার্ভিস
            </p>
            <Link
              href="/public-school"
              target="_blank"
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-sky-500" />
              <span>পাবলিক স্কুল ওয়েবসাইট</span>
            </Link>
            <Link
              href="/portal"
              target="_blank"
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <GraduationCap className="w-4 h-4 text-emerald-500" />
              <span>প্যারেন্ট ও স্টুডেন্ট পোর্টাল</span>
            </Link>
          </div>
        </nav>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                আজ
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-slate-900 truncate">প্রফেসর এ. কে. আজাদ</p>
                <p className="text-[11px] text-slate-500 truncate">অধ্যক্ষ (Principal)</p>
              </div>
            </div>
            <Link
              href="/login"
              className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
              title="লগআউট"
            >
              <LogOut className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar - Clean White PeopleDesk Header */}
        <header className="h-16 bg-white border-b border-slate-200/90 px-6 flex items-center justify-between sticky top-0 z-20 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Quick Search */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 w-72">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="রোল, শিক্ষার্থী বা মেনু সার্চ করুন..."
                className="bg-transparent border-none outline-none text-xs w-full text-slate-800 placeholder-slate-400"
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-400">
                ⌘K
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Academic Session Pill */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>সেশন ২০২৬ • প্রভাতী ও দিবা শিফট</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200/80 transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>

            {/* User Profile Mini */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                P
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-slate-900 leading-tight">School Admin</p>
                <p className="text-[10px] text-emerald-600 font-semibold">অনলাইন</p>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs flex">
            <div className="w-72 max-w-[85vw] bg-white h-full flex flex-col p-4 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                    <School className="w-4 h-4" />
                  </div>
                  <span className="font-bold text-xs text-slate-900">SchoolOS মেনু</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-3 space-y-4">
                {menuSections.map((sec, sIdx) => (
                  <div key={sIdx} className="space-y-1">
                    <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {sec.title}
                    </p>
                    {sec.items.map((item) => {
                      const isActive = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700 font-bold'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <item.icon className="w-4 h-4" />
                          <span>{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Page Content Body */}
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
