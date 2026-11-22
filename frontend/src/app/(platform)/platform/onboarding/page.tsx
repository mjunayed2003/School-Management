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
    progressPercent: 50,
    currentStep: 'data_import',
    stepsCompleted: {
      branding: true,
      academicTemplate: true,
      gradingPolicy: true,
      feeStructure: true,
      dataImport: false,
      smsWallet: false,
      testNotification: false,
      goLiveReview: false,
    },
    goLiveRequested: false,
    goLiveApproved: false,
  },
  {
    tenantId: 't-1007',
    nameBn: 'মদিনাতুল উলুম ফাজিল মাদ্রাসা',
    subdomain: 'madinatul-uloom',
    institutionType: 'MADRASA',
    progressPercent: 25,
    currentStep: 'grading_policy',
    stepsCompleted: {
      branding: true,
      academicTemplate: true,
      gradingPolicy: false,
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
    tenantId: 't-demo-01',
    nameBn: 'স্মার্ট একাডেমি (বিক্রয় ডেমো স্যান্ডবক্স - স্কুল)',
    subdomain: 'demo-school',
    type: 'SCHOOL',
    lastResetAt: '2026-11-20T04:00:00Z',
    studentsCount: 350,
    isIsolatedSandbox: true,
  },
  {
    tenantId: 't-demo-02',
    nameBn: 'আল-হিকমাহ মডেল মাদ্রাসা (বিক্রয় ডেমো - মাদ্রাসা)',
    subdomain: 'demo-madrasa',
    type: 'MADRASA',
    lastResetAt: '2026-11-21T04:00:00Z',
    studentsCount: 220,
    isIsolatedSandbox: true,
  },
];

export default function PlatformOnboardingPage() {
  const [onboardingTenants, setOnboardingTenants] =
    useState<OnboardingTenantRow[]>(INITIAL_ONBOARDING_TENANTS);
  const [demoTenants, setDemoTenants] = useState<DemoTenantRow[]>(INITIAL_DEMO_TENANTS);
  const [activeTab, setActiveTab] = useState<'onboarding' | 'demo'>('onboarding');

  // Go-Live Approval Modal
  const [selectedTenant, setSelectedTenant] = useState<OnboardingTenantRow | null>(null);
  const [isGoLiveModalOpen, setIsGoLiveModalOpen] = useState(false);
  const [isDemoResetModalOpen, setIsDemoResetModalOpen] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<DemoTenantRow | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const handleApproveGoLive = () => {
    if (!selectedTenant) return;
    setOnboardingTenants((prev) =>
      prev.map((t) => {
        if (t.tenantId === selectedTenant.tenantId) {
          return {
            ...t,
            progressPercent: 100,
            goLiveApproved: true,
            stepsCompleted: { ...t.stepsCompleted, goLiveReview: true },
          };
        }
        return t;
      }),
    );
    setIsGoLiveModalOpen(false);
    setNotification(
      `${selectedTenant.nameBn} প্রতিষ্ঠানটির অনবোর্ডিং অনুমোদন সম্পন্ন হয়েছে। প্রতিষ্ঠানটি এখন লাইভ উৎপাদনে সক্রিয়।`,
    );
  };

  const handleResetDemoTenant = () => {
    if (!selectedDemo) return;
    setDemoTenants((prev) =>
      prev.map((d) => {
        if (d.tenantId === selectedDemo.tenantId) {
          return {
            ...d,
            lastResetAt: new Date().toISOString(),
          };
        }
        return d;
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
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার</h2>
          <p className="text-xs text-slate-400 mt-1">
            নতুন প্রতিষ্ঠানের ৮-ধাপ অনবোর্ডিং চেকলিস্ট নিরীক্ষা, গো-লাইভ অনুমোদন ও ডেমো স্যান্ডবক্স রিসেট
          </p>
        </div>
      </div>

      {notification && (
        <div className="p-4 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-200 text-xs flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-400 hover:text-white ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-800 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('onboarding')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors ${
            activeTab === 'onboarding'
              ? 'bg-slate-800 text-white border-b-2 border-indigo-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          অনবোর্ডিং অগ্রগতি চেকলিস্ট ({onboardingTenants.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('demo')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center space-x-1.5 ${
            activeTab === 'demo'
              ? 'bg-slate-800 text-white border-b-2 border-indigo-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>ডেমো ও স্যান্ডবক্স ম্যানেজার</span>
          <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] border border-amber-500/30">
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
                className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                      <span>{tenant.nameBn}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                        {tenant.institutionType}
                      </span>
                    </h4>
                    <p className="text-[11px] text-indigo-400 font-mono">
                      {tenant.subdomain}.smartcampus.gov.bd
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className="text-sm font-bold text-white font-mono">
                        {tenant.progressPercent}%
                      </span>
                      <span className="block text-[10px] text-slate-400">অনবোর্ডিং সম্পন্ন</span>
                    </div>

                    {tenant.goLiveRequested && !tenant.goLiveApproved && (
                      <Button
                        type="button"
                        onClick={() => {
                          setSelectedTenant(tenant);
                          setIsGoLiveModalOpen(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs h-8"
                      >
                        গো-লাইভ অনুমোদন করুন
                      </Button>
                    )}

                    {tenant.goLiveApproved && (
                      <span className="px-3 py-1 bg-emerald-950 text-emerald-300 border border-emerald-800 rounded-lg text-xs font-bold">
                        ✓ লাইভ সক্রিয়
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-500 h-full transition-all duration-500"
                    style={{ width: `${tenant.progressPercent}%` }}
                  />
                </div>

                {/* Steps Checklist Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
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
                        className={`p-2 rounded-lg border flex items-center justify-between ${
                          isDone
                            ? 'bg-slate-900 border-emerald-900/40 text-slate-200'
                            : 'bg-slate-950 border-slate-900 text-slate-400'
                        }`}
                      >
                        <span className="truncate">{step.label}</span>
                        <span
                          className={`text-xs ml-1 font-bold ${
                            isDone ? 'text-emerald-400' : 'text-slate-400'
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
          <div className="p-4 bg-amber-950/40 border border-amber-900/60 rounded-xl text-amber-200 text-xs leading-relaxed">
            🛡️ <span className="font-bold">স্যান্ডবক্স আইসোলেশন গ্যারান্টি:</span> ডেমো
            শিক্ষাপ্রতিষ্ঠানসমূহ সম্পূর্ণ আইসোলেটেড ডাটাবেজ রুটে চালিত হয়। ডেমো সিস্টেমে কখনোই কোনো
            প্রকৃত শিক্ষার্থী ডাটা বা লাইভ এসএমএস/পেমেন্ট গেটওয়ে সক্রিয় থাকে না।
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {demoTenants.map((demo) => (
              <div
                key={demo.tenantId}
                className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    ISOLATED DEMO
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {demo.subdomain}.smartcampus.gov.bd
                  </span>
                </div>

                <h4 className="text-sm font-bold text-white">{demo.nameBn}</h4>

                <div className="p-3 bg-slate-900 rounded-lg text-xs space-y-1.5 text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">প্রতিষ্ঠান ধরন:</span>
                    <span className="font-medium text-white">{demo.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">ডামি শিক্ষার্থী সংখ্যা:</span>
                    <span className="font-mono text-emerald-400 font-semibold">
                      {demo.studentsCount} জন
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">সর্বশেষ ডাটা রিসেট:</span>
                    <span className="font-mono text-slate-400">
                      {new Date(demo.lastResetAt).toLocaleString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => {
                      setSelectedDemo(demo);
                      setIsDemoResetModalOpen(true);
                    }}
                    className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs h-8"
                  >
                    🔄 ডেমো ডাটা রিসেট করুন
                  </Button>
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
            <p className="text-slate-300 leading-relaxed">
              আপনি কি নিশ্চিত যে <span className="text-white font-bold">{selectedTenant.nameBn}</span>-এর
              অনবোর্ডিং কনফিগারেশন, একাডেমিক কাঠামো এবং ডাটা নির্ভুলভাবে প্রস্তুত রয়েছে?
            </p>

            <div className="p-3 bg-slate-900 rounded-lg space-y-1 text-slate-400">
              <p>✓ মূল অধ্যক্ষ আমন্ত্রণ ও ২এফএ সক্রিয়করণ সম্পন্ন</p>
              <p>✓ একাডেমিক স্ট্রাকচার ও ফি হেড অনুমোদিত</p>
              <p>✓ পরীক্ষামূলক নোটিফিকেশন ডেলিভারি নিশ্চিত</p>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsGoLiveModalOpen(false)}
                className="text-slate-300 border-slate-700 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                onClick={handleApproveGoLive}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
              >
                অনুমোদন সম্পন্ন করুন
              </Button>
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
            <p className="text-slate-300 leading-relaxed">
              এই ডেমো প্রতিষ্ঠানের বিদ্যমান সমস্ত ডামি রেকর্ড মুছে ফেলা হবে এবং স্ট্যান্ডার্ড প্রাথমিক ডামি
              ডাটা পুনরায় লোড করা হবে। আপনি কি এগিয়ে যেতে চান?
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDemoResetModalOpen(false)}
                className="text-slate-300 border-slate-700 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                onClick={handleResetDemoTenant}
                className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs"
              >
                ডাটা রিসেট নিশ্চিত করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
