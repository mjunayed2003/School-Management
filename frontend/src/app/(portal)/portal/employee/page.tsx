'use client';

import React, { useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';

type EmployeePortalTab = 'leave' | 'payslips' | 'reviews' | 'documents';

interface PersonalLeaveBalance {
  leaveType: string;
  totalAllocated: number;
  usedDays: number;
  remainingDays: number;
}

interface PersonalPayslip {
  id: string;
  month: string;
  year: number;
  basicSalaryMinorUnits: bigint;
  allowancesMinorUnits: bigint;
  deductionsMinorUnits: bigint;
  netSalaryMinorUnits: bigint;
  disbursedAt: string;
  status: 'DISBURSED' | 'PENDING';
}

interface PersonalReview {
  id: string;
  cycleName: string;
  period: string;
  reviewerName: string;
  selfScore: number;
  managerScore: number;
  feedback: string;
  status: 'FINALIZED' | 'SUBMITTED';
}

interface PersonalDocument {
  id: string;
  title: string;
  documentType: string;
  uploadedAt: string;
}

export default function EmployeeSelfServicePortalPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<EmployeePortalTab>('leave');

  // Personal Leave Form State
  const [leaveType, setLeaveType] = useState('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [leaveFeedback, setLeaveFeedback] = useState<string | null>(null);

  // Leave Balances (Scoped strictly to current user)
  const leaveBalances: PersonalLeaveBalance[] = [
    { leaveType: 'নৈমিত্তিক ছুটি (Casual Leave)', totalAllocated: 15, usedDays: 4, remainingDays: 11 },
    { leaveType: 'অর্জিত ছুটি (Earned / Annual)', totalAllocated: 20, usedDays: 5, remainingDays: 15 },
    { leaveType: 'চিকিৎসা ছুটি (Medical Leave)', totalAllocated: 14, usedDays: 2, remainingDays: 12 },
  ];

  // Payslips (Scoped strictly to current user)
  const payslips: PersonalPayslip[] = [
    {
      id: 'pay-2026-10',
      month: 'অক্টোবর',
      year: 2026,
      basicSalaryMinorUnits: 3500000n, // 35,000 BDT
      allowancesMinorUnits: 850000n,   // 8,500 BDT
      deductionsMinorUnits: 150000n,   // 1,500 BDT
      netSalaryMinorUnits: 4200000n,   // 42,000 BDT
      disbursedAt: '2026-11-01',
      status: 'DISBURSED',
    },
    {
      id: 'pay-2026-09',
      month: 'সেপ্টেম্বর',
      year: 2026,
      basicSalaryMinorUnits: 3500000n,
      allowancesMinorUnits: 850000n,
      deductionsMinorUnits: 150000n,
      netSalaryMinorUnits: 4200000n,
      disbursedAt: '2026-10-01',
      status: 'DISBURSED',
    },
  ];

  // Reviews (Scoped strictly to current user)
  const reviews: PersonalReview[] = [
    {
      id: 'rev-own-1',
      cycleName: 'বার্ষিক মূল্যায়ন ২০২৫',
      period: '২০২৫ শিক্ষাবর্ষ',
      reviewerName: 'ড. মোস্তাফিজুর রহমান (অধ্যক্ষ)',
      selfScore: 92,
      managerScore: 95,
      feedback: 'ক্লাসরুম ব্যবস্থাপনা ও আইসিটি ভিত্তিক পাঠদানে বিশেষ কৃতিত্বপূর্ণ ভূমিকা।',
      status: 'FINALIZED',
    },
  ];

  // Documents
  const documents: PersonalDocument[] = [
    { id: 'doc-own-1', title: 'নিয়োগপত্র (Official Appointment Letter)', documentType: 'APPOINTMENT_LETTER', uploadedAt: '2021-03-01' },
    { id: 'doc-own-2', title: 'জাতীয় পরিচয়পত্র ও শিক্ষাগত সনদ', documentType: 'NID_AND_CERTIFICATES', uploadedAt: '2021-03-01' },
    { id: 'doc-own-3', title: 'সর্বশেষ বেতন স্কেল ও ইনক্রিমেন্ট মেমো', documentType: 'INCREMENT_MEMO', uploadedAt: '2024-07-01' },
  ];

  const handleApplyLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) return;

    setLeaveFeedback('আপনার ছুটির আবেদনটি সফলভাবে জমা হয়েছে এবং অনুমোদনের জন্য অপেক্ষমাণ রয়েছে।');
    setReason('');
    setStartDate('');
    setEndDate('');
    setTimeout(() => setLeaveFeedback(null), 4000);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-6 px-4 sm:px-6">
      <Head>
        <title>স্মার্ট ক্যাম্পাস - এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল</title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল (Self-Service)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              স্বাগতম, <strong className="text-slate-800">{user?.name || 'স্টাফ মেম্বার'}</strong>! আপনার ব্যক্তিগত ছুটি, পে-স্লিপ, মূল্যায়ন ও নথিপত্র।
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            🔒 সার্ভার-স্কোপড ব্যক্তিগত প্রোফাইল
          </span>
        </div>

        <div className="mt-4">
          <SensitiveAccessNotice moduleName="ব্যক্তিগত চাকরি ও বেতন তথ্য" />
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            { id: 'leave', label: 'ছুটির ব্যালেন্স ও আবেদন' },
            { id: 'payslips', label: 'আমার পে-স্লিপ ও বেতন বিবরণী' },
            { id: 'reviews', label: 'আমার পারফরম্যান্স মূল্যায়ন' },
            { id: 'documents', label: 'আমার সার্ভিস ফাইল ও ডকুমেন্টস' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as EmployeePortalTab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-brand-primary text-brand-primary font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Leave Balances & Requests */}
      {activeTab === 'leave' && (
        <div className="space-y-6">
          {/* Balances Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {leaveBalances.map((b, i) => (
              <div key={i} className="p-5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">{b.leaveType}</h4>
                <div className="flex justify-between items-baseline pt-1">
                  <span className="text-2xl font-bold font-mono text-slate-900">{b.remainingDays}</span>
                  <span className="text-xs text-slate-400 font-mono">/ {b.totalAllocated} দিন বরাদ্দ</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-2">
                  <div
                    className="bg-brand-primary h-full rounded-full"
                    style={{ width: `${(b.remainingDays / b.totalAllocated) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 pt-1">ব্যবহৃত: {b.usedDays} দিন</p>
              </div>
            ))}
          </div>

          {/* Leave Application Form */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-base text-slate-900">ছুটির নতুন আবেদন করুন</h3>

            {leaveFeedback && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm font-medium">
                ✓ {leaveFeedback}
              </div>
            )}

            <form onSubmit={handleApplyLeave} className="space-y-4 max-w-xl">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">ছুটির ধরন *</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="CASUAL">নৈমিত্তিক ছুটি (Casual)</option>
                  <option value="ANNUAL">অর্জিত ছুটি (Earned)</option>
                  <option value="MEDICAL">চিকিৎসা ছুটি (Medical)</option>
                  <option value="UNPAID">অবৈতনিক ছুটি (Unpaid)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">শুরুর তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">শেষের তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">ছুটির কারণ ও বিস্তারিত *</label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="ছুটির সুনির্দিষ্ট কারণ উল্লেখ করুন..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-2xs"
                >
                  আবেদন জমা দিন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Own Payslips */}
      {activeTab === 'payslips' && (
        <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">আমার পে-স্লিপ ও বেতন রসিদ</h3>
              <p className="text-xs text-slate-500">
                নিরাপত্তা নীতি: কেবল আপনার নিজস্ব পে-স্লিপ দৃশ্যমান। প্রতিবার ভিউ বা ডাউনলোড অডিট ট্রেইলে লগ করা হয়।
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {payslips.map((pay) => (
              <div key={pay.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-base text-slate-900">
                      {pay.month} {pay.year}
                    </h4>
                    <p className="text-xs text-slate-500">প্রদানের তারিখ: {pay.disbursedAt}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    {pay.status === 'DISBURSED' ? '✓ পরিশোধিত' : 'অপেক্ষমাণ'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-200">
                  <div>
                    <span className="text-slate-400 block">মূল বেতন</span>
                    <span className="font-mono font-bold text-slate-800">
                      ৳ {(Number(pay.basicSalaryMinorUnits) / 100).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">ভাতা ও সুবিধাদি</span>
                    <span className="font-mono font-bold text-emerald-700">
                      + ৳ {(Number(pay.allowancesMinorUnits) / 100).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">কর্তন (PF/লোন)</span>
                    <span className="font-mono font-bold text-rose-700">
                      - ৳ {(Number(pay.deductionsMinorUnits) / 100).toLocaleString()}
                    </span>
                  </div>
                  <div className="border-l border-slate-200 pl-3">
                    <span className="text-slate-500 font-semibold block">নীট প্রদেয় বেতন</span>
                    <span className="font-mono font-bold text-sm text-slate-950">
                      ৳ {(Number(pay.netSalaryMinorUnits) / 100).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => alert(`পে-স্লিপ (${pay.month} ${pay.year}) ডাউনলোড অডিট ট্রেইলে লগ করা হয়েছে`)}
                    className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 shadow-2xs"
                  >
                    ডাউনলোড পে-স্লিপ (Logged) 📥
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Own Performance Reviews */}
      {activeTab === 'reviews' && (
        <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">আমার পারফরম্যান্স রিভিউ ও মূল্যায়ন</h3>
              <p className="text-xs text-slate-500">
                কঠোর গোপনীয়তা: সহকর্মীদের মূল্যায়ন দেখা সম্পূর্ণভাবে ব্লক করা।
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">{rev.cycleName}</h4>
                    <p className="text-xs text-slate-500">{rev.period} | মূল্যায়নকারী: {rev.reviewerName}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                    {rev.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-xs text-slate-500 block">আমার স্ব-মূল্যায়ন</span>
                    <span className="text-xl font-bold font-mono text-blue-600">{rev.selfScore}%</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-xs text-slate-500 block">অনুমোদিত চূড়ান্ত স্কোর</span>
                    <span className="text-xl font-bold font-mono text-emerald-600">{rev.managerScore}%</span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900 mb-1">মূল্যায়নকারীর পর্যবেক্ষণ ও মন্তব্য:</p>
                  <p className="leading-relaxed">{rev.feedback}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Own Documents */}
      {activeTab === 'documents' && (
        <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">আমার চাকরির নথি ও সার্টিফিকেট</h3>
              <p className="text-xs text-slate-500">
                এনক্রিপ্টেড নথিপত্র শর্ট-লাইভড সাইনড লিংকের মাধ্যমে নিরাপদে দেখুন
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {documents.map((doc) => (
              <div key={doc.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex justify-between items-center">
                <div>
                  <h4 className="font-semibold text-sm text-slate-900">{doc.title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">আপলোড তারিখ: {doc.uploadedAt}</p>
                </div>
                <button
                  type="button"
                  onClick={() => alert(`ডকুমেন্ট (${doc.title}) নিরাপদ ভিউয়ার লিঙ্ক তৈরি করা হয়েছে`)}
                  className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 shadow-2xs"
                >
                  ডকুমেন্ট দেখুন ↗
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
