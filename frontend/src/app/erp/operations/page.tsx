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
      {/* Header Card with Navigation Tabs */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bus className="w-5 h-5 text-indigo-600" />
            <span>স্কুল অপারেশনস, লজিস্টিকস ও স্মার্ট সার্ভিসেস</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            লাইভ জিপিএস ভেহিকেল ট্র্যাকিং, লাইব্রেরি সার্কুলেশন ও ক্যাশলেস ক্যান্টিন POS
          </p>
        </div>

        <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('transport')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'transport'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bus className="w-3.5 h-3.5" />
            <span>লাইভ বাস GPS</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'library'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>লাইব্রেরি ও বই</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('canteen')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'canteen'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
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
              <div key={v.id} className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                      <Bus className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-xs">{v.plate}</h3>
                      <p className="text-[11px] text-slate-400">{v.capacity}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    লাইভ ট্র্যাকিং সক্রিয়
                  </span>
                </div>

                <div className="text-xs space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <p className="text-slate-800 font-semibold">রুট: {v.route}</p>
                  <p className="text-slate-500 text-[11px]">চালক: {v.driver}</p>
                  <p className="text-indigo-600 font-mono text-[11px] font-medium pt-0.5">
                    GPS স্থানাঙ্ক: {v.lat}, {v.lng} ({v.lastPing})
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Clean Map View Placeholder */}
          <div className="h-64 rounded-2xl bg-slate-50 border border-slate-200/90 relative overflow-hidden flex items-center justify-center shadow-xs">
            <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="text-center relative z-10 space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200 flex items-center justify-center mx-auto text-indigo-600">
                <Navigation className="w-6 h-6 animate-bounce" />
              </div>
              <p className="text-sm font-bold text-slate-900">ঢাকা মহানগর লাইভ স্কুল বাস ট্র্যাকিং ম্যাপ</p>
              <p className="text-xs text-slate-500">সকল বাস বর্তমানে নির্ধারিত ক্যাম্পাসের দিকে নিরাপদে অগ্রসর হচ্ছে</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Library Circulation */}
      {activeTab === 'library' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">বই ইস্যু ও রিটার্ন ট্র্যাকার</h2>
              <p className="text-xs text-slate-500 mt-0.5">স্বয়ংক্রিয় বিলম্ব জরিমানা (প্রতিদিন ৫৳) হিসাব</p>
            </div>
            <button
              type="button"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন বই ইস্যু করুন</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">বইয়ের শিরোনাম</th>
                  <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-3 px-4">ইস্যু তারিখ</th>
                  <th className="py-3 px-4">জমা দেওয়ার শেষ তারিখ</th>
                  <th className="py-3 px-4">স্ট্যাটাস ও জরিমানা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {libraryIssues.map((issue, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{issue.bookTitle}</td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">{issue.studentName}</td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono">{issue.issueDate}</td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono">{issue.dueDate}</td>
                    <td className="py-3.5 px-4">
                      {issue.status === 'ON_TIME' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          সময়মতো আছে
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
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
          <div className="md:col-span-2 p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">ক্যান্টিন মেনু ও দ্রুত অর্ডার</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { name: 'চিকেন বিরিয়ানি', price: 120 },
                { name: 'ভেজিটেবল রোল', price: 30 },
                { name: 'সিঙ্গারা (২ পিস)', price: 20 },
                { name: 'আপেল জুস', price: 40 },
                { name: 'মিনারেল ওয়াটার ৫০০মি.লি.', price: 15 },
              ].map((item, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex flex-col justify-between hover:border-indigo-200 transition-colors">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{item.name}</h3>
                    <p className="text-indigo-600 font-mono font-bold mt-1 text-sm">৳ {item.price}</p>
                  </div>
                  <button
                    type="button"
                    className="mt-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white text-xs font-semibold transition-colors border border-indigo-100"
                  >
                    অর্ডার যোগ করুন
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">RFID ওয়ালেট স্ক্যান ও রিচার্জ</h3>
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 mx-auto flex items-center justify-center font-bold">
                <Coffee className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-900">মারিয়াম আক্তার</p>
              <p className="text-xs text-slate-500 font-mono">Card: RFID-90248</p>
              <p className="text-xl font-extrabold text-emerald-600 font-mono pt-1">ব্যালেন্স: ৳ ৫২০</p>
            </div>
            <button
              type="button"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-all"
            >
              ৳ ৫০০ ব্যালেন্স রিচার্জ করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
