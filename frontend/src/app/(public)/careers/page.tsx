'use client';

import React, { useState } from 'react';
import Head from 'next/head';

interface JobPosting {
  id: string;
  title: string;
  department: string;
  employmentType: string;
  deadline: string;
  vacancies: number;
  description: string;
  requirements: string[];
}

export default function PublicCareersPage() {
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form inputs
  const [candidateName, setCandidateName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  // Anti-bot honeypot field (hidden from real users)
  const [honeypot, setHoneypot] = useState('');

  const jobPostings: JobPosting[] = [
    {
      id: 'job-01',
      title: 'সহকারী শিক্ষক (পদার্থবিজ্ঞান)',
      department: 'বিজ্ঞান অনুষদ',
      employmentType: 'ফুল-টাইম (স্থায়ী)',
      deadline: '২০২৬-১২-১৫',
      vacancies: 2,
      description: 'মাধ্যমিক ও উচ্চ মাধ্যমিক স্তরে পদার্থবিজ্ঞান পাঠদানে অভিজ্ঞ ও উদ্যমী শিক্ষক আবশ্যক।',
      requirements: [
        'পদার্থবিজ্ঞানে ন্যূনতম স্নাতক (সম্মান) বা স্নাতকোত্তর ডিগ্রি',
        'ইংরেজি ও বাংলায় সাবলীল যোগাযোগ দক্ষতা',
        'ডিজিটাল ক্লাসরুম ও মাল্টিমিডিয়া পাঠদানে পারদর্শিতা',
      ],
    },
    {
      id: 'job-02',
      title: 'সিনিয়র মুহাদ্দিস (হাদীস বিভাগ)',
      department: 'মাদরাসা শাখা',
      employmentType: 'ফুল-টাইম (স্থায়ী)',
      deadline: '২০২৬-১২-১০',
      vacancies: 1,
      description: 'দাওরায়ে হাদীস স্তরে সহীহ বুখারী ও মুসলিম পাঠদানে খ্যাতনামা মুহাদ্দিস আবশ্যক।',
      requirements: [
        'স্বীকৃত কওমি/আলিয়া বোর্ড হতে দাওরায়ে হাদীস/কামিল প্রথম শ্রেণী',
        'ন্যূনতম ৫ বছরের পাঠদানের শিক্ষকতা অভিজ্ঞতা',
        'আরবি ব্যাকরণ ও উলূমুল হাদীসে গভীর পাণ্ডিত্য',
      ],
    },
    {
      id: 'job-03',
      title: 'অফিস সহকারী কাম কম্পিউটার অপারেটর',
      department: 'প্রশাসন ও তথ্য সেল',
      employmentType: 'ফুল-টাইম',
      deadline: '২০২৬-১২-২০',
      vacancies: 1,
      description: 'দৈনন্দিন প্রশাসনিক কার্যক্রম ও ডাটা এন্ট্রি সম্পাদনের জন্য কর্মী আবশ্যক।',
      requirements: [
        'ন্যূনতম এইচএসসি বা সমমান পাস',
        'বাংলা ও ইংরেজি টাইপিংয়ে দ্রুত গতি',
        'এমএস অফিস ও গুগল সুইটে দক্ষতা',
      ],
    },
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // File security validation
    if (file.type !== 'application/pdf') {
      setErrorMessage('কেবল PDF ফাইল আপলোড গ্রহণযোগ্য (Max 5MB)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('ফাইলের আকার সর্বোচ্চ ৫ মেগাবাইট (5MB) হতে পারবে');
      return;
    }

    setErrorMessage(null);
    setCvFileName(file.name);
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Anti-bot check: if honeypot is filled, silently reject
    if (honeypot) {
      console.warn('Bot detected via honeypot.');
      return;
    }

    if (!candidateName.trim() || !email.trim() || !phone.trim() || !nidNumber.trim() || !cvFileName) {
      setErrorMessage('দয়া করে সকল বাধ্যতামূলক তথ্য পূরণ করুন এবং সিভি যুক্ত করুন');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const randomRef = 'APP-' + Math.floor(100000 + Math.random() * 900000);
      setSubmittedRef(randomRef);
      setSelectedJob(null);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <Head>
        <title>ক্যারিয়ার ও চাকরির সুযোগ - স্মার্ট ক্যাম্পাস</title>
      </Head>

      <div className="max-w-5xl mx-auto space-y-8">
        {/* Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center space-y-3">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-brand-primary/10 text-brand-primary">
            স্মার্ট ক্যাম্পাস ক্যারিয়ার পোর্টাল
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            আমাদের সাথে আপনার শিক্ষকতা ও কর্মজীবন গড়ে তুলুন
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto">
            যোগ্য, দক্ষ ও নিবেদিতপ্রাণ শিক্ষক ও কর্মকর্তাদের নিয়ে আমাদের টিম সমৃদ্ধ। বর্তমান বিজ্ঞপ্তি অনুযায়ী অনলাইনে সরাসরি আবেদন করুন।
          </p>
        </div>

        {/* Application Success Card */}
        {submittedRef && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-emerald-900 space-y-2 text-center">
            <span className="text-3xl block">🎉</span>
            <h3 className="font-bold text-lg">আপনার আবেদনটি সফলভাবে জমা হয়েছে!</h3>
            <p className="text-xs text-emerald-700">
              আপনার অ্যাপ্লিকেশন ট্র্যাকিং রেফারেন্স নম্বর:{' '}
              <span className="font-mono font-bold text-sm bg-emerald-100 px-2 py-0.5 rounded text-emerald-950">
                {submittedRef}
              </span>
            </p>
            <p className="text-xs text-emerald-600">
              পরবর্তী ধাপ (স্ক্রিনিং ও ইন্টারভিউ কল) সম্পর্কে আপনার ইমেইল ও মোবাইল নম্বরে জানিয়ে দেওয়া হবে।
            </p>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="mt-3 px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700"
            >
              আরও চাকরি দেখুন
            </button>
          </div>
        )}

        {/* Job Listings */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-800">চলমান নিয়োগ বিজ্ঞপ্তি ({jobPostings.length}টি)</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {jobPostings.map((job) => (
              <div
                key={job.id}
                className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between hover:border-brand-primary/50 transition-colors"
              >
                <div>
                  <div className="flex justify-between items-start text-xs text-slate-500 mb-2">
                    <span className="font-semibold text-brand-primary">{job.department}</span>
                    <span>পদ সংখ্যা: {job.vacancies}</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900">{job.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-3">{job.description}</p>
                  
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-1">
                    <p className="text-[11px] font-bold text-slate-700">যোগ্যতাসমূহ:</p>
                    <ul className="list-disc list-inside text-[11px] text-slate-500 space-y-0.5">
                      {job.requirements.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-rose-600 font-medium">আবেদনের শেষ তারিখ: {job.deadline}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedJob(job);
                      setErrorMessage(null);
                    }}
                    className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90 transition-colors shadow-2xs"
                  >
                    আবেদন করুন →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Job Application Modal */}
        {selectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
              <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">চাকরির আবেদন ফরম</h3>
                  <p className="text-xs text-brand-primary font-medium">{selectedJob.title} ({selectedJob.department})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                >
                  ✕
                </button>
              </div>

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                  ⚠️ {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmitApplication} className="space-y-4">
                {/* Honeypot field (hidden from users) */}
                <input
                  type="text"
                  name="website_url"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  style={{ display: 'none' }}
                  tabIndex={-1}
                  autoComplete="off"
                />

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">প্রার্থীর পূর্ণ নাম *</label>
                  <input
                    type="text"
                    required
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল ঠিকানা *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tanvir@example.com"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">এনআইডি বা জন্ম নিবন্ধন নম্বর *</label>
                  <input
                    type="text"
                    required
                    value={nidNumber}
                    onChange={(e) => setNidNumber(e.target.value)}
                    placeholder="১০, ১৩ বা ১৭ ডিজিটের এনআইডি"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary focus:outline-hidden"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    🔒 আপনার এনআইডি তথ্য সার্ভারে নিরাপদে এনক্রিপ্ট করে সংরক্ষণ করা হবে
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">সিভি / জীবনবৃত্তান্ত আপলোড (PDF, Max 5MB) *</label>
                  <input
                    type="file"
                    accept="application/pdf"
                    required
                    onChange={handleFileUpload}
                    className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-primary/10 file:text-brand-primary hover:file:bg-brand-primary/20"
                  />
                  {cvFileName && (
                    <span className="text-xs text-emerald-600 block mt-1 font-medium">✓ সংযুক্ত: {cvFileName}</span>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSelectedJob(null)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90 disabled:opacity-50 transition-colors shadow-2xs"
                  >
                    {isSubmitting ? 'প্রেরণ করা হচ্ছে...' : 'আবেদন জমা দিন'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
