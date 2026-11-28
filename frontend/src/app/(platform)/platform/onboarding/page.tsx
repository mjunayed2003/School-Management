'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export interface OnboardingTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  institutionType: string;
  progressPercent: number;
  currentStep: string;
  stepsCompleted: {
    branding: boolean;
    academicTemplate: boolean;
    gradingPolicy: boolean;
    feeStructure: boolean;
    dataImport: boolean;
    smsWallet: boolean;
    testNotification: boolean;
    goLiveReview: boolean;
  };
  goLiveRequested: boolean;
  goLiveApproved: boolean;
}

export interface DemoTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  type: string;
  lastResetAt: string;
  studentsCount: number;
  isIsolatedSandbox: boolean;
}

const INITIAL_ONBOARDING_TENANTS: OnboardingTenantRow[] = [
  {
    tenantId: 't-1005',
    nameBn: 'নোভা ক্যাডেট একাডেমি',
    subdomain: 'nova-cadet',
    institutionType: 'SCHOOL',
    progressPercent: 88,
    currentStep: 'go_live_review',
    stepsCompleted: {
      branding: true,
      academicTemplate: true,
      gradingPolicy: true,
      feeStructure: true,
      dataImport: true,
      smsWallet: true,
      testNotification: true,
      goLiveReview: false,
    },
    goLiveRequested: true,
    goLiveApproved: false,
  },
  {
    tenantId: 't-1006',
    nameBn: 'গ্রিন ভ্যালি স্কুল অ্যান্ড কলেজ',
    subdomain: 'green-valley',
    institutionType: 'COLLEGE',
    progressPercent: 37,
    currentStep: 'fee_structure',
    stepsCompleted: {
      branding: true,
      academicTemplate: true,
      gradingPolicy: true,
      feeStructure: false,
      dataImport: false,
      smsWallet: false,
      testNotification: false,
      goLiveReview: false,
    },
    goLiveRequested: false,
    goLiveApproved: false,
  },
];

const INITIAL_DEMO_TENANTS: DemoTenantRow[] = [
  {
    tenantId: 'demo-school-01',
    nameBn: 'স্মার্ট একাডেমি (বিক্রয় ডেমো স্যান্ডবক্স - স্কুল)',
    subdomain: 'demo-school',
    type: 'SCHOOL',
    lastResetAt: '2026-11-15T04:00:00Z',
    studentsCount: 250,
    isIsolatedSandbox: true,
  },
  {
    tenantId: 'demo-madrasa-02',
    nameBn: 'আল-হিকমাহ মডেল মাদ্রাসা (বিক্রয় ডেমো - মাদ্রাসা)',
    subdomain: 'demo-madrasa',
    type: 'MADRASA',
    lastResetAt: '2026-11-15T04:00:00Z',
    studentsCount: 180,
    isIsolatedSandbox: true,
  },
  {
    tenantId: 'demo-poly-03',
    nameBn: 'ডেমো পলিটেকনিক ইনস্টিটিউট (স্যান্ডবক্স)',
    subdomain: 'demo-poly',
    type: 'POLYTECHNIC',
    lastResetAt: '2026-11-15T04:00:00Z',
    studentsCount: 320,
    isIsolatedSandbox: true,
  },
];

export default function PlatformOnboardingPage() {
  const [onboardingTenants, setOnboardingTenants] = useState<OnboardingTenantRow[]>(
    INITIAL_ONBOARDING_TENANTS,
  );
  const [demoTenants, setDemoTenants] = useState<DemoTenantRow[]>(INITIAL_DEMO_TENANTS);
  const [activeTab, setActiveTab] = useState<'onboarding' | 'demo'>('onboarding');

  // Go-Live Approval Modal
  const [selectedTenant, setSelectedTenant] = useState<OnboardingTenantRow | null>(null);
  const [isGoLiveModalOpen, setIsGoLiveModalOpen] = useState(false);

  // Demo Reset Modal
  const [selectedDemo, setSelectedDemo] = useState<DemoTenantRow | null>(null);
  const [isDemoResetModalOpen, setIsDemoResetModalOpen] = useState(false);

  const [notification, setNotification] = useState<string | null>(null);

  const handleApproveGoLive = () => {
    if (!selectedTenant) return;

    setOnboardingTenants((prev) =>
      prev.map((t) => {
        if (t.tenantId !== selectedTenant.tenantId) return t;
        return {
          ...t,
          progressPercent: 100,
          goLiveApproved: true,
          stepsCompleted: { ...t.stepsCompleted, goLiveReview: true },
        };
      }),
    );

    setIsGoLiveModalOpen(false);
    setNotification(
      `${selectedTenant.nameBn} এর গো-লাইভ অনুমোদন সম্পন্ন হয়েছে। প্রতিষ্ঠানটি এখন সম্পূর্ণ সক্রিয়।`,
    );
  };

  const handleResetDemoTenant = () => {
    if (!selectedDemo) return;

    setDemoTenants((prev) =>
      prev.map((d) => {
        if (d.tenantId !== selectedDemo.tenantId) return d;
        return {
          ...d,
          lastResetAt: new Date().toISOString(),
        };
      }),
    );

    setIsDemoResetModalOpen(false);
    setNotification(
      `${selectedDemo.nameBn} ডেমো প্রতিষ্ঠানের সমস্ত ডাটা রিসেট করা হয়েছে। ফ্রেশ ডামি ডাটা রিলোড সম্পন্ন।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>🚀</span>
            <span>ONBOARDING &amp; SANDBOX</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            নতুন প্রতিষ্ঠানের ৮-ধাপ অনবোর্ডিং চেকলিস্ট নিরীক্ষা, গো-লাইভ অনুমোদন ও ডেমো স্যান্ডবক্স রিসেট
          </p>
        </div>
      </div>

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200/80 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('onboarding')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all ${
            activeTab === 'onboarding'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-amber-50/40'
          }`}
        >
          অনবোর্ডিং অগ্রগতি চেকলিস্ট ({onboardingTenants.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('demo')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all flex items-center space-x-2 ${
            activeTab === 'demo'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-amber-50/40'
          }`}
        >
          <span>ডেমো ও স্যান্ডবক্স ম্যানেজার</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 font-mono text-[10px] font-bold border border-amber-300">
            SANDBOX
          </span>
        </button>
      </div>

      {activeTab === 'onboarding' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {onboardingTenants.map((tenant) => (
              <div
                key={tenant.tenantId}
                className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                      <span>{tenant.nameBn}</span>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                        {tenant.institutionType}
                      </span>
                    </h4>
                    <p className="text-[11px] text-amber-900 font-bold font-mono">
                      {tenant.subdomain}.smartcampus.gov.bd
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className="text-base font-black text-slate-900 font-mono">
                        {tenant.progressPercent}%
                      </span>
                      <span className="block text-[10px] text-slate-500 font-medium">
                        অনবোর্ডিং সম্পন্ন
                      </span>
                    </div>

                    {tenant.goLiveRequested && !tenant.goLiveApproved && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenant(tenant);
                          setIsGoLiveModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs border border-[#f3ce8e] shadow-xs"
                      >
                        গো-লাইভ অনুমোদন করুন
                      </button>
                    )}

                    {tenant.goLiveApproved && (
                      <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold">
                        ✓ লাইভ সক্রিয়
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${tenant.progressPercent}%` }}
                  />
                </div>

                {/* Steps Checklist Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { key: 'branding', label: '১. ব্র্যান্ডিং ও লোগো' },
                    { key: 'academicTemplate', label: '২. একাডেমিক টেমপ্লেট' },
                    { key: 'gradingPolicy', label: '৩. গ্রেডিং পলিসি' },
                    { key: 'feeStructure', label: '৪. ফি স্ট্রাকচার' },
                    { key: 'dataImport', label: '৫. লেগ্যাসি ডাটা ইমপোর্ট' },
                    { key: 'smsWallet', label: '৬. এসএমএস ওয়ালেট রিচার্জ' },
                    { key: 'testNotification', label: '৭. টেস্ট নোটিফিকেশন' },
                    { key: 'goLiveReview', label: '৮. গো-লাইভ রিভিউ' },
                  ].map((step) => {
                    const isDone =
                      tenant.stepsCompleted[step.key as keyof typeof tenant.stepsCompleted];
                    return (
                      <div
                        key={step.key}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                          isDone
                            ? 'bg-emerald-50/60 border-emerald-200 text-slate-900 font-medium'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <span className="truncate">{step.label}</span>
                        <span
                          className={`text-xs ml-1 font-black ${
                            isDone ? 'text-emerald-700' : 'text-slate-300'
                          }`}
                        >
                          {isDone ? '✓' : '○'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'demo' && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
            🛡️ <span className="font-bold">স্যান্ডবক্স আইসোলেশন গ্যারান্টি:</span> ডেমো শিক্ষাপ্রতিষ্ঠানসমূহ
            সম্পূর্ণ আইসোলেটেড ডাটাবেজ রুটে চালিত হয়। ডেমো সিস্টেমে কখনোই কোনো প্রকৃত শিক্ষার্থী ডাটা বা লাইভ
            এসএমএস/পেমেন্ট গেটওয়ে সক্রিয় থাকে না।
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {demoTenants.map((demo) => (
              <div
                key={demo.tenantId}
                className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-900 border border-amber-200">
                    ISOLATED DEMO
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    {demo.subdomain}.smartcampus.gov.bd
                  </span>
                </div>

                <h4 className="text-base font-bold text-slate-900">{demo.nameBn}</h4>

                <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 text-xs space-y-2 text-slate-700">
                  <div className="flex justify-between">
                    <span className="text-slate-500">প্রতিষ্ঠান ধরন:</span>
                    <span className="font-bold text-slate-900">{demo.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ডামি শিক্ষার্থী সংখ্যা:</span>
                    <span className="font-mono text-emerald-700 font-bold">
                      {demo.studentsCount} জন
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">সর্বশেষ ডাটা রিসেট:</span>
                    <span className="font-mono text-slate-600">
                      {new Date(demo.lastResetAt).toLocaleString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDemo(demo);
                      setIsDemoResetModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs border border-amber-200 shadow-xs transition-colors"
                  >
                    🔄 ডেমো ডাটা রিসেট করুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Go-Live Approval */}
      {selectedTenant && (
        <Modal
          isOpen={isGoLiveModalOpen}
          onClose={() => setIsGoLiveModalOpen(false)}
          title={`গো-লাইভ অনুমোদন - ${selectedTenant.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              আপনি কি নিশ্চিত যে{' '}
              <span className="text-slate-900 font-bold">{selectedTenant.nameBn}</span>-এর অনবোর্ডিং
              কনফিগারেশন, একাডেমিক কাঠামো এবং ডাটা নির্ভুলভাবে প্রস্তুত রয়েছে?
            </p>

            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 space-y-1.5 text-slate-700 font-medium">
              <p className="text-emerald-700 font-bold">✓ মূল অধ্যক্ষ আমন্ত্রণ ও ২এফএ সক্রিয়করণ সম্পন্ন</p>
              <p className="text-emerald-700 font-bold">✓ একাডেমিক স্ট্রাকচার ও ফি হেড অনুমোদিত</p>
              <p className="text-emerald-700 font-bold">✓ পরীক্ষামূলক নোটিফিকেশন ডেলিভারি নিশ্চিত</p>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsGoLiveModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="button"
                onClick={handleApproveGoLive}
                className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs border border-[#f3ce8e] shadow-xs"
              >
                অনুমোদন সম্পন্ন করুন
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Demo Reset Confirmation */}
      {selectedDemo && (
        <Modal
          isOpen={isDemoResetModalOpen}
          onClose={() => setIsDemoResetModalOpen(false)}
          title={`ডেমো ডাটা রিসেট - ${selectedDemo.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              এই ডেমো প্রতিষ্ঠানের বিদ্যমান সমস্ত ডামি রেকর্ড মুছে ফেলা হবে এবং স্ট্যান্ডার্ড প্রাথমিক ডামি
              ডাটা পুনরায় লোড করা হবে। আপনি কি এগিয়ে যেতে চান?
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDemoResetModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="button"
                onClick={handleResetDemoTenant}
                className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs border border-[#f3ce8e] shadow-xs"
              >
                ডাটা রিসেট নিশ্চিত করুন
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
