'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';

export interface SubscriptionRow {
  id: string;
  tenantId: string;
  tenantName: string;
  subdomain: string;
  planName: string;
  planVersion: number;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED';
  activeStudents: number;
  monthlyAmountPoisha: number;
  startDate: string;
  renewalDate: string;
  dunningAttempts: number;
  scheduledChange?: {
    targetPlan: string;
    effectiveDate: string;
    type: 'UPGRADE' | 'DOWNGRADE';
  };
}

const INITIAL_SUBSCRIPTIONS: SubscriptionRow[] = [
  {
    id: 'sub-1001',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    subdomain: 'dhaka-ideal',
    planName: 'প্রিমিয়াম এন্টারপ্রাইজ',
    planVersion: 1,
    billingCycle: 'ANNUAL',
    status: 'ACTIVE',
    activeStudents: 1250,
    monthlyAmountPoisha: 5000000, // 50,000.00 BDT
    startDate: '2026-01-01T00:00:00Z',
    renewalDate: '2027-01-01T00:00:00Z',
    dunningAttempts: 0,
  },
  {
    id: 'sub-1002',
    tenantId: 't-1002',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    subdomain: 'darul-uloom',
    planName: 'স্ট্যান্ডার্ড প্ল্যান',
    planVersion: 2,
    billingCycle: 'MONTHLY',
    status: 'ACTIVE',
    activeStudents: 840,
    monthlyAmountPoisha: 2100000, // 21,000.00 BDT
    startDate: '2026-02-01T00:00:00Z',
    renewalDate: '2026-12-01T00:00:00Z',
    dunningAttempts: 0,
  },
  {
    id: 'sub-1003',
    tenantId: 't-1003',
    tenantName: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    subdomain: 'dhaka-poly',
    planName: 'প্রিমিয়াম এন্টারপ্রাইজ',
    planVersion: 1,
    billingCycle: 'MONTHLY',
    status: 'ACTIVE',
    activeStudents: 2100,
    monthlyAmountPoisha: 8400000, // 84,000.00 BDT
    startDate: '2026-03-01T00:00:00Z',
    renewalDate: '2026-12-01T00:00:00Z',
    dunningAttempts: 0,
  },
  {
    id: 'sub-1004',
    tenantId: 't-1004',
    tenantName: 'উত্তরপাড়া মডেল কিন্ডারগার্টেন',
    subdomain: 'uttorpara-kg',
    planName: 'বেসিক প্ল্যান',
    planVersion: 2,
    billingCycle: 'MONTHLY',
    status: 'SUSPENDED',
    activeStudents: 180,
    monthlyAmountPoisha: 300000, // 3,000.00 BDT
    startDate: '2026-04-01T00:00:00Z',
    renewalDate: '2026-10-01T00:00:00Z',
    dunningAttempts: 4,
  },
  {
    id: 'sub-1005',
    tenantId: 't-1005',
    tenantName: 'নোভা ক্যাডেট একাডেমি',
    subdomain: 'nova-cadet',
    planName: 'স্ট্যান্ডার্ড প্ল্যান',
    planVersion: 2,
    billingCycle: 'MONTHLY',
    status: 'PAST_DUE',
    activeStudents: 320,
    monthlyAmountPoisha: 800000,
    startDate: '2026-05-01T00:00:00Z',
    renewalDate: '2026-11-15T00:00:00Z',
    dunningAttempts: 2,
  },
  {
    id: 'sub-1006',
    tenantId: 't-1006',
    tenantName: 'গ্রিন ভ্যালি স্কুল অ্যান্ড কলেজ',
    subdomain: 'green-valley',
    planName: 'বেসিক প্ল্যান',
    planVersion: 2,
    billingCycle: 'MONTHLY',
    status: 'TRIAL',
    activeStudents: 95,
    monthlyAmountPoisha: 0,
    startDate: '2026-11-15T00:00:00Z',
    renewalDate: '2026-11-29T00:00:00Z',
    dunningAttempts: 0,
  },
];

export default function PlatformSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>(INITIAL_SUBSCRIPTIONS);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedSub, setSelectedSub] = useState<SubscriptionRow | null>(null);
  const [isScheduleChangeOpen, setIsScheduleChangeOpen] = useState(false);
  const [targetPlan, setTargetPlan] = useState('PREMIUM');
  const [changeType, setChangeType] = useState<'UPGRADE' | 'DOWNGRADE'>('UPGRADE');
  const [notification, setNotification] = useState<string | null>(null);

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      const matchesStatus = statusFilter === 'ALL' || sub.status === statusFilter;
      const matchesSearch =
        search === '' ||
        sub.tenantName.toLowerCase().includes(search.toLowerCase()) ||
        sub.subdomain.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [subscriptions, statusFilter, search]);

  const activeCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const trialCount = subscriptions.filter((s) => s.status === 'TRIAL').length;
  const pastDueCount = subscriptions.filter((s) => s.status === 'PAST_DUE').length;
  const suspendedCount = subscriptions.filter((s) => s.status === 'SUSPENDED').length;

  const handleOpenPlanChange = (sub: SubscriptionRow) => {
    setSelectedSub(sub);
    setTargetPlan('PREMIUM');
    setChangeType('UPGRADE');
    setIsScheduleChangeOpen(true);
  };

  const handleConfirmPlanChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;

    setSubscriptions((prev) =>
      prev.map((s) => {
        if (s.id !== selectedSub.id) return s;
        return {
          ...s,
          scheduledChange: {
            targetPlan,
            effectiveDate: changeType === 'UPGRADE' ? 'তাৎক্ষণিকভাবে (Immediate)' : s.renewalDate,
            type: changeType,
          },
        };
      }),
    );

    setIsScheduleChangeOpen(false);
    setNotification(
      `${selectedSub.tenantName} এর জন্য ${targetPlan} প্ল্যান ${changeType === 'UPGRADE' ? 'আপগ্রেড' : 'ডাউনগ্রেড'} সফলভাবে নির্ধারিত হয়েছে।`,
    );
    setTimeout(() => setNotification(null), 4000);
  };

  const formatCurrency = (poisha: number) => {
    return (poisha / 100).toLocaleString('bn-BD', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span>✅</span>
            <span>{notification}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>💳</span>
            <span>SAAS SUBSCRIPTIONS &amp; MRR</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            গ্রাহক সাবস্ক্রিপশন তালিকা
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            সকল প্রতিষ্ঠানের প্ল্যান ভার্সনিং, স্বয়ংক্রিয় ডানিং ও রিনিউয়াল ট্র্যাকার
          </p>
        </div>

        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-bold flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>MRR &amp; Proration Synced</span>
          </span>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-1">
          <span className="text-xs text-slate-500 font-semibold">সক্রিয় সাবস্ক্রিপশন</span>
          <p className="text-2xl sm:text-3xl font-black text-slate-900">{activeCount} টি</p>
          <p className="text-[11px] text-emerald-700 font-bold">নিয়মিত বিল পরিশোধিত</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-1">
          <span className="text-xs text-slate-500 font-semibold">ট্রায়াল চলমান</span>
          <p className="text-2xl sm:text-3xl font-black text-amber-900">{trialCount} টি</p>
          <p className="text-[11px] text-slate-500">১৪ দিনের মূল্যায়ন পর্ব</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-1">
          <span className="text-xs text-slate-500 font-semibold">বিল বিলম্বিত (Past Due)</span>
          <p className="text-2xl sm:text-3xl font-black text-rose-600">{pastDueCount} টি</p>
          <p className="text-[11px] text-amber-700 font-bold">ডানিং ইমেইল ও নোটিশ প্রেরিত</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-1">
          <span className="text-xs text-slate-500 font-semibold">স্থগিত (Suspended)</span>
          <p className="text-2xl sm:text-3xl font-black text-rose-700">{suspendedCount} টি</p>
          <p className="text-[11px] text-slate-500">লগইন ও ব্যবহার ব্লকড</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-80">
          <Input
            id="search"
            name="search"
            placeholder="নাম বা সাবডোমেইন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'ALL', label: 'সবগুলো' },
            { id: 'ACTIVE', label: 'সক্রিয়' },
            { id: 'TRIAL', label: 'ট্রায়াল' },
            { id: 'PAST_DUE', label: 'বকেয়া' },
            { id: 'SUSPENDED', label: 'স্থগিত' },
            { id: 'CANCELLED', label: 'বাতিল' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                statusFilter === st.id
                  ? 'bg-[#fce5b8] text-slate-900 border border-[#f3ce8e] shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#fcfaf6] border-b border-slate-200/80 text-[11px] text-slate-700 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">প্রতিষ্ঠান</th>
                <th className="px-5 py-3.5">প্ল্যান ও ভার্সন</th>
                <th className="px-5 py-3.5">সাইকেল</th>
                <th className="px-5 py-3.5">মাসিক মূল্য (BDT)</th>
                <th className="px-5 py-3.5">নবায়ন তারিখ</th>
                <th className="px-5 py-3.5">স্ট্যাটাস</th>
                <th className="px-5 py-3.5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-amber-50/30 transition-colors">
                  <td className="px-5 py-4">
                    <div className="font-bold text-slate-900 text-sm">{sub.tenantName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {sub.subdomain}.smartcampus.edu.bd &bull; {sub.activeStudents} শিক্ষার্থী
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-bold text-slate-900">{sub.planName}</span>
                    <span className="text-[10px] text-amber-900 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/70 ml-2">
                      v{sub.planVersion}
                    </span>
                    {sub.scheduledChange && (
                      <div className="text-[10px] text-amber-900 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200 mt-1 inline-block">
                        নির্ধারিত: {sub.scheduledChange.targetPlan} ({sub.scheduledChange.type})
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-medium text-slate-700">
                      {sub.billingCycle === 'ANNUAL' ? 'বার্ষিক' : 'মাসিক'}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono font-bold text-slate-900">
                    ৳ {formatCurrency(sub.monthlyAmountPoisha)}
                  </td>
                  <td className="px-5 py-4 font-mono text-slate-700 font-medium">
                    {formatDate(sub.renewalDate)}
                  </td>
                  <td className="px-5 py-4">
                    {sub.status === 'ACTIVE' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        সক্রিয়
                      </span>
                    )}
                    {sub.status === 'TRIAL' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                        ট্রায়াল
                      </span>
                    )}
                    {sub.status === 'PAST_DUE' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                        বিলম্বিত ({sub.dunningAttempts}ম চেষ্টা)
                      </span>
                    )}
                    {sub.status === 'SUSPENDED' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                        স্থগিত
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenPlanChange(sub)}
                      className="text-xs bg-white hover:bg-slate-50 text-slate-700 border-slate-200 rounded-xl font-bold"
                    >
                      প্ল্যান পরিবর্তন
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Schedule Upgrade / Downgrade */}
      {selectedSub && (
        <Modal
          isOpen={isScheduleChangeOpen}
          onClose={() => setIsScheduleChangeOpen(false)}
          title={`${selectedSub.tenantName} - প্ল্যান পরিবর্তন`}
        >
          <form onSubmit={handleConfirmPlanChange} className="space-y-4 text-xs">
            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 space-y-1">
              <p className="text-slate-500 font-medium">
                বর্তমান প্ল্যান:{' '}
                <span className="text-slate-900 font-bold">
                  {selectedSub.planName} (v{selectedSub.planVersion})
                </span>
              </p>
              <p className="text-slate-500 font-medium">
                সক্রিয় শিক্ষার্থী:{' '}
                <span className="text-emerald-700 font-bold">{selectedSub.activeStudents} জন</span>
              </p>
            </div>

            <div>
              <label className="block text-slate-700 mb-1 font-bold">পরিবর্তনের ধরন</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setChangeType('UPGRADE')}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                    changeType === 'UPGRADE'
                      ? 'bg-[#fce5b8] border-[#f3ce8e] text-slate-900 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  🚀 আপগ্রেড (Upgrade)
                </button>
                <button
                  type="button"
                  onClick={() => setChangeType('DOWNGRADE')}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                    changeType === 'DOWNGRADE'
                      ? 'bg-[#fce5b8] border-[#f3ce8e] text-slate-900 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  📉 ডাউনগ্রেড (Downgrade)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 mb-1 font-bold">
                কাঙ্ক্ষিত প্ল্যান নির্বাচন করুন
              </label>
              <Select
                value={targetPlan}
                onChange={(e) => setTargetPlan(e.target.value)}
                options={[
                  { value: 'BASIC', label: 'বেসিক প্ল্যান (Basic)' },
                  { value: 'STANDARD', label: 'স্ট্যান্ডার্ড প্ল্যান (Standard)' },
                  { value: 'PREMIUM', label: 'প্রিমিয়াম এন্টারপ্রাইজ (Premium)' },
                ]}
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>

            <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
              {changeType === 'UPGRADE' ? (
                <span>
                  ⚡ <span className="font-extrabold">আপগ্রেড নীতি:</span> তাৎক্ষণিকভাবে কার্যকর হবে
                  এবং বর্তমান মাসের অবশিষ্ট দিনের জন্য প্রোরেশন (Proration) হিসাব করে সমন্বয় ইনভয়েস তৈরি
                  হবে।
                </span>
              ) : (
                <span>
                  ⏳ <span className="font-extrabold">ডাউনগ্রেড নীতি:</span> বর্তমান বিলিং সাইকেল শেষ
                  হওয়ার পর পরবর্তী নবায়ন তারিখে কার্যকর হবে।
                </span>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsScheduleChangeOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] active:bg-[#f3ce8e] text-slate-900 font-extrabold border border-[#f3ce8e] shadow-xs transition-all"
              >
                নির্ধারণ সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
