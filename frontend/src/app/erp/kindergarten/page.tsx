'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Baby,
  Smile,
  ShieldCheck,
  Heart,
  Star,
  Clock,
  CheckCircle2,
  CalendarCheck,
  PlusCircle,
  Search,
  Sparkles,
  Phone,
  UserCheck,
  Award,
} from 'lucide-react';

export default function KindergartenModulePage() {
  const [activeTab, setActiveTab] = useState<'pickup' | 'activity' | 'daycare'>('pickup');
  const [passNotice, setPassNotice] = useState<string | null>(null);

  const kpis = [
    {
      title: 'মোট শিশু শিক্ষার্থী',
      value: '১৪৫ জন',
      sub: 'প্লে, নার্সারি ও কেজি (৩টি সেকশন)',
      icon: Baby,
      color: 'bg-rose-50 text-rose-600 border-rose-100',
    },
    {
      title: 'আজকের ডে-কেয়ার উপস্থিতি',
      value: '৯৭.২%',
      sub: '১৪১ জন শিশু উপস্থিত • ৪ জন অনুপস্থিত',
      icon: Smile,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'নিরাপদ পিকআপ ভেরিফাইড',
      value: '১২৮ জন রিলিজড',
      sub: 'অভিভাবক ছবি ও ওটিপি যাচাই সম্পন্ন',
      icon: ShieldCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'তারকা মূল্যায়ন সম্পন্ন',
      value: '১০০%',
      sub: 'আজকের ছড়া, অঙ্কন ও সামাজিক আচরণ',
      icon: Star,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
  ];

  const pickupList = [
    {
      id: 1,
      student: 'আরিয়া রহমান',
      class: 'নার্সারি (রোজ সেকশন)',
      roll: '১২',
      authorizedPerson: 'মোসা: নুসরাত জাহান (মা)',
      phone: '০১৭xxxxxxxx',
      otp: '৮৯৪১',
      status: 'অপেক্ষমাণ',
      photoBg: 'bg-rose-100 text-rose-700',
    },
    {
      id: 2,
      student: 'তাহসিন আহমেদ',
      class: 'প্লে-গ্রুপ (বাটারফ্লাই সেকশন)',
      roll: '০৪',
      authorizedPerson: 'মো: রফিকুল ইসলাম (বাবা)',
      phone: '০১৮xxxxxxxx',
      otp: '৫২১০',
      status: 'অপেক্ষমাণ',
      photoBg: 'bg-sky-100 text-sky-700',
    },
    {
      id: 3,
      student: 'যায়ান চৌধুরী',
      class: 'কেজি-১ (সানফ্লাওয়ার সেকশন)',
      roll: '০৮',
      authorizedPerson: 'সেলিনা বেগম (খালা - অনুমোদিত)',
      phone: '০১৬xxxxxxxx',
      otp: '৬৭২০',
      status: 'রিলিজ সম্পন্ন (১২:১৫)',
      photoBg: 'bg-emerald-100 text-emerald-700',
    },
  ];

  const activityAssessments = [
    {
      student: 'আরিয়া রহমান',
      class: 'নার্সারি',
      rhymes: 5,
      coloring: 5,
      manners: 4,
      napQuality: 'শান্ত ও স্বাভাবিক',
      remark: 'সুন্দর ছড়া বলতে পারে ও বন্ধুদের সাথে খেলনা শেয়ার করে।',
    },
    {
      student: 'তাহসিন আহমেদ',
      class: 'প্লে-গ্রুপ',
      rhymes: 4,
      coloring: 5,
      manners: 5,
      napQuality: '১ ঘণ্টা ঘুমিয়েছে',
      remark: 'রঙ চেনার দক্ষতা চমৎকার, খাবার নিজে নিজে খাওয়ার চেষ্টা করছে।',
    },
  ];

  const handleAuthorizeRelease = (student: string) => {
    setPassNotice(`অভিভাবক যাচাই সম্পন্ন! ${student} কে নিরাপদে পিকআপ অনুমোদন দেওয়া হয়েছে।`);
    setTimeout(() => setPassNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Kindergarten Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 font-bold text-2xl shrink-0">
            🧸
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold mb-1 border border-rose-100">
              <Baby className="w-3.5 h-3.5 text-rose-600" />
              <span>কিন্ডারগার্টেন ও প্রি-স্কুল স্পেশালাইজড স্যুট</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              লিটল অ্যাঞ্জেলস কিন্ডারগার্টেন ও ডে-কেয়ার
            </h1>
            <p className="text-xs text-slate-500">
              প্লে, নার্সারি ও কেজি শ্রেণির শিশুর সার্বিক বিকাশ, নিরাপদ পিকআপ অথরাইজেশন ও তারকা মূল্যায়ন
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('pickup')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'pickup'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🛡️ নিরাপদ পিকআপ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'activity'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ⭐ তারকা মূল্যায়ন
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('daycare')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'daycare'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🍼 ডে-কেয়ার ও ঘুম
          </button>
        </div>
      </div>

      {passNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{passNotice}</span>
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

      {/* Tab 1: Toddler Safe Pickup Authorization */}
      {activeTab === 'pickup' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  নিরাপদ ছুটির সময় অভিভাবক পিকআপ গেটপাস
                </h2>
                <p className="text-xs text-slate-500">
                  শিশু হস্তান্তরের পূর্বে অনুমোদিত অভিভাবকের ছবি ও ওটিপি (OTP) মিলিয়ে নিশ্চিত করুন
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100">
                ছুটি চলমান (দুপুর ১২:০০ - ০১:০০)
              </span>
            </div>

            <div className="space-y-3">
              {pickupList.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${item.photoBg}`}
                    >
                      {item.student.slice(0, 2)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-slate-900">{item.student}</h4>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {item.class} • রোল {item.roll}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 mt-1 font-medium">
                        অনুমোদিত পিকআপ ব্যক্তি: <span className="font-bold text-indigo-700">{item.authorizedPerson}</span>
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center gap-2">
                        <span>মোবাইল: {item.phone}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold border border-amber-200">
                          পিকআপ OTP: {item.otp}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="self-end sm:self-center">
                    {item.status.includes('রিলিজ') ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-100">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.status}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAuthorizeRelease(item.student)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors"
                      >
                        পিকআপ অনুমোদন দিন
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Pickup Rules Card */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              কিন্ডারগার্টেন নিরাপত্তা নীতিমালা
            </h3>
            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 mb-1">১. ডিজিটাল পিকআপ কার্ড ছাড়া ছাড়পত্র নয়</p>
                <p className="text-[11px] text-slate-500">অভিভাবকের অ্যাপে জেনারেট হওয়া ৪ ডিজিটের ওটিপি গেটের ট্যাবলেটে পাঞ্চ করতে হবে।</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 mb-1">২. বিকল্প অভিভাবক অনুমোদন</p>
                <p className="text-[11px] text-slate-500">মা/বাবা ছাড়া অন্য কেউ (ড্রাইভার/গৃহপরিচারিকা/আত্মীয়) নিতে আসলে প্রোফাইলে তার এনআইডি ও ছবি পূর্ব-অনুমোদিত থাকতে হবে।</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: 5-Star Behavioral & Activity Assessment */}
      {activeTab === 'activity' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                শিশুর আচরণগত ও সৃজনশীল তারকা মূল্যায়ন (Star Assessment)
              </h2>
              <p className="text-xs text-slate-500">
                ঐতিহ্যবাহী নম্বর পদ্ধতির পরিবর্তে রঙ, ছড়া, সামাজিক আচরণ ও সক্রিয়তায় ৫-স্টার মূল্যায়ন
              </p>
            </div>
            <button
              type="button"
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>নতুন মূল্যায়ন যোগ করুন</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activityAssessments.map((a, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                      {a.student.slice(0, 2)}
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{a.student}</h4>
                      <p className="text-[10px] text-slate-500">{a.class}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    আজকের ডায়েরি
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">ছড়া ও মুখে বলা:</span>
                    <div className="flex text-amber-400">
                      {'★'.repeat(a.rhymes)}{'☆'.repeat(5 - a.rhymes)}
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">অঙ্কন ও রঙ চেনা:</span>
                    <div className="flex text-amber-400">
                      {'★'.repeat(a.coloring)}{'☆'.repeat(5 - a.coloring)}
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">ভদ্রতা ও সামাজিক আচরণ:</span>
                    <div className="flex text-amber-400">
                      {'★'.repeat(a.manners)}{'☆'.repeat(5 - a.manners)}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="font-semibold text-slate-900">শিক্ষিকার মন্তব্য: </span>
                  {a.remark}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Daycare, Meals & Nap Tracking */}
      {activeTab === 'daycare' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            ডে-কেয়ার পর্যবেক্ষণ, দুপুরের খাবার ও ঘুম লগ
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            অভিভাবকরা তাদের প্যারেন্ট অ্যাপে লাইভ দেখতে পান শিশু কখন খাবার খেয়েছে ও কতক্ষণ ঘুমিয়েছে
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">🍎 সকালের টিফিন (১০:০০ AM)</span>
              <p className="text-xs text-slate-600">ফল ও পুষ্টিকর দুধ সম্পন্ন</p>
              <span className="text-[10px] font-semibold text-emerald-600 mt-2 block">সকল শিশুর খাদ্য গ্রহণ শতভাগ</span>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">😴 দুপুরের ঘুম (১২:৩০ - ০১:৩০ PM)</span>
              <p className="text-xs text-slate-600">শান্ত ও আরামদায়ক ঘুমের পরিবেশ</p>
              <span className="text-[10px] font-semibold text-indigo-600 mt-2 block">সুপারভাইজার শিক্ষিকা উপস্থিত</span>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 block mb-1">🩺 তাপমাত্রা ও স্বাস্থ্য চেক</span>
              <p className="text-xs text-slate-600">ইনফ্রারেড থার্মোমিটার দ্বারা স্ক্যান</p>
              <span className="text-[10px] font-semibold text-emerald-600 mt-2 block">সকল শিশুর স্বাস্থ্য স্বাভাবিক</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

