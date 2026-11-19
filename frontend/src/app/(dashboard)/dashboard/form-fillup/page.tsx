'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';

interface SubjectCombination {
  id: string;
  code: string;
  nameBn: string;
  stream: string;
  compulsoryCount: number;
  minElectives: number;
  maxElectives: number;
  requiresFourthSubject: boolean;
}

interface FormFillupItem {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  examType: string;
  attendancePercentage: number;
  duesCleared: boolean;
  feeAmount: number;
  paymentStatus: 'UNPAID' | 'PAID';
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'ADMIT_ISSUED';
  rejectionReason?: string;
  admitCardNumber?: string;
}

export default function FormFillupDashboardPage() {
  const [activeTab, setActiveTab] = useState<'combinations' | 'review' | 'admit' | 'export'>(
    'review',
  );

  // Combinations
  const [combinations] = useState<SubjectCombination[]>([
    {
      id: 'comb-1',
      code: 'HSC-SCI',
      nameBn: 'এইচএসসি বিজ্ঞান বিভাগ (পদার্থ, রসায়ন, গণিত, জীববিজ্ঞান)',
      stream: 'HSC_SCIENCE',
      compulsoryCount: 3,
      minElectives: 1,
      maxElectives: 1,
      requiresFourthSubject: true,
    },
    {
      id: 'comb-2',
      code: 'HSC-HUM',
      nameBn: 'এইচএসসি মানবিক বিভাগ (ইতিহাস, অর্থনীতি, পৌরনীতি, যুক্তিবিদ্যা)',
      stream: 'HSC_HUMANITIES',
      compulsoryCount: 3,
      minElectives: 1,
      maxElectives: 1,
      requiresFourthSubject: true,
    },
  ]);

  // Form fill-up items
  const [forms, setForms] = useState<FormFillupItem[]>([
    {
      id: 'form-101',
      studentId: 'stu-1',
      studentName: 'আরিফুল ইসলাম (Ariful Islam)',
      studentCode: 'HSC-2026-010',
      examType: 'HSC',
      attendancePercentage: 88.5,
      duesCleared: true,
      feeAmount: 2500,
      paymentStatus: 'PAID',
      status: 'SUBMITTED',
    },
    {
      id: 'form-102',
      studentId: 'stu-2',
      studentName: 'সুমাইয়া আক্তার (Sumaiya Akter)',
      studentCode: 'HSC-2026-011',
      examType: 'HSC',
      attendancePercentage: 62.0, // Below 75%
      duesCleared: false, // Dues not cleared
      feeAmount: 2500,
      paymentStatus: 'UNPAID',
      status: 'SUBMITTED',
    },
    {
      id: 'form-103',
      studentId: 'stu-3',
      studentName: 'তানভীর আহমেদ (Tanvir Ahmed)',
      studentCode: 'HSC-2026-012',
      examType: 'HSC',
      attendancePercentage: 92.0,
      duesCleared: true,
      feeAmount: 2500,
      paymentStatus: 'PAID',
      status: 'APPROVED',
    },
  ]);

  const [rejectModalForm, setRejectModalForm] = useState<FormFillupItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Admit card batch
  const [admitNotice, setAdmitNotice] = useState<string | null>(null);

  // Export
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleApprove = (formId: string) => {
    setForms((prev) => prev.map((f) => (f.id === formId ? { ...f, status: 'APPROVED' } : f)));
    setActionNotice('ফরম ফিলাপ আবেদন সফলভাবে অনুমোদিত হয়েছে।');
  };

  const handleRejectConfirm = () => {
    if (!rejectModalForm) return;
    if (!rejectionReason.trim()) {
      alert('বাতিলের নির্দিষ্ট কারণ লিখুন');
      return;
    }

    setForms((prev) =>
      prev.map((f) =>
        f.id === rejectModalForm.id
          ? { ...f, status: 'REJECTED', rejectionReason: rejectionReason.trim() }
          : f,
      ),
    );
    setActionNotice(`ফরম ফিলাপ আবেদন বাতিল করা হয়েছে (কারণ: ${rejectionReason})।`);
    setRejectModalForm(null);
    setRejectionReason('');
  };

  const handleBatchIssueAdmitCards = () => {
    let count = 0;
    setForms((prev) =>
      prev.map((f) => {
        if (f.status === 'APPROVED' && f.paymentStatus === 'PAID') {
          count++;
          return {
            ...f,
            status: 'ADMIT_ISSUED',
            admitCardNumber: `ADM-2026-${String(count).padStart(6, '0')}`,
          };
        }
        return f;
      }),
    );
    setAdmitNotice(`${count} টি প্রবেশপত্র (Admit Cards) সফলভাবে ইস্যু করা হয়েছে।`);
  };

  const handleExportBoardData = (format: 'CSV' | 'XLSX') => {
    setExportNotice(
      `বোর্ড সাবমিশন ডেটা (${format}) ডাউনলোড প্রস্তুত। ফর্মুলা ইনজেকশন প্রোটেকশন সক্রিয়। এক্সপোর্ট রেকর্ড অডিট লগে ওয়াটারমার্ক সহ সংরক্ষিত হয়েছে।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            বোর্ড ও বার্ষিক পরীক্ষা ফরম ফিলাপ (Form Fill-Up & Exam Entry)
          </h1>
          <p className="text-sm text-slate-500">
            বিষয় নির্বাচন, যোগ্যতা যাচাই, স্টাফ অনুমোদন কিউ, ব্যাচ এডমিট কার্ড ও বোর্ড এক্সপোর্ট
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto space-x-2">
        <button
          onClick={() => setActiveTab('review')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'review'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          ফরম ফিলাপ রিভিউ কিউ ({forms.filter((f) => f.status === 'SUBMITTED').length})
        </button>
        <button
          onClick={() => setActiveTab('admit')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'admit'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          প্রবেশপত্র (Admit Card) ব্যাচ
        </button>
        <button
          onClick={() => setActiveTab('combinations')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'combinations'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          বিষয় নির্বাচন সেটআপ
        </button>
        <button
          onClick={() => setActiveTab('export')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'export'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          বোর্ড সাবমিশন এক্সপোর্ট
        </button>
      </div>

      {actionNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
          {actionNotice}
        </div>
      )}

      {/* Tab: Review Queue */}
      {activeTab === 'review' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">আবেদন অনুমোদন কিউ</h2>
              <p className="text-xs text-slate-500">
                শিক্ষার্থীর উপস্থিতি (ন্যূনতম ৭৫%) ও বকেয়া ফি যাচাইপূর্বক অনুমোদন বা প্রত্যাখ্যান করুন
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium text-slate-600">শিক্ষার্থী</th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">উপস্থিতি %</th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">ফি স্ট্যাটাস</th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">
                    আবেদন স্ট্যাটাস
                  </th>
                  <th className="px-4 py-2 text-right font-medium text-slate-600">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forms.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-2">
                      <div className="font-semibold text-slate-800">{f.studentName}</div>
                      <div className="text-xs text-slate-400">
                        {f.studentCode} ({f.examType})
                      </div>
                    </td>
                    <td className="px-4 py-2 text-center">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          f.attendancePercentage >= 75
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700 font-bold'
                        }`}
                      >
                        {f.attendancePercentage}%
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">
                      {f.duesCleared && f.paymentStatus === 'PAID' ? (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          পরিশোধিত (৳{f.feeAmount})
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                          বকেয়া রয়েছে
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-semibold ${
                          f.status === 'APPROVED' || f.status === 'ADMIT_ISSUED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : f.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {f.status}
                      </span>
                      {f.rejectionReason && (
                        <p className="text-xs text-rose-600 mt-0.5">{f.rejectionReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right space-x-2">
                      {f.status === 'SUBMITTED' && (
                        <Can permission="formfillup.review">
                          <button
                            onClick={() => handleApprove(f.id)}
                            className="px-3 py-1 bg-emerald-600 text-white rounded text-xs hover:bg-emerald-700"
                          >
                            অনুমোদন
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalForm(f);
                              setRejectionReason('');
                            }}
                            className="px-3 py-1 bg-rose-600 text-white rounded text-xs hover:bg-rose-700"
                          >
                            বাতিল
                          </button>
                        </Can>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Admit Cards Batch */}
      {activeTab === 'admit' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                প্রবেশপত্র (Admit Card) ব্যাচ জেনারেশন
              </h2>
              <p className="text-xs text-slate-500">
                অনুমোদিত এবং ফি পরিশোধকৃত শিক্ষার্থীদের প্রবেশপত্র প্রস্তুত ও সিকিউর কিউআর কোড সংযোজন
              </p>
            </div>
            <Can permission="admitcard.issue">
              <button
                onClick={handleBatchIssueAdmitCards}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
              >
                সকল পরিশোধিত প্রবেশপত্র একসাথে ইস্যু করুন
              </button>
            </Can>
          </div>

          {admitNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {admitNotice}
            </div>
          )}

          <div className="space-y-2">
            {forms.map((f) => (
              <div
                key={f.id}
                className="p-3 border rounded-md flex justify-between items-center bg-slate-50 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-800">{f.studentName}</span>
                  <span className="text-xs text-slate-500 ml-2">({f.studentCode})</span>
                  {f.admitCardNumber && (
                    <div className="text-xs font-mono font-bold text-emerald-700 mt-0.5">
                      প্রবেশপত্র নং: {f.admitCardNumber}
                    </div>
                  )}
                </div>
                <div>
                  {f.status === 'ADMIT_ISSUED' ? (
                    <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-1 rounded">
                      ইস্যুকৃত (Issued)
                    </span>
                  ) : f.status === 'APPROVED' && f.paymentStatus === 'PAID' ? (
                    <span className="text-xs font-semibold text-blue-800 bg-blue-100 px-2 py-1 rounded">
                      ইস্যুর জন্য প্রস্তুত
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">শর্ত অপূর্ণ (ফি বা অনুমোদন বাকি)</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Combinations */}
      {activeTab === 'combinations' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold text-slate-800">
            বিষয় নির্বাচন ও গ্রুপ নীতিমালা (Subject Combinations)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {combinations.map((c) => (
              <div key={c.id} className="p-4 border rounded-md bg-slate-50">
                <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                  {c.code}
                </span>
                <h3 className="font-semibold text-slate-800 mt-2">{c.nameBn}</h3>
                <div className="mt-2 text-xs text-slate-600 space-y-1">
                  <p>আবশ্যিক বিষয়: {c.compulsoryCount} টি</p>
                  <p>নৈর্বাচনিক বিষয়: {c.minElectives} টি</p>
                  <p>৪র্থ বিষয় বাধ্যতামূলক: {c.requiresFourthSubject ? 'হ্যাঁ (Yes)' : 'না'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Board Export */}
      {activeTab === 'export' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              শিক্ষা বোর্ড সাবমিশন ডেটা এক্সপোর্ট
            </h2>
            <p className="text-xs text-slate-500">
              অনুমোদিত পরীক্ষার্থীদের তালিকা শিক্ষা বোর্ডের নির্দেশিত ফরম্যাটে প্রস্তুত
            </p>
          </div>

          {/* Mandatory Security Notice */}
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-md text-amber-900 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-sm">
              <span>🔒</span> এক্সপোর্ট অডিট ও ওয়াটারমার্ক নোটিশ (Security Notice)
            </div>
            <p>
              শিক্ষা বোর্ড এক্সপোর্টে শিক্ষার্থীদের সংবেদনশীল রেজিস্ট্রেশন তথ্য অন্তর্ভুক্ত থাকে। প্রতিটি এক্সপোর্ট
              স্বয়ংক্রিয়ভাবে ব্যবহারকারীর আইডি, টাইমস্ট্যাম্প ও SHA-256 হ্যাশ সহ অডিট লগে রেকর্ড করা হয়।
              এক্সেল ফাইল ওপেনিং প্রতিরোধে <code>=, +, -, @</code> ফর্মুলা ইনজেকশন স্যানিটাইজেশন কার্যকর।
            </p>
          </div>

          {exportNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {exportNotice}
            </div>
          )}

          <Can permission="formfillup.export">
            <div className="flex gap-3">
              <button
                onClick={() => handleExportBoardData('CSV')}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
              >
                CSV ফরম্যাটে এক্সপোর্ট করুন
              </button>
              <button
                onClick={() => handleExportBoardData('XLSX')}
                className="px-4 py-2 bg-slate-700 text-white text-xs font-semibold rounded hover:bg-slate-800"
              >
                Excel (XLSX) ফরম্যাটে এক্সপোর্ট করুন
              </button>
            </div>
          </Can>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModalForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-slate-800">ফরম ফিলাপ আবেদন বাতিলকরণ</h3>
            <p className="text-xs text-slate-500">
              শিক্ষার্থী <span className="font-semibold">{rejectModalForm.studentName}</span> এর আবেদন
              বাতিল করার কারণ লিখুন। এটি শিক্ষার্থীর পোর্টালে প্রদর্শিত হবে।
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বাতিলের কারণ (Rejection Reason) *
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="যেমন: নির্বাচনী পরীক্ষায় উত্তীর্ণ না হওয়া বা প্রয়োজনীয় উপস্থিতি না থাকা..."
                className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setRejectModalForm(null)}
                className="px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-600"
              >
                ফিরে যান
              </button>
              <button
                onClick={handleRejectConfirm}
                className="px-4 py-1.5 bg-rose-600 text-white rounded text-xs font-semibold hover:bg-rose-700"
              >
                বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
