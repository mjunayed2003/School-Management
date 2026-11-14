'use client';

import { useState, useEffect } from 'react';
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
import { apiRequest } from '@/lib/api-client';

export default function SuperAdminConsole() {
  const [search, setSearch] = useState('');
  const [impersonating, setImpersonating] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [stats, setStats] = useState([
    { label: 'মোট সক্রিয় স্কুল (Tenants)', value: '৪৭ টি', change: '+৪ এই মাসে', icon: Building, color: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
    { label: 'সর্বমোট শিক্ষার্থী এনরোল্ড', value: '২৮,৪৫০ জন', change: '+১,২০০ জন', icon: Users, color: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
    { label: 'মাসিক রিকারিং রেভিনিউ (MRR)', value: '৳ ২,৪৭,০০০', change: '+১৫% বৃদ্ধি', icon: TrendingUp, color: 'bg-sky-50 text-sky-600 border-sky-100' },
    { label: 'প্ল্যাটফর্ম SMS ক্রেডিট স্টক', value: '১,৪৫,০০০ টি', change: 'গ্রিনওয়েব গেটওয়ে', icon: Coins, color: 'bg-amber-50 text-amber-600 border-amber-100' },
  ]);

  const [schools, setSchools] = useState([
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
  ]);

  // Live Backend API Fetch
  const fetchDashboardData = async () => {
    setLoading(true);
    const [statsRes, schoolsRes] = await Promise.all([
      apiRequest('/saas/dashboard/stats'),
      apiRequest('/saas/schools'),
    ]);
    setLoading(false);

    if (statsRes.data) {
      const d = statsRes.data;
      setStats([
        {
          label: 'মোট সক্রিয় স্কুল (Tenants)',
          value: `${d.activeSchools || d.totalSchools || 47} টি`,
          change: '+৪ এই মাসে',
          icon: Building,
          color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
        },
        {
          label: 'সর্বমোট শিক্ষার্থী এনরোল্ড',
          value: `${(d.totalStudents || 28450).toLocaleString()} জন`,
          change: '+১,২০০ জন',
          icon: Users,
          color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
        },
        {
          label: 'মাসিক রিকারিং রেভিনিউ (MRR)',
          value: `৳ ${(d.mrr || 247000).toLocaleString()}`,
          change: '+১৫% বৃদ্ধি',
          icon: TrendingUp,
          color: 'bg-sky-50 text-sky-600 border-sky-100',
        },
        {
          label: 'প্ল্যাটফর্ম SMS ক্রেডিট স্টক',
          value: `${(d.smsStock || 145000).toLocaleString()} টি`,
          change: 'গ্রিনওয়েব গেটওয়ে',
          icon: Coins,
          color: 'bg-amber-50 text-amber-600 border-amber-100',
        },
      ]);
    }

    if (schoolsRes.data?.data && Array.isArray(schoolsRes.data.data)) {
      setSchools(
        schoolsRes.data.data.map((s: any) => ({
          id: s.id,
          name: s.name,
          subdomain: s.subdomain,
          plan: s.subscriptions?.[0]?.plan?.name || 'Standard',
          students: s._count?.students || 0,
          limit: s.subscriptions?.[0]?.plan?.studentLimit || 1000,
          status: s.isActive ? 'ACTIVE' : 'INACTIVE',
          smsBalance: s.smsWallet?.balance || 0,
        }))
      );
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleImpersonate = async (subdomain: string, schoolId?: string) => {
    setImpersonating(subdomain);
    localStorage.setItem('school_subdomain', subdomain);

    // Call real impersonation API if schoolId exists
    if (schoolId) {
      await apiRequest(`/saas/schools/${schoolId}/impersonate`, { method: 'POST' });
    }

    setTimeout(() => {
      window.location.href = '/erp/dashboard';
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between shadow-2xs sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-400 hover:text-slate-700 mr-2 p-1 rounded-lg hover:bg-slate-50">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-10 h-10 rounded-2xl bg-rose-600 flex items-center justify-center shadow-md shadow-rose-600/25">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-slate-900 tracking-tight">
              SchoolOS — SaaS Super Admin Console
            </h1>
            <p className="text-[11px] text-slate-500 font-medium">মাস্টার প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন ও গ্লোবাল টেন্যান্ট কন্ট্রোল</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            সুপার অ্যাডমিন সেশন সক্রিয়
          </span>
          <Link
            href="/register"
            className="text-xs font-bold px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন স্কুল যুক্ত করুন</span>
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Impersonation Banner Alert */}
        {impersonating && (
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-center justify-between shadow-xs animate-pulse">
            <div className="flex items-center gap-2.5 font-bold">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              <span>&ldquo;{impersonating}&rdquo; স্কুলের প্যানেলে পাসওয়ার্ডলেস ইম্পার্সনেশন মোডে প্রবেশ হচ্ছে...</span>
            </div>
            <span className="text-[11px] text-indigo-600 font-mono font-bold bg-white px-2.5 py-1 rounded-full border border-indigo-200">
              Tenant Token Injected
            </span>
          </div>
        )}

        {/* Global KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">{s.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{s.value}</p>
                <p className="text-[11px] text-emerald-600 font-bold mt-1.5 flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{s.change}</span>
                </p>
              </div>
              <div className={`p-3 rounded-2xl border ${s.color}`}>
                <s.icon className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>

        {/* Schools Management Table */}
        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">নিবন্ধিত স্কুল তালিকা (Tenant Directory)</h2>
              <p className="text-xs text-slate-500 mt-0.5">প্রতিটি স্কুলের সাবস্ক্রিপশন প্ল্যান, শিক্ষার্থী সংখ্যা ও নিয়ন্ত্রণ</p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="স্কুল বা সাবডোমেইন খুঁজুন..."
                className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-5">স্কুলের নাম ও সাবডোমেইন</th>
                  <th className="py-3.5 px-5">প্যাকেজ প্ল্যান</th>
                  <th className="py-3.5 px-5">শিক্ষার্থী সীমা</th>
                  <th className="py-3.5 px-5">SMS ব্যালেন্স</th>
                  <th className="py-3.5 px-5">স্ট্যাটাস</th>
                  <th className="py-3.5 px-5 text-right">ইম্পার্সনেশন ও অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schools
                  .filter((s) => s.name.includes(search) || s.subdomain.includes(search))
                  .map((school) => (
                    <tr key={school.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <div className="font-bold text-slate-900 text-sm">{school.name}</div>
                        <div className="text-[11px] text-indigo-600 font-mono font-semibold mt-0.5">
                          {school.subdomain}.schoolos.app
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {school.plan}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-700 font-medium">
                        {school.students.toLocaleString('bn-BD')} / {school.limit}
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-700 font-medium">
                        {school.smsBalance.toLocaleString('bn-BD')} টি
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            school.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {school.status}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleImpersonate(school.subdomain, school.id)}
                          className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-indigo-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-2xs"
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
