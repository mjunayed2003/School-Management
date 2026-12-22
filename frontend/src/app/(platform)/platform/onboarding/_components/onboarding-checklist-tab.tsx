'use client';

import React from 'react';
import { getTenantBaseDomain } from '@/lib/host-config';
import type { OnboardingTenantRow } from './types';

interface OnboardingChecklistTabProps {
  tenants: OnboardingTenantRow[];
  onRequestGoLiveApproval: (tenant: OnboardingTenantRow) => void;
}

const ONBOARDING_STEPS: Array<{
  key: keyof OnboardingTenantRow['stepsCompleted'];
  label: string;
}> = [
  { key: 'branding', label: '১. ব্র্যান্ডিং ও লোগো' },
  { key: 'academicTemplate', label: '২. একাডেমিক টেমপ্লেট' },
  { key: 'gradingPolicy', label: '৩. গ্রেডিং পলিসি' },
  { key: 'feeStructure', label: '৪. ফি স্ট্রাকচার' },
  { key: 'dataImport', label: '৫. লেগ্যাসি ডাটা ইমপোর্ট' },
  { key: 'smsWallet', label: '৬. এসএমএস ওয়ালেট রিচার্জ' },
  { key: 'testNotification', label: '৭. টেস্ট নোটিফিকেশন' },
  { key: 'goLiveReview', label: '৮. গো-লাইভ রিভিউ' },
];

export function OnboardingChecklistTab({
  tenants,
  onRequestGoLiveApproval,
}: OnboardingChecklistTabProps) {
  if (tenants.length === 0) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/70 shadow-sm text-xs text-slate-500">
        বর্তমানে কোনো অনবোর্ডিং প্রতিষ্ঠান নেই।
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tenants.map((tenant) => (
        <div
          key={tenant.tenantId}
          className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{tenant.nameBn}</span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                  {tenant.institutionType}
                </span>
              </h4>
              <p className="text-[11px] text-blue-700 font-bold font-mono mt-0.5">
                {tenant.subdomain}.{getTenantBaseDomain()}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-base font-black text-slate-900 font-mono">
                  {tenant.progressPercent}%
                </span>
                <span className="block text-[10px] text-slate-500 font-medium">অনবোর্ডিং সম্পন্ন</span>
              </div>

              {tenant.goLiveRequested && !tenant.goLiveApproved && (
                <button
                  type="button"
                  onClick={() => onRequestGoLiveApproval(tenant)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors"
                >
                  গো-লাইভ অনুমোদন করুন
                </button>
              )}

              {tenant.goLiveApproved && (
                <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold">
                  ✓ লাইভ সক্রিয়
                </span>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-blue-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${tenant.progressPercent}%` }}
            />
          </div>

          {/* Steps Checklist Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {ONBOARDING_STEPS.map((step) => {
              const isDone = tenant.stepsCompleted[step.key];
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
  );
}
