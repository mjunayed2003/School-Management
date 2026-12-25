'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { tenantApplicationInputSchema } from '@smart-campus/shared';
import { getPublicApiBaseUrl } from '@/lib/api-url';
import { useMarketingLanguage } from '../context/language-context';
import { CaptchaPlaceholder } from '../components/captcha-placeholder';

const INSTITUTION_TYPE_OPTIONS = [
  { value: 'kg', labelBn: 'কিন্ডারগার্টেন (KG)', labelEn: 'Kindergarten (KG)' },
  { value: 'school', labelBn: 'সাধারণ স্কুল / বিদ্যালয়', labelEn: 'School' },
  { value: 'madrasa', labelBn: 'মাদরাসা (কওমি / আলিয়া)', labelEn: 'Madrasa' },
  { value: 'college', labelBn: 'কলেজ (একাদশ / দ্বাদশ / ডিগ্রি)', labelEn: 'College' },
  { value: 'polytechnic', labelBn: 'পলিটেকনিক / কারিগরি', labelEn: 'Polytechnic' },
] as const;

type ApplyInstitutionType = (typeof INSTITUTION_TYPE_OPTIONS)[number]['value'];

function ApplyFormContent() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';
  const searchParams = useSearchParams();

  const initialPlan = searchParams.get('plan')?.toUpperCase() || 'STANDARD';
  const initialType = searchParams.get('type')?.toLowerCase() || 'school';
  const validInitialType: ApplyInstitutionType = (
    ['kg', 'school', 'madrasa', 'college', 'polytechnic'] as const
  ).includes(initialType as ApplyInstitutionType)
    ? (initialType as ApplyInstitutionType)
    : 'school';

  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [institutionTypes, setInstitutionTypes] = useState<ApplyInstitutionType[]>([
    validInitialType,
  ]);
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [studentCountEstimate, setStudentCountEstimate] = useState<number | ''>(500);
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('অধ্যক্ষ / প্রধান শিক্ষক');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredPlan, setPreferredPlan] = useState(
    ['BASIC', 'STANDARD', 'PREMIUM'].includes(initialPlan) ? initialPlan : 'STANDARD',
  );
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  const [honeypot, setHoneypot] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [isCaptchaVerified, setIsCaptchaVerified] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const qPlan = searchParams.get('plan')?.toUpperCase();
    if (qPlan && ['BASIC', 'STANDARD', 'PREMIUM'].includes(qPlan)) {
      setPreferredPlan(qPlan);
    }
    const qType = searchParams.get('type')?.toLowerCase();
    if (
      qType &&
      (['kg', 'school', 'madrasa', 'college', 'polytechnic'] as const).includes(
        qType as ApplyInstitutionType,
      )
    ) {
      setInstitutionTypes([qType as ApplyInstitutionType]);
    }
  }, [searchParams]);

  const toggleInstitutionType = (type: ApplyInstitutionType) => {
    setInstitutionTypes((prev) => {
      const next = prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type];
      return next;
    });
    setErrors((prev) => {
      if (!prev.institutionTypes && !prev.institutionType) return prev;
      const next = { ...prev };
      delete next.institutionTypes;
      delete next.institutionType;
      return next;
    });
  };

  const handleCaptchaVerify = (token: string) => {
    setCaptchaToken(token);
    setIsCaptchaVerified(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.captchaToken;
      return next;
    });
  };

  const resetForm = () => {
    setNameBn('');
    setNameEn('');
    setInstitutionTypes([validInitialType]);
    setDistrict('');
    setAddress('');
    setStudentCountEstimate(500);
    setContactName('');
    setContactRole('অধ্যক্ষ / প্রধান শিক্ষক');
    setPhone('');
    setEmail('');
    setMessage('');
    setConsent(false);
    setHoneypot('');
    setCaptchaToken('');
    setIsCaptchaVerified(false);
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const payload = {
      nameBn: nameBn.trim(),
      nameEn: nameEn.trim(),
      institutionType: institutionTypes[0],
      institutionTypes,
      district: district.trim(),
      address: address.trim() || undefined,
      studentCountEstimate: Number(studentCountEstimate) || 0,
      contactName: contactName.trim(),
      contactRole: contactRole.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      preferredPlan: preferredPlan.toUpperCase(),
      message: message.trim() || undefined,
      consent: consent as true,
      captchaToken: captchaToken.trim(),
      websiteUrl: honeypot.trim() || undefined,
    };

    const parseResult = tenantApplicationInputSchema.safeParse(payload);
    if (!parseResult.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parseResult.error.issues) {
        const fieldName = String(issue.path[0] || 'form');
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const apiBase = getPublicApiBaseUrl();
      const res = await fetch(`${apiBase}/public/v1/tenant-applications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(parseResult.data),
      });

      if (res.status === 429) {
        setServerError(
          isBn
            ? 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            : 'Too many requests. Please wait a few moments and try again.',
        );
        setIsSubmitting(false);
        return;
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setServerError(
          errJson.message ||
            (isBn
              ? 'আবেদন পাঠাতে সাময়িক সমস্যা হয়েছে। তথ্য যাচাই করে পুনরায় চেষ্টা করুন।'
              : 'Failed to submit application. Please review your input and try again.'),
        );
        setIsSubmitting(false);
        return;
      }

      setIsSuccess(true);
      resetForm();
      window.scrollTo({ top: 120, behavior: 'smooth' });
    } catch {
      setServerError(
        isBn
          ? 'সার্ভারে সংযোগ স্থাপন সম্ভব হয়নি। আপনার ইন্টারনেট সংযোগ পরীক্ষা করে পুনরায় চেষ্টা করুন।'
          : 'Network error. Please check your internet connection and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <section className="py-16 px-4 sm:px-6 bg-[#F9FAFB] min-h-[75vh]">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 divide-y divide-slate-200">
          <div className="p-8 space-y-4">
            <div className="w-10 h-10 bg-[#1B5E20] text-white rounded flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              {isBn ? 'আপনার আবেদন গ্রহণ করা হয়েছে' : 'Application Received'}
            </h1>
            <p className="text-slate-600 text-sm leading-relaxed">
              {isBn
                ? 'আমাদের অনবোর্ডিং টিম আপনার দেওয়া তথ্য যাচাই করে শীঘ্রই ফোনে ও ইমেইলে যোগাযোগ করবে। সাধারণত ২৪ ঘণ্টার মধ্যে ট্রায়াল পরিবেশ প্রস্তুত করে দেওয়া হয়।'
                : 'Our onboarding specialists will review your submission and reach out via phone and email. Your isolated trial workspace is typically provisioned within 24 hours.'}
            </p>
          </div>

          <div className="p-8 bg-[#F9FAFB] space-y-3 text-xs text-slate-700">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isBn ? 'পরবর্তী ধাপসমূহ' : 'Next Steps'}
            </p>
            <ol className="space-y-2 list-decimal pl-4">
              <li>
                {isBn
                  ? 'আমাদের টিম থেকে প্রতিষ্ঠানের তথ্য যাচাইয়ের জন্য সংক্ষিপ্ত ফোন কল করা হবে।'
                  : 'A brief verification call will confirm your institutional details.'}
              </li>
              <li>
                {isBn
                  ? 'অধ্যক্ষ/প্রধান প্রশাসকের জন্য একটি নিরাপদ ইনভাইটেশন ও ডেডিকেটেড সাবডোমেইন প্রস্তুত করা হবে।'
                  : 'A dedicated subdomain and 2FA-protected administrator invitation will be provisioned.'}
              </li>
              <li>
                {isBn
                  ? '১৪ দিনের ফ্রি ট্রায়াল এবং শিক্ষার্থী ডেটা মাইগ্রেশনে সহায়তা প্রদান করা হবে।'
                  : 'Your 14-day free trial begins with guided bulk student data import.'}
              </li>
            </ol>
          </div>

          <div className="p-6 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="px-5 py-2.5 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs transition-colors"
            >
              {isBn ? 'মূলপাতায় ফিরে যান' : 'Return to Home'}
            </Link>
            <button
              type="button"
              onClick={() => setIsSuccess(false)}
              className="px-5 py-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              {isBn ? 'আরেকটি আবেদন জমা দিন' : 'Submit Another Application'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const inputBaseClass =
    'w-full px-3 py-2.5 rounded border text-xs text-slate-900 bg-white focus:outline-none focus:ring-1';
  const inputNormalClass = 'border-slate-300 focus:border-[#1B5E20] focus:ring-[#1B5E20]';
  const inputErrorClass = 'border-red-400 focus:border-red-500 focus:ring-red-200';

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header */}
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
            {isBn ? 'প্রতিষ্ঠান নিবন্ধন আবেদন' : 'Institution Onboarding Application'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
            {isBn
              ? 'স্মার্ট এডুকেশনে আপনার প্রতিষ্ঠান নিবন্ধন করুন'
              : 'Onboard Your Institution onto Smart Education'}
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed max-w-2xl">
            {isBn
              ? 'নিচের ফরমটি পূরণ করুন। তথ্য যাচাই শেষে আপনার প্রতিষ্ঠানের জন্য ডেডিকেটেড সাবডোমেইন ও ১৪ দিনের ফ্রি ট্রায়াল চালু করা হবে।'
              : 'Complete the form below. Once verified, we provision your dedicated subdomain and activate a 14-day guided trial.'}
          </p>
        </div>
      </section>

      {/* 2. Structured Application Form */}
      <section className="py-12 sm:py-14 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB]">
        <div className="max-w-5xl mx-auto bg-white border border-slate-200 p-6 sm:p-10">
          {serverError ? (
            <div
              role="alert"
              className="mb-6 p-4 rounded bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
            >
              {serverError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-10">
            {/* Section A */}
            <div>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3 mb-5">
                <span className="text-xs font-mono font-semibold text-[#1B5E20]">01</span>
                <h2 className="text-base font-bold text-slate-950">
                  {isBn ? 'প্রতিষ্ঠানের বিবরণ' : 'Institution Details'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'প্রতিষ্ঠানের নাম (বাংলায়) *' : 'Institution Name (Bangla) *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: ধানমন্ডি গভঃ বয়েজ হাই স্কুল"
                    value={nameBn}
                    onChange={(e) => setNameBn(e.target.value)}
                    className={`${inputBaseClass} ${errors.nameBn ? inputErrorClass : inputNormalClass}`}
                  />
                  {errors.nameBn ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.nameBn}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'প্রতিষ্ঠানের নাম (ইংরেজিতে) *' : 'Institution Name (English) *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dhanmondi Govt. Boys High School"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className={`${inputBaseClass} ${errors.nameEn ? inputErrorClass : inputNormalClass}`}
                  />
                  {errors.nameEn ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.nameEn}</p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isBn ? 'প্রতিষ্ঠানের ধরন *' : 'Institution Type(s) *'}
                    </label>
                    <span className="text-[11px] text-slate-500">
                      {isBn
                        ? 'একাধিক ধরন নির্বাচন করতে পারবেন (যেমন: KG + স্কুল)'
                        : 'You may select multiple types (e.g. KG + School)'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label={isBn ? 'প্রতিষ্ঠানের ধরনসমূহ' : 'Institution types'}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
                  >
                    {INSTITUTION_TYPE_OPTIONS.map((opt) => {
                      const isChecked = institutionTypes.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded border text-xs font-medium cursor-pointer transition-colors ${
                            isChecked
                              ? 'border-[#1B5E20] bg-[#1B5E20]/5 text-slate-900'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleInstitutionType(opt.value)}
                            className="rounded-sm border-slate-300 accent-[#1B5E20] w-4 h-4 shrink-0"
                          />
                          <span>{isBn ? opt.labelBn : opt.labelEn}</span>
                        </label>
                      );
                    })}
                  </div>
                  {errors.institutionTypes || errors.institutionType ? (
                    <p className="text-[11px] text-red-600 mt-1.5">
                      {isBn
                        ? 'কমপক্ষে একটি প্রতিষ্ঠানের ধরন নির্বাচন করুন।'
                        : errors.institutionTypes || errors.institutionType}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'জেলা *' : 'District *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: ঢাকা, চট্টগ্রাম, সিলেট..."
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className={`${inputBaseClass} ${errors.district ? inputErrorClass : inputNormalClass}`}
                  />
                  {errors.district ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.district}</p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'ঠিকানা (থানা, উপজেলা, সড়ক)' : 'Full Address'}
                  </label>
                  <input
                    type="text"
                    placeholder="উদা: বাড়ি #১২, রোড #৫, ধানমন্ডি, ঢাকা-১২০৫"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'আনুমানিক মোট শিক্ষার্থী সংখ্যা *' : 'Approximate Student Count *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100000}
                    value={studentCountEstimate}
                    onChange={(e) =>
                      setStudentCountEstimate(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className={`${inputBaseClass} font-mono ${
                      errors.studentCountEstimate ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {errors.studentCountEstimate ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.studentCountEstimate}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'পছন্দের সাবস্ক্রিপশন প্ল্যান *' : 'Preferred Subscription Plan *'}
                  </label>
                  <select
                    value={preferredPlan}
                    onChange={(e) => setPreferredPlan(e.target.value)}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  >
                    <option value="BASIC">বেসিক (Basic) - ৳১০/শিক্ষার্থী</option>
                    <option value="STANDARD">স্ট্যান্ডার্ড (Standard) - ৳১৮/শিক্ষার্থী</option>
                    <option value="PREMIUM">প্রিমিয়াম (Premium) - ৳২৫/শিক্ষার্থী</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section B */}
            <div>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3 mb-5">
                <span className="text-xs font-mono font-semibold text-[#1B5E20]">02</span>
                <h2 className="text-base font-bold text-slate-950">
                  {isBn ? 'যোগাযোগকারীর বিবরণ' : 'Authorized Contact Person'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'পূর্ণ নাম *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: ড. মোহাম্মদ রফিকুল ইসলাম"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className={`${inputBaseClass} ${
                      errors.contactName ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {errors.contactName ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.contactName}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'পদবি / দায়িত্ব *' : 'Designation / Role *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: প্রধান শিক্ষক, সভাপতি, আইটি ইনচার্জ..."
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    className={`${inputBaseClass} ${
                      errors.contactRole ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {errors.contactRole ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.contactRole}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'মোবাইল নম্বর *' : 'Mobile Number (BD) *'}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="017xxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${inputBaseClass} font-mono ${
                      errors.phone ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {errors.phone ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'ইমেইল ঠিকানা *' : 'Email Address *'}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="principal@school.edu.bd"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputBaseClass} ${
                      errors.email ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {errors.email ? (
                    <p className="text-[11px] text-red-600 mt-1">{errors.email}</p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? 'অতিরিক্ত তথ্য বা চাহিদা (ঐচ্ছিক)' : 'Additional Notes (Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    placeholder="উদা: আমাদের দুটি শিফট রয়েছে, আগামী মাস থেকেই চালু করতে চাই..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  />
                </div>
              </div>
            </div>

            {/* Honeypot (non-autofillable DOM attributes to avoid mobile autofill false positives) */}
            <div style={{ position: 'absolute', left: '-9999px', opacity: 0 }} aria-hidden="true">
              <label htmlFor="form-hp-aux">Leave this field empty</label>
              <input
                id="form-hp-aux"
                type="text"
                name="hp_aux_field"
                tabIndex={-1}
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Anti-Bot & Consent */}
            <div className="space-y-5 pt-4 border-t border-slate-200">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  {isBn ? 'নিরাপত্তা যাচাইকরণ *' : 'Anti-Bot Verification *'}
                </span>
                <CaptchaPlaceholder onVerify={handleCaptchaVerify} isVerified={isCaptchaVerified} />
                {errors.captchaToken ? (
                  <p className="text-[11px] text-red-600 mt-1.5">{errors.captchaToken}</p>
                ) : null}
              </div>

              <div>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 rounded-sm border-slate-300 accent-[#1B5E20] w-4 h-4 shrink-0"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    {isBn ? (
                      <>
                        আমি স্মার্ট এডুকেশন প্ল্যাটফর্মের{' '}
                        <Link
                          href="/privacy"
                          target="_blank"
                          className="text-[#1B5E20] font-semibold underline"
                        >
                          গোপনীয়তা নীতিমালা
                        </Link>{' '}
                        এবং{' '}
                        <Link
                          href="/terms"
                          target="_blank"
                          className="text-[#1B5E20] font-semibold underline"
                        >
                          ব্যবহারের শর্তাবলী
                        </Link>{' '}
                        পড়েছি এবং সম্মতি প্রকাশ করছি।
                      </>
                    ) : (
                      <>
                        I have read and agree to the{' '}
                        <Link
                          href="/privacy"
                          target="_blank"
                          className="text-[#1B5E20] font-semibold underline"
                        >
                          Privacy Policy
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/terms"
                          target="_blank"
                          className="text-[#1B5E20] font-semibold underline"
                        >
                          Terms of Service
                        </Link>
                        .
                      </>
                    )}
                  </span>
                </label>
                {errors.consent ? (
                  <p className="text-[11px] text-red-600 mt-1">{errors.consent}</p>
                ) : null}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-8 py-3 rounded font-semibold text-sm text-white transition-colors inline-flex items-center justify-center gap-2 ${
                    isSubmitting
                      ? 'bg-[#1B5E20]/60 cursor-not-allowed'
                      : 'bg-[#1B5E20] hover:bg-[#154A19] cursor-pointer'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{isBn ? 'আবেদন পাঠানো হচ্ছে...' : 'Submitting...'}</span>
                    </>
                  ) : (
                    <span>{isBn ? 'আবেদন জমা দিন' : 'Submit Application'} &rarr;</span>
                  )}
                </button>
                <p className="text-[11px] text-slate-500">
                  {isBn
                    ? 'আপনার সকল তথ্য এনক্রিপ্টেড ও সম্পূর্ণ সুরক্ষিত রাখা হয়।'
                    : 'All submitted institutional details are encrypted and kept strictly confidential.'}
                </p>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

export default function ApplyPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-slate-500">
          <div className="w-6 h-6 border-2 border-[#1B5E20] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs">আবেদন ফরম লোড হচ্ছে...</p>
        </div>
      }
    >
      <ApplyFormContent />
    </Suspense>
  );
}
