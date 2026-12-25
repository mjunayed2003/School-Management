'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MARKETING_CONFIG } from '../config';
import { useMarketingLanguage } from '../context/language-context';

export function MarketingContact() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';

  const [institutionName, setInstitutionName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phoneOrEmail, setPhoneOrEmail] = useState('');
  const [topic, setTopic] = useState('onboarding');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !phoneOrEmail.trim() || !message.trim()) {
      setError(
        isBn
          ? 'অনুগ্রহ করে আপনার নাম, যোগাযোগের নম্বর/ইমেইল এবং বার্তা লিখুন।'
          : 'Please provide your name, phone or email, and message.',
      );
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header */}
      <section
        data-testid="marketing-contact-hero"
        className="bg-white border-b border-slate-200 py-12 sm:py-16 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
            {isBn ? 'যোগাযোগ ও প্রাতিষ্ঠানিক সহায়তা' : 'Contact & Institutional Support'}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.16] max-w-3xl">
            {isBn
              ? 'স্মার্ট এডুকেশন টিমের সাথে সরাসরি যোগাযোগ করুন'
              : 'Speak Directly with the Smart Education Team'}
          </h1>
          <p className="text-slate-600 text-sm sm:text-base max-w-2xl leading-relaxed">
            {isBn
              ? 'নতুন প্রতিষ্ঠান নিবন্ধন, সাবস্ক্রিপশন প্ল্যান, বায়োমেট্রিক ডিভাইস সমন্বয় বা কারিগরি সহায়তার জন্য আমাদের SoftDhara সাপোর্ট টিম সর্বদা প্রস্তুত।'
              : 'Reach our SoftDhara onboarding and support team for new institution provisioning, pricing inquiries, biometric hardware setup, or technical assistance.'}
          </p>
        </div>
      </section>

      {/* 2. Two-Column Support Directory & Inquiry Form */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Direct Channels */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 divide-y divide-slate-200">
              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                  {isBn ? 'হটলাইন ও সেলস সাপোর্ট' : 'Hotline & Sales Support'}
                </p>
                <p className="text-base font-mono font-bold text-slate-950">
                  <a
                    href={MARKETING_CONFIG.CONTACT.PHONE_HREF}
                    className="hover:text-[#1B5E20] transition-colors"
                  >
                    {MARKETING_CONFIG.CONTACT.PHONE}
                  </a>
                </p>
                <p className="text-xs text-slate-500">
                  {isBn
                    ? 'রবিবার - বৃহস্পতিবার · সকাল ৯:০০ - সন্ধ্যা ৬:০০ (BST)'
                    : 'Sunday - Thursday · 9:00 AM - 6:00 PM (BST)'}
                </p>
              </div>

              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                  {isBn ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Desk'}
                </p>
                <p className="text-sm font-mono font-semibold text-slate-950">
                  <a
                    href={MARKETING_CONFIG.CONTACT.WHATSAPP_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#1B5E20] transition-colors"
                  >
                    {MARKETING_CONFIG.CONTACT.WHATSAPP}
                  </a>
                </p>
                <p className="text-xs text-slate-500">
                  {isBn
                    ? 'দ্রুত ডেমো লিংক, কোটেশন ও অনবোর্ডিং সহায়তার জন্য সরাসরি মেসেজ করুন।'
                    : 'Message directly for quick quotes, demo scheduling, and onboarding queries.'}
                </p>
              </div>

              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                  {isBn ? 'অফিসিয়াল ইমেইল' : 'Official Email'}
                </p>
                <p className="text-sm font-mono font-semibold text-slate-950">
                  <a
                    href={`mailto:${MARKETING_CONFIG.CONTACT.EMAIL}`}
                    className="hover:text-[#1B5E20] transition-colors"
                  >
                    {MARKETING_CONFIG.CONTACT.EMAIL}
                  </a>
                </p>
                <p className="text-xs text-slate-500">
                  {isBn
                    ? 'সাধারণত ২–৪ কর্মঘণ্টার মধ্যে উত্তর দেওয়া হয়।'
                    : 'Typical response time is within 2–4 business hours.'}
                </p>
              </div>

              <div className="p-6 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                  {isBn ? 'অফিসের ঠিকানা' : 'Office Location'}
                </p>
                <p className="text-sm font-medium text-slate-900 leading-relaxed">
                  {isBn ? MARKETING_CONFIG.CONTACT.ADDRESS_BN : MARKETING_CONFIG.CONTACT.ADDRESS_EN}
                </p>
                <p className="text-xs text-slate-500">
                  {isBn ? MARKETING_CONFIG.CONTACT.ADDRESS_EN : MARKETING_CONFIG.CONTACT.ADDRESS_BN}
                </p>
                <p className="pt-1">
                  <a
                    href={MARKETING_CONFIG.CONTACT.MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E20] hover:underline"
                  >
                    <span>
                      {isBn
                        ? `Google Maps-এ দেখুন (${MARKETING_CONFIG.CONTACT.MAPS_PLUS_CODE})`
                        : `View on Google Maps (${MARKETING_CONFIG.CONTACT.MAPS_PLUS_CODE})`}
                    </span>
                    <span aria-hidden="true">&rarr;</span>
                  </a>
                </p>
              </div>
            </div>

            {/* Quick Self-Service Actions */}
            <div className="bg-white border border-slate-200 p-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {isBn ? 'দ্রুত পদক্ষেপ' : 'Direct Actions'}
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/apply"
                  className="flex-1 text-center py-2.5 px-4 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white text-xs font-semibold transition-colors"
                >
                  {isBn ? 'প্রতিষ্ঠান নিবন্ধন আবেদন' : 'Apply for Onboarding'}
                </Link>
                <Link
                  href="/demo"
                  className="flex-1 text-center py-2.5 px-4 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
                >
                  {isBn ? 'লাইভ ডেমো দেখুন' : 'Explore Live Demo'}
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Structured Inquiry Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 p-6 sm:p-8">
            <div className="border-b border-slate-200 pb-4 mb-6">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                {isBn ? 'বার্তা পাঠান' : 'Send an Inquiry'}
              </p>
              <h2 className="text-xl font-bold text-slate-950 mt-1">
                {isBn ? 'আপনার প্রতিষ্ঠানের প্রয়োজন আমাদের জানান' : 'Tell Us About Your Institution'}
              </h2>
            </div>

            {submitted ? (
              <div className="py-10 px-6 bg-[#F9FAFB] border border-slate-200 text-center space-y-3">
                <div className="w-10 h-10 bg-[#1B5E20] text-white rounded flex items-center justify-center mx-auto">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-slate-950">
                  {isBn ? 'আপনার বার্তা গ্রহণ করা হয়েছে' : 'Inquiry Received'}
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  {isBn
                    ? 'ধন্যবাদ। আমাদের প্রতিনিধি অফিস সময়ের মধ্যে আপনার দেওয়া নম্বর বা ইমেইলে যোগাযোগ করবেন।'
                    : 'Thank you. A Smart Education representative will respond via your provided phone or email during business hours.'}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setInstitutionName('');
                      setContactName('');
                      setPhoneOrEmail('');
                      setMessage('');
                    }}
                    className="px-4 py-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {isBn ? 'আরেকটি বার্তা পাঠান' : 'Send Another Message'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {error ? (
                  <p
                    role="alert"
                    className="p-3 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
                  >
                    {error}
                  </p>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'আপনার নাম *' : 'Your Name *'}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder={isBn ? 'উদা: মোঃ রফিকুল ইসলাম' : 'e.g. Md. Rafiqul Islam'}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-inst"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution Name'}
                    </label>
                    <input
                      id="contact-inst"
                      type="text"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder={isBn ? 'উদা: আইডিয়াল হাই স্কুল' : 'e.g. Ideal High School'}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-channel"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'মোবাইল নম্বর বা ইমেইল *' : 'Phone Number or Email *'}
                    </label>
                    <input
                      id="contact-channel"
                      type="text"
                      required
                      value={phoneOrEmail}
                      onChange={(e) => setPhoneOrEmail(e.target.value)}
                      placeholder="017xxxxxxxx / principal@school.edu.bd"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-topic"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isBn ? 'বিষয়' : 'Topic'}
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                    >
                      <option value="onboarding">
                        {isBn ? 'নতুন প্রতিষ্ঠান নিবন্ধন' : 'New Institution Onboarding'}
                      </option>
                      <option value="pricing">
                        {isBn ? 'মূল্যতালিকা ও কাস্টম কোটেশন' : 'Pricing & Custom Quotation'}
                      </option>
                      <option value="hardware">
                        {isBn ? 'বায়োমেট্রিক ডিভাইস ও SMS' : 'Biometric Hardware & SMS'}
                      </option>
                      <option value="support">
                        {isBn ? 'কারিগরি সহায়তা' : 'Technical Support'}
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {isBn ? 'বিস্তারিত বার্তা *' : 'Message *'}
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      isBn
                        ? 'আপনার প্রতিষ্ঠানের ধরন, শিক্ষার্থী সংখ্যা বা যেকোনো প্রশ্ন লিখুন...'
                        : 'Share your institution type, student count, or specific questions...'
                    }
                    className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B5E20] focus:ring-1 focus:ring-[#1B5E20]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  {isBn ? 'বার্তা পাঠান' : 'Send Inquiry'} &rarr;
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
