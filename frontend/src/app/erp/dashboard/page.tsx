'use client';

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
} from 'lucide-react';

export default function ErpDashboardPage() {
  const kpis = [
    {
      title: 'মোট সক্রিয় শিক্ষার্থী',
      value: '২,৮৯০ জন',
      sub: 'অনলাইন ভর্তির মাধ্যমে +১২৪',
      icon: Users,
      color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      trend: '+৪.২%',
    },
    {
      title: 'আজকের উপস্থিতির হার',
      value: '৯৪.৬%',
      sub: 'বায়োমেট্রিক ও ম্যানুয়াল সিঙ্ক',
      icon: CalendarCheck,
      color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      trend: '+১.১%',
    },
    {
      title: 'চলতি মাসের ফি কালেকশন',
      value: '৳ ১৮,৪৫,০০০',
      sub: 'বিকাশ ও কাউন্টার ক্যাশ',
      icon: CreditCard,
      color: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      trend: '+১২%',
    },
    {
      title: 'AI চিহ্নিত ঝুঁকিপূর্ণ শিক্ষার্থী',
      value: '৪ জন',
      sub: 'উপস্থিতি < ৬০% ও বকেয়া ফি',
      icon: AlertTriangle,
      color: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      trend: 'সতর্কতা',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-900/60 via-slate-900 to-slate-900 border border-indigo-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold mb-2 border border-indigo-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>অধ্যক্ষের এক্সিকিউটিভ ড্যাশবোর্ড • সেশন ২০২৬</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">স্বাগতম, প্রফেসর এ. কে. আজাদ</h1>
          <p className="text-xs text-slate-400 mt-1">
            আজ বুধবার, ১২ই নভেম্বর • সকল শিফট ও ক্লাসরুমের সার্বিক কার্যক্রম স্বাভাবিক রয়েছে।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/erp/attendance"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-1.5"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>আজকের হাজিরা খাতা</span>
          </Link>
          <Link
            href="/erp/ai"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>AI স্টুডিও</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium">{kpi.title}</p>
                <p className="text-2xl font-extrabold text-white mt-1.5">{kpi.value}</p>
              </div>
              <div className={`p-2.5 rounded-xl border ${kpi.color}`}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">{kpi.sub}</span>
              <span className="text-emerald-400 font-bold text-[11px] flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                <span>{kpi.trend}</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Two Column Layout: Class Attendance vs AI Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Class-wise Attendance & Exam Result Progress */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-white">শ্রেণিভিত্তিক আজকের উপস্থিতি বিশ্লেষণ</h2>
                <p className="text-xs text-slate-400">প্রভাতী ও দিবা শিফটের রিয়েল-টাইম তথ্য</p>
              </div>
              <Link href="/erp/attendance" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
                <span>পূর্ণ বিবরণ</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-3.5">
              {[
                { class: '১০ম শ্রেণি (SSC 2026)', present: 320, total: 330, pct: 97 },
                { class: '৯ম শ্রেণি', present: 310, total: 335, pct: 92.5 },
                { class: '৮ম শ্রেণি (JSC ব্যাচ)', present: 295, total: 310, pct: 95.1 },
                { class: '৭ম শ্রেণি', present: 275, total: 300, pct: 91.6 },
                { class: '৬ষ্ঠ শ্রেণি', present: 280, total: 290, pct: 96.5 },
              ].map((row, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-300">{row.class}</span>
                    <span className="text-slate-400 font-mono">
                      {row.present} / {row.total} ({row.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Double-Entry Accounting Overview */}
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">ডাবল-এন্ট্রি হিসাববিজ্ঞান অটো-পোস্টিং</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  আজকের ফি কালেকশন ভাউচার ডেবিট ক্যাশ ১০০১ ও ক্রেডিট ফি ইনকাম ৪০০১-এ স্বয়ংক্রিয় সমন্বিত হয়েছে।
                </p>
              </div>
            </div>
            <Link
              href="/erp/finance"
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 shrink-0"
            >
              লেজার দেখুন
            </Link>
          </div>
        </div>

        {/* Right 1 Col: AI Early Warning Center & Terminal Status */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                <h2 className="text-sm font-bold text-white">AI ঝুঁকি সতর্কতা কেন্দ্র</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                ৪ টি সক্রিয়
              </span>
            </div>

            <div className="space-y-3">
              {[
                { name: 'রাফিক ইসলাম', class: '৯ম শ্রেণি (বিজ্ঞান)', reason: 'হাজিরা ৫১% ও গণিতে ফেইল', level: 'CRITICAL' },
                { name: 'তানভীর আহমেদ', class: '১০ম শ্রেণি', reason: 'বকেয়া ফি ৩,৫০০৳ ও ক্রমাবনতি', level: 'HIGH' },
                { name: 'মারুফ হোসেন', class: '৮ম শ্রেণি', reason: 'টানা ৫ দিন অনুপস্থিত', level: 'HIGH' },
              ].map((alert, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-white">{alert.name}</span>
                    <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
                      {alert.level}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{alert.class}</p>
                  <p className="text-[11px] text-amber-400 font-medium">⚠️ {alert.reason}</p>
                </div>
              ))}
            </div>

            <Link
              href="/erp/ai"
              className="mt-4 block text-center w-full py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold transition-all"
            >
              AI অ্যাকশন প্ল্যান ও রিকমেন্ডেশন দেখুন
            </Link>
          </div>

          {/* Hardware Device Health */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">হার্ডওয়্যার ডিভাইস স্ট্যাটাস</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900">
                <span className="text-slate-300">ZKTeco বায়োমেট্রিক গেট ১</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অনলাইন
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900">
                <span className="text-slate-300">RFID ক্যান্টিন POS টার্মিনাল</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অনলাইন
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900">
                <span className="text-slate-300">বাস GPS ট্র্যাকার (Dhaka Metro 11)</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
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

