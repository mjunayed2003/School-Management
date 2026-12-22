'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import type { SubscriptionRow } from './types';

interface PlanChangeModalProps {
  subscription: SubscriptionRow;
  isOpen: boolean;
  isSubmitting: boolean;
  targetPlan: string;
  changeType: 'UPGRADE' | 'DOWNGRADE';
  onTargetPlanChange: (plan: string) => void;
  onChangeTypeChange: (type: 'UPGRADE' | 'DOWNGRADE') => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PlanChangeModal({
  subscription,
  isOpen,
  isSubmitting,
  targetPlan,
  changeType,
  onTargetPlanChange,
  onChangeTypeChange,
  onClose,
  onSubmit,
}: PlanChangeModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${subscription.tenantName} - প্ল্যান পরিবর্তন`}>
      <form onSubmit={onSubmit} className="space-y-4 text-xs">
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
          <p className="text-slate-600 font-medium">
            বর্তমান প্ল্যান:{' '}
            <span className="text-slate-900 font-bold">
              {subscription.planName} (v{subscription.planVersion})
            </span>
          </p>
          <p className="text-slate-600 font-medium">
            প্রতিষ্ঠানের ধরন:{' '}
            <span className="text-blue-700 font-bold">{subscription.institutionType}</span>
          </p>
        </div>

        <div>
          <label className="block text-slate-700 mb-1.5 font-bold">পরিবর্তনের ধরন</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeTypeChange('UPGRADE')}
              className={`p-3 rounded-xl border text-xs font-bold transition-colors ${
                changeType === 'UPGRADE'
                  ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              আপগ্রেড (Upgrade)
            </button>
            <button
              type="button"
              onClick={() => onChangeTypeChange('DOWNGRADE')}
              className={`p-3 rounded-xl border text-xs font-bold transition-colors ${
                changeType === 'DOWNGRADE'
                  ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              ডাউনগ্রেড (Downgrade)
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="target-plan-select" className="block text-slate-700 mb-1.5 font-bold">
            কাঙ্ক্ষিত প্ল্যান নির্বাচন করুন
          </label>
          <Select
            id="target-plan-select"
            value={targetPlan}
            onChange={(e) => onTargetPlanChange(e.target.value)}
            options={[
              { value: 'BASIC', label: 'বেসিক প্ল্যান (Basic)' },
              { value: 'STANDARD', label: 'স্ট্যান্ডার্ড প্ল্যান (Standard)' },
              { value: 'PREMIUM', label: 'প্রিমিয়াম এন্টারপ্রাইজ (Premium)' },
            ]}
            className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
          />
        </div>

        <div className="p-3.5 bg-blue-50/70 border border-blue-200/70 rounded-xl text-blue-950 text-xs leading-relaxed">
          {changeType === 'UPGRADE' ? (
            <span>
              <span className="font-bold">আপগ্রেড নীতি:</span> তাৎক্ষণিকভাবে কার্যকর হবে এবং বর্তমান
              মাসের অবশিষ্ট দিনের জন্য প্রোরেশন (Proration) হিসাব করে সমন্বয় ইনভয়েস তৈরি হবে।
            </span>
          ) : (
            <span>
              <span className="font-bold">ডাউনগ্রেড নীতি:</span> বর্তমান বিলিং সাইকেল শেষ হওয়ার পর
              পরবর্তী নবায়ন তারিখে কার্যকর হবে।
            </span>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
          >
            বাতিল
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
          >
            {isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'নির্ধারণ সংরক্ষণ করুন'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
