'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Button, Modal, Select } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface DueInvoice {
  id: string;
  invoiceNo: string;
  period: string;
  dueDate: string;
  heads: Array<{ name: string; amountPoisha: number }>;
  totalDuePoisha: number;
}

interface PaidReceipt {
  id: string;
  receiptNo: string;
  invoiceNo: string;
  period: string;
  amountPoisha: number;
  paymentMethod: string;
  paidAt: string;
}

export default function PortalFeesPage() {
  const { activeChild } = usePortalChild();
  const [activeTab, setActiveTab] = useState<'due' | 'history'>('due');

  // Checkout Modal State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<'BKASH' | 'NAGAD' | 'SSLCOMMERZ'>('BKASH');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  // Scoped Mock Invoices per child
  const hasDues = activeChild.unpaidFeesPoisha > 0;
  const dueInvoices: DueInvoice[] = hasDues
    ? [
        {
          id: 'inv-101',
          invoiceNo: 'INV-2026-00101',
          period: 'নভেম্বর ২০২৬',
          dueDate: '২০২৬-১১-২৫',
          heads: [
            { name: 'মাসিক টিউশন ফি (Monthly Tuition)', amountPoisha: 120000 },
            { name: 'আইসিটি ল্যাব ও কম্পিউটার ফি', amountPoisha: 40000 },
          ],
          totalDuePoisha: 160000,
        },
      ]
    : [];

  const paidHistory: PaidReceipt[] = [
    {
      id: 'rec-01',
      receiptNo: 'REC-2026-8801',
      invoiceNo: 'INV-2026-00088',
      period: 'অক্টোবর ২০২৬',
      amountPoisha: 160000,
      paymentMethod: 'bKash Online',
      paidAt: '২০২৬-১০-১০',
    },
    {
      id: 'rec-02',
      receiptNo: 'REC-2026-7721',
      invoiceNo: 'INV-2026-00072',
      period: 'সেপ্টেম্বর ২০২৬',
      amountPoisha: 160000,
      paymentMethod: 'Nagad Online',
      paidAt: '২০২৬-০৯-০৮',
    },
  ];

  // Gateway Surcharge calculation (Disclosed beforehand)
  const baseAmountPoisha = activeChild.unpaidFeesPoisha;
  const gatewayRate =
    selectedGateway === 'BKASH' ? 0.015 : selectedGateway === 'NAGAD' ? 0.012 : 0.02;
  const surchargePoisha = Math.round(baseAmountPoisha * gatewayRate);
  const totalChargePoisha = baseAmountPoisha + surchargePoisha;

  const handleInitiateOnlinePayment = async () => {
    setIsProcessingPayment(true);
    setCheckoutError(null);
    try {
      // In production calls payments API to initialize intent:
      // POST /api/v1/payments/initiate { invoiceIds: ['inv-101'], gateway: selectedGateway }
      const res = await apiClient.post<any>('/api/v1/payments/initiate', {
        invoiceIds: dueInvoices.map((i) => i.id),
        gateway: selectedGateway,
        childId: activeChild.id,
      });

      // Redirect to payment gateway sandbox URL or return page
      if (res && res.redirectUrl) {
        window.location.href = res.redirectUrl;
      } else {
        // Fallback simulation for sandbox testing
        const simulatedRef = `PAY-INTENT-${Date.now().toString(36).toUpperCase()}`;
        window.location.href = `/portal/fees/payment-return?reference=${simulatedRef}`;
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setCheckoutError(err.userMessage);
      } else {
        // Fallback simulation
        const simulatedRef = `PAY-INTENT-${Date.now().toString(36).toUpperCase()}`;
        window.location.href = `/portal/fees/payment-return?reference=${simulatedRef}`;
      }
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            ফি পরিশোধ ও রসিদ ডাউনলোড
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold text-slate-800">{activeChild.nameBn}</span> (
            {activeChild.level})
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('due')}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors min-h-[44px] ${
            activeTab === 'due'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          বকেয়া ফি ({dueInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors min-h-[44px] ${
            activeTab === 'history'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          পরিশোধের ইতিহাস ও রসিদ ({paidHistory.length})
        </button>
      </div>

      {/* Tab 1: Due Fees List */}
      {activeTab === 'due' && (
        <div className="space-y-4">
          {dueInvoices.length > 0 ? (
            dueInvoices.map((invoice) => (
              <div
                key={invoice.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-xs font-bold text-slate-900">{invoice.period}</span>
                    <p className="text-[11px] text-slate-500 font-mono">
                      ইনভয়েস নং: {invoice.invoiceNo}
                    </p>
                  </div>
                  <span className="text-xs bg-rose-50 border border-rose-200 text-rose-700 font-bold px-2.5 py-1 rounded-full w-fit">
                    পরিশোধের শেষ তারিখ: {invoice.dueDate}
                  </span>
                </div>

                {/* Itemized heads */}
                <div className="space-y-2 text-xs">
                  <div className="divide-y divide-slate-100 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    {invoice.heads.map((h, i) => (
                      <div key={i} className="py-2 flex justify-between">
                        <span className="text-slate-700">{h.name}</span>
                        <span className="font-mono font-bold text-slate-900">
                          ৳ {(h.amountPoisha / 100).toLocaleString('bn-BD')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 text-sm font-bold text-slate-900">
                    <span>সর্বমোট বকেয়া পরিমাণ:</span>
                    <span className="text-lg font-mono text-rose-600">
                      ৳ {(invoice.totalDuePoisha / 100).toLocaleString('bn-BD')}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full mt-2 min-h-[48px]"
                  onClick={() => setShowCheckoutModal(true)}
                >
                  অনলাইনে পরিশোধ করুন (Pay Online)
                </Button>
              </div>
            ))
          ) : (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 space-y-2">
              <span className="text-3xl">🎉</span>
              <p className="text-sm font-bold text-slate-900">কোনো বকেয়া ফি নেই!</p>
              <p className="text-xs text-slate-500">আপনার সন্তানের সকল ফি পরিশোধিত রয়েছে।</p>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Payment History & Receipts */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {paidHistory.map((receipt) => (
            <div
              key={receipt.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-bold text-slate-900">{receipt.period} ফি পরিশোধ</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  মানি রসিদ নং: {receipt.receiptNo} • {receipt.paidAt}
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  মাধ্যম: {receipt.paymentMethod}
                </p>
              </div>

              <div className="flex items-center space-x-3 rtl:space-x-reverse justify-between sm:justify-end">
                <span className="font-mono font-bold text-slate-900 text-sm">
                  ৳ {(receipt.amountPoisha / 100).toLocaleString('bn-BD')}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    alert(`রসিদ ডাউনলোড হচ্ছে (QR ভেরিফাইড): ${receipt.receiptNo}`);
                  }}
                >
                  📥 রসিদ ডাউনলোড (PDF)
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Online Payment Checkout Modal (Disclosing Convenience Charges Beforehand) */}
      <Modal
        isOpen={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        title="অনলাইন পেমেন্ট গেটওয়ে"
        size="md"
      >
        <div className="space-y-4">
          {checkoutError && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl"
            >
              {checkoutError}
            </div>
          )}

          <p className="text-xs text-slate-600">
            শিক্ষার্থী: <span className="font-bold text-slate-900">{activeChild.nameBn}</span> (
            {activeChild.level})
          </p>

          <Select
            label="পেমেন্ট গেটওয়ে নির্বাচন করুন"
            value={selectedGateway}
            onChange={(e) => setSelectedGateway(e.target.value as any)}
            options={[
              { value: 'BKASH', label: 'বিকাশ (bKash Payment Gateway - 1.5% চার্জ)' },
              { value: 'NAGAD', label: 'নগদ (Nagad Payment Gateway - 1.2% চার্জ)' },
              {
                value: 'SSLCOMMERZ',
                label: 'ভিসা/মাস্টারকার্ড ও ইন্টারনেট ব্যাংকিং (SSLCommerz - 2.0% চার্জ)',
              },
            ]}
          />

          {/* Breakdown with charge shown beforehand */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>মূল ফি পরিমাণ:</span>
              <span className="font-mono font-bold text-slate-900">
                ৳ {(baseAmountPoisha / 100).toLocaleString('bn-BD')}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                গেটওয়ে সার্ভিস চার্জ (
                {selectedGateway === 'BKASH'
                  ? '১.৫%'
                  : selectedGateway === 'NAGAD'
                    ? '১.২%'
                    : '২.০%'}
                ):
              </span>
              <span className="font-mono text-amber-700">
                ৳ {(surchargePoisha / 100).toLocaleString('bn-BD')}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-slate-900">
              <span>সর্বমোট প্রদেয়:</span>
              <span className="font-mono text-brand-primary text-base">
                ৳ {(totalChargePoisha / 100).toLocaleString('bn-BD')}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-blue-50 p-2.5 rounded-lg border border-blue-200 text-blue-900">
            🔒 বাংলাদেশ ব্যাংকের পিএসও নির্দেশিকা অনুযায়ী চার্জ পূর্বাহ্নে প্রদর্শিত। পেমেন্ট সম্পূর্ণ এনক্রিপ্টেড।
          </div>

          <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
            <Button type="button" variant="outline" onClick={() => setShowCheckoutModal(false)}>
              বাতিল
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={isProcessingPayment}
              onClick={handleInitiateOnlinePayment}
            >
              পেমেন্ট করতে এগিয়ে যান →
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
