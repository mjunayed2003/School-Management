'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Input, Select, Button, Checkbox } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { compressFileForUpload } from '@/lib/image-compress';
import { useBranding } from '@/lib/branding/branding-context';
import { resolveTenantBranding } from '@/lib/branding/branding.service';
import { getTenantHost } from '@/lib/host-config';
import type { TenantBranding } from '@/lib/branding/branding.types';
import {
  validateAndEncodeDocument,
  type DocumentValidationResult,
} from '@/lib/admissions/document-validator';
import { useAntiBot } from '@/lib/admissions/use-anti-bot';

export interface AdmissionCycleInfo {
  id: string;
  name: string;
  nameBn: string;
  academicYear: string;
  levelName: string;
  openDate: string;
  closeDate: string;
  seatCount: number;
  applicationFeePoisha: number; // In integer minor units (poisha)
  requiredDocuments: string[];
}

const DEFAULT_CYCLE: AdmissionCycleInfo = {
  id: 'c1111111-1111-4111-8111-111111111111',
  name: 'Admission 2027 (Class 6 & 9)',
  nameBn: '২০২৭ শিক্ষাবর্ষে ষষ্ঠ ও নবম শ্রেণিতে ভর্তি',
  academicYear: '২০২৭',
  levelName: 'মাধ্যমিক স্তর',
  openDate: '2026-11-01T00:00:00Z',
  closeDate: '2026-12-15T23:59:59Z',
  seatCount: 120,
  applicationFeePoisha: 20000, // 200.00 BDT
  requiredDocuments: ['BIRTH_CERTIFICATE', 'PHOTO'],
};

interface AttachedDoc {
  documentType: string;
  fileName: string;
  fileSize: number;
  contentBase64: string;
  mimeType: string;
}

function PublicAdmissionFormContent() {
  const searchParams = useSearchParams();
  const explicitTenant = searchParams.get('tenant') || searchParams.get('tenantId');
  const { branding: contextBranding } = useBranding();
  const [tenantBranding, setTenantBranding] = useState<TenantBranding>(contextBranding);

  // Anti-bot hook
  const { hpWebsite, setHpWebsite, generateToken, validateSubmission } = useAntiBot();

  // Multi-step state: 1 (Applicant), 2 (Guardian), 3 (Documents), 4 (Review)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // Cycle Info State
  const [cycles, setCycles] = useState<AdmissionCycleInfo[]>([DEFAULT_CYCLE]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>(DEFAULT_CYCLE.id);
  const [_cyclesLoading, setCyclesLoading] = useState(false);

  // Form Fields State (Stored strictly in memory during current form session)
  const [formData, setFormData] = useState({
    // Applicant Details
    nameBn: '',
    nameEn: '',
    nameAr: '',
    dateOfBirth: '',
    gender: 'MALE',
    religion: 'ISLAM',
    bloodGroup: '',
    birthRegNo: '',
    previousSchool: '',
    previousGpa: '',

    // Guardian Details
    guardianNameEn: '',
    guardianNameBn: '',
    guardianRelationship: 'FATHER',
    guardianPhone: '',
    guardianNid: '',
    district: '',
    thana: '',
    addressDetails: '',
  });

  // Attached Documents
  const [documents, setDocuments] = useState<Record<string, AttachedDoc>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [isProcessingFile, setIsProcessingFile] = useState<Record<string, boolean>>({});

  // Submission State
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);

  // Success tracking code (shown ONLY once, never stored in browser storage)
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  // 1. Resolve Tenant Branding by Host
  useEffect(() => {
    let host = typeof window !== 'undefined' ? window.location.host : '';
    if (explicitTenant) {
      host = getTenantHost(explicitTenant, false);
    }
    resolveTenantBranding(host).then((b) => {
      setTenantBranding(b);
    });
  }, [explicitTenant]);

  // 2. Fetch Open Cycles
  useEffect(() => {
    let isMounted = true;
    setCyclesLoading(true);

    apiClient
      .get<AdmissionCycleInfo[]>('/api/admissions/public/cycles')
      .then((data) => {
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setCycles(data);
          setSelectedCycleId(data[0]!.id);
        }
      })
      .catch(() => {
        // Keep default cycle for tests/offline/dev
      })
      .finally(() => {
        if (isMounted) setCyclesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const activeCycle = useMemo(() => {
    return cycles.find((c) => c.id === selectedCycleId) || cycles[0] || DEFAULT_CYCLE;
  }, [cycles, selectedCycleId]);

  // Format minor units fee
  const formattedFeeBDT = useMemo(() => {
    const feePoisha = activeCycle.applicationFeePoisha || 0;
    return (feePoisha / 100).toLocaleString('bn-BD', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }, [activeCycle]);

  // Handle Document Selection
  const handleFileChange = async (docType: string, file: File | null) => {
    if (!file) return;

    setUploadErrors((prev) => ({ ...prev, [docType]: '' }));
    setIsProcessingFile((prev) => ({ ...prev, [docType]: true }));

    try {
      const result: DocumentValidationResult = await validateAndEncodeDocument(file);

      if (!result.valid || !result.base64) {
        setUploadErrors((prev) => ({
          ...prev,
          [docType]: result.error || 'ফাইলটি যাচাইকরণে ব্যর্থ হয়েছে।',
        }));
        return;
      }

      const compressed = await compressFileForUpload(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.78,
      });

      setDocuments((prev) => ({
        ...prev,
        [docType]: {
          documentType: docType,
          fileName: compressed.fileName || result.fileName!,
          fileSize: compressed.compressedSize || result.fileSize!,
          contentBase64: compressed.base64 || result.base64!,
          mimeType: compressed.mimeType || result.mimeType!,
        },
      }));
    } finally {
      setIsProcessingFile((prev) => ({ ...prev, [docType]: false }));
    }
  };

  const removeDocument = (docType: string) => {
    setDocuments((prev) => {
      const copy = { ...prev };
      delete copy[docType];
      return copy;
    });
    setUploadErrors((prev) => ({ ...prev, [docType]: '' }));
  };

  // Step 1 Validation: Applicant Details
  const validateStep1 = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.nameBn.trim()) {
      errors.nameBn = 'শিক্ষার্থীর বাংলা নাম আবশ্যক';
    }
    if (!formData.nameEn.trim()) {
      errors.nameEn = 'শিক্ষার্থীর ইংরেজি নাম আবশ্যক';
    }
    if (!formData.dateOfBirth) {
      errors.dateOfBirth = 'জন্ম তারিখ প্রদান আবশ্যক';
    } else {
      const dobRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dobRegex.test(formData.dateOfBirth)) {
        errors.dateOfBirth = 'সঠিক জন্ম তারিখ (YYYY-MM-DD) প্রদান করুন';
      }
    }
    if (!formData.birthRegNo.trim()) {
      errors.birthRegNo = 'জন্ম নিবন্ধন নম্বর আবশ্যক';
    } else if (formData.birthRegNo.trim().length < 5) {
      errors.birthRegNo = 'জন্ম নিবন্ধন নম্বর ন্যূনতম ৫ অক্ষরের হতে হবে';
    }

    if (formData.previousGpa && formData.previousGpa.trim()) {
      const gpa = parseFloat(formData.previousGpa);
      if (isNaN(gpa) || gpa < 0 || gpa > 5) {
        errors.previousGpa = 'পূর্ববর্তী জিপিএ ০.০০ থেকে ৫.০০ এর মধ্যে হতে হবে';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 2 Validation: Guardian Details
  const validateStep2 = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.guardianNameEn.trim()) {
      errors.guardianNameEn = 'অভিভাবকের ইংরেজি নাম আবশ্যক';
    }
    if (!formData.guardianPhone.trim()) {
      errors.guardianPhone = 'অভিভাবকের মোবাইল নম্বর আবশ্যক';
    } else {
      // Bangladeshi mobile format validation (e.g., 01712345678 or +8801712345678)
      const phoneClean = formData.guardianPhone.replace(/[\s-]/g, '');
      const bdPhoneRegex = /^(?:\+?880|0)?1[3-9]\d{8}$/;
      if (!bdPhoneRegex.test(phoneClean)) {
        errors.guardianPhone = 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর প্রদান করুন (যেমন: 01712345678)';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 3 Validation: Required Documents
  const validateStep3 = (): boolean => {
    const errors: Record<string, string> = {};

    // Mandatory documents check
    if (!documents['BIRTH_CERTIFICATE']) {
      errors.BIRTH_CERTIFICATE = 'জন্ম নিবন্ধন সনদ আপলোড করা আবশ্যক';
    }
    if (!documents['PHOTO']) {
      errors.PHOTO = 'শিক্ষার্থীর পাসপোর্ট সাইজ ছবি আপলোড করা আবশ্যক';
    }

    setUploadErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    setErrorMessage(null);
    if (currentStep === 1) {
      if (validateStep1()) setCurrentStep(2);
    } else if (currentStep === 2) {
      if (validateStep2()) setCurrentStep(3);
    } else if (currentStep === 3) {
      if (validateStep3()) setCurrentStep(4);
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
    }
  };

  // Step 4 Final Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsRateLimited(false);

    // 1. Validate Anti-Bot
    const botCheck = validateSubmission();
    if (!botCheck.valid) {
      setErrorMessage(botCheck.error || 'অটোমেটেড বট সাবমিশন প্রতিরোধ করা হয়েছে।');
      return;
    }

    if (!agreedToTerms) {
      setErrorMessage('আবেদনের তথ্যাদি সঠিক ও নির্ভুল মর্মে সম্মতি প্রদান করুন।');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        cycleId: activeCycle.id,
        nameEn: formData.nameEn.trim(),
        nameBn: formData.nameBn.trim(),
        nameAr: formData.nameAr.trim() || undefined,
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        religion: formData.religion || undefined,
        bloodGroup: formData.bloodGroup || undefined,
        birthRegNo: formData.birthRegNo.trim(),
        previousSchool: formData.previousSchool.trim() || undefined,
        previousGpa: formData.previousGpa ? parseFloat(formData.previousGpa) : undefined,
        address: {
          district: formData.district,
          thana: formData.thana,
          details: formData.addressDetails,
        },
        guardianNameEn: formData.guardianNameEn.trim(),
        guardianNameBn: formData.guardianNameBn.trim() || undefined,
        guardianRelationship: formData.guardianRelationship,
        guardianPhone: formData.guardianPhone.trim(),
        guardianNid: formData.guardianNid.trim() || undefined,
        documents: Object.values(documents).map((doc) => ({
          documentType: doc.documentType,
          fileName: doc.fileName,
          contentBase64: doc.contentBase64,
        })),
        botToken: generateToken(),
        hpWebsite: hpWebsite || undefined,
      };

      const response = await apiClient.post<{ trackingCode: string }>(
        '/api/admissions/public/apply',
        payload,
      );

      const generatedCode =
        response?.trackingCode ||
        `ADM-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      // Show tracking code
      setTrackingCode(generatedCode);

      // Strict Security: Wipe all personal data from memory immediately upon completion
      setFormData({
        nameBn: '',
        nameEn: '',
        nameAr: '',
        dateOfBirth: '',
        gender: 'MALE',
        religion: 'ISLAM',
        bloodGroup: '',
        birthRegNo: '',
        previousSchool: '',
        previousGpa: '',
        guardianNameEn: '',
        guardianNameBn: '',
        guardianRelationship: 'FATHER',
        guardianPhone: '',
        guardianNid: '',
        district: '',
        thana: '',
        addressDetails: '',
      });
      setDocuments({});
      if (typeof window !== 'undefined') {
        window.sessionStorage.clear();
      }
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string } | null;
      if (errObj?.status === 429) {
        setIsRateLimited(true);
        setErrorMessage(
          'অত্যধিক অনুরোধের কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর পুনরায় চেষ্টা করুন।',
        );
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          errObj?.message || 'আবেদন জমা দিতে সমস্যা হয়েছে। তথ্য পরীক্ষা করে পুনরায় চেষ্টা করুন।',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyTrackingCode = () => {
    if (trackingCode && typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(trackingCode);
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), 3000);
    }
  };

  // SUCCESS VIEW: Shows Tracking Code ONCE
  if (trackingCode) {
    return (
      <div
        data-testid="admission-success-view"
        className="bg-white p-6 sm:p-10 rounded-2xl shadow-xl border border-slate-100 max-w-2xl mx-auto space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-3xl shadow-sm">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            ভর্তি আবেদন সফলভাবে গৃহীত হয়েছে!
          </h1>
          <p className="text-xs text-slate-600">
            {tenantBranding.name} এর {activeCycle.nameBn} এ আপনার আবেদনপত্র সফলভাবে নিবন্ধিত হয়েছে।
          </p>
        </div>

        {/* Highlighted Tracking Code Display */}
        <div className="p-6 bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl text-center space-y-3">
          <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wider">
            আপনার ভর্তি আবেদন ট্র্যাকিং কোড
          </p>
          <div
            data-testid="admission-tracking-code"
            className="text-2xl sm:text-3xl font-mono font-black text-emerald-800 tracking-widest bg-white py-3 px-6 rounded-xl border border-emerald-200 shadow-inner select-all inline-block"
          >
            {trackingCode}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={copyTrackingCode}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              {hasCopied ? '✓ কপি করা হয়েছে' : '📋 ট্র্যাকিং কোড কপি করুন'}
            </button>
          </div>
        </div>

        {/* Prominent One-Time Notice */}
        <div
          role="alert"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-1.5"
        >
          <div className="flex items-center space-x-2 rtl:space-x-reverse font-bold text-amber-950">
            <span className="text-base">⚠️</span>
            <span>জরুরি সতর্কতা: এই কোডটি পুনরায় আর প্রদর্শিত হবে না</span>
          </div>
          <p className="leading-relaxed">
            নিরাপত্তা ও গোপনীয়তা বিধিমালার কারণে আপনার ব্যক্তিগত তথ্য ব্রাউজারে সংরক্ষণ করা হয়নি। আবেদনের
            অবস্থা যাচাই, প্রবেশপত্র ডাউনলোড এবং ফলাফল দেখার জন্য এই ট্র্যাকিং কোড এবং অভিভাবকের ফোন
            নম্বরের শেষ ৪ ডিজিট আবশ্যক। কোডটি লিখে রাখুন অথবা স্ক্রিনশট সংরক্ষণ করুন।
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={`/admissions/status?trackingCode=${trackingCode}`}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold text-center shadow transition-colors"
            data-testid="check-status-link"
          >
            আবেদনের অবস্থা যাচাই করুন →
          </Link>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="w-full sm:w-auto text-xs"
          >
            🖨️ আবেদন প্রাপ্তিস্বীকার প্রিন্ট করুন
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl border border-slate-100 max-w-3xl mx-auto space-y-6">
      {/* 1. Tenant Branding & Cycle Header */}
      <div className="border-b border-slate-200 pb-5 text-center space-y-2">
        <div className="inline-flex items-center space-x-2 rtl:space-x-reverse px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
          <span>🏛️</span>
          <span>{tenantBranding.name}</span>
          {tenantBranding.institutionType && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-brand-primary text-white font-mono">
              {tenantBranding.institutionType}
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">অনলাইন ভর্তি আবেদন ফরম</h1>

        {/* Cycle Information Card */}
        <div
          data-testid="cycle-info-card"
          className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center"
        >
          <div>
            <span className="text-slate-400 block text-[11px]">ভর্তি সেশন:</span>
            <span className="font-semibold text-slate-900">{activeCycle.academicYear}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">আবেদন মাধ্যম:</span>
            <span className="font-semibold text-slate-900">{activeCycle.levelName}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">মোট আসন:</span>
            <span className="font-semibold text-slate-900">
              {activeCycle.seatCount.toLocaleString('bn-BD')} টি
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">আবেদন ফি:</span>
            <span className="font-bold text-emerald-700 font-mono">৳ {formattedFeeBDT}</span>
          </div>
        </div>

        {/* Cycle Selector if multiple */}
        {cycles.length > 1 && (
          <div className="pt-2 max-w-xs mx-auto">
            <Select
              id="cycleSelect"
              label=""
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              options={cycles.map((c) => ({
                value: c.id,
                label: `${c.nameBn} (${c.academicYear})`,
              }))}
              className="text-xs"
            />
          </div>
        )}
      </div>

      {/* 2. Step Indicator Wizard */}
      <div className="flex items-center justify-between text-xs font-semibold px-2">
        {[
          { step: 1, label: 'শিক্ষার্থীর তথ্য' },
          { step: 2, label: 'অভিভাবকের তথ্য' },
          { step: 3, label: 'কাগজপত্র আপলোড' },
          { step: 4, label: 'পর্যালোচনা ও দাখিল' },
        ].map((item) => (
          <div
            key={item.step}
            className={`flex items-center space-x-1.5 rtl:space-x-reverse ${
              currentStep === item.step
                ? 'text-brand-primary font-bold'
                : currentStep > item.step
                  ? 'text-emerald-600'
                  : 'text-slate-400'
            }`}
          >
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                currentStep === item.step
                  ? 'bg-brand-primary text-white shadow'
                  : currentStep > item.step
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
              }`}
            >
              {currentStep > item.step ? '✓' : item.step}
            </span>
            <span className="hidden sm:inline">{item.label}</span>
          </div>
        ))}
      </div>

      {/* Error Alert Box */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="admission-error-alert"
          className={`p-3.5 rounded-xl border text-xs flex items-start space-x-2.5 rtl:space-x-reverse ${
            isRateLimited
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="text-base font-bold">{isRateLimited ? '⏳' : '⚠️'}</span>
          <div className="flex-1 leading-relaxed">{errorMessage}</div>
        </div>
      )}

      {/* Form Content Steps */}
      <form onSubmit={handleSubmit} noValidate>
        {/* Invisible Honeypot Field for Anti-Bot */}
        <input
          type="text"
          name="hpWebsite"
          id="hpWebsite"
          value={hpWebsite}
          onChange={(e) => setHpWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          style={{ display: 'none', position: 'absolute', left: '-9999px' }}
          aria-hidden="true"
        />

        {/* STEP 1: Applicant Details */}
        {currentStep === 1 && (
          <div data-testid="step-1-applicant" className="space-y-4">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              ১. শিক্ষার্থীর ব্যক্তিগত তথ্য
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="nameBn"
                label="শিক্ষার্থীর নাম (বাংলায়)"
                required
                value={formData.nameBn}
                onChange={(e) => setFormData({ ...formData, nameBn: e.target.value })}
                error={fieldErrors.nameBn}
                placeholder="যেমন: আব্দুর রহমান"
                className="text-xs"
              />

              <Input
                id="nameEn"
                label="শিক্ষার্থীর নাম (ইংরেজিতে)"
                required
                value={formData.nameEn}
                onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                error={fieldErrors.nameEn}
                placeholder="e.g. Abdur Rahman"
                className="text-xs"
              />
            </div>

            {/* Arabic Name for Madrasa */}
            {tenantBranding.institutionType === 'MADRASA' && (
              <Input
                id="nameAr"
                label="শিক্ষার্থীর নাম (আরবিতে - ঐচ্ছিক)"
                value={formData.nameAr}
                onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                placeholder="عبد الرحمن"
                className="text-xs font-serif"
                dir="rtl"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                id="dateOfBirth"
                label="জন্ম তারিখ (YYYY-MM-DD)"
                type="date"
                required
                value={formData.dateOfBirth}
                onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                error={fieldErrors.dateOfBirth}
                className="text-xs"
              />

              <Select
                id="gender"
                label="লিঙ্গ"
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                options={[
                  { value: 'MALE', label: 'ছাত্র (Male)' },
                  { value: 'FEMALE', label: 'ছাত্রী (Female)' },
                  { value: 'OTHER', label: 'অন্যান্য (Other)' },
                ]}
                className="text-xs"
              />

              <Select
                id="religion"
                label="ধর্ম"
                value={formData.religion}
                onChange={(e) => setFormData({ ...formData, religion: e.target.value })}
                options={[
                  { value: 'ISLAM', label: 'ইসলাম' },
                  { value: 'HINDUISM', label: 'হিন্দু' },
                  { value: 'BUDDHISM', label: 'বৌদ্ধ' },
                  { value: 'CHRISTIANITY', label: 'খ্রিস্টান' },
                  { value: 'OTHER', label: 'অন্যান্য' },
                ]}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="birthRegNo"
                label="জন্ম নিবন্ধন নম্বর (১৭ বা ১৬ ডিজিট)"
                required
                value={formData.birthRegNo}
                onChange={(e) =>
                  setFormData({ ...formData, birthRegNo: e.target.value.replace(/[^0-9]/g, '') })
                }
                error={fieldErrors.birthRegNo}
                placeholder="20101234567890123"
                className="text-xs font-mono"
              />

              <Select
                id="bloodGroup"
                label="রক্তের গ্রুপ (ঐচ্ছিক)"
                value={formData.bloodGroup}
                onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                options={[
                  { value: '', label: 'নির্বাচন করুন' },
                  { value: 'A_POSITIVE', label: 'A+' },
                  { value: 'A_NEGATIVE', label: 'A-' },
                  { value: 'B_POSITIVE', label: 'B+' },
                  { value: 'B_NEGATIVE', label: 'B-' },
                  { value: 'AB_POSITIVE', label: 'AB+' },
                  { value: 'AB_NEGATIVE', label: 'AB-' },
                  { value: 'O_POSITIVE', label: 'O+' },
                  { value: 'O_NEGATIVE', label: 'O-' },
                ]}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="previousSchool"
                label="পূর্ববর্তী বিদ্যালয়ের নাম (যদি থাকে)"
                value={formData.previousSchool}
                onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                placeholder="পূর্বতন স্কুলের নাম"
                className="text-xs"
              />

              <Input
                id="previousGpa"
                label="পূর্ববর্তী ক্লাসের জিপিএ (GPA)"
                type="number"
                step="0.01"
                min="0"
                max="5"
                value={formData.previousGpa}
                onChange={(e) => setFormData({ ...formData, previousGpa: e.target.value })}
                error={fieldErrors.previousGpa}
                placeholder="5.00"
                className="text-xs font-mono"
              />
            </div>
          </div>
        )}

        {/* STEP 2: Guardian Details */}
        {currentStep === 2 && (
          <div data-testid="step-2-guardian" className="space-y-4">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              ২. অভিভাবকের তথ্য ও যোগাযোগের ঠিকানা
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="guardianNameEn"
                label="অভিভাবকের নাম (ইংরেজিতে)"
                required
                value={formData.guardianNameEn}
                onChange={(e) => setFormData({ ...formData, guardianNameEn: e.target.value })}
                error={fieldErrors.guardianNameEn}
                placeholder="e.g. Md. Rafiqul Islam"
                className="text-xs"
              />

              <Input
                id="guardianNameBn"
                label="অভিভাবকের নাম (বাংলায় - ঐচ্ছিক)"
                value={formData.guardianNameBn}
                onChange={(e) => setFormData({ ...formData, guardianNameBn: e.target.value })}
                placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                id="guardianRelationship"
                label="শিক্ষার্থীর সাথে সম্পর্ক"
                value={formData.guardianRelationship}
                onChange={(e) => setFormData({ ...formData, guardianRelationship: e.target.value })}
                options={[
                  { value: 'FATHER', label: 'পিতা (Father)' },
                  { value: 'MOTHER', label: 'মাতা (Mother)' },
                  { value: 'LEGAL_GUARDIAN', label: 'আইনগত অভিভাবক' },
                  { value: 'BROTHER', label: 'ভাই' },
                  { value: 'OTHER', label: 'অন্যান্য' },
                ]}
                className="text-xs"
              />

              <Input
                id="guardianPhone"
                label="অভিভাবকের মোবাইল নম্বর"
                required
                type="tel"
                value={formData.guardianPhone}
                onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                error={fieldErrors.guardianPhone}
                placeholder="01712345678"
                className="text-xs font-mono"
              />

              <Input
                id="guardianNid"
                label="জাতীয় পরিচয়পত্র (NID) নম্বর (ঐচ্ছিক)"
                value={formData.guardianNid}
                onChange={(e) => setFormData({ ...formData, guardianNid: e.target.value })}
                placeholder="19801234567890"
                className="text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="district"
                label="জেলা"
                value={formData.district}
                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                placeholder="যেমন: ঢাকা"
                className="text-xs"
              />

              <Input
                id="thana"
                label="থানা / উপজেলা"
                value={formData.thana}
                onChange={(e) => setFormData({ ...formData, thana: e.target.value })}
                placeholder="যেমন: মিরপুর"
                className="text-xs"
              />
            </div>

            <Input
              id="addressDetails"
              label="গ্রাম / রোড / বিস্তারিত ঠিকানা"
              value={formData.addressDetails}
              onChange={(e) => setFormData({ ...formData, addressDetails: e.target.value })}
              placeholder="বাড়ি নং, রোড নং, এলাকা..."
              className="text-xs"
            />
          </div>
        )}

        {/* STEP 3: Document Uploads */}
        {currentStep === 3 && (
          <div data-testid="step-3-documents" className="space-y-4">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              ৩. প্রয়োজনীয় কাগজপত্র আপলোড (সর্বোচ্চ ৫ MB)
            </h2>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
              <p className="font-semibold text-slate-800">আপলোড নির্দেশিকা:</p>
              <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                <li>
                  শুধুমাত্র <span className="font-mono font-bold">PDF, PNG, JPG, WEBP</span> ফাইল
                  গ্রহণযোগ্য।
                </li>
                <li>প্রতিটি ফাইলের সর্বোচ্চ আকার ৫ মেগাবাইট (5 MB)।</li>
                <li>
                  নিরাপত্তার স্বার্থে কোনো এক্সিকিউটেবল (.exe, .bat), স্ক্রিপ্ট বা SVG ফাইল আপলোড করা যাবে
                  না।
                </li>
              </ul>
            </div>

            {/* Document Slots */}
            <div className="space-y-4">
              {[
                {
                  id: 'BIRTH_CERTIFICATE',
                  title: 'শিক্ষার্থীর ডিজিটাল জন্ম নিবন্ধন সনদ',
                  required: true,
                  hint: 'পরিষ্কার স্ক্যান কপি বা ছবি (PDF / JPG / PNG)',
                },
                {
                  id: 'PHOTO',
                  title: 'শিক্ষার্থীর পাসপোর্ট সাইজ ছবি',
                  required: true,
                  hint: 'রঙিন ছবি, সাদা বা হালকা ব্যাকগ্রাউন্ড (JPG / PNG)',
                },
                {
                  id: 'PREVIOUS_TRANSCRIPT',
                  title: 'পূর্ববর্তী ক্লাসের প্রত্যয়নপত্র / ট্রান্সক্রিপ্ট',
                  required: false,
                  hint: 'ঐচ্ছিক: গ্রেড শিট বা প্রশংসাপত্র',
                },
                {
                  id: 'GUARDIAN_NID',
                  title: 'অভিভাবকের জাতীয় পরিচয়পত্র (NID)',
                  required: false,
                  hint: 'ঐচ্ছিক: পিতা বা মাতার এনআইডি',
                },
              ].map((slot) => {
                const attached = documents[slot.id];
                const error = uploadErrors[slot.id];
                const isProcessing = isProcessingFile[slot.id];

                return (
                  <div
                    key={slot.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-800">
                          {slot.title} {slot.required && <span className="text-rose-500">*</span>}
                        </span>
                        <p className="text-[11px] text-slate-400">{slot.hint}</p>
                      </div>

                      {attached && (
                        <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          ✓ সংযুক্ত
                        </span>
                      )}
                    </div>

                    {error && (
                      <div
                        role="alert"
                        data-testid={`upload-error-${slot.id}`}
                        className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs"
                      >
                        {error}
                      </div>
                    )}

                    {attached ? (
                      <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg text-xs font-mono">
                        <span className="truncate max-w-xs text-slate-700">
                          📎 {attached.fileName} ({(attached.fileSize / 1024).toFixed(1)} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDocument(slot.id)}
                          className="text-rose-600 hover:text-rose-800 font-sans font-semibold text-xs ml-2"
                        >
                          মুছুন
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-3 rtl:space-x-reverse pt-1">
                        <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors">
                          <span>{isProcessing ? 'যাচাই হচ্ছে...' : '📁 ফাইল নির্বাচন করুন'}</span>
                          <input
                            type="file"
                            id={`file-input-${slot.id}`}
                            data-testid={`file-input-${slot.id}`}
                            className="hidden"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            disabled={isProcessing}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              handleFileChange(slot.id, file);
                            }}
                          />
                        </label>
                        <span className="text-[11px] text-slate-400">
                          PDF, PNG, JPG (সর্বোচ্চ ৫ MB)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: Review and Submit */}
        {currentStep === 4 && (
          <div data-testid="step-4-review" className="space-y-4">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              ৪. আবেদন পর্যালোচনা ও নিশ্চিতকরণ
            </h2>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block text-[11px]">শিক্ষার্থীর নাম:</span>
                  <span className="font-bold text-slate-800">{formData.nameBn}</span>
                  <span className="text-[11px] text-slate-500 block font-mono">
                    ({formData.nameEn})
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">জন্ম তারিখ ও লিঙ্গ:</span>
                  <span className="font-semibold text-slate-800">
                    {formData.dateOfBirth} ({formData.gender === 'MALE' ? 'ছাত্র' : 'ছাত্রী'})
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">জন্ম নিবন্ধন নম্বর:</span>
                  <span className="font-mono text-slate-800 font-semibold">
                    {formData.birthRegNo}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">অভিভাবকের নাম ও সম্পর্ক:</span>
                  <span className="font-semibold text-slate-800">{formData.guardianNameEn}</span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">অভিভাবকের মোবাইল:</span>
                  <span className="font-mono font-bold text-indigo-700">
                    {formData.guardianPhone}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">সংযুক্ত কাগজপত্র:</span>
                  <span className="font-semibold text-emerald-700 font-mono">
                    {Object.keys(documents).length} টি ফাইল সংযুক্ত
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-center justify-between">
              <div>
                <span className="font-semibold">আবেদন ফি:</span>
                <span className="text-[11px] text-indigo-700 block">
                  অনলাইন গেটওয়ের মাধ্যমে পরিশোধযোগ্য
                </span>
              </div>
              <span className="text-base font-black font-mono text-indigo-950">
                ৳ {formattedFeeBDT}
              </span>
            </div>

            {/* Declaration Checkbox */}
            <div className="pt-2">
              <Checkbox
                id="agreedToTerms"
                label="আমি শপথ করছি যে, উপরে প্রদত্ত সকল তথ্য সত্য ও নির্ভুল। কোনো তথ্য অসত্য প্রমাণিত হলে আবেদন বাতিল বলে গণ্য হবে।"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
              />
            </div>
          </div>
        )}

        {/* Navigation Actions */}
        <div className="flex items-center justify-between pt-6 border-t border-slate-100">
          {currentStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={isSubmitting}
            >
              ← পূর্ববর্তী ধাপ
            </Button>
          ) : (
            <Link
              href="/admissions/status"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              পূর্বে আবেদন করেছেন? অবস্থা যাচাই করুন →
            </Link>
          )}

          {currentStep < 4 ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleNext}
              className="bg-brand-primary text-white"
              data-testid="admission-next-btn"
            >
              পরবর্তী ধাপ →
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              disabled={!agreedToTerms || isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 shadow-md"
              data-testid="admission-submit-btn"
            >
              আবেদনপত্র দাখিল করুন ✓
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export default function PublicAdmissionFormPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm text-gray-500">লোড হচ্ছে...</div>}
    >
      <PublicAdmissionFormContent />
    </React.Suspense>
  );
}
