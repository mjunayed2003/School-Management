'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { tenantApplicationInputSchema } from '@smart-campus/shared';
import { getPublicApiBaseUrl } from '@/lib/api-url';
import { useMarketingLanguage } from '../context/language-context';
import { CaptchaPlaceholder } from '../components/captcha-placeholder';

function ApplyFormContent() {
  const { locale } = useMarketingLanguage();
  const searchParams = useSearchParams();

  // Query parameter pre-selection
  const initialPlan = searchParams.get('plan')?.toUpperCase() || 'STANDARD';
  const initialType = searchParams.get('type')?.toLowerCase() || 'school';

  // Form State
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [institutionType, setInstitutionType] = useState(
    ['kg', 'school', 'madrasa', 'college', 'polytechnic'].includes(initialType)
      ? initialType
      : 'school',
  );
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

  // Security & Anti-Bot
  const [honeypot, setHoneypot] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [isCaptchaVerified, setIsCaptchaVerified] = useState(false);

  // Status State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Pre-fill query param changes
  useEffect(() => {
    const qPlan = searchParams.get('plan')?.toUpperCase();
    if (qPlan && ['BASIC', 'STANDARD', 'PREMIUM'].includes(qPlan)) {
      setPreferredPlan(qPlan);
    }
    const qType = searchParams.get('type')?.toLowerCase();
    if (qType && ['kg', 'school', 'madrasa', 'college', 'polytechnic'].includes(qType)) {
      setInstitutionType(qType);
    }
  }, [searchParams]);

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

    // Validate with shared Zod schema
    const payload = {
      nameBn: nameBn.trim(),
      nameEn: nameEn.trim(),
      institutionType: institutionType as 'kg' | 'school' | 'madrasa' | 'college' | 'polytechnic',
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
          locale === 'bn'
            ? 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            : 'Too many requests. Please wait a few moments and try again.',
        );
        setIsSubmitting(false);
        return;
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setServerError(
          errJson.message ||
            (locale === 'bn'
              ? 'আবেদন পাঠাতে সাময়িক সমস্যা হয়েছে। তথ্য যাচাই করে পুনরায় চেষ্টা করুন।'
              : 'Failed to submit application. Please review your input and try again.'),
        );
        setIsSubmitting(false);
        return;
      }

      // Success
      setIsSuccess(true);
      resetForm();
      window.scrollTo({ top: 150, behavior: 'smooth' });
    } catch {
      setServerError(
        locale === 'bn'
          ? 'সার্ভারে সংযোগ স্থাপন সম্ভব হয়নি। আপনার ইন্টারনেট সংযোগ পরীক্ষা করে পুনরায় চেষ্টা করুন।'
          : 'Network error. Please check your internet connection and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="py-16 px-4 sm:px-6 max-w-2xl mx-auto text-center">
        <div className="w-20 h-20 bg-emerald-100 text-emerald-700 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-6 shadow-xs animate-bounce">
          ✓
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 mb-4">
          {locale === 'bn' ? 'আপনার আবেদন গ্রহণ করা হয়েছে' : 'Application Received Successfully'}
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6">
          {locale === 'bn'
            ? 'আমাদের অনবোর্ডিং টিম আপনার দেওয়া তথ্যাদি যাচাই করে শীঘ্রই ফোনে ও ইমেইলে যোগাযোগ করবে। সাধারণত ২৪ ঘণ্টার মধ্যে ট্রায়াল পরিবেশ প্রস্তুত করে দেওয়া হয়।'
            : 'Our onboarding specialists will review your application and contact you via phone and email. Your sandbox environment is typically provisioned within 24 hours.'}
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-left mb-8 space-y-3 text-xs text-slate-700">
          <div className="flex items-center space-x-2 font-bold text-slate-900 border-b border-slate-200 pb-2">
            <span>📋</span>
            <span>{locale === 'bn' ? 'পরবর্তী পদক্ষেপসমূহ:' : 'Next Steps:'}</span>
          </div>
          <p>
            {locale === 'bn'
              ? '১. আমাদের টেকনিক্যাল টিম থেকে আপনার সাথে ভেরিফিকেশন কল করা হবে।'
              : '1. A brief verification call will be made to confirm institutional details.'}
          </p>
          <p>
            {locale === 'bn'
              ? '২. অধ্যক্ষ/প্রধান প্রশাসকের জন্য একটি নিরাপদ এনক্রিপ্টেড ইনভাইটেশন লিংক তৈরি হবে।'
              : '2. A secure, two-factor authenticated principal portal invitation will be issued.'}
          </p>
          <p>
            {locale === 'bn'
              ? '৩. ১৪ দিনের সম্পূর্ণ ফ্রি ট্রায়াল ও শিক্ষার্থী ডাটা মাইগ্রেশনে সহায়তা প্রদান করা হবে।'
              : '3. Full 14-day trial begins with assisted bulk student data migration.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setIsSuccess(false)}
            className="px-6 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-all"
          >
            {locale === 'bn' ? 'আরেকটি আবেদন করুন' : 'Submit Another Application'}
          </button>
          <Link
            href="/"
            className="px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 shadow-xs transition-all"
          >
            {locale === 'bn' ? 'মূলপাতায় ফিরে যান' : 'Return to Home'}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      {/* 1. Header */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {locale === 'bn' ? '📝 প্রতিষ্ঠান নিবন্ধন আবেদন' : '📝 Campus Onboarding Application'}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-3 mb-3">
          {locale === 'bn'
            ? 'স্মার্ট এডুকেশনে আপনার প্রতিষ্ঠানের যাত্রা শুরু করুন'
            : 'Begin Your Smart Education Journey'}
        </h1>
        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
          {locale === 'bn'
            ? 'সহজ ও নিরাপদ অনবোর্ডিং। নিচের তথ্যগুলো পূরণ করুন, আমাদের প্রতিনিধি অতিদ্রুত আপনার সাথে যোগাযোগ করবেন।'
            : 'Fill out institutional and contact details to initiate your institution onboarding and trial setup.'}
        </p>
      </div>

      {/* 2. Main Form Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xs">
        {serverError && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
            <span className="font-bold text-sm">⚠️</span>
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Section A: Institution Details */}
          <div>
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4 flex items-center space-x-2">
              <span>🏛️</span>
              <span>{locale === 'bn' ? '১. প্রতিষ্ঠানের বিবরণ' : '1. Institution Details'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'প্রতিষ্ঠানের নাম (বাংলায়) *' : 'Institution Name (Bangla) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: ধানমন্ডি গভঃ বয়েজ হাই স্কুল"
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.nameBn
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.nameBn && <p className="text-[11px] text-rose-600 mt-1">{errors.nameBn}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'প্রতিষ্ঠানের নাম (ইংরেজিতে) *' : 'Institution Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dhanmondi Govt. Boys High School"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.nameEn
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.nameEn && <p className="text-[11px] text-rose-600 mt-1">{errors.nameEn}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'প্রতিষ্ঠানের ধরন *' : 'Institution Type *'}
                </label>
                <select
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 bg-white"
                >
                  <option value="school">সাধারণ স্কুল / বিদ্যালয় (School)</option>
                  <option value="kg">কিন্ডারগার্টেন (KG & Pre-School)</option>
                  <option value="madrasa">মাদ্রাসা (কওমি / আলিয়া)</option>
                  <option value="college">কলেজ (একাদশ / দ্বাদশ / ডিগ্রি)</option>
                  <option value="polytechnic">পলিটেকনিক / কারিগরি শিক্ষা (BTEB)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'জেলা *' : 'District *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: ঢাকা, চট্টগ্রাম, সিলেট..."
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.district
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.district && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.district}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'ঠিকানা (থানা, উপজেলা, রাস্তা)' : 'Full Address'}
                </label>
                <input
                  type="text"
                  placeholder="উদা: বাড়ি #১২, রোড #৫, ধানমন্ডি, ঢাকা-১২০৫"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'আনুমানিক মোট শিক্ষার্থী সংখ্যা *' : 'Approximate Student Count *'}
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
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.studentCountEstimate
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.studentCountEstimate && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.studentCountEstimate}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'পছন্দের সাবস্ক্রিপশন প্ল্যান *' : 'Preferred Subscription Plan *'}
                </label>
                <select
                  value={preferredPlan}
                  onChange={(e) => setPreferredPlan(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 bg-white"
                >
                  <option value="BASIC">বেসিক (Basic) - ৳১০/শিক্ষার্থী</option>
                  <option value="STANDARD">স্ট্যান্ডার্ড (Standard) - ৳১৮/শিক্ষার্থী (জনপ্রিয়)</option>
                  <option value="PREMIUM">প্রিমিয়াম (Premium) - ৳২৫/শিক্ষার্থী (পূর্ণাঙ্গ)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section B: Contact Person Details */}
          <div>
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4 flex items-center space-x-2">
              <span>👤</span>
              <span>
                {locale === 'bn' ? '২. যোগাযোগকারীর বিবরণ' : '2. Contact Person Information'}
              </span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'নাম *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: ড. মোহাম্মদ রফিকুল ইসলাম"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.contactName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.contactName && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.contactName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'পদবী / দায়িত্ব *' : 'Designation / Role *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="উদা: প্রধান শিক্ষক, সভাপতি, আইটি ইনচার্জ..."
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.contactRole
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.contactRole && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.contactRole}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number (BD) *'}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="017xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.phone
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.phone && <p className="text-[11px] text-rose-600 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn' ? 'ইমেইল ঠিকানা *' : 'Email Address *'}
                </label>
                <input
                  type="email"
                  required
                  placeholder="principal@school.edu.bd"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.email
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 focus:ring-emerald-200'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'bn'
                    ? 'কোনো বিশেষ চাহিদা বা বার্তা (ঐচ্ছিক)'
                    : 'Optional Message or Inquiries'}
                </label>
                <textarea
                  rows={3}
                  placeholder="উদা: আমাদের দুটি শিফট রয়েছে, আগামী মাস থেকেই চালু করতে চাই..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>
            </div>
          </div>

          {/* Section C: Accessible Anti-Bot & Honeypot */}
          {/* Honeypot field: strictly hidden from screen readers and real users */}
          <div style={{ position: 'absolute', left: '-9999px', opacity: 0 }} aria-hidden="true">
            <label htmlFor="form-website-field">Website URL (leave blank)</label>
            <input
              id="form-website-field"
              type="text"
              name="websiteUrl"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              {locale === 'bn' ? 'নিরাপত্তা যাচাইকরণ *' : 'Anti-Bot Verification *'}
            </label>
            <CaptchaPlaceholder onVerify={handleCaptchaVerify} isVerified={isCaptchaVerified} />
            {errors.captchaToken && (
              <p className="text-[11px] text-rose-600 mt-1.5">{errors.captchaToken}</p>
            )}
          </div>

          {/* Section D: Privacy Policy & Terms Consent */}
          <div className="pt-2 border-t border-slate-100">
            <label className="flex items-start space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 shrink-0"
              />
              <span className="text-xs text-slate-600 leading-relaxed">
                {locale === 'bn' ? (
                  <>
                    আমি স্মার্ট এডুকেশন প্ল্যাটফর্মের{' '}
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="text-emerald-700 font-semibold underline"
                    >
                      গোপনীয়তা নীতিমালা (Privacy Policy)
                    </Link>{' '}
                    এবং{' '}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="text-emerald-700 font-semibold underline"
                    >
                      ব্যবহারের শর্তাবলী (Terms of Service)
                    </Link>{' '}
                    পড়েছি এবং সম্মতি প্রকাশ করছি।
                  </>
                ) : (
                  <>
                    I have read and consent to the{' '}
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="text-emerald-700 font-semibold underline"
                    >
                      Privacy Policy
                    </Link>{' '}
                    and{' '}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="text-emerald-700 font-semibold underline"
                    >
                      Terms of Service
                    </Link>
                    .
                  </>
                )}
              </span>
            </label>
            {errors.consent && <p className="text-[11px] text-rose-600 mt-1">{errors.consent}</p>}
          </div>

          {/* Submit Button */}
          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-4 rounded-xl font-bold text-sm text-white shadow-md transition-all flex items-center justify-center space-x-2 ${
                isSubmitting
                  ? 'bg-emerald-400 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>
                    {locale === 'bn' ? 'আবেদন পাঠানো হচ্ছে...' : 'Submitting Application...'}
                  </span>
                </>
              ) : (
                <span>📝 {locale === 'bn' ? 'আবেদন জমা দিন' : 'Submit Application'}</span>
              )}
            </button>
            <p className="text-[11px] text-center text-slate-400 mt-3">
              🔒{' '}
              {locale === 'bn'
                ? 'আপনার তথ্য সম্পূর্ণ এনক্রিপ্টেড ও সুরক্ষিত রাখা হয়।'
                : 'Your contact details are strictly encrypted and never shared.'}
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ApplyPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-slate-500">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs">আবেদন ফরম লোড হচ্ছে...</p>
        </div>
      }
    >
      <ApplyFormContent />
    </Suspense>
  );
}
