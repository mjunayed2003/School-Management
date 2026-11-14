'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  PhoneCall,
  Mail,
  Clock,
  CheckCircle2,
  PlusCircle,
  Search,
  BadgeCheck,
  LogOut,
  Calendar,
  Sparkles,
} from 'lucide-react';

export default function ReceptionistDashboardPage() {
  const [visitors, setVisitors] = useState([
    {
      id: 1,
      badge: 'PASS-01',
      name: 'মো: কামরুল ইসলাম',
      phone: '০১৭xxxxxxxx',
      purpose: 'অধ্যক্ষের সাথে সাক্ষাৎ (ভর্তি আলোচনা)',
      meetWith: 'প্রফেসর এ. কে. আজাদ (অধ্যক্ষ)',
      inTime: 'সকাল ০৯:১৫',
      outTime: null,
      status: 'ক্যাম্পাসে উপস্থিত',
    },
    {
      id: 2,
      badge: 'PASS-02',
      name: 'সুলতানা রাজিয়া',
      phone: '০১৮xxxxxxxx',
      purpose: 'ফি সংক্রান্ত হিসাব যাচাই',
      meetWith: 'হিসাব শাখা (কাউন্টার ১)',
      inTime: 'সকাল ০৯:৪৫',
      outTime: null,
      status: 'ক্যাম্পাসে উপস্থিত',
    },
    {
      id: 3,
      badge: 'PASS-03',
      name: 'বিকাশ কুরিয়ার ডেলিভারি ম্যান',
      phone: '০১৬xxxxxxxx',
      purpose: 'অফিসিয়াল নথিপত্র ডেলিভারি',
      meetWith: 'রেজিস্ট্রার অফিস',
      inTime: 'সকাল ১০:১০',
      outTime: 'সকাল ১০:২৫',
      status: 'প্রস্থান সম্পন্ন',
    },
  ]);

  const [inquiries, setInquiries] = useState([
    {
      id: 101,
      studentName: 'সাদিয়া তাসনিম',
      guardianName: 'জহিরুল ইসলাম',
      phone: '০১৭xxxxxxxx',
      targetClass: '৬ষ্ঠ শ্রেণি (প্রভাতী)',
      date: '১৪ নভে ২০২৬',
      status: 'ফর্ম সংগ্রহ করেছে',
    },
    {
      id: 102,
      studentName: 'আরাফাত রহমান',
      guardianName: 'মো: মিজানুর রহমান',
      phone: '০১৯xxxxxxxx',
      targetClass: '৯ম শ্রেণি (বিজ্ঞান)',
      date: '১৪ নভে ২০২৬',
      status: 'ফলো-আপ বাকি',
    },
  ]);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPurpose, setNewPurpose] = useState('ভর্তি সংক্রান্ত তথ্য');
  const [newMeet, setNewMeet] = useState('প্রিন্সিপাল অফিস');
  const [notice, setNotice] = useState<string | null>(null);

  const kpis = [
    {
      title: 'আজকের মোট ভিজিটর',
      value: '৪২ জন',
      sub: 'বর্তমানে ক্যাম্পাসে অবস্থান করছেন: ৭ জন',
      icon: Users,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'নতুন ভর্তি ইনকোয়ারি',
      value: '১৮ টি',
      sub: 'অনলাইন ও ফ্রন্ট ডেস্ক মিলিয়ে',
      icon: UserCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'ফোন কল ও নোটিশ রেজিস্টার',
      value: '২৬ টি রিসিভড',
      sub: 'অভিভাবক অনুসন্ধান ও সাধারণ কল',
      icon: PhoneCall,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
    {
      title: 'ডাক ও পার্সেল প্রেরণ/প্রাপ্তি',
      value: '৬ টি আইটেম',
      sub: 'শিক্ষা বোর্ড নথি ও কুরিয়ার পার্সেল',
      icon: Mail,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
  ];

  const handleAddVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName) return;
    const newPass = {
      id: visitors.length + 1,
      badge: `PASS-0${visitors.length + 1}`,
      name: newName,
      phone: newPhone || '০১৭xxxxxxxx',
      purpose: newPurpose,
      meetWith: newMeet,
      inTime: 'সকাল ১০:৪০',
      outTime: null,
      status: 'ক্যাম্পাসে উপস্থিত',
    };
    setVisitors([newPass, ...visitors]);
    setNewName('');
    setNewPhone('');
    setNotice(`ভিজিটর ${newName} এর জন্য ${newPass.badge} ইস্যু করা হয়েছে!`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCheckOut = (id: number) => {
    setVisitors(
      visitors.map((v) =>
        v.id === id
          ? { ...v, outTime: 'সকাল ১১:০০', status: 'প্রস্থান সম্পন্ন' }
          : v
      )
    );
    setNotice('ভিজিটরের প্রস্থান সফলভাবে রেকর্ড করা হয়েছে।');
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-700 font-bold text-xl shrink-0">
            রিসেপ
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-sky-50 text-sky-700 text-xs font-semibold mb-1 border border-sky-100">
              <Users className="w-3.5 h-3.5 text-sky-600" />
              <span>ফ্রন্ট অফিস ও রিসেপশন ডেস্ক</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">ফারহানা আক্তার</h1>
            <p className="text-xs text-slate-500">
              ফ্রন্ট ডেস্ক ও পাবলিক রিলেশন এক্সিকিউটিভ • ভিজিটর পাস, অনুসন্ধান ও কল লগ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>নতুন ভিজিটর পাস এন্ট্রি</span>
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

      {/* Main Grid: Visitor Log & Entry Form + Inquiries Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Visitor Log Table & Quick Registration */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Visitor Pass Form */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 mb-1">
              তাত্ক্ষণিক ভিজিটর পাস ইস্যু (Instant Gate Pass)
            </h2>
            <p className="text-xs text-slate-500 mb-4">ক্যাম্পাসে আগত অভিভাবক বা অতিথির তথ্য এন্ট্রি করুন</p>

            <form onSubmit={handleAddVisitor} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ভিজিটরের নাম
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="যেমন: মো: কামরুল ইসলাম"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    মোবাইল নম্বর
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="০১৭১১xxxxxx"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    সাক্ষাতের উদ্দেশ্য
                  </label>
                  <input
                    type="text"
                    value={newPurpose}
                    onChange={(e) => setNewPurpose(e.target.value)}
                    placeholder="যেমন: ভর্তি তথ্য, অধ্যক্ষের সাথে সাক্ষাৎ"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    কার সাথে সাক্ষাৎ করবেন
                  </label>
                  <select
                    value={newMeet}
                    onChange={(e) => setNewMeet(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                  >
                    <option value="প্রিন্সিপাল অফিস">প্রফেসর এ. কে. আজাদ (অধ্যক্ষ)</option>
                    <option value="উপাধ্যক্ষ মহোদয়">উপাধ্যক্ষ মহোদয়</option>
                    <option value="হিসাব শাখা">হিসাব শাখা (কাউন্টার ১)</option>
                    <option value="ভর্তি সেল">ভর্তি ও তথ্য সেল</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2"
                >
                  <BadgeCheck className="w-4 h-4" />
                  <span>গেট পাস তৈরি করুন</span>
                </button>
              </div>
            </form>
          </div>

          {/* Active Visitors Table */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">আজকের ভিজিটর লগ (Visitor Register)</h3>
                <p className="text-xs text-slate-500">প্রবেশ সময় ও প্রস্থান নিরীক্ষণ</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                মোট ৩টি এন্ট্রি
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">পাস নং</th>
                    <th className="py-2.5 px-3">ভিজিটরের নাম ও ফোন</th>
                    <th className="py-2.5 px-3">উদ্দেশ্য ও সাক্ষাতকার</th>
                    <th className="py-2.5 px-3">প্রবেশ/প্রস্থান</th>
                    <th className="py-2.5 px-3 text-right">স্ট্যাটাস ও অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {visitors.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-indigo-700">{v.badge}</td>
                      <td className="py-3 px-3">
                        <span className="block font-semibold text-slate-900">{v.name}</span>
                        <span className="text-[11px] text-slate-400">{v.phone}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="block font-medium text-slate-800">{v.purpose}</span>
                        <span className="text-[11px] text-slate-500">{v.meetWith}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div>ইন: {v.inTime}</div>
                        {v.outTime && <div className="text-slate-400">আউট: {v.outTime}</div>}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {v.outTime ? (
                          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            প্রস্থান সম্পন্ন
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleCheckOut(v.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors"
                          >
                            চেক আউট মার্ক করুন
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Admission Inquiry Tracker & Postal Log */}
        <div className="space-y-6">
          {/* Admission Inquiry Tracker */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                ভর্তি অনুসন্ধান (Admission Inquiries)
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                সেশন ২০২৬
              </span>
            </div>

            <div className="space-y-3">
              {inquiries.map((iq) => (
                <div key={iq.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="flex justify-between items-start">
                    <p className="text-xs font-bold text-slate-900">{iq.studentName}</p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                      {iq.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    আকাঙ্ক্ষিত শ্রেণি: <span className="font-semibold text-slate-800">{iq.targetClass}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    অভিভাবক: {iq.guardianName} ({iq.phone})
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="mt-4 w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs text-center transition-colors"
            >
              + নতুন অনুসন্ধান যোগ করুন
            </button>
          </div>

          {/* Courier / Dispatch Log */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              আজকের ডাক ও পার্সেল
            </h3>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর চিঠি</span>
                  <span className="text-emerald-600 text-[10px]">রিসিভড</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">রেজিস্ট্রার কর্তৃক গৃহীত • সকাল ১০:১৫</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>বিজ্ঞান ল্যাব সরঞ্জাম চালান</span>
                  <span className="text-emerald-600 text-[10px]">রিসিভড</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">ল্যাব ইনচার্জের নিকট হস্তান্তর</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

