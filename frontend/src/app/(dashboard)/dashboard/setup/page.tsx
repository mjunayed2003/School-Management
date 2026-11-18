'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

type SetupTab = 'academic' | 'templates' | 'grading' | 'fees' | 'branding';

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface Level {
  id: string;
  name: string;
  code: string;
  sectionsCount: number;
}

interface Subject {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  maxMarks: number;
}

interface GradingScaleEntry {
  letter: string;
  gradePoint: number;
  minPercentage: number;
  maxPercentage: number;
}

interface FeeHead {
  id: string;
  name: string;
  type: string;
  amountPoisha: number;
}

export default function SetupPage() {
  const [activeTab, setActiveTab] = useState<SetupTab>('academic');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Academic State
  const [academicYears] = useState<AcademicYear[]>([
    {
      id: 'ay-2026',
      name: '২০২৬ শিক্ষাবর্ষ',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      isCurrent: true,
    },
    {
      id: 'ay-2025',
      name: '২০২৫ শিক্ষাবর্ষ',
      startDate: '2025-01-01',
      endDate: '2025-12-31',
      isCurrent: false,
    },
  ]);

  const [levels] = useState<Level[]>([
    { id: 'lvl-1', name: 'প্রথম শ্রেণি (Class 1)', code: 'CLS-01', sectionsCount: 2 },
    { id: 'lvl-6', name: 'ষষ্ঠ শ্রেণি (Class 6)', code: 'CLS-06', sectionsCount: 3 },
    { id: 'lvl-9', name: 'নবম শ্রেণি (Class 9)', code: 'CLS-09', sectionsCount: 2 },
    { id: 'lvl-10', name: 'দশম শ্রেণি (Class 10)', code: 'CLS-10', sectionsCount: 2 },
  ]);

  const [subjects] = useState<Subject[]>([
    { id: 'sub-1', nameBn: 'বাংলা প্রথম পত্র', nameEn: 'Bangla 1st', code: 'BAN-101', maxMarks: 100 },
    {
      id: 'sub-2',
      nameBn: 'ইংরেজি প্রথম পত্র',
      nameEn: 'English 1st',
      code: 'ENG-101',
      maxMarks: 100,
    },
    { id: 'sub-3', nameBn: 'সাধারণ গণিত', nameEn: 'Mathematics', code: 'MATH-101', maxMarks: 100 },
    {
      id: 'sub-4',
      nameBn: 'সাধারণ বিজ্ঞান',
      nameEn: 'General Science',
      code: 'SCI-101',
      maxMarks: 100,
    },
  ]);

  // Template State
  const [selectedTemplate, setSelectedTemplate] = useState<'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'KG'>(
    'SCHOOL',
  );
  const [showApplyTemplateDialog, setShowApplyTemplateDialog] = useState(false);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);

  // Grading Policy State
  const [gradingScales, setGradingScales] = useState<GradingScaleEntry[]>([
    { letter: 'A+', gradePoint: 5.0, minPercentage: 80, maxPercentage: 100 },
    { letter: 'A', gradePoint: 4.0, minPercentage: 70, maxPercentage: 79 },
    { letter: 'A-', gradePoint: 3.5, minPercentage: 60, maxPercentage: 69 },
    { letter: 'B', gradePoint: 3.0, minPercentage: 50, maxPercentage: 59 },
    { letter: 'C', gradePoint: 2.0, minPercentage: 40, maxPercentage: 49 },
    { letter: 'D', gradePoint: 1.0, minPercentage: 33, maxPercentage: 39 },
    { letter: 'F', gradePoint: 0.0, minPercentage: 0, maxPercentage: 32 },
  ]);

  // Fee Structure State
  const [feeHeads, setFeeHeads] = useState<FeeHead[]>([
    { id: 'fh-1', name: 'মাসিক বেতন (Monthly Tuition)', type: 'MONTHLY', amountPoisha: 120000 },
    { id: 'fh-2', name: 'সেশন চার্জ (Session Charge)', type: 'ANNUAL', amountPoisha: 500000 },
    { id: 'fh-3', name: 'পরীক্ষার ফি (Examination Fee)', type: 'TERM', amountPoisha: 80000 },
    { id: 'fh-4', name: 'ল্যাব ও আইসিটি ফি', type: 'TERM', amountPoisha: 40000 },
  ]);

  // Branding State
  const [brandingForm, setBrandingForm] = useState({
    institutionNameBn: 'স্মার্ট মডেল উচ্চ বিদ্যালয়',
    institutionNameEn: 'Smart Model High School',
    primaryColor: '#1e40af',
    accentColor: '#0f766e',
  });

  const handleApplyTemplate = async () => {
    setIsApplyingTemplate(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post('/api/academic/templates/apply', {
        templateType: selectedTemplate,
      });
      setSuccessMessage(`${selectedTemplate} কারিকুলাম টেমপ্লেট সফলভাবে প্রয়োগ করা হয়েছে।`);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage('টেমপ্লেট প্রয়োগে সমস্যা হয়েছে।');
      }
    } finally {
      setIsApplyingTemplate(false);
      setShowApplyTemplateDialog(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            অ্যাকাডেমিক সেটআপ ও কারিকুলাম কনফিগারেশন
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            প্রতিষ্ঠান কারিকুলাম, ক্লাস-সেকশন, বিষয়, গ্রেডিং নীতি এবং ফি প্ল্যান পরিচালনা করুন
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
          onClick={() => setActiveTab('academic')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'academic'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          অ্যাকাডেমিক বছর ও শ্রেণি
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'templates'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          কারিকুলাম টেমপ্লেট
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grading')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'grading'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          গ্রেডিং স্কেল ও নীতি
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('fees')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'fees'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ফি হেড ও প্ল্যান
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'branding'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ব্র্যান্ডিং সেটিংস
        </button>
      </div>

      {/* Tab 1: Academic Years & Levels */}
      {activeTab === 'academic' && (
        <Can
          permission="academic.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Academic Years Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">শিক্ষাবর্ষ তালিকা</h2>
                <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-medium">
                  চলতি বছর সক্রিয়
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {academicYears.map((ay) => (
                  <div key={ay.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-800 text-sm">{ay.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {ay.startDate} হতে {ay.endDate}
                      </p>
                    </div>
                    {ay.isCurrent && (
                      <span className="text-[11px] bg-brand-primary/10 text-brand-primary font-semibold px-2 py-0.5 rounded">
                        বর্তমান
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Levels Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                শ্রেণি ও সেকশন বিন্যাস
              </h2>
              <div className="divide-y divide-slate-100">
                {levels.map((lvl) => (
                  <div key={lvl.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-800 text-sm">{lvl.name}</p>
                      <p className="text-xs text-slate-500">কোড: {lvl.code}</p>
                    </div>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
                      {lvl.sectionsCount} টি সেকশন
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Subjects Table */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                বিষয় তালিকা ও সর্বোচ্চ নম্বর
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">বিষয় কোড</th>
                      <th className="py-2.5 px-4 font-semibold">বিষয়ের নাম (বাংলা)</th>
                      <th className="py-2.5 px-4 font-semibold">বিষয়ের নাম (ইংরেজি)</th>
                      <th className="py-2.5 px-4 font-semibold text-right rtl:text-left">
                        সর্বোচ্চ নম্বর
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjects.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-700">
                          {sub.code}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{sub.nameBn}</td>
                        <td className="py-2.5 px-4 text-slate-600">{sub.nameEn}</td>
                        <td className="py-2.5 px-4 text-right rtl:text-left font-mono font-bold text-slate-800">
                          {sub.maxMarks}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Curriculum Templates */}
      {activeTab === 'templates' && (
        <Can
          permission="academic.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                শিক্ষা প্রতিষ্ঠান ধরন অনুযায়ী কারিকুলাম টেমপ্লেট
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                হার্ডকোডেড শর্তাবলীর পরিবর্তে বাংলাদেশ শিক্ষা বোর্ড ও মাদ্রাসা বোর্ডের অনুমোদিত প্রমিত কাঠামো
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  id: 'SCHOOL',
                  name: 'সাধারণ স্কুল (General School)',
                  desc: '১ম হতে ১০ম শ্রেণি, NCTB কারিকুলাম, বাংলা ও ইংরেজি',
                },
                {
                  id: 'MADRASA',
                  name: 'মাদ্রাসা (Madrasa / Dakhil)',
                  desc: 'ইবতেদায়ি ও দাখিল স্তর, আরবি ও ইসলামিক স্টাডিজ',
                },
                {
                  id: 'COLLEGE',
                  name: 'উচ্চ মাধ্যমিক কলেজ (HSC College)',
                  desc: 'একাদশ ও দ্বাদশ শ্রেণি, বিজ্ঞান/মানবিক/ব্যবসায়',
                },
                {
                  id: 'KG',
                  name: 'কিন্ডারগার্টেন (KG School)',
                  desc: 'প্লে, নার্সারি ও কেজি ১-২ প্রাক-প্রাথমিক স্তর',
                },
              ].map((tpl) => (
                <div
                  key={tpl.id}
                  onClick={() => setSelectedTemplate(tpl.id as any)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedTemplate === tpl.id
                      ? 'border-brand-primary bg-brand-primary/5 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-slate-900">{tpl.name}</span>
                    <input
                      type="radio"
                      name="templateRadio"
                      checked={selectedTemplate === tpl.id}
                      onChange={() => setSelectedTemplate(tpl.id as any)}
                      className="text-brand-primary focus:ring-brand-primary"
                    />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.desc}</p>
                </div>
              ))}
            </div>

            {/* Template Apply Preview Action */}
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <span className="font-bold">সতর্কবার্তা:</span> টেমপ্লেট প্রয়োগ করলে নির্বাচিত কাঠামোর
                ডিফল্ট শ্রেণি, বিষয় এবং গ্রেডিং স্কেল লোড হবে।
              </div>
              <Button
                type="button"
                variant="primary"
                onClick={() => setShowApplyTemplateDialog(true)}
                className="whitespace-nowrap"
              >
                টেমপ্লেট প্রিভিউ ও প্রয়োগ করুন
              </Button>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Grading Policy */}
      {activeTab === 'grading' && (
        <Can
          permission="grading.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  জাতীয় শিক্ষা বোর্ড গ্রেডিং স্কেল (GPA 5.0)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  ফলাফল গণনার জন্য লেটার গ্রেড এবং গ্রেড পয়েন্ট সীমা
                </p>
              </div>
              <span className="text-xs bg-brand-primary/10 text-brand-primary font-bold px-3 py-1 rounded-full">
                নীতি সংস্করণ v1.0
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">লেটার গ্রেড</th>
                    <th className="py-2.5 px-4 font-semibold">গ্রেড পয়েন্ট (GP)</th>
                    <th className="py-2.5 px-4 font-semibold">নম্বর শতকরা সীমা (%)</th>
                    <th className="py-2.5 px-4 font-semibold">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradingScales.map((scale) => (
                    <tr key={scale.letter} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-bold text-slate-900 text-base">
                        {scale.letter}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">
                        {scale.gradePoint.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {scale.minPercentage}% - {scale.maxPercentage}%
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        {scale.letter === 'F' ? 'অকৃতকার্য (Fail)' : 'উত্তীর্ণ (Passed)'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 4: Fee Heads and Plans */}
      {activeTab === 'fees' && (
        <Can
          permission="feeconfig.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">ফি কাঠামো ও খাতের তালিকা</h2>
                <p className="text-xs text-slate-500 mt-1">
                  সব আর্থিক হিসাব পূর্ণসংখ্যায় (পয়সা / Poisha) সংরক্ষিত হয়
                </p>
              </div>
              <Button type="button" variant="outline" size="sm">
                + নতুন ফি হেড যুক্ত করুন
              </Button>
            </div>

            <div className="divide-y divide-slate-100">
              {feeHeads.map((head) => (
                <div key={head.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">{head.name}</p>
                    <p className="text-xs text-slate-500">ফ্রিকোয়েন্সি: {head.type}</p>
                  </div>
                  <div className="text-right rtl:text-left">
                    <p className="font-mono font-bold text-slate-900 text-base">
                      ৳ {(head.amountPoisha / 100).toLocaleString('bn-BD')}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      ({head.amountPoisha} পয়সা)
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 5: Branding Settings */}
      {activeTab === 'branding' && (
        <Can
          permission="branding.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 max-w-2xl space-y-5">
            <h2 className="text-base font-bold text-slate-900">প্রতিষ্ঠান ব্র্যান্ডিং ও থিম</h2>
            <div className="space-y-4">
              <Input
                label="প্রতিষ্ঠানের নাম (বাংলা)"
                value={brandingForm.institutionNameBn}
                onChange={(e) =>
                  setBrandingForm({ ...brandingForm, institutionNameBn: e.target.value })
                }
                required
              />
              <Input
                label="প্রতিষ্ঠানের নাম (English)"
                value={brandingForm.institutionNameEn}
                onChange={(e) =>
                  setBrandingForm({ ...brandingForm, institutionNameEn: e.target.value })
                }
                required
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="ব্র্যান্ড প্রাথমিক রঙ (Hex)"
                  value={brandingForm.primaryColor}
                  onChange={(e) =>
                    setBrandingForm({ ...brandingForm, primaryColor: e.target.value })
                  }
                  placeholder="#1e40af"
                />
                <Input
                  label="অ্যাকসেন্ট রঙ (Hex)"
                  value={brandingForm.accentColor}
                  onChange={(e) =>
                    setBrandingForm({ ...brandingForm, accentColor: e.target.value })
                  }
                  placeholder="#0f766e"
                />
              </div>

              {/* Preview Pill */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center space-x-3 rtl:space-x-reverse">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: brandingForm.primaryColor }}
                >
                  লোগো
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900">
                    {brandingForm.institutionNameBn}
                  </p>
                  <p className="text-xs text-slate-500">{brandingForm.institutionNameEn}</p>
                </div>
              </div>

              <Button type="button" variant="primary" className="w-full sm:w-auto">
                ব্র্যান্ডিং পরিবর্তন সংরক্ষণ করুন
              </Button>
            </div>
          </div>
        </Can>
      )}

      {/* Confirmation Dialog for Template Apply */}
      <ConfirmDialog
        isOpen={showApplyTemplateDialog}
        onCancel={() => setShowApplyTemplateDialog(false)}
        onConfirm={handleApplyTemplate}
        title="কারিকুলাম টেমপ্লেট প্রয়োগের নিশ্চিতকরণ"
        message={`আপনি কি নিশ্চিতভাবে "${selectedTemplate}" টেমপ্লেট প্রয়োগ করতে চান? এটি সংশ্লিষ্ট স্তরের ডিফল্ট ক্লাস এবং বিষয়াবলি সেট করবে।`}
        confirmLabel="হ্যাঁ, প্রয়োগ করুন"
        cancelLabel="বাতিল"
        isDestructive={false}
        isLoading={isApplyingTemplate}
      />
    </div>
  );
}
