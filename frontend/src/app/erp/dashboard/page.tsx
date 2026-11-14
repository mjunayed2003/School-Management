'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  CalendarCheck,
  CreditCard,
  AlertTriangle,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Clock,
  ChevronRight,
  TrendingUp,
  Activity,
  Layers,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function ErpDashboardPage() {
  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState([
    {
      title: 'মোট সক্রিয় শিক্ষার্থী',
      value: '২,৮৯০ জন',
      sub: 'অনলাইন ভর্তির মাধ্যমে +১২৪',
      icon: Users,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      trend: '+৪.২% এই মাসে',
    },
    {
      title: 'আজকের উপস্থিতির হার',
      value: '৯৪.৬%',
      sub: 'বায়োমেট্রিক ও ম্যানুয়াল সিঙ্ক',
      icon: CalendarCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      trend: '+১.১% গতকালের তুলনায়',
    },
    {
      title: 'চলতি মাসের ফি কালেকশন',
      value: '৳ ১৮,৪৫,০০০',
      sub: 'বিকাশ, নগদ ও ক্যাশ কাউন্টার',
      icon: CreditCard,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
      trend: '+১২% লক্ষ্যমাত্রা অর্জিত',
    },
    {
      title: 'AI ড্রপআউট ঝুঁকি সতর্কতা',
      value: '৪ জন শিক্ষার্থী',
      sub: 'উপস্থিতি < ৬০% ও বকেয়া ফি',
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
      trend: 'অবিলম্বে পদক্ষেপ প্রয়োজন',
    },
  ]);

  // Live Backend Data Fetching
  useEffect(() => {
    async function loadDashboardMetrics() {
      setLoading(true);
      const [attRes, stdRes] = await Promise.all([
        apiRequest('/attendance/dashboard/stats'),
        apiRequest('/students'),
      ]);
      setLoading(false);

      if (attRes.data || stdRes.data) {
        setKpis((prev) => [
          {
            ...prev[0],
            value: stdRes.data?.total ? `${stdRes.data.total.toLocaleString()} জন` : prev[0].value,
          },
          {
            ...prev[1],
            value: attRes.data?.percentage ? `${attRes.data.percentage}%` : prev[1].value,
            sub: attRes.data?.present ? `${attRes.data.present} জন উপস্থিত • ${attRes.data.absent || 0} জন অনুপস্থিত` : prev[1].sub,
          },
          prev[2],
          prev[3],
        ]);
      }
    }

    loadDashboardMetrics();
  }, []);

  return (
    <div className="space-y-6">
      {/* PeopleDesk Style Welcome Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2 border border-indigo-100">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>অধ্যক্ষের এক্সিকিউটিভ ড্যাশবোর্ড • সেশন ২০২৬</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">স্বাগতম, প্রফেসর এ. কে. আজাদ</h1>
          <p className="text-xs text-slate-500 mt-1">
            আইডিয়াল স্কুল অ্যান্ড কলেজ • সকল শিফট ও ক্লাসরুমের সামগ্রিক একাডেমিক কার্যক্রম স্বাভাবিক চলছে।
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/erp/attendance"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>আজকের হাজিরা খাতা</span>
          </Link>
          <Link
            href="/erp/ai"
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 shadow-2xs transition-all flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>AI স্টুডিও</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow duration-200">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">{kpi.title}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpi.value}</p>
              </div>
              <div className={`p-3 rounded-2xl border ${kpi.color}`}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px] truncate max-w-[140px]">{kpi.sub}</span>
              <span className="text-emerald-600 font-bold text-[11px] flex items-center gap-0.5 shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{kpi.trend}</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Two Column Layout: Class Attendance vs AI Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Class-wise Attendance & Accounting */}
        <div className="lg:col-span-2 space-y-6">
          {/* Class Attendance Register */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">শ্রেণিভিত্তিক আজকের উপস্থিতি বিশ্লেষণ</h2>
                <p className="text-xs text-slate-500 mt-0.5">বায়োমেট্রিক ডিভাইস ও রিয়েল-টাইম রেজিস্টার ডাটা</p>
              </div>
              <Link href="/erp/attendance" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                <span>পূর্ণ তালিকা</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {[
                { class: '১০ম শ্রেণি (SSC 2026 ব্যাচ)', present: 320, total: 330, pct: 97 },
                { class: '৯ম শ্রেণি (বিজ্ঞান ও মানবিক)', present: 310, total: 335, pct: 92.5 },
                { class: '৮ম শ্রেণি (প্রভাতী শিফট)', present: 295, total: 310, pct: 95.1 },
                { class: '৭ম শ্রেণি (দিবা শিফট)', present: 275, total: 300, pct: 91.6 },
                { class: '৬ষ্ঠ শ্রেণি (নতুন ব্যাচ)', present: 280, total: 290, pct: 96.5 },
              ].map((row, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-800 font-semibold">{row.class}</span>
                    <span className="text-slate-500 font-mono">
                      {row.present} / {row.total} ({row.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Double-Entry Accounting Card */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">ডাবল-এন্ট্রি হিসাববিজ্ঞান অটো-পোস্টিং</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  আজকের সকল ফি কালেকশন সরাসরি Cash (১০০১) ও Tuition Income (৪০০১) অ্যাকাউন্টে সমন্বয় হয়েছে।
                </p>
              </div>
            </div>
            <Link
              href="/erp/finance"
              className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200 shrink-0 transition-colors"
            >
              লেজার দেখুন
            </Link>
          </div>
        </div>

        {/* Right 1 Col: AI Early Warning Center & Hardware Status */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                <h2 className="text-sm font-bold text-slate-900">AI ঝুঁকি সতর্কতা কেন্দ্র</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200">
                ৪ টি সক্রিয়
              </span>
            </div>

            <div className="space-y-3">
              {[
                { name: 'রাফিক ইসলাম', class: '৯ম শ্রেণি (বিজ্ঞান)', reason: 'হাজিরা ৫১% ও গণিতে ফেইল', level: 'CRITICAL' },
                { name: 'তানভীর আহমেদ', class: '১০ম শ্রেণি', reason: 'বকেয়া ফি ৩,৫০০৳ ও ক্রমাবনতি', level: 'HIGH' },
                { name: 'মারুফ হোসেন', class: '৮ম শ্রেণি', reason: 'টানা ৫ দিন অনুপস্থিত', level: 'HIGH' },
              ].map((alert, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-900">{alert.name}</span>
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-full">
                      {alert.level}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{alert.class}</p>
                  <p className="text-[11px] text-amber-700 font-medium">⚠️ {alert.reason}</p>
                </div>
              ))}
            </div>

            <Link
              href="/erp/ai"
              className="mt-4 block text-center w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-colors"
            >
              AI অ্যাকশন প্ল্যান ও রিকমেন্ডেশন দেখুন
            </Link>
          </div>

          {/* Hardware Device Health */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">হার্ডওয়্যার ডিভাইস স্ট্যাটাস</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-slate-700 font-medium">ZKTeco বায়োমেট্রিক গেট ১</span>
                <span className="text-emerald-700 font-bold flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অনলাইন
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-slate-700 font-medium">RFID ক্যান্টিন POS টার্মিনাল</span>
                <span className="text-emerald-700 font-bold flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অনলাইন
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-slate-700 font-medium">বাস GPS ট্র্যাকার (Dhaka Metro 11)</span>
                <span className="text-emerald-700 font-bold flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> লাইভ
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
