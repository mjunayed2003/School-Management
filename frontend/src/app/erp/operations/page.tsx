'use client';

import { useState } from 'react';
import {
  Bus,
  BookOpen,
  Coffee,
  Navigation,
  CheckCircle2,
  Clock,
  Search,
  Plus,
  RefreshCw,
} from 'lucide-react';

export default function OperationsPage() {
  const [activeTab, setActiveTab] = useState<'transport' | 'library' | 'canteen'>('transport');

  const vehicles = [
    {
      id: 'v1',
      plate: 'ঢাকা মেট্রো-চ ১১-২৪৮০',
      driver: 'মোঃ আব্দুল করিম (01711223344)',
      route: 'উত্তরা ➔ বনানী ➔ মতিঝিল ক্যাম্পাস',
      capacity: '৪০ সিট',
      status: 'MOVING',
      lat: 23.7925,
      lng: 90.4078,
      lastPing: '৫ সেকেন্ড আগে',
    },
    {
      id: 'v2',
      plate: 'ঢাকা মেট্রো-গ ১২-৮৯০১',
      driver: 'মোঃ রফিকুল ইসলাম (01811998877)',
      route: 'মিরপুর ১০ ➔ ফার্মগেট ➔ মতিঝিল',
      capacity: '৪৫ সিট',
      status: 'MOVING',
      lat: 23.7541,
      lng: 90.3924,
      lastPing: '১২ সেকেন্ড আগে',
    },
  ];

  const libraryIssues = [
    {
      bookTitle: 'আনন্দপাঠ (বাংলা ব্যাকরণ ও নির্মিতি)',
      studentName: 'মারিয়াম আক্তার (রোল ০১)',
      issueDate: '০১ নভেম্বর ২০২৬',
      dueDate: '১৫ নভেম্বর ২০২৬',
      status: 'ON_TIME',
    },
    {
      bookTitle: 'Higher Mathematics for Class 10',
      studentName: 'রাফিক ইসলাম (রোল ০৪)',
      issueDate: '২০ অক্টোবর ২০২৬',
      dueDate: '০৪ নভেম্বর ২০২৬',
      status: 'OVERDUE',
      fine: '৳ ৪০ (৮ দিন বিলম্ব)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Navigation Tabs */}
      <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Bus className="w-5 h-5 text-indigo-400" />
            <span>স্কুল অপারেশনস, লজিস্টিকস ও স্মার্ট সার্ভিসেস</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            লাইভ জিপিএস ভেহিকেল ট্র্যাকিং, লাইব্রেরি সার্কুলেশন ও ক্যাশলেস ক্যান্টিন
          </p>
        </div>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('transport')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'transport'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bus className="w-3.5 h-3.5" />
            <span>লাইভ বাস GPS</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'library'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>লাইব্রেরি ও বই</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('canteen')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'canteen'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>ক্যাশলেস ক্যান্টিন POS</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Live Transport GPS */}
      {activeTab === 'transport' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {vehicles.map((v) => (
              <div key={v.id} className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                      <Bus className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-xs">{v.plate}</h3>
                      <p className="text-[10px] text-slate-400">{v.capacity}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    লাইভ ট্র্যাকিং সক্রিয়
                  </span>
                </div>

                <div className="text-xs space-y-1 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                  <p className="text-slate-300 font-medium">রুট: {v.route}</p>
                  <p className="text-slate-400 text-[11px]">চালক: {v.driver}</p>
                  <p className="text-indigo-400 font-mono text-[11px]">
                    GPS স্থানাঙ্ক: {v.lat}, {v.lng} ({v.lastPing})
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Simulated Map View */}
          <div className="h-64 rounded-2xl bg-slate-950 border border-slate-800 relative overflow-hidden flex items-center justify-center">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#4f46e5_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="text-center relative z-10 space-y-2">
              <Navigation className="w-8 h-8 text-indigo-400 mx-auto animate-bounce" />
              <p className="text-xs font-bold text-white">ঢাকা মহানগর লাইভ ম্যাপ রাউটিং ভিউ</p>
              <p className="text-[11px] text-slate-400">সকল বাস বর্তমানে নির্ধারিত ক্যাম্পাসের দিকে অগ্রসর হচ্ছে</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Library Circulation */}
      {activeTab === 'library' && (
        <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">বই ইস্যু ও রিটার্ন ট্র্যাকার</h2>
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন বই ইস্যু করুন</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-4">বইয়ের শিরোনাম</th>
                  <th className="py-2.5 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-2.5 px-4">ইস্যু তারিখ</th>
                  <th className="py-2.5 px-4">জমা দেওয়ার শেষ তারিখ</th>
                  <th className="py-2.5 px-4">স্ট্যাটাস ও জরিমানা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {libraryIssues.map((issue, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-4 font-bold text-white">{issue.bookTitle}</td>
                    <td className="py-3 px-4 text-slate-300">{issue.studentName}</td>
                    <td className="py-3 px-4 text-slate-400 font-mono">{issue.issueDate}</td>
                    <td className="py-3 px-4 text-slate-400 font-mono">{issue.dueDate}</td>
                    <td className="py-3 px-4">
                      {issue.status === 'ON_TIME' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          সময়মতো আছে
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          {issue.fine}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Canteen POS */}
      {activeTab === 'canteen' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-white">ক্যান্টিন মেনু ও দ্রুত অর্ডার</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { name: 'চিকেন বিরিয়ানি', price: 120 },
                { name: 'ভেজিটেবল রোল', price: 30 },
                { name: 'সিঙ্গারা (২ পিস)', price: 20 },
                { name: 'আপেল জুস', price: 40 },
                { name: 'মিনারেল ওয়াটার ৫০০মি.লি.', price: 15 },
              ].map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-white">{item.name}</h3>
                    <p className="text-indigo-400 font-mono font-bold mt-1">৳ {item.price}</p>
                  </div>
                  <button
                    type="button"
                    className="mt-3 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white text-[11px] font-semibold transition-colors"
                  >
                    অর্ডার যোগ করুন
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-xs font-bold text-white">RFID ওয়ালেট স্ক্যান ও রিচার্জ</h3>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-400 mx-auto flex items-center justify-center">
                <Coffee className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-white">মারিয়াম আক্তার</p>
              <p className="text-[11px] text-slate-400 font-mono">Card: RFID-90248</p>
              <p className="text-lg font-extrabold text-emerald-400 font-mono">ব্যালেন্স: ৳ ৫২০</p>
            </div>
            <button
              type="button"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all"
            >
              ৳ ৫০০ ব্যালেন্স রিচার্জ করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

