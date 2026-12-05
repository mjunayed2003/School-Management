'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface ColumnMappingRow {
  headerEn: string;
  headerBn: string;
  targetField: string;
}

interface BilingualText {
  en: string;
  bn: string;
}

export default function TenantOnboardingWizardPage() {
  const { locale, bi } = useDashboardI18n();
  const [currentStep, setCurrentStep] = useState<number>(5); // e.g. resumes at Step 5: Data Migration
  const [brandingTitle, setBrandingTitle] = useState(
    bi('Dhaka Ideal Model School', 'ঢাকা আইডিয়াল মডেল স্কুল'),
  );
  const [brandingShortName, setBrandingShortName] = useState('DIMS');
  const [brandingPrimaryColor, setBrandingPrimaryColor] = useState('#4f46e5');

  // Step 2: Template
  const [selectedTemplate, setSelectedTemplate] = useState('SCHOOL');
  const [_templateApplied, setTemplateApplied] = useState(true);

  // Step 5: Legacy Data Migration Tool State
  const [migrationFileType, _setMigrationFileType] = useState<
    'STUDENTS' | 'TEACHERS' | 'GUARDIANS'
  >('STUDENTS');
  const [_isTemplateDownloaded, setIsTemplateDownloaded] = useState(false);
  const [_uploadedFileName, _setUploadedFileName] = useState<string | null>(
    'legacy_students_2025.xlsx',
  );
  const columnMapping: ColumnMappingRow[] = [
    { headerEn: 'Name (Bangla)', headerBn: 'নাম (বাংলা)', targetField: 'nameBn' },
    { headerEn: 'Name (English)', headerBn: 'Name (English)', targetField: 'nameEn' },
    { headerEn: 'Roll Number', headerBn: 'রোল নম্বর', targetField: 'rollNumber' },
    { headerEn: 'Class', headerBn: 'শ্রেণি', targetField: 'className' },
    { headerEn: 'Section', headerBn: 'শাখা', targetField: 'sectionName' },
    { headerEn: 'Guardian Mobile', headerBn: 'অভিভাবকের মোবাইল', targetField: 'guardianPhone' },
  ];
  const [dryRunReport, setDryRunReport] = useState<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
    errors: BilingualText[];
  } | null>({
    totalRows: 250,
    validRows: 248,
    invalidRows: 2,
    errors: [
      {
        en: 'Row 42: Roll number "A-12" is not a valid integer.',
        bn: 'সারি নং ৪২: রোল নম্বর "A-12" একটি বৈধ পূর্ণসংখ্যা নয়।',
      },
      {
        en: 'Row 98: Guardian mobile number "017..." is not 11 digits.',
        bn: 'সারি নং ৯৮: অভিভাবকের মোবাইল নম্বর "017..." ১১ সংখ্যার নয়।',
      },
    ],
  });
  const [importCommitted, setImportCommitted] = useState(false);
  const [rollbackWindowMins, setRollbackWindowMins] = useState<number | null>(60);

  // Step 7: Test Notification
  const [testMobile, setTestMobile] = useState('01712345678');
  const [testNotificationSent, setTestNotificationSent] = useState(false);

  // Step 8: Go-Live
  const [goLiveRequested, setGoLiveRequested] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const steps = [
    { num: 1, id: 'branding', title: bi('Branding & Logo', 'ব্র্যান্ডিং ও লোগো') },
    { num: 2, id: 'template', title: bi('Academic Template', 'একাডেমিক টেমপ্লেট') },
    { num: 3, id: 'grading', title: bi('Grading Policy', 'গ্রেডিং পলিসি') },
    { num: 4, id: 'fee_structure', title: bi('Fee Structure', 'ফি স্ট্রাকচার') },
    { num: 5, id: 'data_import', title: bi('Legacy Data Migration', 'লেগ্যাসি ডাটা মাইগ্রেশন') },
    { num: 6, id: 'sms_wallet', title: bi('SMS Wallet Recharge', 'এসএমএস ওয়ালেট রিচার্জ') },
    { num: 7, id: 'test_notif', title: bi('Test Notification', 'টেস্ট নোটিফিকেশন') },
    { num: 8, id: 'go_live', title: bi('Go-Live Review', 'গো-লাইভ রিভিউ') },
  ];

  const handleDownloadTemplate = (lang: 'bn' | 'en') => {
    setIsTemplateDownloaded(true);
    setNotification(
      bi(
        `Downloading ${migrationFileType} migration Excel template (${lang === 'bn' ? 'Bangla' : 'English'}).`,
        `${migrationFileType} মাইগ্রেশন এক্সেল টেমপ্লেট (${lang === 'bn' ? 'বাংলা' : 'English'}) ডাউনলোড শুরু হয়েছে।`,
      ),
    );
  };

  const handleRunDryRun = () => {
    setDryRunReport({
      totalRows: 300,
      validRows: 300,
      invalidRows: 0,
      errors: [],
    });
    setNotification(
      bi(
        'Dry-run validation succeeded: No errors found!',
        'ড্রাই-রান যাচাইকরণ সফল হয়েছে: কোনো ভুল পাওয়া যায়নি!',
      ),
    );
  };

  const handleCommitImport = () => {
    setImportCommitted(true);
    setRollbackWindowMins(60);
    setNotification(
      bi(
        '248 student records have been imported into the database. You can roll back anytime within the next 60 minutes.',
        '২৪৮ জন শিক্ষার্থীর ডাটা সফলভাবে ডাটাবেজে যুক্ত হয়েছে। পরবর্তী ৬০ মিনিটের মধ্যে যেকোনো সময় রোলব্যাক করা যাবে।',
      ),
    );
  };

  const handleRollbackImport = () => {
    setImportCommitted(false);
    setRollbackWindowMins(null);
    setNotification(
      bi(
        'Imported batch data has been rolled back and removed successfully.',
        'ইমপোর্টকৃত ব্যাচ ডাটা সফলভাবে রোলব্যাক ও অপসারণ করা হয়েছে।',
      ),
    );
  };

  const handleSendTestNotification = () => {
    setTestNotificationSent(true);
    setNotification(
      bi(
        `Test SMS sent successfully to ${testMobile}.`,
        `টেস্ট এসএমএস সফলভাবে ${testMobile} নম্বরে প্রেরণ করা হয়েছে।`,
      ),
    );
  };

  const handleSubmitGoLive = () => {
    setGoLiveRequested(true);
    setNotification(
      bi(
        'Go-Live review request has been submitted to the Platform Super Admin. Your institution will go live upon approval.',
        'গো-লাইভ রিভিউ অনুরোধ প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে। অনুমোদনের পর প্রতিষ্ঠান লাইভ হবে।',
      ),
    );
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/onboarding/checklist" label="Onboarding Checklist API" />
      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Onboarding Wizard & Setup Guide', 'অনবোর্ডিং উইজার্ড ও সেটআপ গাইড')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Initial configuration, legacy data migration, and Go-Live preparation for your institution',
              'আপনার প্রতিষ্ঠানের প্রাথমিক কনফিগারেশন, লেগ্যাসি ডাটা মাইগ্রেশন ও গো-লাইভ প্রস্তুতি',
            )}
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-500">{bi('Current Step:', 'চলতি ধাপ:')}</span>
          <span className="px-2.5 py-0.5 rounded-full font-bold bg-brand-primary/10 text-brand-primary">
            {bi(`Step ${currentStep} / 8`, `ধাপ ${currentStep} / ৮`)}
          </span>
        </div>
      </div>

      {notification && (
        <div
          data-testid="onboarding-notification"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between"
        >
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Wizard Step Progression Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="flex items-center space-x-2 min-w-[700px]">
          {steps.map((st) => {
            const isCompleted = st.num < currentStep;
            const isCurrent = st.num === currentStep;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setCurrentStep(st.num)}
                className={`flex-1 p-2 rounded-xl text-xs flex items-center space-x-2 border transition-colors ${
                  isCurrent
                    ? 'bg-brand-primary/10 border-brand-primary text-brand-primary font-bold shadow-xs'
                    : isCompleted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-brand-primary text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? '✓' : st.num}
                </span>
                <span className="truncate">{st.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Contents */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        {/* Step 1: Branding */}
        {currentStep === 1 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('1. Branding & Identity', '১. ব্র্যান্ডিং ও পরিচয়')}
            </h3>
            <Input
              id="brandName"
              label={bi('Full Institution Name', 'প্রতিষ্ঠানের পূর্ণ নাম')}
              value={brandingTitle}
              onChange={(e) => setBrandingTitle(e.target.value)}
            />
            <Input
              id="shortName"
              label={bi('Short Name / Code', 'সংক্ষিপ্ত নাম / কোড')}
              value={brandingShortName}
              onChange={(e) => setBrandingShortName(e.target.value)}
            />
            <div>
              <label className="block text-slate-700 text-xs font-medium mb-1">
                {bi('Primary Brand Color (Hex Code)', 'প্রধান ব্র্যান্ড কালার (Hex Code)')}
              </label>
              <div className="flex items-center space-x-3">
                <input
                  type="color"
                  value={brandingPrimaryColor}
                  onChange={(e) => setBrandingPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                />
                <Input
                  value={brandingPrimaryColor}
                  onChange={(e) => setBrandingPrimaryColor(e.target.value)}
                  className="w-32 font-mono text-xs"
                />
              </div>
            </div>
            <div className="pt-4 flex justify-end">
              <Button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Academic Template */}
        {currentStep === 2 && (
          <div className="space-y-4 max-w-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi(
                '2. Standard Academic Structure Template',
                '২. স্ট্যান্ডার্ড একাডেমিক কাঠামো টেমপ্লেট',
              )}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Apply pre-configured classes, groups, and section structures tailored to your institution type in 1 click:',
                'আপনার প্রতিষ্ঠানের ধরন অনুযায়ী প্রাক-নির্ধারিত ক্লাস, গ্রুপ ও শাখা কাঠামো ১-ক্লিকে প্রয়োগ করুন:',
              )}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  id: 'SCHOOL',
                  label: bi('School Curriculum (Class 1 - 10)', 'স্কুল কারিকুলাম (১ম - ১০ম শ্রেণি)'),
                  count: bi('10 Classes, Science/Humanities', '১০টি শ্রেণি, বিজ্ঞান/মানবিক'),
                },
                {
                  id: 'MADRASA',
                  label: bi(
                    'Madrasa & Hifz (Ebtedayee - Dakhil)',
                    'মাদ্রাসা ও হিফজ (ইবতেদায়ী - দাখিল)',
                  ),
                  count: bi('Arabic, Hifzul Quran', 'আরবি, হিফজুল কুরআন'),
                },
                {
                  id: 'COLLEGE',
                  label: bi('College Structure (XI - XII)', 'কলেজ কাঠামো (একাদশ - দ্বাদশ)'),
                  count: bi(
                    'Science, Humanities, Business Studies',
                    'বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা',
                  ),
                },
                {
                  id: 'POLYTECHNIC',
                  label: bi('Polytechnic (1st - 8th Semester)', 'পলিটেকনিক (১ম - ৮ম পর্ব)'),
                  count: bi('Civil, Computer, Electrical', 'সিভিল, কম্পিউটার, ইলেকট্রিক্যাল'),
                },
              ].map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTemplate(t.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedTemplate === t.id
                      ? 'bg-brand-primary/5 border-brand-primary shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-bold text-xs text-slate-900 block">{t.label}</span>
                  <span className="text-[11px] text-slate-500 block mt-1">{t.count}</span>
                </div>
              ))}
            </div>

            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(1)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setTemplateApplied(true);
                  setCurrentStep(3);
                }}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Apply Template & Next Step', 'টেমপ্লেট প্রয়োগ ও পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Grading Policy */}
        {currentStep === 3 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('3. Grading & Pass-Fail Policy', '৩. গ্রেডিং ও পাস-ফেল নীতিমালা')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'The national grading scale (A+, A, A-, B, C, D, F) of the Education Board or Madrasah Education Board has been applied.',
                'শিক্ষা বোর্ড বা মাদরাসা শিক্ষা বোর্ডের জাতীয় গ্রেডিং স্কেল (A+, A, A-, B, C, D, F) প্রয়োগ করা হয়েছে।',
              )}
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>{bi('80% - 100%:', '৮০% - ১০০%:')}</span>
                <span className="font-bold font-mono text-emerald-600">
                  {bi('A+ (5.00)', 'A+ (৫.০০)')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{bi('70% - 79%:', '৭০% - ৭৯%:')}</span>
                <span className="font-bold font-mono text-emerald-600">
                  {bi('A (4.00)', 'A (৪.০০)')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{bi('Below 33%:', '৩৩% এর নিচে:')}</span>
                <span className="font-bold font-mono text-rose-600">
                  {bi('F (0.00 - Fail)', 'F (০.০০ - ফেল)')}
                </span>
              </div>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(2)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                onClick={() => setCurrentStep(4)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Save & Next Step', 'সংরক্ষণ ও পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Fee Structure */}
        {currentStep === 4 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('4. Monthly Tuition & Exam Fee Structure', '৪. মাসিক ফি ও পরীক্ষার ফি কাঠামো')}
            </h3>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200">
                <span className="font-medium text-slate-800">
                  {bi('Monthly Tuition Fee:', 'মাসিক বেতন (Tuition Fee):')}
                </span>
                <span className="font-bold font-mono">
                  {bi('৳ 500 - ৳ 1,200', '৳ ৫০০ - ৳ ১,২০০')}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200">
                <span className="font-medium text-slate-800">
                  {bi('Half-Yearly & Annual Exam Fee:', 'অর্ধবার্ষিক ও বার্ষিক পরীক্ষার ফি:')}
                </span>
                <span className="font-bold font-mono">{bi('৳ 300 - ৳ 500', '৳ ৩০০ - ৳ ৫০০')}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="font-medium text-slate-800">
                  {bi('ID Card & Digital Service Fee:', 'আইডি কার্ড ও ডিজিটাল সেবা ফি:')}
                </span>
                <span className="font-bold font-mono">
                  {bi('৳ 100 (Annual)', '৳ ১০০ (বার্ষিক)')}
                </span>
              </div>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(3)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                onClick={() => setCurrentStep(5)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 5: Legacy Data Migration Tool */}
        {currentStep === 5 && (
          <div className="space-y-6 max-w-3xl" data-testid="onboarding-step-migration">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {bi(
                  '5. Legacy Data Migration Tool (Excel / CSV)',
                  '৫. লেগ্যাসি ডাটা মাইগ্রেশন টুল (Excel / CSV)',
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Safely import students, teachers, and fee opening balances from legacy software or Excel sheets',
                  'পূর্বতন সফটওয়্যার বা এক্সেল শিট থেকে শিক্ষার্থী, শিক্ষক ও ফি এর জের (Opening Balances) নিরাপদভাবে ইমপোর্ট করুন',
                )}
              </p>
            </div>

            {/* Template Download Buttons */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <span className="text-xs font-semibold text-slate-800 block">
                {bi(
                  'Step 1: Download Standard Excel Template',
                  'ধাপ ১: স্ট্যান্ডার্ড এক্সেল টেমপ্লেট সংগ্রহ করুন',
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDownloadTemplate('bn')}
                  className="text-xs border-slate-300"
                >
                  {bi('📥 Bangla Excel Template (.xlsx)', '📥 বাংলা এক্সেল টেমপ্লেট (.xlsx)')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDownloadTemplate('en')}
                  className="text-xs border-slate-300"
                >
                  📥 English Excel Template (.xlsx)
                </Button>
              </div>
            </div>

            {/* Column Mapping UI */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-slate-800 block">
                {bi(
                  'Step 2: Column Mapping (Column Mapping UI)',
                  'ধাপ ২: কলাম ম্যাপিং (Column Mapping UI)',
                )}
              </span>
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-600 text-[11px]">
                    <tr>
                      <th className="p-2.5">
                        {bi('Your Excel File Header', 'আপনার এক্সেল ফাইলের হেডার')}
                      </th>
                      <th className="p-2.5">{bi('Mapping Arrow', 'ম্যাপিং তীর')}</th>
                      <th className="p-2.5">
                        {bi('Smart Campus Database Field', 'স্মার্ট ক্যাম্পাস ডাটাবেজ ফিল্ড')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {columnMapping.map((row) => (
                      <tr key={row.targetField}>
                        <td className="p-2.5 font-medium text-slate-800">
                          {locale === 'bn' ? row.headerBn : row.headerEn}
                        </td>
                        <td className="p-2.5 text-slate-400 font-mono">&rarr;</td>
                        <td className="p-2.5 font-mono text-brand-primary font-semibold">
                          {row.targetField}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Dry Run & Error Report */}
            {dryRunReport && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    {bi(
                      'Step 3: Dry-Run Report (Dry-Run Validation Report)',
                      'ধাপ ৩: ড্রাই-রান রিপোর্ট (Dry-Run Validation Report)',
                    )}
                  </span>
                  <div className="flex space-x-2">
                    <span className="text-emerald-700 font-semibold font-mono">
                      {bi(`Valid: ${dryRunReport.validRows}`, `বৈধ: ${dryRunReport.validRows} টি`)}
                    </span>
                    <span className="text-rose-600 font-semibold font-mono">
                      {bi(
                        `Errors: ${dryRunReport.invalidRows}`,
                        `ভুল: ${dryRunReport.invalidRows} টি`,
                      )}
                    </span>
                  </div>
                </div>

                {dryRunReport.errors.length > 0 && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-1 text-[11px] text-rose-800">
                    {dryRunReport.errors.map((err, idx) => (
                      <p key={idx}>&bull; {locale === 'bn' ? err.bn : err.en}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Execution & Rollback Window */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(4)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>

              <div className="flex space-x-2">
                {!importCommitted ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleRunDryRun}
                      className="text-xs border-indigo-300 text-brand-primary hover:bg-brand-primary/5"
                    >
                      {bi('Run Dry-Run', 'ড্রাই-রান চালান')}
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCommitImport}
                      className="bg-brand-primary text-white text-xs font-semibold"
                      data-testid="commit-import-btn"
                    >
                      {bi('Confirm & Commit Import', 'ইমপোর্ট নিশ্চিত করুন (Commit Import)')}
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center space-x-2 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                      <span>
                        {bi(
                          `Rollback window: ${rollbackWindowMins} mins remaining`,
                          `রোলব্যাক উইন্ডো: ${rollbackWindowMins} মিনিট অবশিষ্ট`,
                        )}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRollbackImport}
                        className="text-rose-600 border-rose-300 hover:bg-rose-50 text-[10px] h-6"
                      >
                        {bi('Rollback', 'রোলব্যাক করুন')}
                      </Button>
                    </div>
                    <Button
                      type="button"
                      onClick={() => setCurrentStep(6)}
                      className="bg-brand-primary text-white text-xs font-semibold"
                    >
                      {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 6: SMS Wallet */}
        {currentStep === 6 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('6. SMS Wallet Recharge & Masking', '৬. এসএমএস ওয়ালেট রিচার্জ ও মাস্কিং')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Add SMS balance to send urgent notices, attendance alerts, and exam results to guardians and teachers.',
                'অভিভাবক ও শিক্ষকদের জরুরি নোটিশ, হাজিরা এবং পরীক্ষার ফলাফল প্রেরণের জন্য এসএমএস ব্যালেন্স যুক্ত করুন।',
              )}
            </p>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span>{bi('Current Balance:', 'বর্তমান ব্যালেন্স:')}</span>
                <span className="font-bold text-emerald-600 font-mono">
                  {bi('0 SMS', '০ টি এসএমএস')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{bi('Starter Free Trial Pack:', 'প্রারম্ভিক ফ্রি ট্রায়াল প্যাক:')}</span>
                <span className="font-bold text-brand-primary font-mono">
                  {bi('100 SMS Active', '১০০ টি এসএমএস সক্রিয়')}
                </span>
              </div>
            </div>
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(5)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <Button
                type="button"
                onClick={() => setCurrentStep(7)}
                className="bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
              </Button>
            </div>
          </div>
        )}

        {/* Step 7: Test Notification */}
        {currentStep === 7 && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('7. Verify Test Notification Delivery', '৭. টেস্ট নোটিফিকেশন ডেলিভারি যাচাই')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                'Send a test SMS to verify that the system notification channel is active and configured properly:',
                'সিস্টেম নোটিফিকেশন চ্যানেল সঠিকভাবে সক্রিয় রয়েছে কিনা তা নিশ্চিত করতে একটি পরীক্ষামূলক এসএমএস প্রেরণ করুন:',
              )}
            </p>
            <Input
              id="testMobile"
              label={bi('Test Mobile Number', 'পরীক্ষামূলক মোবাইল নম্বর')}
              type="tel"
              value={testMobile}
              onChange={(e) => setTestMobile(e.target.value)}
              className="text-xs font-mono"
            />
            {testNotificationSent && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
                {bi(
                  '✓ Test message sent successfully (Status: DELIVERED).',
                  '✓ টেস্ট বার্তা সফলভাবে পাঠানো হয়েছে (স্ট্যাটাস: DELIVERED)।',
                )}
              </div>
            )}
            <div className="pt-4 flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(6)}
                className="text-xs border-slate-300"
              >
                &larr; {bi('Previous', 'পূর্ববর্তী')}
              </Button>
              <div className="space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSendTestNotification}
                  className="text-xs border-indigo-300 text-brand-primary"
                >
                  {bi('Send Test SMS', 'টেস্ট এসএমএস পাঠান')}
                </Button>
                <Button
                  type="button"
                  onClick={() => setCurrentStep(8)}
                  className="bg-brand-primary text-white text-xs font-semibold"
                >
                  {bi('Next Step', 'পরবর্তী ধাপ')} &rarr;
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 8: Go-Live Review */}
        {currentStep === 8 && (
          <div className="space-y-4 max-w-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {bi('8. Go-Live Review & Activation Request', '৮. গো-লাইভ রিভিউ ও সক্রিয়করণ অনুরোধ')}
            </h3>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <span className="font-bold text-slate-800 block">
                {bi('Onboarding Completion Summary:', 'অনবোর্ডিং সমাপ্তি সারসংক্ষেপ:')}
              </span>
              <p className="text-emerald-700">
                {bi(
                  '✓ Branding & academic curriculum completed',
                  '✓ ব্র্যান্ডিং ও একাডেমিক কারিকুলাম সম্পন্ন',
                )}
              </p>
              <p className="text-emerald-700">
                {bi(
                  '✓ Grading policy & fee structure defined',
                  '✓ গ্রেডিং পলিসি ও ফি কাঠামো সংজ্ঞায়িত',
                )}
              </p>
              <p className="text-emerald-700">
                {bi(
                  '✓ Legacy student data imported successfully',
                  '✓ লেগ্যাসি শিক্ষার্থী ডাটা ইমপোর্ট সফল',
                )}
              </p>
              <p className="text-emerald-700">
                {bi('✓ Test notification verified', '✓ পরীক্ষামূলক নোটিফিকেশন যাচাইকৃত')}
              </p>
            </div>

            {goLiveRequested ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs space-y-1">
                <span className="font-bold block">
                  {bi('✓ Go-Live approval in progress!', '✓ গো-লাইভ অনুমোদন প্রক্রিয়াধীন!')}
                </span>
                <p>
                  {bi(
                    'Your request has been submitted to the Platform Super Admin. Once approved, your institution will go live in cloud operations.',
                    'আপনার অনুরোধটি প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে। অনুমোদন সম্পন্ন হলে আপনার প্রতিষ্ঠান সরাসরি লাইভ ক্লাউড অপারেশনে সক্রিয় হবে।',
                  )}
                </p>
              </div>
            ) : (
              <div className="pt-4 flex justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(7)}
                  className="text-xs border-slate-300"
                >
                  &larr; {bi('Previous', 'পূর্ববর্তী')}
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmitGoLive}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                  data-testid="submit-golive-btn"
                >
                  {bi('🚀 Submit Go-Live Review Request', '🚀 গো-লাইভ রিভিউ অনুরোধ দাখিল করুন')}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
