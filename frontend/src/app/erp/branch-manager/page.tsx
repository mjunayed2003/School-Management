'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Users,
  CalendarCheck,
  CreditCard,
  UserCheck,
  ArrowRightLeft,
  Wrench,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';

export default function BranchManagerDashboardPage() {
  const [selectedBranch, setSelectedBranch] = useState('বনশ্রী ক্যাম্পাস');
  const [notice, setNotice] = useState<string | null>(null);

  const branches = [
    { name: 'মতিঝিল মূল ক্যাম্পাস', code: 'MAIN-01', students: 2890 },
    { name: 'বনশ্রী ক্যাম্পাস', code: 'BRN-02', students: 1450 },
    { name: 'মুগদা ক্যাম্পাস', code: 'BRN-03', students: 920 },
  ];

  const kpis = [
    {
      title: 'শাখার মোট শিক্ষার্থী',
      value: '১,৪৫০ জন',
      sub: 'প্রভাতী: ৮২০ জন • দিবা: ৬৩০ জন',
      icon: Users,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'আজকের শিক্ষার্থী উপস্থিতি',
      value: '৯৫.৮%',
      sub: '১,৩৮৯ জন শিক্ষার্থী উপস্থিত',
      icon: CalendarCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'শিক্ষক ও স্টাফ উপস্থিতি',
      value: '৯৮.২%',
      sub: '৫০/৫১ জন শিক্ষক-কর্মচারী হাজির',
      icon: UserCheck,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
    {
      title: 'শাখার চলতি মাসের কালেকশন',
      value: '৳ ৯,২০,০০০',
      sub: 'মাসিক লক্ষ্যমাত্রার ৯২% অর্জিত',
      icon: CreditCard,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
  ];

  const transfers = [
    {
      id: 1,
      student: 'তাসমিয়া জাহান',
      roll: '১০৪',
      fromBranch: 'মতিঝিল মূল ক্যাম্পাস',
      toBranch: 'বনশ্রী ক্যাম্পাস',
      class: '৮ম শ্রেণি (শাখা-ক)',
      reason: 'বাসা পরিবর্তন (খিলগাঁও থেকে বনশ্রী)',
      status: 'অনুমোদনের অপেক্ষায়',
    },
    {
      id: 2,
      student: 'রাইয়ান চৌধুরী',
      roll: '২০৮',
      fromBranch: 'বনশ্রী ক্যাম্পাস',
      toBranch: 'মতিঝিল মূল ক্যাম্পাস',
      class: '১০ম শ্রেণি (বিজ্ঞান)',
      reason: 'বোর্ডের বিশেষ কোচিং শিফট',
      status: 'অনুমোদনের অপেক্ষায়',
    },
  ];

  const requisitions = [
    {
      id: 1,
      item: 'বিজ্ঞান ল্যাব রসায়ন রিএজেন্ট ও কাচপাত্র',
      department: 'বিজ্ঞান বিভাগ',
      estimatedCost: '৳ ১২,৫০০',
      status: 'শাখা অনুমোদিত',
    },
    {
      id: 2,
      item: 'আইসিটি ল্যাব নেটওয়ার্ক সুইচ প্রতিস্থাপন',
      department: 'আইসিটি শাখা',
      estimatedCost: '৳ ৮,২০০',
      status: 'মূল ক্যাম্পাসে প্রেরিত',
    },
  ];

  const handleApproveTransfer = (id: number, studentName: string) => {
    setNotice(`${studentName} এর শাখা বদলি সফলভাবে অনুমোদন করা হয়েছে!`);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl shrink-0">
            শাখা
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1 border border-indigo-100">
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>মাল্টি-ব্রাঞ্চ অ্যাডমিনিস্ট্রেশন পোর্টাল</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">জনাব সাজ্জাদ হোসাইন</h1>
            <p className="text-xs text-slate-500">
              শাখা প্রধান ও ব্রাঞ্চ ম্যানেজার • {selectedBranch}
            </p>
          </div>
        </div>

        {/* Branch Switcher Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">সক্রিয় শাখা:</span>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white"
          >
            {branches.map((b) => (
              <option key={b.code} value={b.name}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div
            key={idx}
            className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">{kpi.title}</p>
                <h3 className="text-xl font-bold text-slate-900 mt-1">{kpi.value}</h3>
              </div>
              <div className={`p-2.5 rounded-xl border ${kpi.color}`}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] font-medium text-slate-500 mt-3 pt-3 border-t border-slate-100">
              {kpi.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Shifts Breakdown & Inter-Branch Transfers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Shifts Overview & Branch Transfers */}
        <div className="lg:col-span-2 space-y-6">
          {/* Shifts Breakdown */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 mb-1">
              প্রভাতী ও দিবা শিফট একাডেমিক স্ট্যাটাস
            </h2>
            <p className="text-xs text-slate-500 mb-5">শাখার দুই শিফটের শিক্ষার্থী ও উপস্থিতি বিশ্লেষণ</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-500" />
                    <h3 className="text-xs font-bold text-slate-900">প্রভাতী শিফট (Morning)</h3>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                    ০৭:৩০ - ১১:৪৫
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-400 text-[10px] block">মোট শিক্ষার্থী</span>
                    <span className="font-bold text-slate-900 text-sm">৮২০ জন</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-400 text-[10px] block">উপস্থিতির হার</span>
                    <span className="font-bold text-emerald-600 text-sm">৯৬.৫%</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  ক্লাস: নার্সারি থেকে ৮ম শ্রেণি • ১৮টি সক্রিয় ক্লাসরুম
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-indigo-500" />
                    <h3 className="text-xs font-bold text-slate-900">দিবা শিফট (Day)</h3>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                    ১২:১৫ - ০৫:০০
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-400 text-[10px] block">মোট শিক্ষার্থী</span>
                    <span className="font-bold text-slate-900 text-sm">৬৩০ জন</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-400 text-[10px] block">উপস্থিতির হার</span>
                    <span className="font-bold text-emerald-600 text-sm">৯৫.০%</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  ক্লাস: ৯ম ও ১০ম শ্রেণি (বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা)
                </p>
              </div>
            </div>
          </div>

          {/* Inter-Branch Student Transfers */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">আন্তঃশাখা বদলি আবেদন (Branch Transfers)</h3>
                <p className="text-xs text-slate-500">অন্য শাখা থেকে আগমন ও বহির্গমন সমন্বয়</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                ২টি আবেদন
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">শিক্ষার্থী ও রোল</th>
                    <th className="py-2.5 px-3">বর্তমান শাখা → গন্তব্য শাখা</th>
                    <th className="py-2.5 px-3">শ্রেণি ও কারণ</th>
                    <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {transfers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {t.student}
                        <span className="block text-[11px] text-slate-400 font-mono">রোল: {t.roll}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="block font-medium text-slate-800">{t.fromBranch}</span>
                        <span className="text-[11px] text-indigo-600 font-semibold">→ {t.toBranch}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="block font-semibold text-slate-800">{t.class}</span>
                        <span className="text-[11px] text-slate-500">{t.reason}</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleApproveTransfer(t.id, t.student)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors"
                        >
                          বদলি অনুমোদন
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Requisitions & Maintenance */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                শাখার চাহিদা ও রিকুইজিশন
              </h3>
              <Wrench className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-3">
              {requisitions.map((req) => (
                <div key={req.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="flex justify-between items-start">
                    <p className="text-xs font-bold text-slate-900">{req.item}</p>
                    <span className="text-xs font-bold text-slate-900">{req.estimatedCost}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">{req.department}</p>
                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {req.status}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="mt-4 w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs text-center transition-colors"
            >
              + নতুন রিকুইজিশন পাঠান
            </button>
          </div>

          {/* Quick Notice to Branch Staff */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              শাখায় জরুরি নোটিশ জারি
            </h3>
            <textarea
              rows={3}
              placeholder="শাখার সকল শিক্ষক ও কর্মচারীদের জন্য জরুরি বার্তা লিখুন..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white resize-none"
            />
            <button
              type="button"
              className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors"
            >
              সকল শিক্ষকের প্যানেলে নোটিশ পাঠান
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
