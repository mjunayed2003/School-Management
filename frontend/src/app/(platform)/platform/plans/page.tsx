'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { apiClient } from '@/lib/api-client';

export interface PlanVersionRow {
  id: string;
  planId?: string | undefined;
  planCode: string;
  nameBn: string;
  versionNumber: number;
  effectiveFrom: string;
  perStudentMonthlyPoisha: number;
  minMonthlyFeePoisha: number;
  annualDiscountPercent: number;
  setupFeePoisha: number;
  trialDays: number;
  isCurrent: boolean;
  grandfatheredTenantsCount: number;
  includedModules: string[];
}

const AVAILABLE_MODULES = [
  { id: 'attendance', label: 'স্মার্ট ও বায়োমেট্রিক হাজিরা' },
  { id: 'fee_management', label: 'অনলাইন ফি আদায় ও গেটওয়ে' },
  { id: 'grading', label: 'ফলাফল ও স্বয়ংক্রিয় গ্রেডিং' },
  { id: 'sms_push', label: 'এসএমএস ও নোটিফিকেশন ইঞ্জিন' },
  { id: 'madrasa_arabic', label: 'মাদ্রাসা আরবি হরফ ও হিজরি ক্যালেন্ডার' },
  { id: 'polytechnic_semesters', label: 'পলিটেকনিক সেমিস্টার ও ল্যাব' },
  { id: 'canteen_rfid', label: 'ক্যান্টিন ও ক্যাফেটেরিয়া আরএফআইডি' },
  { id: 'library', label: 'ডিজিটাল লাইব্রেরি ও বুক ট্র্যাকিং' },
  { id: 'custom_domain', label: 'কাস্টম ডোমেইন ব্র্যান্ডিং' },
  { id: 'api_access', label: 'ডেডিকেটেড ওয়েবহুক ও এপিআই' },
];

export default function PlatformPlansPage() {
  const [plans, setPlans] = useState<PlanVersionRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPlanCode, setSelectedPlanCode] = useState<'BASIC' | 'STANDARD' | 'PREMIUM'>(
    'STANDARD',
  );
  const [activeTab, setActiveTab] = useState<'editor' | 'history'>('editor');
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  // Load live plans & immutable versions from backend
  useEffect(() => {
    let isMounted = true;
    async function loadPlans() {
      setIsLoading(true);
      try {
        const res = await apiClient.get<
          Array<{
            id: string;
            tier: string;
            name: string;
            nameBn?: string;
            versions?: Array<{
              id: string;
              version: number;
              effectiveFrom: string;
              effectiveTo?: string | null;
              perStudentMonthlyPoisha: number;
              minimumMonthlyFeePoisha: number;
              annualDiscountBasisPoints?: number;
              oneTimeSetupFeePoisha?: number;
              trialPeriodDays?: number;
              includedModules?: unknown;
            }>;
          }>
        >('/api/v1/platform/subscriptions/plans', { skipAuthRefresh: true });

        if (isMounted && Array.isArray(res)) {
          const rows: PlanVersionRow[] = [];
          for (const plan of res) {
            const versions = plan.versions ?? [];
            versions.forEach((v, idx) => {
              const mods = Array.isArray(v.includedModules) ? (v.includedModules as string[]) : [];
              rows.push({
                id: v.id,
                planId: plan.id,
                planCode: plan.tier,
                nameBn: plan.nameBn || plan.name,
                versionNumber: v.version,
                effectiveFrom: v.effectiveFrom,
                perStudentMonthlyPoisha: v.perStudentMonthlyPoisha,
                minMonthlyFeePoisha: v.minimumMonthlyFeePoisha,
                annualDiscountPercent: Math.round((v.annualDiscountBasisPoints ?? 0) / 100),
                setupFeePoisha: v.oneTimeSetupFeePoisha ?? 0,
                trialDays: v.trialPeriodDays ?? 14,
                isCurrent: idx === 0 && !v.effectiveTo,
                grandfatheredTenantsCount: 0,
                includedModules: mods,
              });
            });
          }
          setPlans(rows);
        }
      } catch {
        if (isMounted) setPlans([]);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    void loadPlans();
    return () => {
      isMounted = false;
    };
  }, []);

  // New Version Modal State
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [newEffectiveDate, setNewEffectiveDate] = useState('');
  const [newPerStudentBDT, setNewPerStudentBDT] = useState('35');
  const [newMinFeeBDT, setNewMinFeeBDT] = useState('7000');
  const [newDiscountPct, setNewDiscountPct] = useState('15');
  const [newSetupFeeBDT, setNewSetupFeeBDT] = useState('10000');
  const [newTrialDays, setNewTrialDays] = useState('14');
  const [selectedModules, setSelectedModules] = useState<string[]>([]);

  const currentPlanVersion = useMemo<PlanVersionRow | undefined>(() => {
    return (
      plans.find((p) => p.planCode === selectedPlanCode && p.isCurrent) ||
      plans.filter((p) => p.planCode === selectedPlanCode).slice(-1)[0]
    );
  }, [plans, selectedPlanCode]);

  const planHistory = useMemo(() => {
    return plans
      .filter((p) => p.planCode === selectedPlanCode)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }, [plans, selectedPlanCode]);

  const handleOpenNewVersionModal = () => {
    if (!currentPlanVersion) return;
    setNewEffectiveDate(new Date().toISOString().split('T')[0] || '');
    setNewPerStudentBDT((currentPlanVersion.perStudentMonthlyPoisha / 100).toFixed(0));
    setNewMinFeeBDT((currentPlanVersion.minMonthlyFeePoisha / 100).toFixed(0));
    setNewDiscountPct(String(currentPlanVersion.annualDiscountPercent));
    setNewSetupFeeBDT((currentPlanVersion.setupFeePoisha / 100).toFixed(0));
    setNewTrialDays(String(currentPlanVersion.trialDays));
    setSelectedModules([...currentPlanVersion.includedModules]);
    setIsVersionModalOpen(true);
  };

  const handleCreateNewVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPlanVersion) return;

    const perStudentMonthlyPoisha = Math.round(parseFloat(newPerStudentBDT) * 100);
    const minimumMonthlyFeePoisha = Math.round(parseFloat(newMinFeeBDT) * 100);
    const annualDiscountPercent = parseInt(newDiscountPct, 10);
    const oneTimeSetupFeePoisha = Math.round(parseFloat(newSetupFeeBDT) * 100);
    const trialPeriodDays = parseInt(newTrialDays, 10);
    const effectiveFromIso = new Date(newEffectiveDate).toISOString();

    let createdId: string | undefined;
    let createdVersionNum: number | undefined;

    if (currentPlanVersion.planId) {
      try {
        const created = await apiClient.post<{ id?: string; version?: number }>(
          '/api/v1/platform/subscriptions/plan-versions',
          {
            planId: currentPlanVersion.planId,
            perStudentMonthlyPoisha,
            minimumMonthlyFeePoisha,
            annualDiscountBasisPoints: annualDiscountPercent * 100,
            oneTimeSetupFeePoisha,
            trialPeriodDays,
            includedModules: selectedModules,
            effectiveFrom: effectiveFromIso,
          },
        );
        createdId = created?.id;
        createdVersionNum = created?.version;
      } catch (err: unknown) {
        setNotificationMsg(
          (err as { userMessage?: string })?.userMessage ||
            'নতুন প্ল্যান ভার্সন সংরক্ষণ করতে ব্যর্থ হয়েছে।',
        );
        return;
      }
    }

    const nextVerNumber =
      createdVersionNum ??
      Math.max(
        ...plans.filter((p) => p.planCode === selectedPlanCode).map((p) => p.versionNumber),
        0,
      ) + 1;

    // 1. Mark existing current version as legacy
    const updatedPlans = plans.map((p) => {
      if (p.planCode === selectedPlanCode && p.isCurrent) {
        return {
          ...p,
          isCurrent: false,
        };
      }
      return p;
    });

    // 2. Add brand new immutable version
    const newVersion: PlanVersionRow = {
      id: createdId || `pv-${selectedPlanCode.toLowerCase()}-${nextVerNumber}`,
      planId: currentPlanVersion.planId,
      planCode: selectedPlanCode,
      nameBn: currentPlanVersion.nameBn,
      versionNumber: nextVerNumber,
      effectiveFrom: effectiveFromIso,
      perStudentMonthlyPoisha,
      minMonthlyFeePoisha: minimumMonthlyFeePoisha,
      annualDiscountPercent,
      setupFeePoisha: oneTimeSetupFeePoisha,
      trialDays: trialPeriodDays,
      isCurrent: true,
      grandfatheredTenantsCount: 0,
      includedModules: selectedModules,
    };

    setPlans([...updatedPlans, newVersion]);
    setIsVersionModalOpen(false);
    setNotificationMsg(
      `${currentPlanVersion.nameBn} এর জন্য নতুন ভার্সন v${nextVerNumber} সফলভাবে সক্রিয় করা হয়েছে। পুরনো গ্রাহকগণ তাদের বর্তমান ভার্সনেই গ্র্যান্ডফাদার থাকবেন।`,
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
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>⚙️</span>
            <span>PRICING &amp; FEATURE FLAGS</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            প্ল্যান ও ভার্সন এডিটর
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            ইমিউটেবল ভার্সনিং, কার্যকর তারিখ, শিক্ষার্থী-প্রতি চার্জ ও গ্র্যান্ডফাদার পলিসি ব্যবস্থাপনা
          </p>
        </div>
        <div className="flex items-center space-x-2.5 rtl:space-x-reverse">
          <button
            type="button"
            onClick={handleOpenNewVersionModal}
            className="px-4 py-2.5 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs sm:text-sm border border-[#f3ce8e] shadow-xs transition-colors"
          >
            + নতুন ভার্সন যোগ করুন
          </button>
        </div>
      </div>

      {notificationMsg && (
        <div
          data-testid="plan-version-alert"
          className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between"
        >
          <span>{notificationMsg}</span>
          <button
            type="button"
            onClick={() => setNotificationMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Plan Tier Selector */}
      <div className="flex border-b border-slate-200/80 space-x-2 rtl:space-x-reverse">
        {(['BASIC', 'STANDARD', 'PREMIUM'] as const).map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setSelectedPlanCode(tier)}
            className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all ${
              selectedPlanCode === tier
                ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 hover:bg-amber-50/40'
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
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`px-4 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === 'editor'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            বর্তমান অ্যাক্টিভ ভার্সন
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ভার্সন হিস্ট্রি ({planHistory.length})
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          {currentPlanVersion ? (
            <>
              <span className="font-bold text-slate-900">বর্তমান ভার্সন:</span> v
              {currentPlanVersion.versionNumber} (কার্যকর:{' '}
              {new Date(currentPlanVersion.effectiveFrom).toLocaleDateString('bn-BD')})
            </>
          ) : (
            <span>{isLoading ? 'লোড হচ্ছে...' : 'কোনো ভার্সন পাওয়া যায়নি'}</span>
          )}
        </div>
      </div>

      {activeTab === 'editor' && !currentPlanVersion && (
        <div className="p-10 bg-white rounded-3xl border border-slate-200/80 text-center text-xs text-slate-500">
          {isLoading
            ? 'প্ল্যানের তথ্য লোড হচ্ছে...'
            : 'এই প্ল্যানের কোনো অ্যাক্টিভ ভার্সন ডাটাবেসে পাওয়া যায়নি।'}
        </div>
      )}

      {activeTab === 'editor' && currentPlanVersion && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Pricing Rules */}
          <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center justify-between">
              <span>মূল্য নির্ধারণ ও ফি নীতি</span>
              <span className="text-[10px] bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded border border-amber-200/70">
                ইমিউটেবল v{currentPlanVersion.versionNumber}
              </span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">প্রতি শিক্ষার্থী মাসিক ফি:</span>
                <span className="font-mono text-slate-900 font-bold">
                  ৳ {(currentPlanVersion.perStudentMonthlyPoisha / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">সর্বনিম্ন মাসিক ফি:</span>
                <span className="font-mono text-slate-900 font-bold">
                  ৳ {(currentPlanVersion.minMonthlyFeePoisha / 100).toLocaleString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">বার্ষিক পেমেন্টে ছাড়:</span>
                <span className="font-mono text-emerald-700 font-bold">
                  {currentPlanVersion.annualDiscountPercent}%
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">এককালীন সেটআপ ফি:</span>
                <span className="font-mono text-slate-900 font-bold">
                  ৳ {(currentPlanVersion.setupFeePoisha / 100).toLocaleString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 font-medium">ফ্রি ট্রায়াল মেয়াদ:</span>
                <span className="font-mono text-slate-900 font-bold">
                  {currentPlanVersion.trialDays} দিন
                </span>
              </div>
            </div>
            <div className="pt-2">
              <p className="text-[11px] text-slate-600 leading-relaxed bg-[#fcfaf6] p-3.5 rounded-xl border border-amber-100">
                💡 <span className="font-bold text-slate-800">গ্র্যান্ডফাদার পলিসি:</span> পূর্ববর্তী
                ভার্সনে নিবন্ধিত গ্রাহকদের জন্য কোনো মূল্য পরিবর্তন ঘটবে না। মূল্য সংশোধন করতে নতুন ভার্সন
                প্রকাশ করুন।
              </p>
            </div>
          </div>

          {/* Card 2: Included Modules / Feature Flags */}
          <div className="lg:col-span-2 p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center justify-between">
              <span>প্ল্যানে অন্তর্ভুক্ত মডিউল ও ফিচারসমূহ</span>
              <span className="text-xs text-slate-500 font-medium">
                মোট {currentPlanVersion.includedModules.length}টি ফিচার সক্রিয়
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AVAILABLE_MODULES.map((mod) => {
                const isIncluded = currentPlanVersion.includedModules.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                      isIncluded
                        ? 'bg-amber-50/40 border-amber-200 text-slate-900 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                    }`}
                  >
                    <span>{mod.label}</span>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                        isIncluded
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500'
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
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h3 className="text-sm font-extrabold text-slate-900">
              {currentPlanVersion?.nameBn || selectedPlanCode} - সম্পূর্ণ ভার্সন ইতিহাস
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#fcfaf6] border-b border-slate-200/80 text-slate-700 uppercase text-[11px] font-bold">
                <tr>
                  <th className="px-5 py-3.5">ভার্সন</th>
                  <th className="px-5 py-3.5">কার্যকর তারিখ</th>
                  <th className="px-5 py-3.5">প্রতি শিক্ষার্থী ফি</th>
                  <th className="px-5 py-3.5">সর্বনিম্ন ফি</th>
                  <th className="px-5 py-3.5">ছাড়</th>
                  <th className="px-5 py-3.5">সেটআপ ফি</th>
                  <th className="px-5 py-3.5">গ্র্যান্ডফাদার প্রতিষ্ঠান</th>
                  <th className="px-5 py-3.5">স্থিতি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {planHistory.map((pv) => (
                  <tr key={pv.id} className="hover:bg-amber-50/30 transition-colors">
                    <td className="px-5 py-4 font-bold text-slate-900">v{pv.versionNumber}</td>
                    <td className="px-5 py-4 font-mono text-slate-600">
                      {new Date(pv.effectiveFrom).toLocaleDateString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="px-5 py-4 font-mono font-bold text-slate-900">
                      ৳ {(pv.perStudentMonthlyPoisha / 100).toFixed(2)}
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-900">
                      ৳ {(pv.minMonthlyFeePoisha / 100).toLocaleString('bn-BD')}
                    </td>
                    <td className="px-5 py-4 text-emerald-700 font-bold">
                      {pv.annualDiscountPercent}%
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-900">
                      ৳ {(pv.setupFeePoisha / 100).toLocaleString('bn-BD')}
                    </td>
                    <td className="px-5 py-4 font-bold text-amber-900">
                      {pv.grandfatheredTenantsCount} টি
                    </td>
                    <td className="px-5 py-4">
                      {pv.isCurrent ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          বর্তমান অ্যাক্টিভ
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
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
        title={`${currentPlanVersion?.nameBn || selectedPlanCode} - নতুন ভার্সন প্রকাশ`}
        size="lg"
      >
        <form onSubmit={handleCreateNewVersion} className="space-y-4 text-xs">
          <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
            ⚠️ <span className="font-bold">সতর্কতা:</span> প্ল্যান ভার্সন প্রকাশ করার পর এটি অপরিবর্তনীয়
            (Immutable) থাকবে। পূর্বতন গ্রাহকগণ স্বয়ংক্রিয়ভাবে তাদের বর্তমান ভার্সনেই অব্যাহত থাকবেন।
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-700 mb-1 font-bold">
                কার্যকর তারিখ (Effective Date)
              </label>
              <Input
                type="date"
                value={newEffectiveDate}
                onChange={(e) => setNewEffectiveDate(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1 font-bold">প্রতি শিক্ষার্থী ফি (BDT)</label>
              <Input
                type="number"
                step="0.5"
                value={newPerStudentBDT}
                onChange={(e) => setNewPerStudentBDT(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1 font-bold">সর্বনিম্ন মাসিক ফি (BDT)</label>
              <Input
                type="number"
                value={newMinFeeBDT}
                onChange={(e) => setNewMinFeeBDT(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1 font-bold">বার্ষিক পেমেন্টে ছাড় (%)</label>
              <Input
                type="number"
                value={newDiscountPct}
                onChange={(e) => setNewDiscountPct(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1 font-bold">এককালীন সেটআপ ফি (BDT)</label>
              <Input
                type="number"
                value={newSetupFeeBDT}
                onChange={(e) => setNewSetupFeeBDT(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1 font-bold">ফ্রি ট্রায়াল মেয়াদ (দিন)</label>
              <Input
                type="number"
                value={newTrialDays}
                onChange={(e) => setNewTrialDays(e.target.value)}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 mb-2 font-bold">
              অন্তর্ভুক্ত মডিউলসমূহ নির্বাচন করুন
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-3 bg-slate-50 rounded-2xl border border-slate-200">
              {AVAILABLE_MODULES.map((mod) => (
                <label
                  key={mod.id}
                  className="flex items-center space-x-2 text-slate-700 hover:text-slate-900 cursor-pointer py-1"
                >
                  <input
                    type="checkbox"
                    checked={selectedModules.includes(mod.id)}
                    onChange={() => toggleModule(mod.id)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                  />
                  <span className="text-xs font-medium">{mod.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsVersionModalOpen(false)}
              className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50 text-xs"
            >
              বাতিল
            </Button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs border border-[#f3ce8e] shadow-xs"
            >
              নতুন ভার্সন প্রকাশ করুন
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
