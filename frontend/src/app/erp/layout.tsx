'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
  ShieldAlert,
  Lock,
  ArrowRight,
} from 'lucide-react';

interface CurrentUser {
  name: string;
  role: 'PRINCIPAL' | 'TEACHER' | 'ACCOUNTANT' | 'LIBRARIAN' | 'RECEPTIONIST' | 'BRANCH_MANAGER' | 'SUPER_ADMIN';
  roleName: string;
  schoolName: string;
  subdomain: string;
  schoolId: string;
}

export default function ErpLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);

  const [user, setUser] = useState<CurrentUser>({
    name: 'প্রফেসর এ. কে. আজাদ',
    role: 'PRINCIPAL',
    roleName: 'অধ্যক্ষ (Principal)',
    schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
    subdomain: 'ideal',
    schoolId: 'sch-demo-ideal-01',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('user_info');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed) {
          setUser((prev) => ({
            ...prev,
            ...parsed,
            role: parsed.role || 'PRINCIPAL',
            roleName: parsed.roleName || (parsed.role === 'TEACHER' ? 'শিক্ষক' : 'অধ্যক্ষ'),
          }));
        }
      }
    } catch (e) {
      // fallback
    }
  }, []);

  const handleSwitchRole = (newRole: CurrentUser['role']) => {
    let newUserData: CurrentUser;
    switch (newRole) {
      case 'TEACHER':
        newUserData = {
          name: 'জনাব রফিকুল ইসলাম',
          role: 'TEACHER',
          roleName: 'সিনিয়র শিক্ষক (Teacher)',
          schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/teacher');
        break;
      case 'ACCOUNTANT':
        newUserData = {
          name: 'জনাব এম. এ. হাসান',
          role: 'ACCOUNTANT',
          roleName: 'প্রধান হিসাবরক্ষক (Accountant)',
          schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/accountant');
        break;
      case 'LIBRARIAN':
        newUserData = {
          name: 'জনাব এ. টি. এম. শামসুল হক',
          role: 'LIBRARIAN',
          roleName: 'লাইব্রেরিয়ান (Librarian)',
          schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/librarian');
        break;
      case 'RECEPTIONIST':
        newUserData = {
          name: 'ফারহানা আক্তার',
          role: 'RECEPTIONIST',
          roleName: 'ফ্রন্ট ডেস্ক এক্সিকিউটিভ',
          schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/receptionist');
        break;
      case 'BRANCH_MANAGER':
        newUserData = {
          name: 'জনাব সাজ্জাদ হোসাইন',
          role: 'BRANCH_MANAGER',
          roleName: 'শাখা প্রধান ও ম্যানেজার',
          schoolName: 'আইডিয়াল স্কুল (বনশ্রী শাখা)',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/branch-manager');
        break;
      default:
        newUserData = {
          name: 'প্রফেসর এ. কে. আজাদ',
          role: 'PRINCIPAL',
          roleName: 'অধ্যক্ষ (Principal)',
          schoolName: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
          subdomain: 'ideal',
          schoolId: 'sch-demo-ideal-01',
        };
        router.push('/erp/dashboard');
        break;
    }

    setUser(newUserData);
    localStorage.setItem('user_info', JSON.stringify(newUserData));
    setRoleSwitcherOpen(false);
  };

  // Role Permissions Mapping for Route Isolation
  const rolePermissions: Record<string, string[]> = {
    PRINCIPAL: ['*'],
    SUPER_ADMIN: ['*'],
    TEACHER: [
      '/erp/teacher',
      '/erp/attendance',
      '/erp/exam',
      '/erp/ai',
      '/erp/kindergarten',
      '/erp/madrasa',
      '/erp/college',
    ],
    ACCOUNTANT: [
      '/erp/accountant',
      '/erp/finance',
    ],
    LIBRARIAN: [
      '/erp/librarian',
      '/erp/operations',
    ],
    RECEPTIONIST: [
      '/erp/receptionist',
    ],
    BRANCH_MANAGER: [
      '/erp/branch-manager',
      '/erp/dashboard',
      '/erp/attendance',
      '/erp/operations',
    ],
  };

  const isRouteAllowed = () => {
    if (user.role === 'PRINCIPAL' || user.role === 'SUPER_ADMIN') return true;
    const allowed = rolePermissions[user.role] || [];
    return allowed.some((route) => pathname.startsWith(route));
  };

  // Filter Menu Sections Based on Logged In Role
  const rawMenuSections = [
    {
      title: 'মূল ড্যাশবোর্ড',
      roles: ['PRINCIPAL', 'SUPER_ADMIN', 'BRANCH_MANAGER'],
      items: [
        { name: 'অধ্যক্ষ ওভারভিউ', href: '/erp/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'প্রতিষ্ঠান বিশেষ স্যুট (All-in-One)',
      roles: ['PRINCIPAL', 'SUPER_ADMIN', 'TEACHER'],
      items: [
        { name: '🧸 কিন্ডারগার্টেন ও প্রি-স্কুল', href: '/erp/kindergarten', icon: Baby, badge: 'KG' },
        { name: '🕌 মাদ্রাসা ও হিফজ ট্র্যাকার', href: '/erp/madrasa', icon: Moon, badge: 'মাদ্রাসা' },
        { name: '🎓 কলেজ ও এইচএসসি বোর্ড', href: '/erp/college', icon: GraduationCap, badge: 'কলেজ' },
      ],
    },
    {
      title: 'আমার দায়িত্বপ্রাপ্ত প্যানেল',
      items: [
        { name: 'শিক্ষক প্যানেল', href: '/erp/teacher', icon: UserCheck, roles: ['TEACHER', 'PRINCIPAL'] },
        { name: 'হিসাবরক্ষক ড্যাশবোর্ড', href: '/erp/accountant', icon: Receipt, roles: ['ACCOUNTANT', 'PRINCIPAL'] },
        { name: 'লাইব্রেরিয়ান প্যানেল', href: '/erp/librarian', icon: BookOpen, roles: ['LIBRARIAN', 'PRINCIPAL'] },
        { name: 'রিসেপশন ও ভিজিটর ডেস্ক', href: '/erp/receptionist', icon: Users, roles: ['RECEPTIONIST', 'PRINCIPAL'] },
        { name: 'ব্রাঞ্চ ম্যানেজার প্যানেল', href: '/erp/branch-manager', icon: Building2, roles: ['BRANCH_MANAGER', 'PRINCIPAL'] },
      ],
    },
    {
      title: 'কোর একাডেমিক ও স্টুডেন্ট',
      roles: ['PRINCIPAL', 'TEACHER', 'BRANCH_MANAGER'],
      items: [
        { name: 'স্মার্ট ও বায়োমেট্রিক হাজিরা', href: '/erp/attendance', icon: CalendarCheck },
        { name: 'পরীক্ষা ও ফলাফল (GPA ৫.০০)', href: '/erp/exam', icon: BarChart3 },
      ],
    },
    {
      title: 'ফি ও হিসাবরক্ষণ',
      roles: ['PRINCIPAL', 'ACCOUNTANT'],
      items: [
        { name: 'ফি কালেকশন ও অ্যাকাউন্টিং', href: '/erp/finance', icon: CreditCard },
      ],
    },
    {
      title: 'অপারেশনস ও লজিস্টিকস',
      roles: ['PRINCIPAL', 'LIBRARIAN', 'BRANCH_MANAGER'],
      items: [
        { name: 'অপারেশনস (GPS, লাইব্রেরি, ক্যান্টিন)', href: '/erp/operations', icon: Bus },
      ],
    },
    {
      title: 'AI পাওয়ার-আপস',
      roles: ['PRINCIPAL', 'TEACHER'],
      items: [
        { name: 'গুগল জেমিনি AI স্টুডিও', href: '/erp/ai', icon: Sparkles, badge: 'AI Pro' },
      ],
    },
  ];

  // Dynamically filter sections and items according to current role
  const menuSections = rawMenuSections
    .filter((sec) => !sec.roles || sec.roles.includes(user.role))
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((item: any) => !item.roles || item.roles.includes(user.role)),
    }))
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex font-sans antialiased">
      {/* Desktop Sidebar - PeopleDesk Style Clean White */}
      <aside className="hidden lg:flex w-72 flex-col bg-white border-r border-slate-200/90 shadow-[1px_0_4px_rgba(0,0,0,0.02)] shrink-0 z-30">
        {/* Brand & Active School Indicator (Tenant Isolation Showcase) */}
        <div className="p-5 border-b border-slate-100 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
            <School className="w-6 h-6 text-white" />
          </div>
          <div className="overflow-hidden">
            <h2 className="font-bold text-sm text-slate-900 truncate tracking-tight">{user.schoolName}</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-medium text-slate-500 font-mono truncate">
                {user.subdomain}.schoolos.app
              </span>
            </div>
            <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 w-fit">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span>আইসোলেটেড ডাটাবেজ</span>
            </div>
          </div>
        </div>

        {/* Navigation Sections (Role-filtered) */}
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

        {/* User Profile Card & Role Indicator */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                {user.name.slice(0, 2)}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                <p className="text-[11px] text-indigo-600 font-semibold truncate">{user.roleName}</p>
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
        {/* Top Navbar */}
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

          <div className="flex items-center gap-3">
            {/* 1-Click Role Switcher Dropdown (For Easy RBAC Testing) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setRoleSwitcherOpen(!roleSwitcherOpen)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-indigo-600" />
                <span>রোল: {user.roleName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {roleSwitcherOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 animate-fadeIn space-y-1">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    রোল আইসোলেশন টেস্ট করুন:
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('PRINCIPAL')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>🏫 অধ্যক্ষ (Principal - Full)</span>
                    {user.role === 'PRINCIPAL' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('TEACHER')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>👨‍🏫 শিক্ষক (Teacher)</span>
                    {user.role === 'TEACHER' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('ACCOUNTANT')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>💼 হিসাবরক্ষক (Accountant)</span>
                    {user.role === 'ACCOUNTANT' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('LIBRARIAN')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>📚 লাইব্রেরিয়ান (Librarian)</span>
                    {user.role === 'LIBRARIAN' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('RECEPTIONIST')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>🛎️ রিসেপশনিস্ট (Front Desk)</span>
                    {user.role === 'RECEPTIONIST' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRole('BRANCH_MANAGER')}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span>🏢 ব্রাঞ্চ ম্যানেজার (Branch)</span>
                    {user.role === 'BRANCH_MANAGER' && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200/80 transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>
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

        {/* Page Content Body with RBAC Route Guard */}
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!isRouteAllowed() ? (
            /* Access Denied (HTTP 403 Forbidden) Display */
            <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-sm text-center space-y-5 animate-fadeIn">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold uppercase tracking-wider">
                  HTTP 403 • অ্যাক্সেস সংরক্ষিত
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                  অননুমোদিত প্রবেশাধিকার (Permission Denied)
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  আপনার লগইনকৃত ভূমিকা: <span className="font-bold text-slate-800">{user.roleName}</span>।
                  সিস্টেম নিরাপত্তা ও প্রাইভেসি বিধিমালার কারণে আপনার রোলের জন্য এই প্যানেলের ডেটা দেখা বা এডিট করার অনুমতি নেই।
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
                <p className="text-slate-600">
                  প্রতিষ্ঠান: <span className="font-semibold text-slate-900">{user.schoolName}</span>
                </p>
                <p className="text-slate-600">
                  লগইন ইউজার: <span className="font-semibold text-slate-900">{user.name}</span>
                </p>
                <p className="text-slate-500 font-mono text-[11px]">
                  ডাটাবেজ আইসোলেশন: <span className="text-emerald-700 font-bold">লকড ({user.schoolId})</span>
                </p>
              </div>

              <Link
                href={
                  user.role === 'TEACHER'
                    ? '/erp/teacher'
                    : user.role === 'ACCOUNTANT'
                    ? '/erp/accountant'
                    : user.role === 'LIBRARIAN'
                    ? '/erp/librarian'
                    : user.role === 'RECEPTIONIST'
                    ? '/erp/receptionist'
                    : user.role === 'BRANCH_MANAGER'
                    ? '/erp/branch-manager'
                    : '/erp/dashboard'
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors"
              >
                <span>আপনার দায়িত্বপ্রাপ্ত প্যানেলে ফিরে যান</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
