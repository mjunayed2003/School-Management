'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Modal } from '@/components/ui/modal';

export interface PlanVersion {
  id: string;
  versionNumber: number;
  planCode: 'BASIC' | 'STANDARD' | 'PREMIUM';
  nameBn: string;
  effectiveFrom: string;
  perStudentMonthlyPoisha: number;
  minMonthlyFeePoisha: number;
  annualDiscountPercent: number;
  setupFeePoisha: number;
  trialDays: number;
  includedModules: string[];
  isCurrent: boolean;
  grandfatheredTenantsCount: number;
}

const INITIAL_PLAN_VERSIONS: PlanVersion[] = [
  {
    id: 'pv-basic-v2',
    versionNumber: 2,
    planCode: 'BASIC',
    nameBn: 'বেসিক প্ল্যান',
    effectiveFrom: '2026-01-01T00:00:00Z',
    perStudentMonthlyPoisha: 1500, // 15.00 BDT
    minMonthlyFeePoisha: 300000, // 3,000.00 BDT
    annualDiscountPercent: 10,
    setupFeePoisha: 500000, // 5,000.00 BDT
    trialDays: 14,
    includedModules: ['students', 'attendance', 'reports', 'academics'],
    isCurrent: true,
    grandfatheredTenantsCount: 14,
  },
  {
    id: 'pv-basic-v1',
    versionNumber: 1,
    planCode: 'BASIC',
    nameBn: 'বেসিক প্ল্যান (লেগ্যাসি)',
    effectiveFrom: '2025-06-01T00:00:00Z',
    perStudentMonthlyPoisha: 1200,
    minMonthlyFeePoisha: 250000,
    annualDiscountPercent: 10,
    setupFeePoisha: 500000,
    trialDays: 14,
    includedModules: ['students', 'attendance', 'reports'],
    isCurrent: false,
    grandfatheredTenantsCount: 4,
  },
  {
    id: 'pv-standard-v2',
    versionNumber: 2,
    planCode: 'STANDARD',
    nameBn: 'স্ট্যান্ডার্ড প্ল্যান',
    effectiveFrom: '2026-01-01T00:00:00Z',
    perStudentMonthlyPoisha: 2500, // 25.00 BDT
    minMonthlyFeePoisha: 600000, // 6,000.00 BDT
    annualDiscountPercent: 15,
    setupFeePoisha: 1000000, // 10,000.00 BDT
    trialDays: 14,
    includedModules: [
      'students',
      'attendance',
      'reports',
      'academics',
      'finance',
      'sms',
      'exams',
      'branches',
    ],
    isCurrent: true,
    grandfatheredTenantsCount: 18,
  },
  {
    id: 'pv-premium-v1',
    versionNumber: 1,
    planCode: 'PREMIUM',
    nameBn: 'প্রিমিয়াম এন্টারপ্রাইজ',
    effectiveFrom: '2026-01-01T00:00:00Z',
    perStudentMonthlyPoisha: 4000, // 40.00 BDT
    minMonthlyFeePoisha: 1200000, // 12,000.00 BDT
    annualDiscountPercent: 20,
    setupFeePoisha: 2000000, // 20,000.00 BDT
    trialDays: 30,
    includedModules: [
      'students',
      'attendance',
      'reports',
      'academics',
      'finance',
      'sms',
      'exams',
      'branches',
      'lms',
      'online_exams',
      'ai',
      'insights',
      'api_keys',
      'webhooks',
    ],
    isCurrent: true,
    grandfatheredTenantsCount: 6,
  },
];

const AVAILABLE_MODULES = [
  { id: 'students', label: 'শিক্ষার্থী ডাটাবেজ (Students)' },
  { id: 'attendance', label: 'দৈনিক ও বায়োমেট্রিক হাজিরা (Attendance)' },
  { id: 'academics', label: 'সিলেবাস ও পাঠপরিকল্পনা (Academics)' },
  { id: 'finance', label: 'ফি কালেকশন ও অনলাইন পেমেন্ট (Finance)' },
  { id: 'exams', label: 'পরীক্ষা ও ফলাফল (Exams & Grading)' },
  { id: 'sms', label: 'এসএমএস গেটওয়ে ইন্টিগ্রেশন (SMS Gateway)' },
  { id: 'branches', label: 'মাল্টি-ক্যাম্পাস ও শাখা (Multi-Branch)' },
  { id: 'reports', label: 'অ্যাডভান্সড রিপোর্ট ও সরকারি ফরম (Reporting)' },
  { id: 'lms', label: 'এলএমএস ও ডিজিটাল কোর্স (LMS)' },
  { id: 'online_exams', label: 'অনলাইন পরীক্ষা ও প্রক্টরিং (Online Exams)' },
  { id: 'ai', label: 'এআই পাঠ ও প্রশ্ন সহকারী (AI)' },
  { id: 'insights', label: 'ঝুঁকি পূর্বাভাস ও অ্যানালিটিক্স (Insights)' },
  { id: 'api_keys', label: 'এক্সটার্নাল এপিআই এক্সেস (API Keys)' },
  { id: 'webhooks', label: 'রিয়েল-টাইম ওয়েবহুক (Webhooks)' },
];

export default function PlatformPlansPage() {
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>(INITIAL_PLAN_VERSIONS);
  const [selectedPlanCode, setSelectedPlanCode] = useState<'BASIC' | 'STANDARD' | 'PREMIUM'>('BASIC');
  const [activeTab, setActiveTab] = useState<'editor' | 'history'>('editor');

  // Create new version modal
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [newEffectiveDate, setNewEffectiveDate] = useState(
    new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
  );
  const [newPerStudentBDT, setNewPerStudentBDT] = useState('20.00');
  const [newMinFeeBDT, setNewMinFeeBDT] = useState('3500.00');
  const [newDiscountPct, setNewDiscountPct] = useState('15');
  const [newSetupFeeBDT, setNewSetupFeeBDT] = useState('5000.00');
  const [newTrialDays, setNewTrialDays] = useState('14');
  const [selectedModules, setSelectedModules] = useState<string[]>([
    'students',
    'attendance',
    'reports',
  ]);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  const currentPlanVersion =
    planVersions.find((pv) => pv.planCode === selectedPlanCode && pv.isCurrent) ||
    planVersions.find((pv) => pv.planCode === selectedPlanCode)!;

  const planHistory = planVersions.filter((pv) => pv.planCode === selectedPlanCode);

  const handleOpenNewVersionModal = () => {
    setNewPerStudentBDT((currentPlanVersion.perStudentMonthlyPoisha / 100).toFixed(2));
    setNewMinFeeBDT((currentPlanVersion.minMonthlyFeePoisha / 100).toFixed(2));
    setNewDiscountPct(String(currentPlanVersion.annualDiscountPercent));
    setNewSetupFeeBDT((currentPlanVersion.setupFeePoisha / 100).toFixed(2));
    setNewTrialDays(String(currentPlanVersion.trialDays));
    setSelectedModules([...currentPlanVersion.includedModules]);
    setIsVersionModalOpen(true);
  };

  const handleCreateNewVersion = (e: React.FormEvent) => {
    e.preventDefault();
    const nextVersionNum = Math.max(...planHistory.map((p) => p.versionNumber), 0) + 1;

    const newVersion: PlanVersion = {
      id: `pv-${selectedPlanCode.toLowerCase()}-v${nextVersionNum}`,
      versionNumber: nextVersionNum,
      planCode: selectedPlanCode,
      nameBn: currentPlanVersion.nameBn,
      effectiveFrom: new Date(newEffectiveDate).toISOString(),
      perStudentMonthlyPoisha: Math.round(parseFloat(newPerStudentBDT) * 100),
      minMonthlyFeePoisha: Math.round(parseFloat(newMinFeeBDT) * 100),
      annualDiscountPercent: parseInt(newDiscountPct, 10),
      setupFeePoisha: Math.round(parseFloat(newSetupFeeBDT) * 100),
      trialDays: parseInt(newTrialDays, 10),
      includedModules: selectedModules,
      isCurrent: true,
      grandfatheredTenantsCount: 0,
    };

    setPlanVersions((prev) => [
      newVersion,
      ...prev.map((pv) =>
        pv.planCode === selectedPlanCode ? { ...pv, isCurrent: false } : pv,
      ),
    ]);

    setIsVersionModalOpen(false);
    setNotificationMsg(
      `প্ল্যান ${currentPlanVersion.nameBn}-এর নতুন ভার্সন v${nextVersionNum} তৈরি হয়েছে। কার্যকর তারিখ: ${newEffectiveDate}। পূর্বতন গ্রাহকগণ গ্র্যান্ডফাদার পলিসিতে বহাল থাকবেন।`,
    );
  };

  const toggleModule = (modId: string) => {
    setSelectedModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId],
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">প্ল্যান ও ভার্সন এডিটর</h2>
          <p className="text-xs text-slate-400 mt-1">
            ইমিউটেবল ভার্সনিং, কার্যকর তারিখ, শিক্ষার্থী-প্রতি চার্জ ও গ্র্যান্ডফাদার পলিসি ব্যবস্থাপনা
          </p>
        </div>
        <div className="flex items-center space-x-2.5 rtl:space-x-reverse">
          <Button
            type="button"
            onClick={handleOpenNewVersionModal}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs"
          >
            + নতুন ভার্সন যোগ করুন
          </Button>
        </div>
      </div>

      {notificationMsg && (
        <div
          data-testid="plan-version-alert"
          className="p-4 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-200 text-xs flex items-center justify-between"
        >
          <span>{notificationMsg}</span>
          <button
            type="button"
            onClick={() => setNotificationMsg(null)}
            className="text-emerald-400 hover:text-white ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Plan Tier Selector */}
      <div className="flex border-b border-slate-800 space-x-2 rtl:space-x-reverse">
        {(['BASIC', 'STANDARD', 'PREMIUM'] as const).map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setSelectedPlanCode(tier)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors ${
              selectedPlanCode === tier
                ? 'bg-slate-800 text-white border-b-2 border-indigo-500'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tier === 'BASIC' && 'বেসিক (Basic)'}
            {tier === 'STANDARD' && 'স্ট্যান্ডার্ড (Standard)'}
            {tier === 'PREMIUM' && 'প্রিমিয়াম (Premium)'}
          </button>
        ))}
      </div>

      {/* Sub Tabs: Editor vs Version History */}
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'editor' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            বর্তমান অ্যাক্টিভ ভার্সন
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'history' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            ভার্সন হিস্ট্রি ({planHistory.length})
          </button>
        </div>

        <div className="text-xs text-slate-400">
          <span className="font-semibold text-white">বর্তমান ভার্সন:</span> v{currentPlanVersion.versionNumber} (কার্যকর:{' '}
          {new Date(currentPlanVersion.effectiveFrom).toLocaleDateString('bn-BD')})
        </div>
      </div>

      {activeTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Pricing Rules */}
          <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span>মূল্য নির্ধারণ ও ফি নীতি</span>
              <span className="text-[10px] bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded border border-indigo-800">
                ইমিউটেবল v{currentPlanVersion.versionNumber}
              </span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-900">
                <span className="text-slate-400">প্রতি শিক্ষার্থী মাসিক ফি:</span>
                <span className="font-mono text-white font-semibold">
                  ৳ {(currentPlanVersion.perStudentMonthlyPoisha / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-900">
                <span className="text-slate-400">সর্বনিম্ন মাসিক ফি:</span>
                <span className="font-mono text-white font-semibold">
                  ৳ {(currentPlanVersion.minMonthlyFeePoisha / 100).toLocaleString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-900">
                <span className="text-slate-400">বার্ষিক পেমেন্টে ছাড়:</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  {currentPlanVersion.annualDiscountPercent}%
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-900">
                <span className="text-slate-400">এককালীন সেটআপ ফি:</span>
                <span className="font-mono text-white font-semibold">
                  ৳ {(currentPlanVersion.setupFeePoisha / 100).toLocaleString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">ফ্রি ট্রায়াল মেয়াদ:</span>
                <span className="font-mono text-white font-semibold">
                  {currentPlanVersion.trialDays} দিন
                </span>
              </div>
            </div>
            <div className="pt-2">
              <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800">
                💡 <span className="font-semibold text-slate-300">গ্র্যান্ডফাদার পলিসি:</span> পূর্ববর্তী
                ভার্সনে নিবন্ধিত গ্রাহকদের জন্য কোনো মূল্য পরিবর্তন ঘটবে না। মূল্য সংশোধন করতে নতুন ভার্সন
                প্রকাশ করুন।
              </p>
            </div>
          </div>

          {/* Card 2: Included Modules / Feature Flags */}
          <div className="lg:col-span-2 p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span>প্ল্যানে অন্তর্ভুক্ত মডিউল ও ফিচারসমূহ</span>
              <span className="text-xs text-slate-400">
                মোট {currentPlanVersion.includedModules.length}টি ফিচার সক্রিয়
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AVAILABLE_MODULES.map((mod) => {
                const isIncluded = currentPlanVersion.includedModules.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                      isIncluded
                        ? 'bg-slate-900/90 border-indigo-900/50 text-white'
                        : 'bg-slate-950 border-slate-900 text-slate-400 opacity-60'
                    }`}
                  >
                    <span>{mod.label}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        isIncluded
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      {isIncluded ? 'অন্তর্ভুক্ত' : 'বাদ'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white">
              {currentPlanVersion.nameBn} - সম্পূর্ণ ভার্সন ইতিহাস
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">ভার্সন</th>
                  <th className="px-4 py-3">কার্যকর তারিখ</th>
                  <th className="px-4 py-3">প্রতি শিক্ষার্থী ফি</th>
                  <th className="px-4 py-3">সর্বনিম্ন ফি</th>
                  <th className="px-4 py-3">ছাড়</th>
                  <th className="px-4 py-3">সেটআপ ফি</th>
                  <th className="px-4 py-3">গ্র্যান্ডফাদার প্রতিষ্ঠান</th>
                  <th className="px-4 py-3">স্থিতি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {planHistory.map((pv) => (
                  <tr key={pv.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-bold text-white">v{pv.versionNumber}</td>
                    <td className="px-4 py-3 font-mono">
                      {new Date(pv.effectiveFrom).toLocaleDateString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      ৳ {(pv.perStudentMonthlyPoisha / 100).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      ৳ {(pv.minMonthlyFeePoisha / 100).toLocaleString('bn-BD')}
                    </td>
                    <td className="px-4 py-3 text-emerald-400">{pv.annualDiscountPercent}%</td>
                    <td className="px-4 py-3 font-mono">
                      ৳ {(pv.setupFeePoisha / 100).toLocaleString('bn-BD')}
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-400">
                      {pv.grandfatheredTenantsCount} টি
                    </td>
                    <td className="px-4 py-3">
                      {pv.isCurrent ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                          বর্তমান অ্যাক্টিভ
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-slate-400 border border-slate-800">
                          গ্র্যান্ডফাদার্ড (লেগ্যাসি)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create New Immutable Plan Version */}
      <Modal
        isOpen={isVersionModalOpen}
        onClose={() => setIsVersionModalOpen(false)}
        title={`${currentPlanVersion.nameBn} - নতুন ভার্সন প্রকাশ`}
        size="lg"
      >
        <form onSubmit={handleCreateNewVersion} className="space-y-4 text-xs">
          <div className="p-3 bg-amber-950/40 border border-amber-900/60 rounded-xl text-amber-200 text-[11px] leading-relaxed">
            ⚠️ <span className="font-bold">সতর্কতা:</span> প্ল্যান ভার্সন প্রকাশ করার পর এটি অপরিবর্তনীয়
            (Immutable) থাকবে। পূর্বতন গ্রাহকগণ স্বয়ংক্রিয়ভাবে তাদের বর্তমান ভার্সনেই অব্যাহত থাকবেন।
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 mb-1 font-medium">কার্যকর তারিখ (Effective Date)</label>
              <Input
                type="date"
                value={newEffectiveDate}
                onChange={(e) => setNewEffectiveDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">প্রতি শিক্ষার্থী ফি (BDT)</label>
              <Input
                type="number"
                step="0.5"
                value={newPerStudentBDT}
                onChange={(e) => setNewPerStudentBDT(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">সর্বনিম্ন মাসিক ফি (BDT)</label>
              <Input
                type="number"
                value={newMinFeeBDT}
                onChange={(e) => setNewMinFeeBDT(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">বার্ষিক পেমেন্টে ছাড় (%)</label>
              <Input
                type="number"
                value={newDiscountPct}
                onChange={(e) => setNewDiscountPct(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">এককালীন সেটআপ ফি (BDT)</label>
              <Input
                type="number"
                value={newSetupFeeBDT}
                onChange={(e) => setNewSetupFeeBDT(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">ফ্রি ট্রায়াল মেয়াদ (দিন)</label>
              <Input
                type="number"
                value={newTrialDays}
                onChange={(e) => setNewTrialDays(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-2 font-medium">অন্তর্ভুক্ত মডিউলসমূহ নির্বাচন করুন</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-900 rounded-lg border border-slate-800">
              {AVAILABLE_MODULES.map((mod) => (
                <label
                  key={mod.id}
                  className="flex items-center space-x-2 text-slate-300 hover:text-white cursor-pointer py-1"
                >
                  <input
                    type="checkbox"
                    checked={selectedModules.includes(mod.id)}
                    onChange={() => toggleModule(mod.id)}
                    className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-[11px]">{mod.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsVersionModalOpen(false)}
              className="text-slate-300 border-slate-700"
            >
              বাতিল
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold">
              নতুন ভার্সন প্রকাশ করুন
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
