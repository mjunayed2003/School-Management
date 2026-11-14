'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Clock,
  CalendarCheck,
  BookOpen,
  CheckCircle2,
  FileText,
  Sparkles,
  AlertCircle,
  Users,
  ChevronRight,
  Send,
  Download,
  Check,
  X,
  GraduationCap,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function TeacherDashboardPage() {
  const [markedPeriods, setMarkedPeriods] = useState<number[]>([1]);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadTeacherData() {
      // Live routine call
      await apiRequest('/academic/routines');
    }
    loadTeacherData();
  }, []);

  const kpis = [
    {
      title: 'আজকের ক্লাসের সংখ্যা',
      value: '৪ টি পিরিয়ড',
      sub: '১ম ক্লাস সম্পন্ন, ৩টি বাকি',
      icon: Clock,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'আমার ক্লাসের উপস্থিতি',
      value: '৯৬.৪%',
      sub: '১০ম শ্রেণি শাখা-ক (৪৮/৫০ উপস্থিত)',
      icon: CalendarCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'মূল্যায়ন বাকি হোমওয়ার্ক',
      value: '১৮ টি জমা',
      sub: 'অধ্যায় ৫: স্থানাঙ্ক জ্যামিতি',
      icon: FileText,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'মোট সক্রিয় শিক্ষার্থী',
      value: '২৩০ জন',
      sub: 'নবম ও দশম শ্রেণির ৪টি সেকশন',
      icon: Users,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
  ];

  const todayRoutine = [
    {
      period: 1,
      time: '০৮:৩০ - ০৯:১৫',
      grade: '১০ম শ্রেণি (শাখা-ক)',
      subject: 'উচ্চতর গণিত',
      room: 'রুম ৩০১',
      topic: 'অধ্যায় ৫: স্থানাঙ্ক জ্যামিতি ও ক্ষেত্রফল',
      done: true,
    },
    {
      period: 2,
      time: '০৯:২০ - ১০:০৫',
      grade: '৯ম শ্রেণি (শাখা-খ)',
      subject: 'সাধারণ বিজ্ঞান',
      room: 'বিজ্ঞান ল্যাব ২',
      topic: 'আলোর প্রতিফলন ও প্রতিসরণ সূত্র',
      done: false,
    },
    {
      period: 4,
      time: '১১:০০ - ১১:৪৫',
      grade: '৮ম শ্রেণি (শাখা-ক)',
      subject: 'সাধারণ গণিত',
      room: 'রুম ২০৪',
      topic: 'বীজগণিতীয় সূত্রাবলি ও প্রয়োগ',
      done: false,
    },
    {
      period: 6,
      time: '০১:৩০ - ০২:১৫',
      grade: '১০ম শ্রেণি (শাখা-খ)',
      subject: 'উচ্চতর গণিত প্র্যাকটিক্যাল',
      room: 'কম্পিউটার ল্যাব ১',
      topic: 'জ্যামিতিক অঙ্কন ও গ্রাফ প্রেজেন্টেশন',
      done: false,
    },
  ];

  const pendingHomework = [
    {
      id: 1,
      student: 'আফরিন সুলতানা',
      roll: '১০১',
      grade: '১০ম - ক',
      title: 'স্থানাঙ্ক জ্যামিতির সমস্যা ১-৫',
      submittedAt: 'আজ সকাল ০৭:৩০',
      status: 'মূল্যায়ন বাকি',
    },
    {
      id: 2,
      student: 'মাহমুদুল হাসান',
      roll: '১০২',
      grade: '১০ম - ক',
      title: 'স্থানাঙ্ক জ্যামিতির সমস্যা ১-৫',
      submittedAt: 'আজ সকাল ০৮:১০',
      status: 'মূল্যায়ন বাকি',
    },
    {
      id: 3,
      student: 'তানভীর আহমেদ',
      roll: '২০৫',
      grade: '৯ম - খ',
      title: 'আলোর প্রতিসরণের রশ্মিচিত্র',
      submittedAt: 'গতকাল রাত ০৯:১৫',
      status: 'মূল্যায়ন বাকি',
    },
  ];

  const leaveRequests = [
    {
      id: 1,
      student: 'নাফিস ফুয়াদ',
      roll: '১০৬',
      grade: '১০ম - ক',
      days: '২ দিন (১৫-১৬ নভেম্বর)',
      reason: 'অসুস্থতাজনিত (জ্বর)',
      guardian: '০১৭xxxxxxxx (বাবা)',
    },
  ];

  const handleMarkClassDone = (periodNum: number) => {
    if (!markedPeriods.includes(periodNum)) {
      setMarkedPeriods([...markedPeriods, periodNum]);
      setActionNotice(`পিরিয়ড ${periodNum} ক্লাস সফলভাবে সম্পন্ন মার্ক করা হয়েছে।`);
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Teacher Profile & Welcome Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl shrink-0">
            রই
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1 border border-indigo-100">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>শিক্ষক পোর্টাল • ক্লাস টিচার (১০ম - শাখা ক)</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">জনাব রফিকুল ইসলাম</h1>
            <p className="text-xs text-slate-500">
              সিনিয়র সহকারী শিক্ষক (উচ্চতর গণিত ও পদার্থবিজ্ঞান) • শিক্ষক আইডি: TCH-2026-042
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/erp/attendance"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>আজকের সেকশন হাজিরা</span>
          </Link>
          <Link
            href="/erp/ai"
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 shadow-xs transition-all flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>AI লেসন প্ল্যানার</span>
          </Link>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* 4 PeopleDesk KPI Cards */}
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

      {/* Main Grid: Today's Routine Schedule + Homework Grading & Leave Approval */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Today's Class Routine */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">আজকের ক্লাস রুটিন ও সময়সূচি</h2>
                <p className="text-xs text-slate-500">স্মার্ট রুটিন বিল্ডার দ্বারা স্বয়ংক্রিয় নির্ধারিত শিডিউল</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                ১৪ নভেম্বর ২০২৬, বৃহস্পতিবার
              </span>
            </div>

            <div className="space-y-3">
              {todayRoutine.map((item) => {
                const isCompleted = markedPeriods.includes(item.period);
                return (
                  <div
                    key={item.period}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isCompleted
                        ? 'bg-slate-50/80 border-slate-200 opacity-80'
                        : 'bg-white border-slate-200 hover:border-indigo-200 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center font-bold text-xs shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                        }`}
                      >
                        <span className="text-[10px] font-medium">পিরিয়ড</span>
                        <span>{item.period}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900">{item.subject}</h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {item.grade}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {item.room}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">
                          বিষয়বস্তু: <span className="font-medium text-slate-800">{item.topic}</span>
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{item.time}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-100">
                          <Check className="w-3.5 h-3.5" />
                          <span>সম্পন্ন</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarkClassDone(item.period)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                        >
                          সম্পন্ন মার্ক করুন
                        </button>
                      )}
                      <Link
                        href="/erp/attendance"
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                        title="হাজিরা তুলুন"
                      >
                        <CalendarCheck className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Homework Grading Table */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">শিক্ষার্থীদের অনলাইন হোমওয়ার্ক জমাসমূহ</h3>
                <p className="text-xs text-slate-500">মূল্যায়ন করে গ্রেড বা ফিডব্যাক প্রদান করুন</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                ৩টি পেন্ডিং
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">শিক্ষার্থী ও রোল</th>
                    <th className="py-2.5 px-3">শ্রেণি</th>
                    <th className="py-2.5 px-3">অ্যাসাইনমেন্ট শিরোনাম</th>
                    <th className="py-2.5 px-3">জমার সময়</th>
                    <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {pendingHomework.map((hw) => (
                    <tr key={hw.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {hw.student}
                        <span className="block text-[11px] text-slate-400 font-mono">রোল: {hw.roll}</span>
                      </td>
                      <td className="py-3 px-3">{hw.grade}</td>
                      <td className="py-3 px-3 font-medium text-slate-800">{hw.title}</td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">{hw.submittedAt}</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                        >
                          নম্বর দিন
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Quick Class Teacher Attendance + Leave Requests */}
        <div className="space-y-6">
          {/* Quick Attendance Widget */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              ক্লাস টিচার কুইক কন্ট্রোল
            </h3>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">১০ম শ্রেণি - শাখা ক</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  আজকের হাজিরা সম্পন্ন
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-slate-400 text-[10px]">উপস্থিত</span>
                  <span className="text-base font-bold text-emerald-600">৪৮ জন</span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-slate-400 text-[10px]">অনুপস্থিত</span>
                  <span className="text-base font-bold text-rose-600">২ জন</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                অনুপস্থিত ২ জন শিক্ষার্থীর অভিভাবকের কাছে স্বয়ংক্রিয় বাংলা SMS পাঠানো হয়েছে।
              </p>
              <Link
                href="/erp/attendance"
                className="w-full py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200 text-center block transition-colors"
              >
                হাজিরা খাতা এডিট করুন
              </Link>
            </div>
          </div>

          {/* Leave Application Approval */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              অনুমোদনের জন্য ছুটির আবেদন
            </h3>
            <div className="space-y-3">
              {leaveRequests.map((lr) => (
                <div key={lr.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{lr.student}</p>
                      <p className="text-[11px] text-slate-500">
                        রোল: {lr.roll} • {lr.grade}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      পেন্ডিং
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-0.5">
                    <p>মেয়াদ: <span className="font-medium text-slate-800">{lr.days}</span></p>
                    <p>কারণ: <span className="font-medium text-slate-800">{lr.reason}</span></p>
                    <p className="text-[10px] text-slate-400">অভিভাবক: {lr.guardian}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>মঞ্জুর করুন</span>
                    </button>
                    <button
                      type="button"
                      className="flex-1 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 font-bold text-xs border border-slate-200 flex items-center justify-center gap-1 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>প্রত্যাখ্যান</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Shortcuts to Lesson Planning & Exam Marks */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>AI শিক্ষক সহকারী টুলস</span>
            </div>
            <p className="text-[11px] text-slate-600">
              জেমিনি AI দিয়ে সেকেন্ডেই এনসিটিবি পাঠ্যক্রম অনুযায়ী সৃজনশীল ও বহুনির্বাচনী প্রশ্নপত্র ও উত্তরমালা তৈরি করুন।
            </p>
            <Link
              href="/erp/ai"
              className="block w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs text-center shadow-xs transition-colors"
            >
              AI প্রশ্নপত্র জেনারেটরে যান
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

