'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { Can } from '@/components/auth/can';

export interface TenantInvoice {
  id: string;
  invoiceNumber: string;
  periodStart: string;
  periodEnd: string;
  amountPoisha: number;
  status: 'ISSUED' | 'PAID' | 'VOID' | 'UNCOLLECTIBLE';
  dueDate: string;
  paidAt?: string;
  items: Array<{
    description: string;
    quantity: number;
    unitPricePoisha: number;
    totalPoisha: number;
  }>;
}

const INITIAL_TENANT_INVOICES: TenantInvoice[] = [
  {
    id: 'inv-t-01',
    invoiceNumber: 'INV-2026-0001',
    periodStart: '2026-11-01T00:00:00Z',
    periodEnd: '2026-11-30T00:00:00Z',
    amountPoisha: 5000000, // 50,000.00 BDT
    status: 'PAID',
    dueDate: '2026-11-10T00:00:00Z',
    paidAt: '2026-11-05T10:14:00Z',
    items: [
      {
        description: 'প্রিমিয়াম এন্টারপ্রাইজ মাসিক ফি (১,২৫০ জন শিক্ষার্থী @ ৪০৳)',
        quantity: 1250,
        unitPricePoisha: 4000,
        totalPoisha: 5000000,
      },
    ],
  },
  {
    id: 'inv-t-02',
    invoiceNumber: 'INV-2026-0012',
    periodStart: '2026-10-01T00:00:00Z',
    periodEnd: '2026-10-31T00:00:00Z',
    amountPoisha: 5000000,
    status: 'PAID',
    dueDate: '2026-10-10T00:00:00Z',
    paidAt: '2026-10-06T15:30:00Z',
    items: [
      {
        description: 'প্রিমিয়াম এন্টারপ্রাইজ মাসিক ফি (১,২৫০ জন শিক্ষার্থী @ ৪০৳)',
        quantity: 1250,
        unitPricePoisha: 4000,
        totalPoisha: 5000000,
      },
    ],
  },
];

export default function TenantBillingPage() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<TenantInvoice[]>(INITIAL_TENANT_INVOICES);
  const [selectedInvoice, setSelectedInvoice] = useState<TenantInvoice | null>(null);
  const [isInvoiceDetailsOpen, setIsInvoiceDetailsOpen] = useState(false);
  const [isManualPaymentOpen, setIsManualPaymentOpen] = useState(false);
  const [manualBankRef, setManualBankRef] = useState('');
  const [manualBankSlip, setManualBankSlip] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  const isSuspended = user?.tenantStatus === 'SUSPENDED' || user?.subscriptionStatus === 'suspended';

  // Subscription plan info
  const subscriptionInfo = {
    planName: 'প্রিমিয়াম এন্টারপ্রাইজ',
    planVersion: 1,
    status: isSuspended ? 'SUSPENDED' : 'ACTIVE',
    billingCycle: 'মাসিক (Monthly)',
    renewalDate: '১ ডিসেম্বর, ২০২৬',
    activeStudents: 1250,
    planStudentLimit: 10000,
    smsBalance: 8450,
  };

  const handleOnlinePayment = (inv: TenantInvoice) => {
    // Online checkout trigger (simulated SSLCommerz / aamarPay gateway redirection)
    setNotification(
      `পেমেন্ট গেটওয়েতে সংযোগ করা হচ্ছে (${inv.invoiceNumber})... নিরাপদ SSLCommerz সেশন আরম্ভ হয়েছে।`,
    );
  };

  const handleSubmitManualPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !manualBankRef.trim()) return;

    setIsManualPaymentOpen(false);
    setNotification(
      `ইনভয়েস ${selectedInvoice.invoiceNumber}-এর জন্য ব্যাংক পেমেন্ট স্লিপ (#${manualBankRef}) জমা দেওয়া হয়েছে। প্ল্যাটফর্ম অ্যাডমিন অনুমোদনের পর তা পরিশোধিত হবে।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা</h2>
          <p className="text-xs text-slate-500 mt-1">
            আপনার প্রতিষ্ঠানের বর্তমান প্ল্যান, রিসোর্স ব্যবহার, মাসিক ইনভয়েস ও রসিদ
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {isSuspended ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
              ⚠️ সাবস্ক্রিপশন স্থগিত (Suspended)
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              ✓ সক্রিয় সাবস্ক্রিপশন (Active)
            </span>
          )}
        </div>
      </div>

      {notification && (
        <div
          data-testid="billing-notification"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between"
        >
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Plan & Usage Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Current Plan */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">বর্তমান সাবস্ক্রিপশন</span>
            <span className="text-base">👑</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            {subscriptionInfo.planName}{' '}
            <span className="text-xs font-normal text-slate-500 font-mono">
              v{subscriptionInfo.planVersion}
            </span>
          </h3>
          <div className="text-xs text-slate-600 space-y-1 pt-1 border-t border-slate-100">
            <div className="flex justify-between">
              <span className="text-slate-400">বিলিং চক্র:</span>
              <span className="font-semibold text-slate-800">{subscriptionInfo.billingCycle}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">পরবর্তী নবায়ন:</span>
              <span className="font-semibold text-slate-800 font-mono">
                {subscriptionInfo.renewalDate}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Student Metering Snapshot */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">শিক্ষার্থী মিটারিং কোটা</span>
            <span className="text-base">🎓</span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-bold text-brand-primary font-mono">
              {subscriptionInfo.activeStudents.toLocaleString('bn-BD')}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              / {subscriptionInfo.planStudentLimit.toLocaleString('bn-BD')}
            </span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-brand-primary h-full rounded-full"
              style={{
                width: `${(subscriptionInfo.activeStudents / subscriptionInfo.planStudentLimit) * 100}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            সর্বশেষ মাসিক স্ন্যাপশট অনুযায়ী শিক্ষার্থী সংখ্যা
          </p>
        </div>

        {/* Card 3: SMS Wallet Balance */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">এসএমএস ওয়ালেট ব্যালেন্স</span>
            <span className="text-base">📱</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600 font-mono">
            {subscriptionInfo.smsBalance.toLocaleString('bn-BD')}{' '}
            <span className="text-xs font-normal text-slate-500">টি</span>
          </p>
          <div className="pt-1">
            <Can anyPermissions={['billing.pay', 'invoice.read']}>
              <Button
                type="button"
                variant="outline"
                className="w-full text-xs h-8 border-slate-300 hover:bg-slate-50"
                onClick={() => setNotification('এসএমএস ওয়ালেট রিচার্জ গেটওয়ে শীঘ্রই আসছে।')}
              >
                + ওয়ালেট রিচার্জ করুন
              </Button>
            </Can>
          </div>
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">ইনভয়েস ও পেমেন্ট হিস্ট্রি</h3>
          <span className="text-xs text-slate-500 font-mono">
            মোট ইনভয়েস: {invoices.length}টি
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">ইনভয়েস নম্বর</th>
                <th className="px-4 py-3">বিলিং মেয়াদ</th>
                <th className="px-4 py-3">পরিমাণ (BDT)</th>
                <th className="px-4 py-3">পরিশোধের শেষ তারিখ</th>
                <th className="px-4 py-3">অবস্থা</th>
                <th className="px-4 py-3 text-right">রসিদ / পেমেন্ট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {new Date(inv.periodStart).toLocaleDateString('bn-BD')} -{' '}
                    {new Date(inv.periodEnd).toLocaleDateString('bn-BD')}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">
                    ৳ {(inv.amountPoisha / 100).toLocaleString('bn-BD', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {new Date(inv.dueDate).toLocaleDateString('bn-BD')}
                  </td>
                  <td className="px-4 py-3">
                    {inv.status === 'PAID' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        পরিশোধিত
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        বকেয়া
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 rtl:space-x-reverse">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedInvoice(inv);
                        setIsInvoiceDetailsOpen(true);
                      }}
                      className="text-[11px] h-7 border-slate-300"
                    >
                      রসিদ দেখুন
                    </Button>

                    {inv.status !== 'PAID' && (
                      <Can anyPermissions={['billing.pay']}>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleOnlinePayment(inv)}
                          className="bg-brand-primary text-white text-[11px] h-7 hover:bg-brand-primary/90"
                        >
                          অনলাইনে পরিশোধ
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setIsManualPaymentOpen(true);
                          }}
                          className="text-[11px] h-7 border-slate-300"
                        >
                          ব্যাংক স্লিপ জমা
                        </Button>
                      </Can>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: View Receipt / Invoice Details */}
      {selectedInvoice && (
        <Modal
          isOpen={isInvoiceDetailsOpen}
          onClose={() => setIsInvoiceDetailsOpen(false)}
          title={`অফিসিয়াল ইনভয়েস ও রসিদ - ${selectedInvoice.invoiceNumber}`}
          size="md"
        >
          <div className="space-y-4 text-xs" data-testid="invoice-receipt-modal">
            <div className="p-4 bg-slate-50 rounded-xl space-y-2 border border-slate-200">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800">স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম ইনভয়েস</span>
                <span className="font-mono text-brand-primary font-bold">
                  {selectedInvoice.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>বিলিং পিরিয়ড:</span>
                <span className="font-mono">
                  {new Date(selectedInvoice.periodStart).toLocaleDateString('bn-BD')} -{' '}
                  {new Date(selectedInvoice.periodEnd).toLocaleDateString('bn-BD')}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>পরিশোধের স্থিতি:</span>
                <span className="font-bold text-emerald-700">{selectedInvoice.status}</span>
              </div>
            </div>

            {/* Line items table */}
            <table className="w-full text-left border-collapse border border-slate-200 text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="p-2 border border-slate-200">বিবরণ</th>
                  <th className="p-2 border border-slate-200 text-right">পরিমাণ</th>
                  <th className="p-2 border border-slate-200 text-right">মোট (BDT)</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-2 border border-slate-200">{item.description}</td>
                    <td className="p-2 border border-slate-200 text-right font-mono">
                      {item.quantity}
                    </td>
                    <td className="p-2 border border-slate-200 text-right font-mono font-bold">
                      ৳ {(item.totalPoisha / 100).toLocaleString('bn-BD')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <div className="text-[11px] text-slate-400">
                ওয়াটারমার্ক: কম্পিউটার জেনারেটেড রসিদ, সিল বা স্বাক্ষরের প্রয়োজন নেই।
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsInvoiceDetailsOpen(false)}
                className="text-xs"
              >
                বন্ধ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Submit Manual Bank Payment Slip */}
      {selectedInvoice && (
        <Modal
          isOpen={isManualPaymentOpen}
          onClose={() => setIsManualPaymentOpen(false)}
          title={`ব্যাংক ডিপোজিট বা অফলাইন স্লিপ জমা - ${selectedInvoice.invoiceNumber}`}
        >
          <form onSubmit={handleSubmitManualPayment} className="space-y-4 text-xs">
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-[11px] leading-relaxed">
              ℹ️ অনুগ্রহ করে ইসলামী ব্যাংক বাংলাদেশ বা সোনালী ব্যাংকে স্মার্ট ক্যাম্পাস প্ল্যাটফর্মের
              হিসাবে টাকা জমা দিয়ে ডিপোজিট স্লিপ নম্বর বা ট্রানজেকশন আইডি এখানে উল্লেখ করুন।
            </div>

            <Input
              id="bankRef"
              label="ব্যাংক ট্রানজেকশন আইডি / চেক নম্বর / স্লিপ রেফারেন্স"
              required
              value={manualBankRef}
              onChange={(e) => setManualBankRef(e.target.value)}
              placeholder="e.g. IBBL-DEP-459201"
              className="text-xs font-mono"
            />

            <div>
              <label className="block text-slate-700 mb-1 font-medium">
                ডিপোজিট স্লিপের ছবি বা পিডিএফ (ঐচ্ছিক)
              </label>
              <Input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setManualBankSlip(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsManualPaymentOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                className="bg-brand-primary text-white font-semibold text-xs"
              >
                পেমেন্ট রসিদ জমা দিন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
