'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Building,
  Users,
  Coins,
  ArrowUpRight,
  TrendingUp,
  Search,
  ExternalLink,
  Plus,
  RefreshCw,
  ArrowLeft,
  CheckCircle,
} from 'lucide-react';

export default function SuperAdminConsole() {
  const [search, setSearch] = useState('');
  const [impersonating, setImpersonating] = useState<string | null>(null);

  const stats = [
    { label: 'মোট সক্রিয় স্কুল (Tenants)', value: '৪৭ টি', change: '+৪ এই মাসে', icon: Building, color: 'text-indigo-400' },
    { label: 'সর্বমোট শিক্ষার্থী এনরোল্ড', value: '২৮,৪৫০ জন', change: '+১,২০০ জন', icon: Users, color: 'text-emerald-400' },
    { label: 'মাসিক রিকারিং রেভিনিউ (MRR)', value: '৳ ২,৪৭,০০০', change: '+১৫%', icon: TrendingUp, color: 'text-sky-400' },
    { label: 'প্ল্যাটফর্ম SMS ক্রেডিট স্টক', value: '১,৪৫,০০০ টি', change: 'গ্রিনওয়েব গেটওয়ে', icon: Coins, color: 'text-amber-400' },
  ];

  const schools = [
    {
      id: 'sch-1',
      name: 'আইডিয়াল স্কুল অ্যান্ড কলেজ',
      subdomain: 'ideal',
      plan: 'Enterprise',
      students: 2890,
      limit: 'আনলিমিটেড',
      status: 'ACTIVE',
      smsBalance: 12500,
    },
    {
      id: 'sch-2',
      name: 'ভিকারুননিসা নূন স্কুল অ্যান্ড কলেজ',
      subdomain: 'viqarunnisa',
      plan: 'Enterprise',
      students: 3100,
      limit: 'আনলিমিটেড',
      status: 'ACTIVE',
      smsBalance: 18400,
    },
    {
      id: 'sch-3',
      name: 'উত্তরা হাই স্কুল অ্যান্ড কলেজ',
      subdomain: 'uttara-high',
      plan: 'Premium',
      students: 1850,
      limit: 3000,
      status: 'ACTIVE',
      smsBalance: 4200,
    },
    {
      id: 'sch-4',
      name: 'অগ্রণী বিদ্যা নিকেতন',
      subdomain: 'agrani',
      plan: 'Standard',
      students: 650,
      limit: 1000,
      status: 'ACTIVE',
      smsBalance: 1100,
    },
    {
      id: 'sch-5',
      name: 'কিশলয় কিন্ডারগার্টেন',
      subdomain: 'kisholoy',
      plan: 'Basic (Trial)',
      students: 180,
      limit: 300,
      status: 'TRIALING',
      smsBalance: 50,
    },
  ];

  const handleImpersonate = (subdomain: string) => {
    setImpersonating(subdomain);
    localStorage.setItem('school_subdomain', subdomain);
    setTimeout(() => {
      window.location.href = '/erp/dashboard';
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-400 hover:text-white mr-2">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shadow-lg shadow-rose-600/30">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-white tracking-wide">
              SchoolOS — SaaS Super Admin Console
            </h1>
            <p className="text-[11px] text-slate-400">মাস্টার প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন ও গ্লোবাল কনফিগারেশন</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            সুপার অ্যাডমিন সেশন সক্রিয়
          </span>
          <Link
            href="/register"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন স্কুল যুক্ত করুন</span>
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Impersonation Banner Alert */}
        {impersonating && (
          <div className="mb-6 p-4 rounded-xl bg-indigo-600/20 border border-indigo-500 text-indigo-300 text-xs flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-2 font-semibold">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
              <span>&ldquo;{impersonating}&rdquo; স্কুলের প্যানেলে পাসওয়ার্ডলেস ইম্পার্সনেশন মোডে লগইন হচ্ছে...</span>
            </div>
            <span className="text-[11px] text-indigo-400 font-mono">Tenant Token Injected</span>
          </div>
        )}

        {/* Global KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {stats.map((s, idx) => (
            <div key={idx} className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-400">{s.label}</p>
                <p className="text-2xl font-extrabold text-white mt-1">{s.value}</p>
                <p className="text-[11px] text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                  <ArrowUpRight className="w-3 h-3" />
                  <span>{s.change}</span>
                </p>
              </div>
              <div className={`p-2.5 rounded-lg bg-slate-800 ${s.color}`}>
                <s.icon className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>

        {/* Schools Management Table */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-base font-bold text-white">নিবন্ধিত স্কুল তালিকা (Tenant Directory)</h2>
              <p className="text-xs text-slate-400 mt-0.5">প্রতিটি স্কুলের সাবস্ক্রিপশন প্ল্যান, শিক্ষার্থী সংখ্যা ও নিয়ন্ত্রণ</p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="স্কুল বা সাবডোমেইন খুঁজুন..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">স্কুলের নাম ও সাবডোমেইন</th>
                  <th className="py-3 px-4">প্যাকেজ প্ল্যান</th>
                  <th className="py-3 px-4">শিক্ষার্থী সীমা</th>
                  <th className="py-3 px-4">SMS ব্যালেন্স</th>
                  <th className="py-3 px-4">স্ট্যাটাস</th>
                  <th className="py-3 px-4 text-right">ইম্পার্সনেশন ও অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {schools
                  .filter((s) => s.name.includes(search) || s.subdomain.includes(search))
                  .map((school) => (
                    <tr key={school.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-white text-xs">{school.name}</div>
                        <div className="text-[11px] text-indigo-400 font-mono mt-0.5">
                          {school.subdomain}.schoolos.app
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                          {school.plan}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {school.students.toLocaleString('bn-BD')} / {school.limit}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {school.smsBalance.toLocaleString('bn-BD')} টি
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            school.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {school.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleImpersonate(school.subdomain)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-sm"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Login as School</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

