'use client';

import React, { useEffect, useState } from 'react';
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
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [activeTab, setActiveTab] = useState<'due' | 'history'>('due');
  const [dueInvoices, setDueInvoices] = useState<DueInvoice[]>([]);
  const [paidHistory, setPaidHistory] = useState<PaidReceipt[]>([]);
  const [isLoadingFees, setIsLoadingFees] = useState(false);

  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<'BKASH' | 'NAGAD' | 'SSLCOMMERZ'>('BKASH');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeChild) return;
    let active = true;
    async function loadFees() {
      setIsLoadingFees(true);
      try {
        const res = await apiClient.get<{
          data?: Array<{
            id: string;
            invoiceNumber?: string;
            invoiceNo?: string;
            billingMonth?: string;
            period?: string;
            dueDate?: string;
            status?: string;
            totalAmount?: number;
            paidAmount?: number;
            dueAmount?: number;
            items?: Array<{ name?: string; description?: string; amount?: number }>;
            payments?: Array<{
              id: string;
              receiptNumber?: string;
              amount?: number;
              method?: string;
              paidAt?: string;
            }>;
          }>;
        }>(`/api/v1/finance/reports/due-list?studentId=${encodeURIComponent(activeChild!.id)}`);

        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        const dues: DueInvoice[] = [];
        const receipts: PaidReceipt[] = [];

        for (const inv of rows) {
          const duePoisha =
            inv.dueAmount ?? Math.max(0, (inv.totalAmount ?? 0) - (inv.paidAmount ?? 0));
          if (duePoisha > 0 && inv.status !== 'PAID') {
            dues.push({
              id: inv.id,
              invoiceNo: inv.invoiceNumber || inv.invoiceNo || inv.id.slice(0, 8),
              period: inv.billingMonth || inv.period || '-',
              dueDate: inv.dueDate
                ? new Date(inv.dueDate).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })
                : '-',
              heads: (inv.items ?? []).map((it) => ({
                name: it.name || it.description || 'ফি',
                amountPoisha: it.amount ?? 0,
              })),
              totalDuePoisha: duePoisha,
            });
          }
          for (const p of inv.payments ?? []) {
            receipts.push({
              id: p.id,
              receiptNo: p.receiptNumber || p.id.slice(0, 8),
              invoiceNo: inv.invoiceNumber || inv.invoiceNo || '-',
              period: inv.billingMonth || inv.period || '-',
              amountPoisha: p.amount ?? 0,
              paymentMethod: p.method || 'Online',
              paidAt: p.paidAt
                ? new Date(p.paidAt).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })
                : '-',
            });
          }
        }
        setDueInvoices(dues);
        setPaidHistory(receipts);
      } catch {
        if (active) {
          setDueInvoices([]);
          setPaidHistory([]);
        }
      } finally {
        if (active) setIsLoadingFees(false);
      }
    }
    void loadFees();
    return () => {
      active = false;
    };
  }, [activeChild]);

  if (isChildLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো তথ্য নেই।</div>;
  }

  const baseAmountPoisha = dueInvoices.reduce((acc, inv) => acc + inv.totalDuePoisha, 0);
  const gatewayRate =
    selectedGateway === 'BKASH' ? 0.015 : selectedGateway === 'NAGAD' ? 0.012 : 0.02;
  const surchargePoisha = Math.round(baseAmountPoisha * gatewayRate);
  const totalChargePoisha = baseAmountPoisha + surchargePoisha;

  const handleInitiateOnlinePayment = async () => {
    if (dueInvoices.length === 0) return;
    setIsProcessingPayment(true);
    setCheckoutError(null);
    try {
      const res = await apiClient.post<{ redirectUrl?: string }>('/api/v1/payments/initiate', {
        invoiceIds: dueInvoices.map((i) => i.id),
        gateway: selectedGateway,
        childId: activeChild.id,
      });

      if (res?.redirectUrl) {
        window.location.href = res.redirectUrl;
      } else {
        setCheckoutError('পেমেন্ট গেটওয়ে থেকে কোনো রিডাইরেক্ট লিংক পাওয়া যায়নি।');
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setCheckoutError(err.userMessage);
      } else {
        setCheckoutError('অনলাইন পেমেন্ট শুরু করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।');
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
          {isLoadingFees ? (
            <p className="p-6 text-center text-xs text-slate-400">ফি তালিকা লোড হচ্ছে...</p>
          ) : dueInvoices.length > 0 ? (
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

                <div className="space-y-2 text-xs">
                  {invoice.heads.length > 0 && (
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
                  )}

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
          {isLoadingFees ? (
            <p className="p-6 text-center text-xs text-slate-400">রসিদ লোড হচ্ছে...</p>
          ) : paidHistory.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
              <p className="text-xs text-slate-500">এখনও কোনো পরিশোধিত রসিদ পাওয়া যায়নি।</p>
            </div>
          ) : (
            paidHistory.map((receipt) => (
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
                      window.open(
                        `/api/v1/finance/payments/${encodeURIComponent(receipt.id)}/receipt-pdf`,
                        '_blank',
                        'noopener,noreferrer',
                      );
                    }}
                  >
                    📥 রসিদ ডাউনলোড (PDF)
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Online Payment Checkout Modal */}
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
            onChange={(e) => setSelectedGateway(e.target.value as 'BKASH' | 'NAGAD' | 'SSLCOMMERZ')}
            options={[
              { value: 'BKASH', label: 'বিকাশ (bKash Payment Gateway - 1.5% চার্জ)' },
              { value: 'NAGAD', label: 'নগদ (Nagad Payment Gateway - 1.2% চার্জ)' },
              {
                value: 'SSLCOMMERZ',
                label: 'ভিসা/মাস্টারকার্ড ও ইন্টারনেট ব্যাংকিং (SSLCommerz - 2.0% চার্জ)',
              },
            ]}
          />

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>মূল ফি পরিমাণ:</span>
              <span className="font-mono font-bold text-slate-900">
                ৳ {(baseAmountPoisha / 100).toLocaleString('bn-BD')}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>গেটওয়ে সার্ভিস চার্জ:</span>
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
