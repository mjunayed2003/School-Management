'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  FlaskConical,
  Award,
  CheckCircle2,
  FileCheck,
  Search,
  BookOpen,
  CalendarCheck,
  Building2,
  Users,
  AlertCircle,
  Printer,
} from 'lucide-react';

export default function CollegeModulePage() {
  const [selectedGroup, setSelectedGroup] = useState<'science' | 'humanities' | 'business'>('science');
  const [notice, setNotice] = useState<string | null>(null);

  const kpis = [
    {
      title: 'মোট কলেজ শিক্ষার্থী',
      value: '১,২০০ জন',
      sub: 'একাদশ শ্রেণি: ৬২০ • দ্বাদশ শ্রেণি: ৫৮০',
      icon: GraduationCap,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'এইচএসসি বিজ্ঞান বিভাগ',
      value: '৫৫০ জন',
      sub: 'পদার্থ, রসায়ন, উচ্চতর গণিত ও জীববিজ্ঞান',
      icon: FlaskConical,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
    {
      title: 'টেস্ট পরীক্ষা কৃতকার্য হার',
      value: '৯৭.৪%',
      sub: 'বোর্ড ফরম পূরণের জন্য নির্বাচিত',
      icon: Award,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'এডমিট কার্ড রিলিজ ও ক্লিয়ারেন্স',
      value: '৫৬০ / ৫৮০ জন',
      sub: 'নো-ডিউস ও ৭৫% উপস্থিতি যাচাইকৃত',
      icon: FileCheck,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
  ];

  const collegeStudents = [
    {
      id: 1,
      name: 'তানভীর আহমেদ',
      roll: '১০০১',
      class: 'দ্বাদশ শ্রেণি',
      group: 'বিজ্ঞান (Science)',
      attendance: '৮৮%',
      cq: '৪৭/৫০',
      mcq: '২৪/২৫',
      practical: '২৫/২৫',
      total: '৯৬',
      gpa: '৫.০০ (A+)',
      duesStatus: 'পরিশোধিত',
      clearance: true,
    },
    {
      id: 2,
      name: 'ফারজানা ইয়াসমিন',
      roll: '১০০২',
      class: 'দ্বাদশ শ্রেণি',
      group: 'বিজ্ঞান (Science)',
      attendance: '৯২%',
      cq: '৪৪/৫০',
      mcq: '২২/২৫',
      practical: '২৪/২৫',
      total: '৯০',
      gpa: '৫.০০ (A+)',
      duesStatus: 'পরিশোধিত',
      clearance: true,
    },
    {
      id: 3,
      name: 'মাহমুদুল হক',
      roll: '১০০৫',
      class: 'দ্বাদশ শ্রেণি',
      group: 'বিজ্ঞান (Science)',
      attendance: '৬৮%',
      cq: '৩৬/৫০',
      mcq: '১৮/২৫',
      practical: '২২/২৫',
      total: '৭৬',
      gpa: '৪.০০ (A)',
      duesStatus: '৳ ৩,৫০০ বকেয়া',
      clearance: false,
    },
  ];

  const handleIssueClearance = (student: string) => {
    setNotice(`${student} এর এইচএসসি নো-ডিউস ক্লিয়ারেন্স ও এডমিট কার্ড অনুমোদিত হয়েছে!`);
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* College Header Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-2xl shrink-0">
            🎓
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1 border border-indigo-100">
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>উচ্চ মাধ্যমিক ও কলেজ স্পেশালাইজড স্যুট</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              আইডিয়াল কলেজ (একাদশ ও দ্বাদশ শ্রেণি)
            </h1>
            <p className="text-xs text-slate-500">
              এইচএসসি গ্রুপ ম্যানেজমেন্ট, সিকিউ-এমসিকিউ-ব্যবহারিক স্প্লিট মার্কস ও বোর্ড এডমিট ক্লিয়ারেন্স
            </p>
          </div>
        </div>

        {/* Group Selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSelectedGroup('science')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedGroup === 'science'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🔬 বিজ্ঞান বিভাগ
          </button>
          <button
            type="button"
            onClick={() => setSelectedGroup('humanities')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedGroup === 'humanities'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            📚 মানবিক বিভাগ
          </button>
          <button
            type="button"
            onClick={() => setSelectedGroup('business')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedGroup === 'business'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            💼 ব্যবসায় শিক্ষা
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

      {/* Main Grid: HSC Tabulation with Practical Marks & Board Clearance */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              এইচএসসি নির্বাচনী (Test) পরীক্ষা নম্বর বিভাজন ও বোর্ড ক্লিয়ারেন্স
            </h2>
            <p className="text-xs text-slate-500">
              ৫০ সিকিউ (CQ) + ২৫ এমসিকিউ (MCQ) + ২৫ ল্যাব প্র্যাকটিক্যাল = ১০০ পূর্ণমান পদ্ধতি
            </p>
          </div>
          <button
            type="button"
            className="px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>এডমিট কার্ড প্রিন্ট ব্যাচ</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-3">শিক্ষার্থী ও রোল</th>
                <th className="py-2.5 px-3">উপস্থিতি</th>
                <th className="py-2.5 px-3">CQ (৫০)</th>
                <th className="py-2.5 px-3">MCQ (২৫)</th>
                <th className="py-2.5 px-3">ব্যবহারিক (২৫)</th>
                <th className="py-2.5 px-3">মোট ও GPA</th>
                <th className="py-2.5 px-3">ফি স্ট্যাটাস</th>
                <th className="py-2.5 px-3 text-right">বোর্ড এডমিট ক্লিয়ারেন্স</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {collegeStudents.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {s.name}
                    <span className="block text-[11px] text-slate-400 font-mono">রোল: {s.roll}</span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-bold ${
                        parseInt(s.attendance) >= 75 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {s.attendance}
                    </span>
                    {parseInt(s.attendance) < 75 && (
                      <span className="block text-[9px] text-rose-500 font-semibold">শর্তহীন নয়</span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono font-medium text-slate-800">{s.cq}</td>
                  <td className="py-3 px-3 font-mono font-medium text-slate-800">{s.mcq}</td>
                  <td className="py-3 px-3 font-mono font-bold text-sky-700">{s.practical}</td>
                  <td className="py-3 px-3">
                    <span className="font-bold text-slate-900">{s.total}/১০০</span>
                    <span className="block text-[11px] font-bold text-emerald-700">{s.gpa}</span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.duesStatus === 'পরিশোধিত'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                          : 'bg-rose-50 text-rose-700 border border-rose-100'
                      }`}
                    >
                      {s.duesStatus}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    {s.clearance ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>এডমিট প্রস্তুত</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleIssueClearance(s.name)}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold transition-colors"
                      >
                        ক্লিয়ারেন্স দিন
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
  );
}

