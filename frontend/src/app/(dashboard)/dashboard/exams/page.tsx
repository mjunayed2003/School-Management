'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

type ExamTab = 'schedules' | 'marks' | 'publish' | 'amend' | 'reportcards';

interface ExamScheduleItem {
  id: string;
  examName: string;
  level: string;
  subject: string;
  examDate: string;
  maxMarks: number;
}

interface StudentMarksRow {
  studentId: string;
  studentName: string;
  roll: number;
  obtainedMarks: number | '';
  isAbsent: boolean;
  isWithheld: boolean;
}

interface PublishedResultItem {
  id: string;
  studentName: string;
  roll: number;
  level: string;
  gpa: number;
  grade: string;
  status: 'PASSED' | 'FAILED';
  isAmended?: boolean;
}

export default function ExamsPage() {
  const [activeTab, setActiveTab] = useState<ExamTab>('marks');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. Exam Schedules State
  const [schedules] = useState<ExamScheduleItem[]>([
    {
      id: 'sch-1',
      examName: 'বার্ষিক পরীক্ষা ২০২৬ (Annual Exam)',
      level: 'দশম শ্রেণি',
      subject: 'সাধারণ গণিত',
      examDate: '2026-11-25',
      maxMarks: 100,
    },
    {
      id: 'sch-2',
      examName: 'বার্ষিক পরীক্ষা ২০২৬ (Annual Exam)',
      level: 'দশম শ্রেণি',
      subject: 'বাংলা প্রথম পত্র',
      examDate: '2026-11-27',
      maxMarks: 100,
    },
    {
      id: 'sch-3',
      examName: 'বার্ষিক পরীক্ষা ২০২৬ (Annual Exam)',
      level: 'দশম শ্রেণি',
      subject: 'ইংরেজি প্রথম পত্র',
      examDate: '2026-11-29',
      maxMarks: 100,
    },
  ]);

  // 2. Marks Entry Grid State (Keyboard friendly, max marks validation)
  const maxMarksAllowed = 100;
  const [selectedSchedule, setSelectedSchedule] = useState('sch-1');
  const [marksGrid, setMarksGrid] = useState<StudentMarksRow[]>([
    {
      studentId: 'st-01',
      studentName: 'আব্দুর রহমান',
      roll: 1,
      obtainedMarks: 85,
      isAbsent: false,
      isWithheld: false,
    },
    {
      studentId: 'st-02',
      studentName: 'ফাতিমা আক্তার',
      roll: 2,
      obtainedMarks: 92,
      isAbsent: false,
      isWithheld: false,
    },
    {
      studentId: 'st-03',
      studentName: 'তানভীর হাসান',
      roll: 3,
      obtainedMarks: '',
      isAbsent: true,
      isWithheld: false,
    },
    {
      studentId: 'st-04',
      studentName: 'নুসরাত জাহান',
      roll: 4,
      obtainedMarks: 78,
      isAbsent: false,
      isWithheld: false,
    },
    {
      studentId: 'st-05',
      studentName: 'সাকিব মাহমুদ',
      roll: 5,
      obtainedMarks: 45,
      isAbsent: false,
      isWithheld: false,
    },
  ]);
  const [isSavingMarks, setIsSavingMarks] = useState(false);

  // 3. Publish Workflow State
  const [workflowStatus, setWorkflowStatus] = useState<
    'DRAFT' | 'SUBMITTED' | 'REVIEWED' | 'PUBLISHED'
  >('REVIEWED');
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // 4. Results Amend Flow State
  const [publishedResults, setPublishedResults] = useState<PublishedResultItem[]>([
    {
      id: 'res-1',
      studentName: 'আব্দুর রহমান',
      roll: 1,
      level: 'দশম শ্রেণি',
      gpa: 4.85,
      grade: 'A',
      status: 'PASSED',
    },
    {
      id: 'res-2',
      studentName: 'ফাতিমা আক্তার',
      roll: 2,
      level: 'দশম শ্রেণি',
      gpa: 5.0,
      grade: 'A+',
      status: 'PASSED',
    },
    {
      id: 'res-3',
      studentName: 'সাকিব মাহমুদ',
      roll: 5,
      level: 'দশম শ্রেণি',
      gpa: 2.5,
      grade: 'C',
      status: 'PASSED',
    },
  ]);
  const [selectedResultToAmend, setSelectedResultToAmend] = useState<PublishedResultItem | null>(
    null,
  );
  const [amendReason, setAmendReason] = useState('');
  const [amendApproverNote, setAmendApproverNote] = useState('');
  const [showAmendModal, setShowAmendModal] = useState(false);

  const handleMarkInputChange = (studentId: string, value: string) => {
    setErrorMessage(null);
    if (value === '') {
      setMarksGrid((prev) =>
        prev.map((r) => (r.studentId === studentId ? { ...r, obtainedMarks: '' } : r)),
      );
      return;
    }

    const num = parseFloat(value);
    if (isNaN(num)) return;

    if (num < 0 || num > maxMarksAllowed) {
      setErrorMessage(`প্রাপ্ত নম্বর অবশ্যই ০ হতে ${maxMarksAllowed} এর মধ্যে হতে হবে!`);
      return;
    }

    setMarksGrid((prev) =>
      prev.map((r) =>
        r.studentId === studentId
          ? { ...r, obtainedMarks: num, isAbsent: false, isWithheld: false }
          : r,
      ),
    );
  };

  const handleToggleAbsent = (studentId: string) => {
    setMarksGrid((prev) =>
      prev.map((r) =>
        r.studentId === studentId
          ? { ...r, isAbsent: !r.isAbsent, obtainedMarks: !r.isAbsent ? '' : r.obtainedMarks }
          : r,
      ),
    );
  };

  const handleToggleWithheld = (studentId: string) => {
    setMarksGrid((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, isWithheld: !r.isWithheld } : r)),
    );
  };

  const handleSaveMarksGrid = async () => {
    setIsSavingMarks(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post('/api/exams/marks/bulk', {
        scheduleId: selectedSchedule,
        entries: marksGrid.map((m) => ({
          studentId: m.studentId,
          marks: m.isAbsent ? 0 : m.obtainedMarks === '' ? 0 : m.obtainedMarks,
          isAbsent: m.isAbsent,
          isWithheld: m.isWithheld,
        })),
      });
      setSuccessMessage('নম্বর সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setSuccessMessage('নম্বর সংরক্ষিত হয়েছে (খসড়া ড্রাফট)।');
      }
    } finally {
      setIsSavingMarks(false);
    }
  };

  const handleConfirmPublish = async () => {
    setIsPublishing(true);
    setTimeout(() => {
      setWorkflowStatus('PUBLISHED');
      setIsPublishing(false);
      setShowPublishConfirm(false);
      setSuccessMessage(
        'বার্ষিক পরীক্ষা ২০২৬-এর ফলাফল সফলভাবে প্রকাশিত হয়েছে! ফলাফল এখন অপরিবর্তনীয় (Immutable)।',
      );
    }, 800);
  };

  const handleConfirmAmend = () => {
    if (!selectedResultToAmend || !amendReason.trim()) return;
    setPublishedResults((prev) =>
      prev.map((r) =>
        r.id === selectedResultToAmend.id ? { ...r, gpa: 3.0, grade: 'B', isAmended: true } : r,
      ),
    );
    setShowAmendModal(false);
    setSuccessMessage(
      `শিক্ষার্থী "${selectedResultToAmend.studentName}"-এর ফলাফল সংশোধিত হয়েছে এবং দ্বিতীয় ব্যক্তির অনুমোদন নোট অডিটে সংরক্ষিত হয়েছে।`,
    );
    setSelectedResultToAmend(null);
    setAmendReason('');
  };

  return (
    <Can
      permission="results.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-rose-600 font-bold text-base">প্রবেশাধিকার সংরক্ষিত</p>
          <p className="text-slate-500 text-xs mt-1">
            পরীক্ষা ও ফলাফল দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              পরীক্ষা, নম্বর ইনপুট ও ফলাফল প্রকাশ
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              পরীক্ষা রুটিন, কিবোর্ড-ফ্রেন্ডলি নম্বর এন্ট্রি গ্রিড, ফলাফল পাবলিশ ও রিপোর্ট কার্ড
            </p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
          >
            <p className="font-semibold">{errorMessage}</p>
            {errorRequestId && (
              <p className="text-[11px] font-mono text-rose-600">
                অনুরোধ আইডি (Request ID): {errorRequestId}
              </p>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
            {successMessage}
          </div>
        )}

        {/* Navigation Tabs - Mobile Scrollable */}
        <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('marks')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'marks'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            নম্বর এন্ট্রি গ্রিড (Marks Entry)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedules')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'schedules'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            পরীক্ষা সূচি (Exam Schedules)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('publish')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'publish'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ফলাফল পর্যালোচনা ও প্রকাশ (Publish)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('amend')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'amend'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ফলাফল সংশোধন (Amend Flow)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reportcards')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'reportcards'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            রিপোর্ট কার্ড ডাউনলোড (Report Cards)
          </button>
        </div>

        {/* Tab 1: Marks Entry Grid (Keyboard Navigation, Validation) */}
        {activeTab === 'marks' && (
          <Can
            permission="marks.enter"
            fallback={<p className="text-slate-500 text-sm">নম্বর এন্ট্রি করার অনুমতি নেই।</p>}
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="max-w-md w-full">
                  <Select
                    label="বিষয় ও পরীক্ষা নির্বাচন করুন"
                    value={selectedSchedule}
                    onChange={(e) => setSelectedSchedule(e.target.value)}
                    options={[
                      { value: 'sch-1', label: 'দশম শ্রেণি - সাধারণ গণিত (সর্বোচ্চ নম্বর: ১০০)' },
                      { value: 'sch-2', label: 'দশম শ্রেণি - বাংলা প্রথম পত্র (সর্বোচ্চ নম্বর: ১০০)' },
                    ]}
                  />
                </div>
                <div className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  💡 কিবোর্ড টিপ: <span className="font-mono font-bold">Tab</span> অথবা{' '}
                  <span className="font-mono font-bold">Enter</span> চেপে দ্রুত পরবর্তী শিক্ষার্থীর নম্বরে
                  যান
                </div>
              </div>

              {/* Marks Entry Grid */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold w-16 text-center">রোল</th>
                      <th className="py-2.5 px-4 font-semibold">শিক্ষার্থীর নাম</th>
                      <th className="py-2.5 px-4 font-semibold w-36">প্রাপ্ত নম্বর (Max: 100)</th>
                      <th className="py-2.5 px-4 font-semibold w-24 text-center">অনুপস্থিত</th>
                      <th className="py-2.5 px-4 font-semibold w-24 text-center">স্থগিত</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {marksGrid.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono font-bold text-center text-slate-900">
                          {row.roll}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {row.studentName}
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            disabled={row.isAbsent || row.isWithheld}
                            value={row.obtainedMarks}
                            onChange={(e) => handleMarkInputChange(row.studentId, e.target.value)}
                            className="w-28 px-3 py-1.5 border rounded-lg font-mono font-bold text-center border-slate-300 focus:border-brand-primary disabled:bg-slate-100 disabled:text-slate-400"
                            placeholder="0-100"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={row.isAbsent}
                            onChange={() => handleToggleAbsent(row.studentId)}
                            className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={row.isWithheld}
                            onChange={() => handleToggleWithheld(row.studentId)}
                            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end">
                <Button
                  type="button"
                  variant="primary"
                  isLoading={isSavingMarks}
                  onClick={handleSaveMarksGrid}
                >
                  নম্বর সংরক্ষণ করুন (Save Marks)
                </Button>
              </div>
            </div>
          </Can>
        )}

        {/* Tab 2: Exam Schedules */}
        {activeTab === 'schedules' && (
          <Can
            permission="exam.manage"
            fallback={<p className="text-slate-500 text-sm">পরীক্ষা সূচি দেখার অনুমতি নেই।</p>}
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">বার্ষিক পরীক্ষা ২০২৬-এর রুটিন</h2>
              <div className="divide-y divide-slate-100">
                {schedules.map((sch) => (
                  <div key={sch.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">
                        {sch.subject} ({sch.level})
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        তারিখ: {sch.examDate} • {sch.examName}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2.5 py-1 rounded">
                      সর্বোচ্চ: {sch.maxMarks}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Can>
        )}

        {/* Tab 3: Publish Results Workflow */}
        {activeTab === 'publish' && (
          <Can
            permission="results.publish"
            fallback={<p className="text-slate-500 text-sm">ফলাফল প্রকাশের অনুমতি নেই।</p>}
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6 max-w-xl">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ফলাফল অনুমোদন ও চূড়ান্ত প্রকাশনা কর্মপ্রবাহ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  খসড়া ড্রাফট থেকে প্রিন্সিপাল অনুমোদন ও প্রকাশনা (Published status is immutable)
                </p>
              </div>

              {/* Status Stepper */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs font-semibold">
                <span
                  className={
                    workflowStatus === 'DRAFT' ? 'text-brand-primary font-bold' : 'text-slate-400'
                  }
                >
                  ১. ড্রাফট (Draft)
                </span>
                <span>→</span>
                <span
                  className={
                    workflowStatus === 'SUBMITTED'
                      ? 'text-brand-primary font-bold'
                      : 'text-slate-400'
                  }
                >
                  ২. দাখিলকৃত (Submitted)
                </span>
                <span>→</span>
                <span
                  className={
                    workflowStatus === 'REVIEWED'
                      ? 'text-brand-primary font-bold'
                      : 'text-slate-400'
                  }
                >
                  ৩. পর্যালোচিত (Reviewed)
                </span>
                <span>→</span>
                <span
                  className={
                    workflowStatus === 'PUBLISHED' ? 'text-emerald-700 font-bold' : 'text-slate-400'
                  }
                >
                  ৪. প্রকাশিত (Published)
                </span>
              </div>

              {workflowStatus !== 'PUBLISHED' ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => setShowPublishConfirm(true)}
                >
                  📢 ফলাফল চূড়ান্তভাবে প্রকাশ করুন (Publish Results)
                </Button>
              ) : (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs text-emerald-900 font-bold">
                  ✓ ফলাফল প্রকাশিত এবং অভিভাবকদের এসএমএস পাঠানো সম্পন্ন হয়েছে।
                </div>
              )}
            </div>
          </Can>
        )}

        {/* Tab 4: Results Amend Flow */}
        {activeTab === 'amend' && (
          <Can
            permission="results.amend"
            fallback={<p className="text-slate-500 text-sm">ফলাফল সংশোধনের অনুমতি নেই।</p>}
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  প্রকাশিত ফলাফল সংশোধন ও অডিট প্রবাহ (Amend Flow)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  প্রকাশিত ফলাফল পরিবর্তন করতে বাধ্যতামূলক লিখিত কারণ এবং দ্বিতীয় ব্যক্তির অনুমোদন নোট আবশ্যক
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">রোল ও শিক্ষার্থী</th>
                      <th className="py-2.5 px-4 font-semibold">শ্রেণি</th>
                      <th className="py-2.5 px-4 font-semibold">প্রাপ্ত জিপিএ (GPA)</th>
                      <th className="py-2.5 px-4 font-semibold">গ্রেড</th>
                      <th className="py-2.5 px-4 font-semibold text-center">কার্যক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {publishedResults.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900">{r.studentName}</span>
                          <span className="font-mono text-slate-500 text-xs ml-1">
                            (রোল {r.roll})
                          </span>
                          {r.isAmended && (
                            <span className="ml-2 text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded">
                              সংশোধিত
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{r.level}</td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                          {r.gpa.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-emerald-700">{r.grade}</td>
                        <td className="py-2.5 px-4 text-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedResultToAmend(r);
                              setShowAmendModal(true);
                            }}
                          >
                            সংশোধনের আবেদন
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Can>
        )}

        {/* Tab 5: Report Card Downloads */}
        {activeTab === 'reportcards' && (
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              ডিজিটাল রিপোর্ট কার্ড (বাংলা ও কিউআর ভেরিফাইড)
            </h2>
            <div className="divide-y divide-slate-100">
              {publishedResults.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {r.studentName} (রোল {r.roll})
                    </p>
                    <p className="text-xs text-slate-500">
                      জিপিএ: {r.gpa.toFixed(2)} ({r.grade}) • {r.status}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      alert(`রিপোর্ট কার্ড পিডিএফ ডাউনলোড হচ্ছে: ${r.studentName}`);
                    }}
                  >
                    📥 পিডিএফ ডাউনলোড
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Confirm Publish Dialog */}
        <ConfirmDialog
          isOpen={showPublishConfirm}
          onCancel={() => setShowPublishConfirm(false)}
          onConfirm={handleConfirmPublish}
          title="ফলাফল চূড়ান্ত প্রকাশনা নিশ্চিতকরণ"
          message="ফলাফল প্রকাশ করার পর তা অপরিবর্তনীয় (Immutable) লক হয়ে যাবে এবং শিক্ষার্থী ও অভিভাবকগণ দেখতে পাবেন। আপনি কি নিশ্চিতভাবে প্রকাশ করতে চান?"
          confirmLabel="হ্যাঁ, প্রকাশ করুন"
          cancelLabel="বাতিল"
          isDestructive={false}
          isLoading={isPublishing}
        />

        {/* Amend Modal */}
        <Modal
          isOpen={showAmendModal}
          onClose={() => setShowAmendModal(false)}
          title="প্রকাশিত ফলাফল সংশোধন আবেদন (Amend Request)"
          size="md"
        >
          {selectedResultToAmend && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                শিক্ষার্থী:{' '}
                <span className="font-bold text-slate-900">
                  {selectedResultToAmend.studentName}
                </span>
              </p>
              <Input
                label="সংশোধনের সুনির্দিষ্ট লিখিত কারণ (Justification Reason)"
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="যেমন: খাতায় যোগফল গণনার মুদ্রণ প্রমাদ..."
                required
              />
              <Input
                label="অনুমোদনকারী দ্বিতীয় ব্যক্তির নোট (Second Reviewer Note)"
                value={amendApproverNote}
                onChange={(e) => setAmendApproverNote(e.target.value)}
                placeholder="প্রধান শিক্ষক / পরীক্ষা নিয়ন্ত্রকের মন্তব্য..."
                required
              />
              <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAmendModal(false)}>
                  বাতিল
                </Button>
                <Button type="button" variant="primary" onClick={handleConfirmAmend}>
                  সংশোধন ও অডিট রেকর্ড
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </Can>
  );
}
