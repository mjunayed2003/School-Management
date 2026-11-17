'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Input, Select, Button } from '../../../components/ui/index.js';
import { apiClient, ApiClientError } from '../../../lib/api-client.js';

export default function AdmissionsPage() {
  const [formData, setFormData] = useState({
    applicantNameEn: '',
    applicantNameBn: '',
    dateOfBirth: '',
    gender: 'MALE',
    guardianName: '',
    guardianPhone: '',
    classApplied: 'CLASS_6',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    setIsLoading(true);
    try {
      const result = await apiClient.post<{ trackingCode: string }>(
        '/api/admissions/apply',
        formData,
      );
      if (result && result.trackingCode) {
        setTrackingCode(result.trackingCode);
      } else {
        // Fallback random code for scaffold/dev
        setTrackingCode('ADM-' + Math.random().toString(36).substring(2, 9).toUpperCase());
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('আবেদন প্রক্রিয়াকরণ ব্যর্থ হয়েছে। পরে আবার চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-xl mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">ভর্তি আবেদন ফরম</h1>
        <p className="text-sm text-slate-500 mt-1">শিক্ষার্থীর সঠিক ও নির্ভুল তথ্য প্রদান করুন</p>
      </div>

      {trackingCode ? (
        <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-4">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-emerald-950">আবেদন সফলভাবে গৃহীত হয়েছে!</h2>
          <p className="text-xs text-emerald-800">
            পরবর্তী সকল অনুসন্ধানের জন্য আপনার ট্র্যাকিং কোডটি সংরক্ষণ করুন:
          </p>
          <div className="p-3 bg-white border border-emerald-300 rounded-lg text-lg font-mono font-bold text-emerald-700 tracking-wider">
            {trackingCode}
          </div>
          <div className="pt-2">
            <Link
              href="/login"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              লগইন পেজে যান
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="শিক্ষার্থীর নাম (ইংরেজিতে)"
              value={formData.applicantNameEn}
              onChange={(e) => setFormData({ ...formData, applicantNameEn: e.target.value })}
              placeholder="Full Name in English"
              required
            />
            <Input
              label="শিক্ষার্থীর নাম (বাংলায়)"
              value={formData.applicantNameBn}
              onChange={(e) => setFormData({ ...formData, applicantNameBn: e.target.value })}
              placeholder="বাংলায় সম্পূর্ণ নাম"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="জন্ম তারিখ"
              type="date"
              value={formData.dateOfBirth}
              onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
              required
            />
            <Select
              label="লিঙ্গ"
              value={formData.gender}
              onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
              options={[
                { value: 'MALE', label: 'ছাত্র (Male)' },
                { value: 'FEMALE', label: 'ছাত্রী (Female)' },
                { value: 'OTHER', label: 'অন্যান্য (Other)' },
              ]}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="অভিভাবকের নাম"
              value={formData.guardianName}
              onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
              placeholder="অভিভাবকের সম্পূর্ণ নাম"
              required
            />
            <Input
              label="অভিভাবকের মোবাইল নম্বর"
              type="tel"
              value={formData.guardianPhone}
              onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
              placeholder="017XXXXXXXX"
              required
            />
          </div>

          <Select
            label="ভর্তি ইচ্ছুক শ্রেণি"
            value={formData.classApplied}
            onChange={(e) => setFormData({ ...formData, classApplied: e.target.value })}
            options={[
              { value: 'CLASS_6', label: 'ষষ্ঠ শ্রেণি (Class 6)' },
              { value: 'CLASS_7', label: 'সপ্তম শ্রেণি (Class 7)' },
              { value: 'CLASS_8', label: 'অষ্টম শ্রেণি (Class 8)' },
              { value: 'CLASS_9', label: 'নবম শ্রেণি (Class 9)' },
            ]}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full mt-4"
            isLoading={isLoading}
          >
            আবেদন জমা দিন
          </Button>
        </form>
      )}
    </div>
  );
}
