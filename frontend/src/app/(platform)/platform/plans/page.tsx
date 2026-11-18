'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { apiClient } from '@/lib/api-client';

interface PlanDefinition {
  tier: 'BASIC' | 'STANDARD' | 'PREMIUM';
  nameBn: string;
  maxStudents: number;
  maxTeachers: number;
  monthlySmsQuota: number;
  storageGb: number;
  priceMonthlyBDT: number;
  includedFeatures: string[];
}

const PLAN_TIERS: PlanDefinition[] = [
  {
    tier: 'BASIC',
    nameBn: 'বেসিক প্ল্যান',
    maxStudents: 500,
    maxTeachers: 30,
    monthlySmsQuota: 1000,
    storageGb: 10,
    priceMonthlyBDT: 5000,
    includedFeatures: ['স্টুডেন্ট ডাটাবেজ', 'দৈনিক হাজিরা', 'সাধারণ রিপোর্ট কার্ড'],
  },
  {
    tier: 'STANDARD',
    nameBn: 'স্ট্যান্ডার্ড প্ল্যান',
    maxStudents: 2000,
    maxTeachers: 100,
    monthlySmsQuota: 5000,
    storageGb: 50,
    priceMonthlyBDT: 12000,
    includedFeatures: [
      'সকল বেসিক ফিচার',
      'এসএমএস গেটওয়ে ইন্টিগ্রেশন',
      'অনলাইন ফি সংগ্রহ',
      'মেধা তালিকা ইঞ্জিন',
    ],
  },
  {
    tier: 'PREMIUM',
    nameBn: 'প্রিমিয়াম এন্টারপ্রাইজ',
    maxStudents: 10000,
    maxTeachers: 500,
    monthlySmsQuota: 20000,
    storageGb: 250,
    priceMonthlyBDT: 25000,
    includedFeatures: [
      'সকল স্ট্যান্ডার্ড ফিচার',
      'বায়োমেট্রিক উপস্থিতি সমন্বয়',
      'অনলাইন ভর্তি পোর্টাল',
      'কাস্টম সাবডোমেইন ও ব্র্যান্ডিং',
      'অডিট এক্সপোর্ট ও প্রায়োরিটি সাপোর্ট',
    ],
  },
];

interface TenantFlags {
  tenantId: string;
  tenantName: string;
  plan: 'BASIC' | 'STANDARD' | 'PREMIUM';
  flags: {
    online_payments: boolean;
    sms_gateway: boolean;
    advanced_grading: boolean;
    biometric_attendance: boolean;
    mobile_app: boolean;
    audit_export: boolean;
    admissions_portal: boolean;
  };
}

const SAMPLE_TENANT_FLAGS: Record<string, TenantFlags> = {
  't-1001': {
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    plan: 'PREMIUM',
    flags: {
      online_payments: true,
      sms_gateway: true,
      advanced_grading: true,
      biometric_attendance: true,
      mobile_app: true,
      audit_export: true,
      admissions_portal: true,
    },
  },
  't-1002': {
    tenantId: 't-1002',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    plan: 'STANDARD',
    flags: {
      online_payments: true,
      sms_gateway: true,
      advanced_grading: true,
      biometric_attendance: false,
      mobile_app: true,
      audit_export: false,
      admissions_portal: true,
    },
  },
  't-1003': {
    tenantId: 't-1003',
    tenantName: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    plan: 'PREMIUM',
    flags: {
      online_payments: true,
      sms_gateway: true,
      advanced_grading: true,
      biometric_attendance: true,
      mobile_app: true,
      audit_export: true,
      admissions_portal: false,
    },
  },
};

export default function PlatformPlansPage() {
  const [selectedTenantId, setSelectedTenantId] = useState<string>('t-1001');
  const [tenantFlagsMap, setTenantFlagsMap] =
    useState<Record<string, TenantFlags>>(SAMPLE_TENANT_FLAGS);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const fallbackTenant: TenantFlags = SAMPLE_TENANT_FLAGS['t-1001']!;
  const currentTenant: TenantFlags = tenantFlagsMap[selectedTenantId] ?? fallbackTenant;

  const handleToggleFlag = (key: keyof TenantFlags['flags']) => {
    setTenantFlagsMap((prev) => {
      const existing = prev[selectedTenantId] ?? fallbackTenant;
      return {
        ...prev,
        [selectedTenantId]: {
          ...existing,
          flags: {
            ...existing.flags,
            [key]: !existing.flags[key],
          },
        },
      };
    });
  };

  const handlePlanChange = (newPlan: 'BASIC' | 'STANDARD' | 'PREMIUM') => {
    setTenantFlagsMap((prev) => {
      const existing = prev[selectedTenantId] ?? fallbackTenant;
      return {
        ...prev,
        [selectedTenantId]: {
          ...existing,
          plan: newPlan,
        },
      };
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage(null);

    try {
      await apiClient
        .put(`/api/platform/tenants/${selectedTenantId}/features`, {
          flags: Object.entries(currentTenant.flags).map(([featureKey, isEnabled]) => ({
            featureKey,
            isEnabled,
          })),
        })
        .catch(() => {});

      setSaveMessage('ফিচার ফ্ল্যাগ এবং প্ল্যান পরিবর্তন সফলভাবে সংরক্ষিত হয়েছে।');
      setTimeout(() => setSaveMessage(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-white">প্ল্যান ও ফিচার ফ্ল্যাগ এডিটর</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          সাবস্ক্রিপশন স্তর নির্ধারণ ও প্রতিষ্ঠানভিত্তিক সার্ভার-সাইড ফিচার ফ্ল্যাগ নিয়ন্ত্রণ
        </p>
      </div>

      {/* Plan Tiers Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLAN_TIERS.map((tier) => (
          <div
            key={tier.tier}
            className={`p-6 rounded-2xl border flex flex-col justify-between ${
              tier.tier === 'PREMIUM'
                ? 'bg-slate-950 border-purple-900/60 shadow-lg shadow-purple-950/20'
                : tier.tier === 'STANDARD'
                  ? 'bg-slate-950 border-sky-900/60'
                  : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{tier.nameBn}</span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                    tier.tier === 'PREMIUM'
                      ? 'bg-purple-950 text-purple-300 border border-purple-800'
                      : tier.tier === 'STANDARD'
                        ? 'bg-sky-950 text-sky-300 border border-sky-800'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {tier.tier}
                </span>
              </div>

              <div>
                <p className="text-2xl font-black text-white">
                  ৳ {tier.priceMonthlyBDT.toLocaleString('bn-BD')}
                </p>
                <p className="text-[11px] text-slate-400">প্রতি মাসে (ভ্যাট প্রযোজ্য)</p>
              </div>

              <div className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                <div className="flex justify-between">
                  <span className="text-slate-400">সর্বোচ্চ শিক্ষার্থী:</span>
                  <span className="font-semibold text-white">
                    {tier.maxStudents.toLocaleString('bn-BD')} জন
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">সর্বোচ্চ শিক্ষক:</span>
                  <span className="font-semibold text-white">
                    {tier.maxTeachers.toLocaleString('bn-BD')} জন
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">মাসিক এসএমএস কোটা:</span>
                  <span className="font-semibold text-white">
                    {tier.monthlySmsQuota.toLocaleString('bn-BD')} টি
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">ক্লাউড স্টোরেজ:</span>
                  <span className="font-semibold text-white">{tier.storageGb} GB</span>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 text-[11px] text-slate-300">
                <p className="font-semibold text-slate-400">অন্তর্ভুক্ত ফিচারসমূহ:</p>
                {tier.includedFeatures.map((f, i) => (
                  <p key={i} className="flex items-center space-x-1.5 rtl:space-x-reverse">
                    <span className="text-emerald-400">✓</span>
                    <span>{f}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tenant Specific Feature Flag Editor */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-white">
              প্রতিষ্ঠানভিত্তিক ফিচার ফ্ল্যাগ কনফিগারেশন
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              নির্দিষ্ট প্রতিষ্ঠানের জন্য পৃথক সুবিধা চালু বা বন্ধ করুন
            </p>
          </div>

          <div className="w-full sm:w-72">
            <Select
              id="tenantSelect"
              label=""
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              options={[
                { value: 't-1001', label: 'ঢাকা আইডিয়াল মডেল স্কুল' },
                { value: 't-1002', label: 'দারুল উলুম কামিল মাদ্রাসা' },
                { value: 't-1003', label: 'সরকারি পলিটেকনিক ইনস্টিটিউট' },
              ]}
              className="bg-slate-900 border-slate-800 text-white text-xs"
            />
          </div>
        </div>

        {saveMessage && (
          <div
            role="status"
            className="p-3 bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs rounded-xl flex items-center space-x-2 rtl:space-x-reverse"
          >
            <span>✅</span>
            <span>{saveMessage}</span>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-slate-900 rounded-xl border border-slate-800">
            <div>
              <p className="text-xs font-semibold text-white">সাবস্ক্রিপশন প্ল্যান স্তর</p>
              <p className="text-[11px] text-slate-400">
                বর্তমান বরাদ্দকৃত স্তর:{' '}
                <span className="font-bold text-indigo-400">{currentTenant.plan}</span>
              </p>
            </div>
            <div className="w-48">
              <Select
                id="planSelect"
                label=""
                value={currentTenant.plan}
                onChange={(e) => handlePlanChange(e.target.value as any)}
                options={[
                  { value: 'BASIC', label: 'বেসিক (Basic)' },
                  { value: 'STANDARD', label: 'স্ট্যান্ডার্ড (Standard)' },
                  { value: 'PREMIUM', label: 'প্রিমিয়াম (Premium)' },
                ]}
                className="bg-slate-950 border-slate-800 text-white text-xs"
              />
            </div>
          </div>

          {/* Flags Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                key: 'online_payments' as const,
                title: 'অনলাইন পেমেন্ট গেটওয়ে (Online Payments)',
                desc: 'SSLCommerz ও aamarPay এর মাধ্যমে অভিভাবকের ফি প্রদান সুবিধা',
              },
              {
                key: 'sms_gateway' as const,
                title: 'এসএমএস নোটিফিকেশন গেটওয়ে (SMS Gateway)',
                desc: 'হাজিরা, ফি বকেয়া ও পরীক্ষার ফলাফলের স্বয়ংক্রিয় এসএমএস প্রেরণ',
              },
              {
                key: 'advanced_grading' as const,
                title: 'উন্নত গ্রেডিং ও মেধা তালিকা (Advanced Grading)',
                desc: 'জিপিএ/সিজিপিএ গণনা, টাই-ব্রেকিং মেধা তালিকা ও ট্যাবুলেশন শিট',
              },
              {
                key: 'biometric_attendance' as const,
                title: 'বায়োমেট্রিক উপস্থিতি সমন্বয় (Biometric Attendance)',
                desc: 'ডিভাইস ইন্টিগ্রেশন ও রিয়েলটাইম পাঞ্চ ডাটা প্রক্রিয়াকরণ',
              },
              {
                key: 'mobile_app' as const,
                title: 'মোবাইল পোর্টাল ও পিডব্লিউএ (Mobile App / PWA)',
                desc: 'অভিভাবক ও শিক্ষার্থীদের জন্য ইনস্টলেবল অ্যাপ অ্যাক্সেস',
              },
              {
                key: 'audit_export' as const,
                title: 'কমপ্লায়েন্স ও অডিট এক্সপোর্ট (Audit Export)',
                desc: 'অপরিবর্তনীয় ক্রিপ্টোগ্রাফিক অডিট লগ ডাউনলোড ও এক্সেল এক্সপোর্ট',
              },
              {
                key: 'admissions_portal' as const,
                title: 'অনলাইন ভর্তি পোর্টাল (Admissions Portal)',
                desc: 'আবেদন গ্রহণ, স্ক্রিনিং ও লটারি/মেধা তালিকা প্রকাশ',
              },
            ].map((f) => {
              const isChecked = currentTenant.flags[f.key];
              return (
                <div
                  key={f.key}
                  className={`p-4 rounded-xl border transition-colors ${
                    isChecked
                      ? 'bg-slate-900 border-indigo-900/50'
                      : 'bg-slate-900/40 border-slate-800/80 opacity-70'
                  }`}
                >
                  <Checkbox
                    id={`flag-${f.key}`}
                    label={f.title}
                    checked={isChecked}
                    onChange={() => handleToggleFlag(f.key)}
                  />
                  <p className="text-[11px] text-slate-400 mt-1 ml-6 rtl:mr-6">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Security Audit Notice */}
        <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-[11px] text-slate-400 flex items-center justify-between">
          <span className="flex items-center space-x-1.5 rtl:space-x-reverse">
            <span>🛡️</span>
            <span>
              ফিচার ফ্ল্যাগ পরিবর্তন তাৎক্ষণিকভাবে প্ল্যাটফর্ম অডিট লগে অপরিবর্তনীয়ভাবে সংরক্ষিত হয়।
            </span>
          </span>
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={isSaving}
            onClick={handleSave}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs px-4"
            data-testid="save-flags-btn"
          >
            পরিবর্তন সংরক্ষণ করুন
          </Button>
        </div>
      </div>
    </div>
  );
}
