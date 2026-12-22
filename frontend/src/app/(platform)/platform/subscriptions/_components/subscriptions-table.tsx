'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getTenantBaseDomain } from '@/lib/host-config';
import { formatDhakaDate, formatPoishaToBdt, type SubscriptionRow } from './types';

interface SubscriptionsTableProps {
  subscriptions: SubscriptionRow[];
  totalCount: number;
  search: string;
  statusFilter: string;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (status: string) => void;
  onOpenPlanChange: (sub: SubscriptionRow) => void;
}

const STATUS_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'ALL', label: 'সবগুলো' },
  { id: 'ACTIVE', label: 'সক্রিয়' },
  { id: 'TRIAL', label: 'ট্রায়াল' },
  { id: 'PAST_DUE', label: 'বকেয়া' },
  { id: 'SUSPENDED', label: 'স্থগিত' },
  { id: 'CANCELLED', label: 'বাতিল' },
];

export function SubscriptionsTable({
  subscriptions,
  totalCount,
  search,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
  onOpenPlanChange,
}: SubscriptionsTableProps) {
  return (
    <div className="space-y-4">
      {/* Search & Status Filters */}
      <div className="p-4 sm:p-5 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:w-80">
          <Input
            id="subscription-search"
            name="search"
            placeholder="প্রতিষ্ঠানের নাম বা সাবডোমেইন..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onStatusFilterChange(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === st.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">সাবস্ক্রিপশন তালিকা</h3>
          <span className="text-[11px] font-semibold text-slate-500">
            দেখানো হচ্ছে {subscriptions.length.toLocaleString('bn-BD')} /{' '}
            {totalCount.toLocaleString('bn-BD')} টি
          </span>
        </div>

        {subscriptions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            এই ফিল্টারে কোনো সাবস্ক্রিপশন পাওয়া যায়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] text-slate-600 font-bold uppercase tracking-wider">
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
                {subscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-bold text-slate-900 text-sm">{sub.tenantName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {sub.subdomain}.{getTenantBaseDomain()} &bull; {sub.institutionType}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-bold text-slate-900">{sub.planName}</span>
                      <span className="text-[10px] text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200/70 ml-2">
                        v{sub.planVersion}
                      </span>
                      {sub.scheduledChange && (
                        <div className="text-[10px] text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200 mt-1 inline-block">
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
                      ৳ {formatPoishaToBdt(sub.monthlyAmountPoisha)}
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-600 text-[11px]">
                      {formatDhakaDate(sub.renewalDate)}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {sub.status === 'ACTIVE' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          সক্রিয়
                        </span>
                      )}
                      {sub.status === 'TRIAL' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          ট্রায়াল
                        </span>
                      )}
                      {sub.status === 'PAST_DUE' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          বিলম্বিত ({sub.dunningAttempts}ম চেষ্টা)
                        </span>
                      )}
                      {sub.status === 'SUSPENDED' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          স্থগিত
                        </span>
                      )}
                      {sub.status === 'CANCELLED' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          বাতিল
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenPlanChange(sub)}
                        className="text-xs bg-white hover:bg-slate-50 text-slate-700 border-slate-200 rounded-xl font-semibold"
                      >
                        প্ল্যান পরিবর্তন
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
