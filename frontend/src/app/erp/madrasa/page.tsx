'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Heart,
  PlusCircle,
  Search,
  Sparkles,
  Users,
  Award,
  Utensils,
  Moon,
} from 'lucide-react';

export default function MadrasaModulePage() {
  const [activeTab, setActiveTab] = useState<'hifz' | 'salah' | 'boarding'>('hifz');
  const [notice, setNotice] = useState<string | null>(null);

  const kpis = [
    {
      title: 'মোট তালিবুল ইলম (শিক্ষার্থী)',
      value: '৩৮৫ জন',
      sub: 'হিফজ, কিতাব ও আলিয়া বিভাগ',
      icon: Users,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'হিফজ সম্পন্ন (হাফেজে কুরআন)',
      value: '১৪ জন (এই সেশনে)',
      sub: 'পবিত্র কুরআনুল কারীম সমাপ্ত',
      icon: Award,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'আজকের ৫ ওয়াক্ত জামাত উপস্থিতি',
      value: '৯৮.৬%',
      sub: 'তাকবীরে উলাসহ জামাতে নামাজ আদায়',
      icon: Moon,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'লিল্লাহ বোর্ডিং খাবার মিল',
      value: '২২০ জন তালিবে ইলম',
      sub: 'সকাল, দুপুর ও রাতের খাবার চলমান',
      icon: Utensils,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
  ];

  const [hifzRecords, setHifzRecords] = useState([
    {
      id: 1,
      student: 'মুহাম্মাদ আব্দুল্লাহ',
      roll: '১০১',
      para: 'পারা ১৮',
      page: 'পৃষ্ঠা ৩৫০',
      sabaq: 'সূরা মুমিনুন (১-১৫ আয়াত)',
      sabaqi: 'পূর্বের ৫ পৃষ্ঠা (পারা ১৮)',
      amukhta: 'পারা ১৫ ও ১৬ রিভিশন',
      grade: 'মুমতাজ (A+)',
      ustad: 'হাফেজ ক্বারী মাওলানা ইব্রাহিম',
    },
    {
      id: 2,
      student: 'মুহাম্মাদ খালিদ সাইফুল্লাহ',
      roll: '১০২',
      para: 'পারা ১২',
      page: 'পৃষ্ঠা ২৩২',
      sabaq: 'সূরা ইউসুফ (২০-৩৫ আয়াত)',
      sabaqi: 'পূর্বের ৩ পৃষ্ঠা',
      amukhta: 'পারা ৮ থেকে ১০',
      grade: 'জায়্যিদ জিদ্দান (A)',
      ustad: 'হাফেজ ক্বারী মাওলানা ইব্রাহিম',
    },
    {
      id: 3,
      student: 'মুহাম্মাদ আনাস',
      roll: '১০৫',
      para: 'পারা ৫',
      page: 'পৃষ্ঠা ৯৮',
      sabaq: 'সূরা নিসা (১-৮ আয়াত)',
      sabaqi: 'পূর্বের ৪ পৃষ্ঠা',
      amukhta: 'পারা ১ ও ২',
      grade: 'মুমতাজ (A+)',
      ustad: 'হাফেজ মাওলানা জুবায়ের',
    },
  ]);

  const salahChecklist = [
    { prayer: 'ফজর (Fajr)', time: 'ভোর ০৫:০০', status: 'সম্পন্ন', attendance: '৯৯.১%' },
    { prayer: 'যোহর (Dhuhr)', time: 'দুপুর ০১:১৫', status: 'সম্পন্ন', attendance: '৯৮.৫%' },
    { prayer: 'আসর (Asr)', time: 'বিকাল ০৪:০০', status: 'সম্পন্ন', attendance: '৯৮.২%' },
    { prayer: 'মাগরিব (Maghrib)', time: 'সন্ধ্যা ০৫:২৫', status: 'চলমান', attendance: '৯৯.০%' },
    { prayer: 'এশা ও তারাবীহ (Isha)', time: 'রাত ০৭:৩০', status: 'শিডিউলড', attendance: 'পেন্ডিং' },
  ];

  const handleGradeUpdate = (student: string) => {
    setNotice(`${student} এর আজকের হিফজ সবক সফলভাবে রেকর্ড ও গ্রেডিং করা হয়েছে!`);
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-2xl shrink-0">
            🕌
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-1 border border-emerald-100">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              <span>কওমি ও আলিয়া মাদ্রাসা স্পেশালাইজড স্যুট</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              দারুল উলুম ইসলামিয়া মাদ্রাসা ও এতিমখানা
            </h1>
            <p className="text-xs text-slate-500">
              হিফজুল কুরআন ডায়েরি (সবক-সবকি-আমুক্তা), ৫ ওয়াক্ত নামাজ হাজিরা ও লিল্লাহ বোর্ডিং পরিচালনা
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('hifz')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'hifz'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            📖 হিফজ ডায়েরি
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('salah')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'salah'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🕌 ৫ ওয়াক্ত নামাজ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('boarding')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'boarding'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🍲 লিল্লাহ বোর্ডিং ও মেস
          </button>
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

      {/* Tab 1: Hifzul Quran Diary */}
      {activeTab === 'hifz' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                হিফজুল কুরআন দৈনিক ডায়েরি ও সবক ট্র্যাকার
              </h2>
              <p className="text-xs text-slate-500">
                সবক (নতুন পাঠ), সবকি (পেছনের পাঠ) ও আমুখতা (পুরাতন পারা রিভিশন) নিরীক্ষণ
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              আজকের দিন: ১৪ নভেম্বর ২০২৬
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">তালিবে ইলম ও রোল</th>
                  <th className="py-2.5 px-3">বর্তমান পারা ও পৃষ্ঠা</th>
                  <th className="py-2.5 px-3">আজকের সবক (নতুন)</th>
                  <th className="py-2.5 px-3">সবকি ও আমুখতা</th>
                  <th className="py-2.5 px-3">তিলাওয়াত মান</th>
                  <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {hifzRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900">
                      {r.student}
                      <span className="block text-[11px] text-slate-400 font-mono">রোল: {r.roll}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-indigo-700">{r.para}</span>
                      <span className="block text-[11px] text-slate-500">{r.page}</span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-800">{r.sabaq}</td>
                    <td className="py-3 px-3">
                      <div className="text-[11px] text-slate-600">সবকি: {r.sabaqi}</div>
                      <div className="text-[11px] text-slate-400">আমুখতা: {r.amukhta}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                        {r.grade}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleGradeUpdate(r.student)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                      >
                        শুনুন ও সেভ করুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: 5 Times Salah / Namaz Tracker */}
      {activeTab === 'salah' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            ৫ ওয়াক্ত জামাতে নামাজ উপস্থিতি ও তাকবীরে উলা ট্র্যাকার
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            মাদ্রাসার সকল আবাসিক ও অনাবাসিক শিক্ষার্থীদের নামাজের জামাত উপস্থিতি
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {salahChecklist.map((s, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-slate-900">{s.prayer}</h4>
                  <span className="text-[10px] font-semibold text-slate-500 font-mono">{s.time}</span>
                </div>
                <div className="text-xs">
                  <span className="text-slate-400 text-[10px] block">জামাত উপস্থিতি হার:</span>
                  <span className="font-bold text-emerald-600 text-base">{s.attendance}</span>
                </div>
                <span
                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    s.status === 'সম্পন্ন'
                      ? 'bg-emerald-100 text-emerald-800'
                      : s.status === 'চলমান'
                      ? 'bg-amber-100 text-amber-800 animate-pulse'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Lillah Boarding & Mess Management */}
      {activeTab === 'boarding' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            লিল্লাহ বোর্ডিং ও আবাসিক মেস ব্যবস্থাপনা
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            এতিম ও দরিদ্র শিক্ষার্থীদের লিল্লাহ ফান্ডিং এবং মেসের দৈনিক মিল গণনা
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">🍞 সকালের নাস্তা (০৭:০০ AM)</span>
              <p className="text-xs text-slate-600">রুটি, ডাল ও চা পরিবেশন</p>
              <span className="text-xs font-bold text-slate-900 mt-2 block">মোট মিল: ২১৫ টি</span>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">🍛 দুপুরের খাবার (০১:৪৫ PM)</span>
              <p className="text-xs text-slate-600">ভাত, মাছ ও সবজি</p>
              <span className="text-xs font-bold text-slate-900 mt-2 block">মোট মিল: ২২০ টি</span>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">🍲 রাতের খাবার (০৮:৩০ PM)</span>
              <p className="text-xs text-slate-600">ভাত, মুরগির মাংস ও ডাল</p>
              <span className="text-xs font-bold text-slate-900 mt-2 block">মোট মিল: ২২০ টি</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

