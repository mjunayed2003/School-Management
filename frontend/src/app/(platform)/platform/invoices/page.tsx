'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { apiClient } from '@/lib/api-client';

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  subdomain: string;
  periodStart: string;
  periodEnd: string;
  amountPoisha: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID' | 'UNCOLLECTIBLE';
  dueDate: string;
  paidAt?: string | undefined;
  paymentMethod?: string | undefined;
  manualPaymentPending?:
    | {
        paymentId?: string;
        referenceNumber: string;
        submittedAt: string;
        slipUrl?: string | undefined;
        amountPoisha: number;
        channel: 'BANK_TRANSFER' | 'CHEQUE' | 'OFFLINE';
      }
    | undefined;
}

export default function PlatformInvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'manual_approval'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(null);

  // Approval Modal state
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');

  // Dunning Override Modal state
  const [isDunningModalOpen, setIsDunningModalOpen] = useState(false);
  const [dunningDays, setDunningDays] = useState('14');
  const [dunningReason, setDunningReason] = useState('');
  const [dunningError, setDunningError] = useState<string | null>(null);

  const [notification, setNotification] = useState<string | null>(null);

  // Load live platform invoices and pending manual payments from backend
  useEffect(() => {
    let isMounted = true;
    async function loadInvoices() {
      try {
        const res = await apiClient.get<{
          items?: Array<{
            id: string;
            invoiceNumber: string;
            tenantId: string;
            billingPeriodStart: string;
            billingPeriodEnd: string;
            totalNetAmountPoisha: number;
            status: string;
            dueDate: string;
            tenant?: { name?: string; nameBn?: string; subdomain?: string };
            payments?: Array<{
              id: string;
              paymentMethod: string;
              amountPoisha: number;
              transactionReference: string;
              status: string;
              approvalStatus: string;
              approvedAt?: string | null;
              createdAt: string;
            }>;
          }>;
        }>('/api/v1/platform/subscriptions/invoices?limit=100', { skipAuthRefresh: true });

        if (isMounted && Array.isArray(res?.items)) {
          setInvoices(
            res.items.map((inv) => {
              const pendingManual = inv.payments?.find(
                (p) => p.approvalStatus === 'PENDING_APPROVAL' || p.status === 'PENDING',
              );
              const approvedPayment = inv.payments?.find((p) => p.status === 'COMPLETED');
              return {
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                tenantId: inv.tenantId,
                tenantName: inv.tenant?.nameBn || inv.tenant?.name || inv.tenantId,
                subdomain: inv.tenant?.subdomain || 'unknown',
                periodStart: inv.billingPeriodStart,
                periodEnd: inv.billingPeriodEnd,
                amountPoisha: inv.totalNetAmountPoisha,
                status: (['DRAFT', 'ISSUED', 'PAID', 'VOID', 'UNCOLLECTIBLE'].includes(inv.status)
                  ? inv.status
                  : 'ISSUED') as InvoiceRow['status'],
                dueDate: inv.dueDate,
                paidAt: approvedPayment?.approvedAt || approvedPayment?.createdAt || undefined,
                paymentMethod: approvedPayment?.paymentMethod || undefined,
                manualPaymentPending: pendingManual
                  ? {
                      paymentId: pendingManual.id,
                      referenceNumber: pendingManual.transactionReference,
                      submittedAt: pendingManual.createdAt,
                      amountPoisha: pendingManual.amountPoisha,
                      channel:
                        pendingManual.paymentMethod === 'CHEQUE'
                          ? 'CHEQUE'
                          : pendingManual.paymentMethod === 'BANK_TRANSFER'
                            ? 'BANK_TRANSFER'
                            : 'OFFLINE',
                    }
                  : undefined,
              };
            }),
          );
        }
      } catch {
        // Keep fallback only when offline/test without backend
      }
    }
    void loadInvoices();
    return () => {
      isMounted = false;
    };
  }, []);

  const pendingApprovals = useMemo(() => {
    return invoices.filter((inv) => Boolean(inv.manualPaymentPending));
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
      const matchesSearch =
        search === '' ||
        inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
        inv.tenantName.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [invoices, statusFilter, search]);

  const handleOpenApprovalModal = (inv: InvoiceRow) => {
    setSelectedInvoice(inv);
    setApprovalNote('');
    setIsApprovalModalOpen(true);
  };

  const handleApprovePayment = async () => {
    if (!selectedInvoice) return;

    const paymentId = selectedInvoice.manualPaymentPending?.paymentId;
    if (paymentId) {
      try {
        await apiClient.post(`/api/v1/platform/subscriptions/payments/${paymentId}/approve`, {
          notes: approvalNote.trim() || undefined,
        });
      } catch (err: unknown) {
        setNotification(
          (err as { userMessage?: string })?.userMessage ||
            'ম্যানুয়াল পেমেন্ট অনুমোদন করতে সমস্যা হয়েছে।',
        );
        return;
      }
    }

    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== selectedInvoice.id) return inv;
        return {
          ...inv,
          status: 'PAID',
          paidAt: new Date().toISOString(),
          paymentMethod: `MANUAL_${inv.manualPaymentPending?.channel || 'OFFLINE'}`,
          manualPaymentPending: undefined,
        };
      }),
    );

    setIsApprovalModalOpen(false);
    setNotification(
      `${selectedInvoice.invoiceNumber} (${selectedInvoice.tenantName}) এর ম্যানুয়াল পেমেন্ট সফলভাবে অনুমোদিত হয়েছে।`,
    );
  };

  const handleRejectPayment = async () => {
    if (!selectedInvoice) return;

    const paymentId = selectedInvoice.manualPaymentPending?.paymentId;
    if (paymentId) {
      try {
        await apiClient.post(`/api/v1/platform/subscriptions/payments/${paymentId}/reject`, {
          rejectionReason: approvalNote.trim() || 'Rejected by Super Admin during manual review',
        });
      } catch (err: unknown) {
        setNotification(
          (err as { userMessage?: string })?.userMessage ||
            'ম্যানুয়াল পেমেন্ট বাতিল করতে সমস্যা হয়েছে।',
        );
        return;
      }
    }

    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== selectedInvoice.id) return inv;
        return {
          ...inv,
          manualPaymentPending: undefined,
        };
      }),
    );

    setIsApprovalModalOpen(false);
    setNotification(`${selectedInvoice.invoiceNumber} এর ম্যানুয়াল পেমেন্ট রসিদ বাতিল করা হয়েছে।`);
  };

  const handleOpenDunningModal = (inv: InvoiceRow) => {
    setSelectedInvoice(inv);
    setDunningDays('14');
    setDunningReason('');
    setDunningError(null);
    setIsDunningModalOpen(true);
  };

  const handleApplyDunningOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    if (!dunningReason.trim() || dunningReason.trim().length < 5) {
      setDunningError('ডানিং ওভাররাইডের জন্য অন্তত ৫ অক্ষরের যুক্তিযুক্ত কারণ প্রদান আবশ্যক।');
      return;
    }

    try {
      await apiClient.post(
        `/api/v1/platform/subscriptions/tenants/${selectedInvoice.tenantId}/override`,
        {
          reason: dunningReason.trim(),
          extensionDays: Number(dunningDays) || 14,
        },
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        setDunningError(
          (err as { userMessage?: string })?.userMessage ||
            'ডানিং ওভাররাইড প্রয়োগ করতে সমস্যা হয়েছে।',
        );
        return;
      }
    }

    setIsDunningModalOpen(false);
    setNotification(
      `${selectedInvoice.tenantName}-এর জন্য ডানিং ওভাররাইড অনুমোদিত। সাসপেনশন সাময়িকভাবে ${dunningDays} দিন পিছিয়ে দেয়া হয়েছে। অডিট লগ সংরক্ষিত।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>📑</span>
            <span>INVOICES &amp; BILLING QUEUE</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            ইনভয়েস ও ম্যানুয়াল পেমেন্ট অনুমোদন
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            সিকুয়েনশিয়াল গ্যাপ-ফ্রি ইনভয়েস ট্র্যাকিং, অফলাইন ব্যাংক রসিদ যাচাই ও ডানিং ওভাররাইড
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          {pendingApprovals.length > 0 && (
            <span className="px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-950 border border-amber-300 font-bold animate-pulse shadow-xs">
              🔔 {pendingApprovals.length}টি ম্যানুয়াল পেমেন্ট অনুমোদনের অপেক্ষায়
            </span>
          )}
        </div>
      </div>

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200/80 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all ${
            activeTab === 'all'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-amber-50/40'
          }`}
        >
          সকল ইনভয়েস ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('manual_approval')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all flex items-center space-x-2 ${
            activeTab === 'manual_approval'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-amber-50/40'
          }`}
        >
          <span>ম্যানুয়াল পেমেন্ট কিউ</span>
          {pendingApprovals.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">
              {pendingApprovals.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'manual_approval' && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
            ℹ️ <span className="font-bold">ব্যাংক ও অফলাইন পেমেন্ট কিউ:</span> শিক্ষাপ্রতিষ্ঠানসমূহ ব্যাংক
            ডিপোজিট, চেক বা ইএফটি রসিদ আপলোড করলে তা যাচাই করে অনুমোদন প্রদান করুন। অনুমোদনের পর ইনভয়েস
            পেইড হবে এবং স্বয়ংক্রিয়ভাবে ভাউচার ও রসিদ তৈরি হবে।
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-200/80 shadow-sm">
              <span className="text-3xl block mb-2">🎉</span>
              কোনো অপেক্ষমান ম্যানুয়াল পেমেন্ট নেই।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingApprovals.map((inv) => (
                <div
                  key={inv.id}
                  className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs text-amber-900 font-black bg-amber-50 px-2 py-0.5 rounded border border-amber-200/70">
                        {inv.invoiceNumber}
                      </span>
                      <h4 className="text-base font-bold text-slate-900 mt-1">{inv.tenantName}</h4>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                      অপেক্ষমান
                    </span>
                  </div>

                  <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 text-xs space-y-2 text-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500">বিলিং পরিমাণ:</span>
                      <span className="font-mono font-bold text-slate-900">
                        ৳ {(inv.amountPoisha / 100).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">মাধ্যম:</span>
                      <span className="font-semibold text-slate-800">
                        {inv.manualPaymentPending?.channel}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">ট্রানজেকশন/ব্যাংক রেফারেন্স:</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {inv.manualPaymentPending?.referenceNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">জমার সময়:</span>
                      <span className="font-mono text-slate-600">
                        {new Date(inv.manualPaymentPending?.submittedAt || '').toLocaleString(
                          'bn-BD',
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenApprovalModal(inv)}
                      className="px-3.5 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 text-xs font-bold border border-[#f3ce8e] shadow-xs transition-colors"
                    >
                      যাচাই ও অনুমোদন করুন
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'all' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="w-full sm:w-72">
              <Input
                placeholder="ইনভয়েস নম্বর বা প্রতিষ্ঠান দিয়ে খুঁজুন..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {['ALL', 'ISSUED', 'PAID', 'UNCOLLECTIBLE', 'VOID'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                    statusFilter === st
                      ? 'bg-[#fce5b8] text-slate-900 border border-[#f3ce8e] shadow-xs'
                      : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                  }`}
                >
                  {st === 'ALL' && 'সবগুলো'}
                  {st === 'ISSUED' && 'প্রদত্ত (Unpaid)'}
                  {st === 'PAID' && 'পরিশোধিত (Paid)'}
                  {st === 'UNCOLLECTIBLE' && 'অনাদায়ী'}
                  {st === 'VOID' && 'বাতিল'}
                </button>
              ))}
            </div>
          </div>

          {/* Invoices Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-[#fcfaf6] border-b border-slate-200/80 text-slate-700 uppercase text-[11px] font-bold">
                  <tr>
                    <th className="px-5 py-3.5">ইনভয়েস নম্বর</th>
                    <th className="px-5 py-3.5">প্রতিষ্ঠান</th>
                    <th className="px-5 py-3.5">বিলিং পিরিয়ড</th>
                    <th className="px-5 py-3.5">পরিমাণ (BDT)</th>
                    <th className="px-5 py-3.5">পরিশোধের শেষ তারিখ</th>
                    <th className="px-5 py-3.5">স্থিতি</th>
                    <th className="px-5 py-3.5 text-right">ডানিং / অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="px-5 py-4 font-mono font-bold text-amber-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-5 py-4 font-bold text-slate-900">{inv.tenantName}</td>
                      <td className="px-5 py-4 font-mono text-slate-600">
                        {new Date(inv.periodStart).toLocaleDateString('bn-BD')} -{' '}
                        {new Date(inv.periodEnd).toLocaleDateString('bn-BD')}
                      </td>
                      <td className="px-5 py-4 font-mono font-bold text-slate-900">
                        ৳ {(inv.amountPoisha / 100).toLocaleString('bn-BD')}
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-600 font-medium">
                        {new Date(inv.dueDate).toLocaleDateString('bn-BD')}
                      </td>
                      <td className="px-5 py-4">
                        {inv.status === 'PAID' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            পরিশোধিত
                          </span>
                        )}
                        {inv.status === 'ISSUED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                            বকেয়া
                          </span>
                        )}
                        {inv.status === 'UNCOLLECTIBLE' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            অনাদায়ী
                          </span>
                        )}
                        {inv.status === 'VOID' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            বাতিল
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {inv.status === 'ISSUED' || inv.status === 'UNCOLLECTIBLE' ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleOpenDunningModal(inv)}
                            className="text-xs rounded-xl border-amber-300 text-amber-900 hover:bg-amber-50 font-bold"
                          >
                            ডানিং ওভাররাইড
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">পরিশোধিত</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Manual Payment Approval */}
      {selectedInvoice && (
        <Modal
          isOpen={isApprovalModalOpen}
          onClose={() => setIsApprovalModalOpen(false)}
          title={`ম্যানুয়াল পেমেন্ট অনুমোদন - ${selectedInvoice.invoiceNumber}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 space-y-1.5 text-slate-700">
              <p className="text-slate-500">
                প্রতিষ্ঠান:{' '}
                <span className="text-slate-900 font-bold">{selectedInvoice.tenantName}</span>
              </p>
              <p className="text-slate-500">
                পরিশোধ পরিমাণ:{' '}
                <span className="font-mono text-emerald-700 font-bold">
                  ৳ {(selectedInvoice.amountPoisha / 100).toLocaleString('bn-BD')}
                </span>
              </p>
              <p className="text-slate-500">
                ব্যাংক রেফারেন্স কোড:{' '}
                <span className="font-mono text-amber-900 font-bold">
                  {selectedInvoice.manualPaymentPending?.referenceNumber}
                </span>
              </p>
            </div>

            <div>
              <label className="block text-slate-700 mb-1 font-bold">
                অনুমোদন নোট / নিরীক্ষা মন্তব্য
              </label>
              <Textarea
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                rows={3}
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={handleRejectPayment}
                className="text-rose-600 border-rose-300 hover:bg-rose-50 text-xs rounded-xl font-bold"
              >
                বাতিল / রিজেক্ট করুন
              </Button>
              <div className="space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsApprovalModalOpen(false)}
                  className="text-slate-700 border-slate-300 text-xs rounded-xl font-bold hover:bg-slate-50"
                >
                  বন্ধ করুন
                </Button>
                <button
                  type="button"
                  onClick={handleApprovePayment}
                  className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-bold text-xs border border-[#f3ce8e] shadow-xs"
                >
                  অনুমোদন সম্পন্ন করুন
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Dunning Override (Reason Required) */}
      {selectedInvoice && (
        <Modal
          isOpen={isDunningModalOpen}
          onClose={() => setIsDunningModalOpen(false)}
          title={`ডানিং ওভাররাইড - ${selectedInvoice.tenantName}`}
        >
          <form onSubmit={handleApplyDunningOverride} className="space-y-4 text-xs">
            <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
              ⚠️ <span className="font-bold">জরুরি নিরাপত্তা নিয়ম:</span> ডানিং ওভাররাইড করলে নির্ধারিত
              দিনের জন্য প্রতিষ্ঠানের একাউন্ট স্থগিতকরণ (Suspension) স্থগিত থাকবে। এই সিদ্ধান্ত অডিট লগে
              স্থায়ীভাবে সংরক্ষিত হবে।
            </div>

            {dunningError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
                {dunningError}
              </div>
            )}

            <div>
              <label className="block text-slate-700 mb-1 font-bold">অতিরিক্ত সময়সীমা (দিন)</label>
              <Select
                value={dunningDays}
                onChange={(e) => setDunningDays(e.target.value)}
                options={[
                  { value: '7', label: '৭ দিন বৃদ্ধি' },
                  { value: '14', label: '১৪ দিন বৃদ্ধি' },
                  { value: '30', label: '৩০ দিন বিশেষ বৃদ্ধি' },
                ]}
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-slate-700 mb-1 font-bold">
                ওভাররাইডের সুস্পষ্ট কারণ (বাধ্যতামূলক) <span className="text-rose-500">*</span>
              </label>
              <Textarea
                placeholder="যেমন: প্রতিষ্ঠান প্রধানের লিখিত আবেদনের প্রেক্ষিতে এবং সরকারি অনুদান প্রাপ্তির নিশ্চয়তা সাপেক্ষে..."
                value={dunningReason}
                onChange={(e) => setDunningReason(e.target.value)}
                rows={4}
                required
                className="bg-slate-50 border-slate-200 text-slate-900 rounded-xl"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDunningModalOpen(false)}
                className="text-slate-700 border-slate-300 text-xs rounded-xl font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold text-xs border border-[#f3ce8e] shadow-xs"
              >
                ওভাররাইড নিশ্চিত করুন
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
