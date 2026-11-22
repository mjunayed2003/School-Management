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
        search.trim() === '' ||
        sub.tenantName.toLowerCase().includes(search.toLowerCase()) ||
        sub.subdomain.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [subscriptions, statusFilter, search]);

  const handleOpenScheduleModal = (sub: SubscriptionRow) => {
    setSelectedSub(sub);
    setIsScheduleChangeOpen(true);
  };

  const handleConfirmPlanChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;

    setSubscriptions((prev) =>
      prev.map((s) => {
        if (s.id === selectedSub.id) {
          return {
            ...s,
            scheduledChange: {
              targetPlan,
              effectiveDate:
                changeType === 'UPGRADE'
                  ? 'অবিলম্বে (প্রোরেশন সমন্বয়সহ)'
                  : 'বর্তমান বিলিং সাইকেল শেষে',
              type: changeType,
            },
          };
        }
        return s;
      }),
    );

    setIsScheduleChangeOpen(false);
    setNotification(
      `${selectedSub.tenantName}-এর জন্য প্ল্যান পরিবর্তন (${changeType}: ${targetPlan}) সফলভাবে নির্ধারিত হয়েছে।`,
    );
  };

  const getStatusBadge = (status: SubscriptionRow['status']) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
            সক্রিয় (Active)
          </span>
        );
      case 'TRIAL':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-950 text-sky-300 border border-sky-800">
            ট্রায়াল (Trial)
          </span>
        );
      case 'PAST_DUE':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800 animate-pulse">
            বকেয়া (Past Due)
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">
            স্থগিত (Suspended)
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-slate-400 border border-slate-800">
            বাতিল (Cancelled)
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">গ্রাহক সাবস্ক্রিপশন তালিকা</h2>
          <p className="text-xs text-slate-400 mt-1">
            সকল প্রতিষ্ঠানের সাবস্ক্রিপশন স্থিতি, মিটারিং স্ন্যাপশট, বিলিং সাইকেল ও আপগ্রেড শিডিউলিং
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-400">মোট সক্রিয় সাবস্ক্রিপশন:</span>
          <span className="text-white font-bold font-mono">
            {subscriptions.filter((s) => s.status === 'ACTIVE').length} / {subscriptions.length}
          </span>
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

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-72">
          <Input
            placeholder="প্রতিষ্ঠানের নাম বা সাবডোমেইন দিয়ে খুঁজুন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {['ALL', 'ACTIVE', 'TRIAL', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {st === 'ALL' && 'সবগুলো'}
              {st === 'ACTIVE' && 'সক্রিয়'}
              {st === 'TRIAL' && 'ট্রায়াল'}
              {st === 'PAST_DUE' && 'বকেয়া'}
              {st === 'SUSPENDED' && 'স্থগিত'}
              {st === 'CANCELLED' && 'বাতিল'}
            </button>
          ))}
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">প্রতিষ্ঠান ও সাবডোমেইন</th>
                <th className="px-4 py-3">প্ল্যান ও ভার্সন</th>
                <th className="px-4 py-3">বিলিং সাইকেল</th>
                <th className="px-4 py-3">সক্রিয় শিক্ষার্থী</th>
                <th className="px-4 py-3">মাসিক বিল</th>
                <th className="px-4 py-3">পরবর্তী নবায়ন</th>
                <th className="px-4 py-3">স্থিতি</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredSubscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{sub.tenantName}</p>
                    <p className="text-[10px] text-indigo-400 font-mono">
                      {sub.subdomain}.smartcampus.gov.bd
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{sub.planName}</span>
                    <span className="ml-1 text-[10px] bg-slate-900 px-1.5 py-0.5 rounded text-slate-400">
                      v{sub.planVersion}
                    </span>
                    {sub.scheduledChange && (
                      <div className="mt-1 text-[10px] text-amber-300 bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-900/50">
                        🔄 {sub.scheduledChange.targetPlan} ({sub.scheduledChange.effectiveDate})
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-slate-400">
                      {sub.billingCycle === 'ANNUAL' ? 'বার্ষিক (-১৫% ছাড়)' : 'মাসিক'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-emerald-400 font-semibold">
                    {sub.activeStudents.toLocaleString('bn-BD')} জন
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-white">
                    ৳ {(sub.monthlyAmountPoisha / 100).toLocaleString('bn-BD')}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-400">
                    {new Date(sub.renewalDate).toLocaleDateString('bn-BD', {
                      timeZone: 'Asia/Dhaka',
                    })}
                  </td>
                  <td className="px-4 py-3">{getStatusBadge(sub.status)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleOpenScheduleModal(sub)}
                      className="text-[11px] h-7 border-slate-700 hover:bg-slate-800 text-slate-300"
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
            <div className="p-3 bg-slate-900 rounded-lg space-y-1">
              <p className="text-slate-400">বর্তমান প্ল্যান: <span className="text-white font-bold">{selectedSub.planName} (v{selectedSub.planVersion})</span></p>
              <p className="text-slate-400">সক্রিয় শিক্ষার্থী: <span className="text-emerald-400 font-bold">{selectedSub.activeStudents} জন</span></p>
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">পরিবর্তনের ধরন</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setChangeType('UPGRADE')}
                  className={`p-2.5 rounded-lg border text-xs font-semibold ${
                    changeType === 'UPGRADE'
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  🚀 আপগ্রেড (Upgrade)
                </button>
                <button
                  type="button"
                  onClick={() => setChangeType('DOWNGRADE')}
                  className={`p-2.5 rounded-lg border text-xs font-semibold ${
                    changeType === 'DOWNGRADE'
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  📉 ডাউনগ্রেড (Downgrade)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">কাঙ্ক্ষিত প্ল্যান নির্বাচন করুন</label>
              <Select
                value={targetPlan}
                onChange={(e) => setTargetPlan(e.target.value)}
                options={[
                  { value: 'BASIC', label: 'বেসিক প্ল্যান (Basic)' },
                  { value: 'STANDARD', label: 'স্ট্যান্ডার্ড প্ল্যান (Standard)' },
                  { value: 'PREMIUM', label: 'প্রিমিয়াম এন্টারপ্রাইজ (Premium)' },
                ]}
              />
            </div>

            <div className="p-3 bg-indigo-950/40 border border-indigo-900/60 rounded-xl text-indigo-200 text-[11px] leading-relaxed">
              {changeType === 'UPGRADE' ? (
                <span>
                  ⚡ <span className="font-bold">আপগ্রেড নীতি:</span> তাৎক্ষণিকভাবে কার্যকর হবে এবং
                  বর্তমান মাসের অবশিষ্ট দিনের জন্য প্রোরেশন (Proration) হিসাব করে সমন্বয় ইনভয়েস তৈরি
                  হবে।
                </span>
              ) : (
                <span>
                  ⏳ <span className="font-bold">ডাউনগ্রেড নীতি:</span> বর্তমান বিলিং সাইকেল শেষ হওয়ার
                  পর পরবর্তী নবায়ন তারিখে কার্যকর হবে।
                </span>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsScheduleChangeOpen(false)}
                className="text-slate-300 border-slate-700"
              >
                বাতিল
              </Button>
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold">
                নির্ধারণ সংরক্ষণ করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
