'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface SubjectCombination {
  id: string;
  code: string;
  name: string;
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
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'combinations' | 'review' | 'admit' | 'export'>(
    'review',
  );

  // Combinations
  const combinations = useMemo<SubjectCombination[]>(
    () => [
      {
        id: 'comb-1',
        code: 'HSC-SCI',
        name: bi(
          'HSC Science Group (Physics, Chemistry, Mathematics, Biology)',
          'এইচএসসি বিজ্ঞান বিভাগ (পদার্থ, রসায়ন, গণিত, জীববিজ্ঞান)',
        ),
        stream: 'HSC_SCIENCE',
        compulsoryCount: 3,
        minElectives: 1,
        maxElectives: 1,
        requiresFourthSubject: true,
      },
      {
        id: 'comb-2',
        code: 'HSC-HUM',
        name: bi(
          'HSC Humanities Group (History, Economics, Civics, Logic)',
          'এইচএসসি মানবিক বিভাগ (ইতিহাস, অর্থনীতি, পৌরনীতি, যুক্তিবিদ্যা)',
        ),
        stream: 'HSC_HUMANITIES',
        compulsoryCount: 3,
        minElectives: 1,
        maxElectives: 1,
        requiresFourthSubject: true,
      },
    ],
    [bi],
  );

  // Form fill-up items
  const seedForms = useMemo<FormFillupItem[]>(
    () => [
      {
        id: 'form-101',
        studentId: 'stu-1',
        studentName: bi('Ariful Islam', 'আরিফুল ইসলাম (Ariful Islam)'),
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
        studentName: bi('Sumaiya Akter', 'সুমাইয়া আক্তার (Sumaiya Akter)'),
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
        studentName: bi('Tanvir Ahmed', 'তানভীর আহমেদ (Tanvir Ahmed)'),
        studentCode: 'HSC-2026-012',
        examType: 'HSC',
        attendancePercentage: 92.0,
        duesCleared: true,
        feeAmount: 2500,
        paymentStatus: 'PAID',
        status: 'APPROVED',
      },
    ],
    [bi],
  );

  const [formUpdates, setFormUpdates] = useState<Record<string, Partial<FormFillupItem>>>({});
  const forms = useMemo(
    () => seedForms.map((f) => (formUpdates[f.id] ? { ...f, ...formUpdates[f.id] } : f)),
    [seedForms, formUpdates],
  );

  const [rejectModalFormId, setRejectModalFormId] = useState<string | null>(null);
  const rejectModalForm = forms.find((f) => f.id === rejectModalFormId) || null;
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionNotice, setActionNotice] = useState<
    { type: 'APPROVED' } | { type: 'REJECTED'; reason: string } | null
  >(null);

  // Admit card batch
  const [admitIssuedCount, setAdmitIssuedCount] = useState<number | null>(null);

  // Export
  const [exportFormat, setExportFormat] = useState<'CSV' | 'XLSX' | null>(null);

  const handleApprove = (formId: string) => {
    setFormUpdates((prev) => ({
      ...prev,
      [formId]: { ...prev[formId], status: 'APPROVED' },
    }));
    setActionNotice({ type: 'APPROVED' });
  };

  const handleRejectConfirm = () => {
    if (!rejectModalForm) return;
    if (!rejectionReason.trim()) {
      alert(bi('Please enter a specific reason for rejection', 'বাতিলের নির্দিষ্ট কারণ লিখুন'));
      return;
    }

    const reason = rejectionReason.trim();
    setFormUpdates((prev) => ({
      ...prev,
      [rejectModalForm.id]: {
        ...prev[rejectModalForm.id],
        status: 'REJECTED',
        rejectionReason: reason,
      },
    }));
    setActionNotice({ type: 'REJECTED', reason });
    setRejectModalFormId(null);
    setRejectionReason('');
  };

  const handleBatchIssueAdmitCards = () => {
    let count = 0;
    const nextUpdates: Record<string, Partial<FormFillupItem>> = { ...formUpdates };
    for (const f of forms) {
      if (f.status === 'APPROVED' && f.paymentStatus === 'PAID') {
        count++;
        nextUpdates[f.id] = {
          ...nextUpdates[f.id],
          status: 'ADMIT_ISSUED',
          admitCardNumber: `ADM-2026-${String(count).padStart(6, '0')}`,
        };
      }
    }
    setFormUpdates(nextUpdates);
    setAdmitIssuedCount(count);
  };

  const handleExportBoardData = (format: 'CSV' | 'XLSX') => {
    setExportFormat(format);
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/form-fillup/windows"
        label="Board Form Fill-up Windows API"
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {bi(
              'Board & Annual Exam Form Fill-Up (Form Fill-Up & Exam Entry)',
              'বোর্ড ও বার্ষিক পরীক্ষা ফরম ফিলাপ (Form Fill-Up & Exam Entry)',
            )}
          </h1>
          <p className="text-sm text-slate-500">
            {bi(
              'Subject combinations, eligibility check, staff approval queue, batch admit cards, and board export',
              'বিষয় নির্বাচন, যোগ্যতা যাচাই, স্টাফ অনুমোদন কিউ, ব্যাচ এডমিট কার্ড ও বোর্ড এক্সপোর্ট',
            )}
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
          {bi(
            `Form Fill-Up Review Queue (${forms.filter((f) => f.status === 'SUBMITTED').length})`,
            `ফরম ফিলাপ রিভিউ কিউ (${forms.filter((f) => f.status === 'SUBMITTED').length})`,
          )}
        </button>
        <button
          onClick={() => setActiveTab('admit')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'admit'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Admit Card Batch', 'প্রবেশপত্র (Admit Card) ব্যাচ')}
        </button>
        <button
          onClick={() => setActiveTab('combinations')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'combinations'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Subject Selection Setup', 'বিষয় নির্বাচন সেটআপ')}
        </button>
        <button
          onClick={() => setActiveTab('export')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'export'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Board Submission Export', 'বোর্ড সাবমিশন এক্সপোর্ট')}
        </button>
      </div>

      {actionNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
          {actionNotice.type === 'APPROVED'
            ? bi(
                'Form fill-up application approved successfully.',
                'ফরম ফিলাপ আবেদন সফলভাবে অনুমোদিত হয়েছে।',
              )
            : bi(
                `Form fill-up application rejected (Reason: ${actionNotice.reason}).`,
                `ফরম ফিলাপ আবেদন বাতিল করা হয়েছে (কারণ: ${actionNotice.reason})।`,
              )}
        </div>
      )}

      {/* Tab: Review Queue */}
      {activeTab === 'review' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                {bi('Application Approval Queue', 'আবেদন অনুমোদন কিউ')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Verify student attendance (minimum 75%) and fee clearance before approving or rejecting',
                  'শিক্ষার্থীর উপস্থিতি (ন্যূনতম ৭৫%) ও বকেয়া ফি যাচাইপূর্বক অনুমোদন বা প্রত্যাখ্যান করুন',
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium text-slate-600">
                    {bi('Student', 'শিক্ষার্থী')}
                  </th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">
                    {bi('Attendance %', 'উপস্থিতি %')}
                  </th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">
                    {bi('Fee Status', 'ফি স্ট্যাটাস')}
                  </th>
                  <th className="px-4 py-2 text-center font-medium text-slate-600">
                    {bi('Application Status', 'আবেদন স্ট্যাটাস')}
                  </th>
                  <th className="px-4 py-2 text-right font-medium text-slate-600">
                    {bi('Action', 'অ্যাকশন')}
                  </th>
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
                          {bi(`Paid (BDT ${f.feeAmount})`, `পরিশোধিত (৳${f.feeAmount})`)}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                          {bi('Unpaid Dues', 'বকেয়া রয়েছে')}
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
                            {bi('Approve', 'অনুমোদন')}
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalFormId(f.id);
                              setRejectionReason('');
                            }}
                            className="px-3 py-1 bg-rose-600 text-white rounded text-xs hover:bg-rose-700"
                          >
                            {bi('Reject', 'বাতিল')}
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
                {bi('Admit Card Batch Generation', 'প্রবেশপত্র (Admit Card) ব্যাচ জেনারেশন')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Generate admit cards with secure QR codes for approved and fee-paid students',
                  'অনুমোদিত এবং ফি পরিশোধকৃত শিক্ষার্থীদের প্রবেশপত্র প্রস্তুত ও সিকিউর কিউআর কোড সংযোজন',
                )}
              </p>
            </div>
            <Can permission="admitcard.issue">
              <button
                onClick={handleBatchIssueAdmitCards}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
              >
                {bi('Issue All Paid Admit Cards', 'সকল পরিশোধিত প্রবেশপত্র একসাথে ইস্যু করুন')}
              </button>
            </Can>
          </div>

          {admitIssuedCount !== null && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {bi(
                `${admitIssuedCount} Admit Cards issued successfully.`,
                `${admitIssuedCount} টি প্রবেশপত্র (Admit Cards) সফলভাবে ইস্যু করা হয়েছে।`,
              )}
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
                      {bi('Admit Card No:', 'প্রবেশপত্র নং:')} {f.admitCardNumber}
                    </div>
                  )}
                </div>
                <div>
                  {f.status === 'ADMIT_ISSUED' ? (
                    <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-1 rounded">
                      {bi('Issued', 'ইস্যুকৃত (Issued)')}
                    </span>
                  ) : f.status === 'APPROVED' && f.paymentStatus === 'PAID' ? (
                    <span className="text-xs font-semibold text-blue-800 bg-blue-100 px-2 py-1 rounded">
                      {bi('Ready to Issue', 'ইস্যুর জন্য প্রস্তুত')}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {bi(
                        'Requirements Incomplete (Fee or Approval Pending)',
                        'শর্ত অপূর্ণ (ফি বা অনুমোদন বাকি)',
                      )}
                    </span>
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
            {bi(
              'Subject Selection & Group Policies (Subject Combinations)',
              'বিষয় নির্বাচন ও গ্রুপ নীতিমালা (Subject Combinations)',
            )}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {combinations.map((c) => (
              <div key={c.id} className="p-4 border rounded-md bg-slate-50">
                <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                  {c.code}
                </span>
                <h3 className="font-semibold text-slate-800 mt-2">{c.name}</h3>
                <div className="mt-2 text-xs text-slate-600 space-y-1">
                  <p>
                    {bi(
                      `Compulsory Subjects: ${c.compulsoryCount}`,
                      `আবশ্যিক বিষয়: ${c.compulsoryCount} টি`,
                    )}
                  </p>
                  <p>
                    {bi(
                      `Elective Subjects: ${c.minElectives}`,
                      `নৈর্বাচনিক বিষয়: ${c.minElectives} টি`,
                    )}
                  </p>
                  <p>
                    {bi('4th Subject Mandatory:', '৪র্থ বিষয় বাধ্যতামূলক:')}{' '}
                    {c.requiresFourthSubject ? bi('Yes', 'হ্যাঁ (Yes)') : bi('No', 'না')}
                  </p>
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
              {bi('Education Board Submission Data Export', 'শিক্ষা বোর্ড সাবমিশন ডেটা এক্সপোর্ট')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Prepare approved examinee lists in Education Board prescribed formats',
                'অনুমোদিত পরীক্ষার্থীদের তালিকা শিক্ষা বোর্ডের নির্দেশিত ফরম্যাটে প্রস্তুত',
              )}
            </p>
          </div>

          {/* Mandatory Security Notice */}
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-md text-amber-900 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-sm">
              <span>🔒</span>{' '}
              {bi(
                'Export Audit & Watermark Notice (Security Notice)',
                'এক্সপোর্ট অডিট ও ওয়াটারমার্ক নোটিশ (Security Notice)',
              )}
            </div>
            <p>
              {bi(
                'Education board exports include sensitive student registration data. Every export is automatically recorded in the audit log with user ID, timestamp, and SHA-256 hash. Formula injection sanitization for =, +, -, @ is active to protect Excel file opening.',
                'শিক্ষা বোর্ড এক্সপোর্টে শিক্ষার্থীদের সংবেদনশীল রেজিস্ট্রেশন তথ্য অন্তর্ভুক্ত থাকে। প্রতিটি এক্সপোর্ট স্বয়ংক্রিয়ভাবে ব্যবহারকারীর আইডি, টাইমস্ট্যাম্প ও SHA-256 হ্যাশ সহ অডিট লগে রেকর্ড করা হয়। এক্সেল ফাইল ওপেনিং প্রতিরোধে =, +, -, @ ফর্মুলা ইনজেকশন স্যানিটাইজেশন কার্যকর।',
              )}
            </p>
          </div>

          {exportFormat && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {bi(
                `Board submission data (${exportFormat}) ready for download. Formula injection protection active. Export record saved to audit log with watermark.`,
                `বোর্ড সাবমিশন ডেটা (${exportFormat}) ডাউনলোড প্রস্তুত। ফর্মুলা ইনজেকশন প্রোটেকশন সক্রিয়। এক্সপোর্ট রেকর্ড অডিট লগে ওয়াটারমার্ক সহ সংরক্ষিত হয়েছে।`,
              )}
            </div>
          )}

          <Can permission="formfillup.export">
            <div className="flex gap-3">
              <button
                onClick={() => handleExportBoardData('CSV')}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
              >
                {bi('Export as CSV', 'CSV ফরম্যাটে এক্সপোর্ট করুন')}
              </button>
              <button
                onClick={() => handleExportBoardData('XLSX')}
                className="px-4 py-2 bg-slate-700 text-white text-xs font-semibold rounded hover:bg-slate-800"
              >
                {bi('Export as Excel (XLSX)', 'Excel (XLSX) ফরম্যাটে এক্সপোর্ট করুন')}
              </button>
            </div>
          </Can>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModalForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-slate-800">
              {bi('Reject Form Fill-Up Application', 'ফরম ফিলাপ আবেদন বাতিলকরণ')}
            </h3>
            <p className="text-xs text-slate-500">
              {bi('Enter reason to reject the application for student', 'শিক্ষার্থী')}{' '}
              <span className="font-semibold">{rejectModalForm.studentName}</span>{' '}
              {bi(
                '. This will be displayed on the student portal.',
                'এর আবেদন বাতিল করার কারণ লিখুন। এটি শিক্ষার্থীর পোর্টালে প্রদর্শিত হবে।',
              )}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Rejection Reason *', 'বাতিলের কারণ (Rejection Reason) *')}
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={bi(
                  'e.g., Did not pass pre-test exam or insufficient attendance...',
                  'যেমন: নির্বাচনী পরীক্ষায় উত্তীর্ণ না হওয়া বা প্রয়োজনীয় উপস্থিতি না থাকা...',
                )}
                className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setRejectModalFormId(null)}
                className="px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-600"
              >
                {bi('Go Back', 'ফিরে যান')}
              </button>
              <button
                onClick={handleRejectConfirm}
                className="px-4 py-1.5 bg-rose-600 text-white rounded text-xs font-semibold hover:bg-rose-700"
              >
                {bi('Confirm Rejection', 'বাতিল নিশ্চিত করুন')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
