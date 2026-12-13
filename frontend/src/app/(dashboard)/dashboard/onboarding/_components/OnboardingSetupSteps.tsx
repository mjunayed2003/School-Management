'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import {
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type OnboardingStepKey,
  type TemplatePreviewResponse,
} from './types';

interface OnboardingSetupStepsProps {
  currentStep: number;
  bi: (en: string, bn: string) => string;
  isSaving: boolean;
  brandingTitle: string;
  brandingShortName: string;
  brandingPrimaryColor: string;
  selectedTemplate: string;
  onChangeBrandingTitle: (v: string) => void;
  onChangeBrandingShortName: (v: string) => void;
  onChangeBrandingPrimaryColor: (v: string) => void;
  onSelectTemplate: (v: string) => void;
  onSetStep: (stepNum: number) => void;
  onSaveStep: (
    step: OnboardingStepKey,
    data: Record<string, unknown>,
    nextStepNum: number,
  ) => Promise<void>;
  onApplyTemplate: () => Promise<void>;
}

export function OnboardingSetupSteps({
  currentStep,
  bi,
  isSaving,
  brandingTitle,
  brandingShortName,
  brandingPrimaryColor,
  selectedTemplate,
  onChangeBrandingTitle,
  onChangeBrandingShortName,
  onChangeBrandingPrimaryColor,
  onSelectTemplate,
  onSetStep,
  onSaveStep,
  onApplyTemplate,
}: OnboardingSetupStepsProps) {
  const [templatePreview, setTemplatePreview] = useState<TemplatePreviewResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const handlePreviewTemplate = async (type: string) => {
    setLoadingPreview(true);
    try {
      const data = await apiClient.get<TemplatePreviewResponse>(
        `/api/v1/onboarding/template/preview?type=${encodeURIComponent(type)}`,
      );
      setTemplatePreview(data);
    } catch {
      setTemplatePreview(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  if (currentStep === 1) {
    return (
      <div className="space-y-4 max-w-xl">
        <h3 className="text-base font-bold text-slate-900">
          {bi('1. Branding & Identity', '১. ব্র্যান্ডিং ও পরিচয়')}
        </h3>
        <div>
          <label htmlFor="brandName" className={LABEL_CLASS}>
            {bi('Full Institution Name', 'প্রতিষ্ঠানের পূর্ণ নাম')}
          </label>
          <input
            id="brandName"
            type="text"
            value={brandingTitle}
            onChange={(e) => onChangeBrandingTitle(e.target.value)}
            placeholder={bi('Enter institution name', 'প্রতিষ্ঠানের নাম লিখুন')}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="shortName" className={LABEL_CLASS}>
            {bi('Short Name / Code', 'সংক্ষিপ্ত নাম / কোড')}
          </label>
          <input
            id="shortName"
            type="text"
            value={brandingShortName}
            onChange={(e) => onChangeBrandingShortName(e.target.value)}
            placeholder="e.g. SCMP"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="brandColorHex" className={LABEL_CLASS}>
            {bi('Primary Brand Color (Hex Code)', 'প্রধান ব্র্যান্ড কালার (Hex Code)')}
          </label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={
                /^#[0-9A-Fa-f]{6}$/.test(brandingPrimaryColor) ? brandingPrimaryColor : '#2E7D32'
              }
              onChange={(e) => onChangeBrandingPrimaryColor(e.target.value)}
              className="w-10 h-10 border border-slate-300 rounded-none cursor-pointer"
            />
            <input
              id="brandColorHex"
              type="text"
              value={brandingPrimaryColor}
              onChange={(e) => onChangeBrandingPrimaryColor(e.target.value)}
              className="w-36 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-none focus:outline-none focus:border-[#2E7D32]"
            />
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="button"
            disabled={isSaving || !brandingTitle.trim()}
            onClick={() =>
              void onSaveStep(
                'BRANDING',
                {
                  institutionName: brandingTitle.trim(),
                  shortName: brandingShortName.trim(),
                  primaryColor: brandingPrimaryColor,
                },
                2,
              )
            }
            className={PRIMARY_BTN_CLASS}
          >
            {isSaving
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save & Next Step →', 'সংরক্ষণ ও পরবর্তী ধাপ →')}
          </button>
        </div>
      </div>
    );
  }

  if (currentStep === 2) {
    const templates = [
      {
        id: 'KG',
        label: bi('Kindergarten (Play - Class 5)', 'কিন্ডারগার্টেন (প্লে - ৫ম শ্রেণি)'),
        count: bi('Playgroup, Nursery, KG, Class 1 - 5', 'প্লেগ্রুপ, নার্সারি, কেজি, ১ম - ৫ম'),
      },
      {
        id: 'SCHOOL',
        label: bi('School Curriculum (Class 1 - 10)', 'স্কুল কারিকুলাম (১ম - ১০ম শ্রেণি)'),
        count: bi('Science, Humanities, Business Studies', 'বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা'),
      },
      {
        id: 'MADRASA',
        label: bi('Madrasa & Hifz (Ebtedayee - Dakhil)', 'মাদ্রাসা ও হিফজ (ইবতেদায়ী - দাখিল)'),
        count: bi('Arabic, Quran, Hadith, General', 'আরবি, হিফজুল কুরআন, দাখিল'),
      },
      {
        id: 'COLLEGE',
        label: bi('College Structure (XI - XII)', 'কলেজ কাঠামো (একাদশ - দ্বাদশ)'),
        count: bi('HSC Science, Humanities, Business', 'একাদশ ও দ্বাদশ শ্রেণি'),
      },
      {
        id: 'POLYTECHNIC',
        label: bi('Polytechnic (1st - 8th Semester)', 'পলিটেকনিক (১ম - ৮ম পর্ব)'),
        count: bi('Civil, Computer, Electrical', 'সিভিল, কম্পিউটার, ইলেকট্রিক্যাল'),
      },
    ];

    return (
      <div className="space-y-4 max-w-2xl">
        <h3 className="text-base font-bold text-slate-900">
          {bi('2. Standard Academic Structure Template', '২. স্ট্যান্ডার্ড একাডেমিক কাঠামো টেমপ্লেট')}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {bi(
            'Apply pre-configured classes, groups, and section structures tailored to your institution type:',
            'আপনার প্রতিষ্ঠানের ধরন অনুযায়ী প্রাক-নির্ধারিত ক্লাস, গ্রুপ ও শাখা কাঠামো প্রয়োগ করুন:',
          )}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelectTemplate(t.id);
                setTemplatePreview(null);
              }}
              className={`p-3 border text-left transition-colors rounded-none ${
                selectedTemplate === t.id
                  ? 'bg-[#EDF7EE] border-[#2E7D32]'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span className="font-bold text-xs text-slate-900 block">{t.label}</span>
              <span className="text-[11px] text-slate-500 block mt-1">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingPreview}
            onClick={() => void handlePreviewTemplate(selectedTemplate)}
            className={OUTLINE_BTN_CLASS}
          >
            {loadingPreview
              ? bi('Loading preview...', 'প্রিভিউ লোড হচ্ছে...')
              : bi('Preview Template Structure', 'টেমপ্লেট কাঠামো দেখুন')}
          </button>
        </div>

        {templatePreview ? (
          <div className="p-3.5 bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="font-bold text-slate-900">
              {templatePreview.name || selectedTemplate}
            </div>
            {Array.isArray(templatePreview.levels) && templatePreview.levels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {templatePreview.levels.map((lvl) => (
                  <span
                    key={lvl.code || lvl.name}
                    className="px-2 py-0.5 bg-white border border-slate-200 text-[11px] font-medium"
                  >
                    {lvl.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="pt-4 flex justify-between">
          <button type="button" onClick={() => onSetStep(1)} className={OUTLINE_BTN_CLASS}>
            ← {bi('Previous', 'পূর্ববর্তী')}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void onApplyTemplate()}
            className={PRIMARY_BTN_CLASS}
          >
            {isSaving
              ? bi('Applying...', 'প্রয়োগ হচ্ছে...')
              : bi('Apply Template & Next Step →', 'টেমপ্লেট প্রয়োগ ও পরবর্তী ধাপ →')}
          </button>
        </div>
      </div>
    );
  }

  if (currentStep === 3) {
    return (
      <div className="space-y-4 max-w-xl">
        <h3 className="text-base font-bold text-slate-900">
          {bi('3. Grading & Pass-Fail Policy', '৩. গ্রেডিং ও পাস-ফেল নীতিমালা')}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {bi(
            'Confirm your national grading scale (A+, A, A-, B, C, D, F) or customize grading rules under Academic Setup.',
            'শিক্ষা বোর্ড বা মাদরাসা শিক্ষা বোর্ডের জাতীয় গ্রেডিং স্কেল (A+, A, A-, B, C, D, F) নিশ্চিত করুন অথবা একাডেমিক সেটআপ থেকে কাস্টমাইজ করুন।',
          )}
        </p>
        <div className="p-3.5 bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-700">
          <div className="flex justify-between">
            <span>{bi('80% - 100%:', '৮০% - ১০০%:')}</span>
            <span className="font-bold font-mono text-[#2E7D32]">
              {bi('A+ (5.00)', 'A+ (৫.০০)')}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{bi('70% - 79%:', '৭০% - ৭৯%:')}</span>
            <span className="font-bold font-mono text-[#2E7D32]">{bi('A (4.00)', 'A (৪.০০)')}</span>
          </div>
          <div className="flex justify-between">
            <span>{bi('Below 33%:', '৩৩% এর নিচে:')}</span>
            <span className="font-bold font-mono text-red-600">
              {bi('F (0.00 - Fail)', 'F (০.০০ - ফেল)')}
            </span>
          </div>
        </div>
        <div className="pt-4 flex justify-between">
          <button type="button" onClick={() => onSetStep(2)} className={OUTLINE_BTN_CLASS}>
            ← {bi('Previous', 'পূর্ববর্তী')}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void onSaveStep('GRADING_SYSTEM', { policy: 'NATIONAL_BD_GPA_5' }, 4)}
            className={PRIMARY_BTN_CLASS}
          >
            {bi('Save & Next Step →', 'সংরক্ষণ ও পরবর্তী ধাপ →')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-xl">
      <h3 className="text-base font-bold text-slate-900">
        {bi('4. Monthly Tuition & Exam Fee Structure', '৪. মাসিক ফি ও পরীক্ষার ফি কাঠামো')}
      </h3>
      <p className="text-xs text-slate-600 leading-relaxed">
        {bi(
          'Configure your institution fee heads, tuition plans, and late-fee rules in the Finance & Fees module.',
          'ফিন্যান্স ও ফি মডিউল থেকে আপনার প্রতিষ্ঠানের ফি হেড, টিউশন প্ল্যান ও বিলম্ব ফি নীতিমালা সেটআপ করুন।',
        )}
      </p>
      <div>
        <Link
          href="/dashboard/finance"
          className="inline-flex items-center text-xs font-semibold text-[#2E7D32] hover:underline"
        >
          {bi('Open Finance & Fee Setup →', 'ফিন্যান্স ও ফি সেটআপ খুলুন →')}
        </Link>
      </div>
      <div className="pt-4 flex justify-between">
        <button type="button" onClick={() => onSetStep(3)} className={OUTLINE_BTN_CLASS}>
          ← {bi('Previous', 'পূর্ববর্তী')}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => void onSaveStep('FEE_STRUCTURE', { configured: true }, 5)}
          className={PRIMARY_BTN_CLASS}
        >
          {bi('Mark Complete & Next Step →', 'সম্পন্ন করুন ও পরবর্তী ধাপ →')}
        </button>
      </div>
    </div>
  );
}
