'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { DemoTenantRow, OnboardingTenantRow } from './types';

interface GoLiveApprovalModalProps {
  tenant: OnboardingTenantRow;
  isOpen: boolean;
  onClose: () => void;
  onApprove: () => void;
}

export function GoLiveApprovalModal({
  tenant,
  isOpen,
  onClose,
  onApprove,
}: GoLiveApprovalModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`গো-লাইভ চূড়ান্ত অনুমোদন - ${tenant.nameBn}`}>
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed font-medium">
          আপনি কি নিশ্চিত যে <span className="text-slate-900 font-bold">{tenant.nameBn}</span>-এর
          অনবোর্ডিং কনফিগারেশন, একাডেমিক কাঠামো এবং ডাটা নির্ভুলভাবে প্রস্তুত রয়েছে?
        </p>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-slate-700 font-medium">
          <p className="text-emerald-700 font-bold">✓ মূল অধ্যক্ষ আমন্ত্রণ ও ২এফএ সক্রিয়করণ সম্পন্ন</p>
          <p className="text-emerald-700 font-bold">✓ একাডেমিক স্ট্রাকচার ও ফি হেড অনুমোদিত</p>
          <p className="text-emerald-700 font-bold">✓ পরীক্ষামূলক নোটিফিকেশন ডেলিভারি নিশ্চিত</p>
        </div>

        <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
          >
            বাতিল
          </Button>
          <button
            type="button"
            onClick={onApprove}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
          >
            অনুমোদন সম্পন্ন করুন
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface DemoResetModalProps {
  demo: DemoTenantRow;
  isOpen: boolean;
  onClose: () => void;
  onConfirmReset: () => void;
}

export function DemoResetModal({ demo, isOpen, onClose, onConfirmReset }: DemoResetModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`ডেমো ডাটা রিসেট - ${demo.nameBn}`}>
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed font-medium">
          এই ডেমো প্রতিষ্ঠানের বিদ্যমান সমস্ত ডামি রেকর্ড মুছে ফেলা হবে এবং স্ট্যান্ডার্ড প্রাথমিক ডামি ডাটা
          পুনরায় লোড করা হবে। আপনি কি এগিয়ে যেতে চান?
        </p>

        <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
          >
            বাতিল
          </Button>
          <button
            type="button"
            onClick={onConfirmReset}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
          >
            ডাটা রিসেট নিশ্চিত করুন
          </button>
        </div>
      </div>
    </Modal>
  );
}
