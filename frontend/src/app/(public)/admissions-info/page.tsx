'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui/safe-html';

interface AdmissionDetails {
  academicSession: string;
  headline: string;
  headlineBn: string | null;
  guidelines: string;
  eligibilityCriteria: string;
  importantDates: Array<{
    event: string;
    date: string;
    note?: string;
  }>;
  feeStructureOverview: string | null;
  applyUrl: string;
  isAdmissionOpen: boolean;
}

export default function PublicAdmissionInfoPage() {
  const [admission, setAdmission] = useState<AdmissionDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<AdmissionDetails>('/api/cms/public/admissions')
      .then((res) => setAdmission(res))
      .catch(() => setAdmission(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-4" />
        <p>ভর্তি তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <header className="text-center max-w-2xl mx-auto mb-10">
        <span className="px-3 py-1 rounded-full bg-brand-primary/10 text-brand-primary text-xs font-bold uppercase tracking-wider inline-block mb-3">
          শিক্ষাবর্ষ: {admission?.academicSession || '২০২৬-২০২৭'}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-3">
          {admission?.headlineBn || admission?.headline || 'ভর্তি নির্দেশিকা ও তথ্য'}
        </h1>
        <p className="text-slate-600 text-sm">
          প্রতিষ্ঠানে নতুন শিক্ষার্থী ভর্তির বিস্তারিত নিয়মাবলী, যোগ্যতা ও সময়সূচী।
        </p>

        {/* Primary CTA Button */}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {admission?.isAdmissionOpen ? (
            <Link
              href={admission.applyUrl || '/admissions'}
              className="px-6 py-3 rounded-xl bg-brand-primary text-white font-bold text-sm shadow-md hover:bg-brand-primary/90 transition-all flex items-center space-x-2 rtl:space-x-reverse"
            >
              <span>📝 অনলাইনে ভর্তি আবেদন করুন</span>
            </Link>
          ) : (
            <div className="px-6 py-3 rounded-xl bg-slate-200 text-slate-600 font-semibold text-sm">
              🚫 বর্তমানে ভর্তি আবেদন বন্ধ রয়েছে
            </div>
          )}
          <Link
            href="/admissions/status"
            className="px-6 py-3 rounded-xl bg-white border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-all"
          >
            🔍 আবেদন ট্র্যাকিং
          </Link>
        </div>
      </header>

      {/* Guidelines & Eligibility */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs mb-8 space-y-8">
        <div>
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
            ভর্তি নির্দেশিকা ও তথ্যাবলী
          </h2>
          <SafeHtml
            className="prose prose-slate max-w-none text-slate-700 text-sm leading-relaxed"
            html={admission?.guidelines || '<p>নির্দেশিকা শীঘ্রই জানানো হবে।</p>'}
          />
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
            ভর্তির যোগ্যতা ও শর্তাবলী
          </h2>
          <SafeHtml
            className="prose prose-slate max-w-none text-slate-700 text-sm leading-relaxed"
            html={admission?.eligibilityCriteria || '<p>যোগ্যতা শীঘ্রই প্রকাশিত হবে।</p>'}
          />
        </div>

        {/* Important Dates Table */}
        {admission?.importantDates && admission.importantDates.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
              গুরুত্বপূর্ণ তারিখসমূহ
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">কার্যক্রম / ধাপ</th>
                    <th className="px-4 py-3">সময়সীমা / তারিখ</th>
                    <th className="px-4 py-3">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {admission.importantDates.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-medium text-slate-900">{item.event}</td>
                      <td className="px-4 py-3 text-brand-primary font-semibold">{item.date}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{item.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Fee Overview */}
        {admission?.feeStructureOverview && (
          <div>
            <h2 className="text-xl font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
              ফি এবং পেমেন্ট সংক্রান্ত তথ্য
            </h2>
            <SafeHtml
              className="prose prose-slate max-w-none text-slate-700 text-sm leading-relaxed"
              html={admission.feeStructureOverview}
            />
          </div>
        )}
      </div>
    </div>
  );
}
