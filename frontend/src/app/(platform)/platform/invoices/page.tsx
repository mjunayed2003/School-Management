'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';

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
  manualPaymentPending?: {
    referenceNumber: string;
    submittedAt: string;
    slipUrl?: string | undefined;
    amountPoisha: number;
    channel: 'BANK_TRANSFER' | 'CHEQUE' | 'OFFLINE';
  } | undefined;
}

const INITIAL_INVOICES: InvoiceRow[] = [
  {
    id: 'inv-101',
    invoiceNumber: 'INV-2026-0001',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    subdomain: 'dhaka-ideal',
    periodStart: '2026-11-01T00:00:00Z',
    periodEnd: '2026-11-30T00:00:00Z',
    amountPoisha: 5000000,
    status: 'PAID',
    dueDate: '2026-11-10T00:00:00Z',
    paidAt: '2026-11-05T14:22:00Z',
    paymentMethod: 'SSLCOMMERZ_BKASH',
  },
  {
    id: 'inv-102',
    invoiceNumber: 'INV-2026-0002',
    tenantId: 't-1002',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    subdomain: 'darul-uloom',
    periodStart: '2026-11-01T00:00:00Z',
    periodEnd: '2026-11-30T00:00:00Z',
    amountPoisha: 2100000,
    status: 'ISSUED',
    dueDate: '2026-11-10T00:00:00Z',
    manualPaymentPending: {
      referenceNumber: 'IBBL-TRX-984210',
      submittedAt: '2026-11-12T11:30:00Z',
      amountPoisha: 2100000,
      channel: 'BANK_TRANSFER',
    },
  },
  {
    id: 'inv-103',
    invoiceNumber: 'INV-2026-0003',
    tenantId: 't-1003',
    tenantName: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    subdomain: 'dhaka-poly',
    periodStart: '2026-11-01T00:00:00Z',
    periodEnd: '2026-11-30T00:00:00Z',
    amountPoisha: 8400000,
    status: 'PAID',
    dueDate: '2026-11-10T00:00:00Z',
    paidAt: '2026-11-08T09:15:00Z',
    paymentMethod: 'BANK_EFT',
  },
  {
    id: 'inv-104',
    invoiceNumber: 'INV-2026-0004',
    tenantId: 't-1004',
    tenantName: 'উত্তরপাড়া মডেল কিন্ডারগার্টেন',
    subdomain: 'uttorpara-kg',
    periodStart: '2026-10-01T00:00:00Z',
    periodEnd: '2026-10-31T00:00:00Z',
    amountPoisha: 300000,
    status: 'UNCOLLECTIBLE',
    dueDate: '2026-10-10T00:00:00Z',
  },
  {
    id: 'inv-105',
    invoiceNumber: 'INV-2026-0005',
    tenantId: 't-1005',
    tenantName: 'নোভা ক্যাডেট একাডেমি',
    subdomain: 'nova-cadet',
    periodStart: '2026-11-01T00:00:00Z',
    periodEnd: '2026-11-30T00:00:00Z',
    amountPoisha: 800000,
    status: 'ISSUED',
    dueDate: '2026-11-10T00:00:00Z',
  },
];

export default function PlatformInvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>(INITIAL_INVOICES);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'manual_approval'>('all');

  // Manual payment modal state
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(null);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');
  const [isDunningModalOpen, setIsDunningModalOpen] = useState(false);
  const [dunningReason, setDunningReason] = useState('');
  const [dunningDays, setDunningDays] = useState('14');
  const [dunningError, setDunningError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const pendingApprovals = useMemo(
    () => invoices.filter((inv) => inv.manualPaymentPending),
    [invoices],
  );

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
      const matchesSearch =
        search.trim() === '' ||
        inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
        inv.tenantName.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [invoices, statusFilter, search]);

  const handleOpenApprovalModal = (inv: InvoiceRow) => {
    setSelectedInvoice(inv);
    setApprovalNote('ব্যাংক স্টেটমেন্ট ও রসিদ যাচাইপূর্বক অনুমোদন করা হলো।');
    setIsApprovalModalOpen(true);
  };

  const handleApprovePayment = () => {
    if (!selectedInvoice) return;
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === selectedInvoice.id) {
          return {
            ...inv,
            status: 'PAID',
            paidAt: new Date().toISOString(),
            paymentMethod: `MANUAL_${selectedInvoice.manualPaymentPending?.channel || 'BANK'}`,
            manualPaymentPending: undefined,
          };
        }
        return inv;
      }),
    );
    setIsApprovalModalOpen(false);
    setNotification(
      `ইনভয়েস ${selectedInvoice.invoiceNumber} (${selectedInvoice.tenantName})-এর ম্যানুয়াল পেমেন্ট অনুমোদিত ও পরিশোধিত হিসেবে চিহ্নিত হয়েছে।`,
    );
  };

  const handleRejectPayment = () => {
    if (!selectedInvoice) return;
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === selectedInvoice.id) {
          return {
            ...inv,
            manualPaymentPending: undefined,
          };
        }
        return inv;
      }),
    );
    setIsApprovalModalOpen(false);
    setNotification(
      `ইনভয়েস ${selectedInvoice.invoiceNumber}-এর ম্যানুয়াল পেমেন্ট বাতিল করা হয়েছে। প্রতিষ্ঠানটিকে পুনরায় পরিশোধ করতে নোটিফিকেশন পাঠানো হয়েছে।`,
    );
  };

  const handleOpenDunningModal = (inv: InvoiceRow) => {
    setSelectedInvoice(inv);
    setDunningReason('');
    setDunningError(null);
    setIsDunningModalOpen(true);
  };

  const handleApplyDunningOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dunningReason.trim()) {
      setDunningError('ডানিং ওভাররাইডের জন্য সুস্পষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।');
      return;
    }
    if (!selectedInvoice) return;

    setIsDunningModalOpen(false);
    setNotification(
      `${selectedInvoice.tenantName}-এর জন্য ডানিং ওভাররাইড অনুমোদিত। সাসপেনশন সাময়িকভাবে ${dunningDays} দিন পিছিয়ে দেয়া হয়েছে। অডিট লগ সংরক্ষিত।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">ইনভয়েস ও ম্যানুয়াল পেমেন্ট অনুমোদন</h2>
          <p className="text-xs text-slate-400 mt-1">
            সিকুয়েনশিয়াল গ্যাপ-ফ্রি ইনভয়েস ট্র্যাকিং, অফলাইন ব্যাংক রসিদ যাচাই ও ডানিং ওভাররাইড
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          {pendingApprovals.length > 0 && (
            <span className="px-3 py-1.5 rounded-lg bg-amber-950 text-amber-300 border border-amber-800 font-semibold animate-pulse">
              🔔 {pendingApprovals.length}টি ম্যানুয়াল পেমেন্ট অনুমোদনের অপেক্ষায়
            </span>
          )}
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

      {/* Tabs */}
      <div className="flex border-b border-slate-800 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors ${
            activeTab === 'all'
              ? 'bg-slate-800 text-white border-b-2 border-indigo-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          সকল ইনভয়েস ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('manual_approval')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center space-x-1.5 ${
            activeTab === 'manual_approval'
              ? 'bg-slate-800 text-white border-b-2 border-indigo-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>ম্যানুয়াল পেমেন্ট কিউ</span>
          {pendingApprovals.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px]">
              {pendingApprovals.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'manual_approval' && (
        <div className="space-y-4">
          <div className="p-4 bg-indigo-950/40 border border-indigo-900/60 rounded-xl text-indigo-200 text-xs leading-relaxed">
            ℹ️ <span className="font-bold">ব্যাংক ও অফলাইন পেমেন্ট কিউ:</span> শিক্ষাপ্রতিষ্ঠানসমূহ
            ব্যাংক ডিপোজিট, চেক বা ইএফটি রসিদ আপলোড করলে তা যাচাই করে অনুমোদন প্রদান করুন। অনুমোদনের পর
            ইনভয়েস পেইড হবে এবং স্বয়ংক্রিয়ভাবে ভাউচার ও রসিদ তৈরি হবে।
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="p-12 text-center text-slate-400 bg-slate-950 rounded-2xl border border-slate-800">
              <span className="text-3xl block mb-2">🎉</span>
              কোনো অপেক্ষমান ম্যানুয়াল পেমেন্ট নেই।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingApprovals.map((inv) => (
                <div
                  key={inv.id}
                  className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs text-indigo-400 font-bold">
                        {inv.invoiceNumber}
                      </span>
                      <h4 className="text-sm font-bold text-white mt-0.5">{inv.tenantName}</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                      অপেক্ষমান
                    </span>
                  </div>

                  <div className="p-3 bg-slate-900 rounded-lg text-xs space-y-1.5 text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">বিলিং পরিমাণ:</span>
                      <span className="font-mono font-bold text-white">
                        ৳ {(inv.amountPoisha / 100).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">মাধ্যম:</span>
                      <span className="font-medium text-slate-200">
                        {inv.manualPaymentPending?.channel}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">ট্রানজেকশন/ব্যাংক রেফারেন্স:</span>
                      <span className="font-mono font-semibold text-emerald-400">
                        {inv.manualPaymentPending?.referenceNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">জমার সময়:</span>
                      <span className="font-mono text-slate-400">
                        {new Date(inv.manualPaymentPending?.submittedAt || '').toLocaleString('bn-BD')}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleOpenApprovalModal(inv)}
                      className="text-xs h-8 border-indigo-800 hover:bg-indigo-950 text-indigo-300"
                    >
                      যাচাই ও অনুমোদন করুন
                    </Button>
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
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="w-full sm:w-72">
              <Input
                placeholder="ইনভয়েস নম্বর বা প্রতিষ্ঠান দিয়ে খুঁজুন..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {['ALL', 'ISSUED', 'PAID', 'UNCOLLECTIBLE', 'VOID'].map((st) => (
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
                  {st === 'ISSUED' && 'প্রদত্ত (Unpaid)'}
                  {st === 'PAID' && 'পরিশোধিত (Paid)'}
                  {st === 'UNCOLLECTIBLE' && 'অনাদায়ী'}
                  {st === 'VOID' && 'বাতিল'}
                </button>
              ))}
            </div>
          </div>

          {/* Invoices Table */}
          <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">ইনভয়েস নম্বর</th>
                    <th className="px-4 py-3">প্রতিষ্ঠান</th>
                    <th className="px-4 py-3">বিলিং পিরিয়ড</th>
                    <th className="px-4 py-3">পরিমাণ (BDT)</th>
                    <th className="px-4 py-3">পরিশোধের শেষ তারিখ</th>
                    <th className="px-4 py-3">স্থিতি</th>
                    <th className="px-4 py-3 text-right">ডানিং / অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3 font-mono font-bold text-indigo-400">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">{inv.tenantName}</td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {new Date(inv.periodStart).toLocaleDateString('bn-BD')} -{' '}
                        {new Date(inv.periodEnd).toLocaleDateString('bn-BD')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-white">
                        ৳ {(inv.amountPoisha / 100).toLocaleString('bn-BD')}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {new Date(inv.dueDate).toLocaleDateString('bn-BD')}
                      </td>
                      <td className="px-4 py-3">
                        {inv.status === 'PAID' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                            পরিশোধিত
                          </span>
                        )}
                        {inv.status === 'ISSUED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                            বকেয়া
                          </span>
                        )}
                        {inv.status === 'UNCOLLECTIBLE' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">
                            অনাদায়ী
                          </span>
                        )}
                        {inv.status === 'VOID' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-slate-400 border border-slate-800">
                            বাতিল
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {inv.status === 'ISSUED' || inv.status === 'UNCOLLECTIBLE' ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleOpenDunningModal(inv)}
                            className="text-[11px] h-7 border-amber-800 hover:bg-amber-950/60 text-amber-300"
                          >
                            ডানিং ওভাররাইড
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-500 font-mono">পরিশোধিত</span>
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
            <div className="p-3 bg-slate-900 rounded-lg space-y-1.5">
              <p className="text-slate-400">প্রতিষ্ঠান: <span className="text-white font-bold">{selectedInvoice.tenantName}</span></p>
              <p className="text-slate-400">পরিশোধ পরিমাণ: <span className="font-mono text-emerald-400 font-bold">৳ {(selectedInvoice.amountPoisha / 100).toLocaleString('bn-BD')}</span></p>
              <p className="text-slate-400">ব্যাংক রেফারেন্স কোড: <span className="font-mono text-indigo-400 font-bold">{selectedInvoice.manualPaymentPending?.referenceNumber}</span></p>
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">অনুমোদন নোট / নিরীক্ষা মন্তব্য</label>
              <Textarea
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={handleRejectPayment}
                className="text-rose-400 border-rose-800 hover:bg-rose-950 text-xs"
              >
                বাতিল / রিজেক্ট করুন
              </Button>
              <div className="space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsApprovalModalOpen(false)}
                  className="text-slate-300 border-slate-700 text-xs"
                >
                  বন্ধ করুন
                </Button>
                <Button
                  type="button"
                  onClick={handleApprovePayment}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                >
                  অনুমোদন সম্পন্ন করুন
                </Button>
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
            <div className="p-3 bg-amber-950/40 border border-amber-900/60 rounded-xl text-amber-200 text-[11px] leading-relaxed">
              ⚠️ <span className="font-bold">জরুরি নিরাপত্তা নিয়ম:</span> ডানিং ওভাররাইড করলে নির্ধারিত
              দিনের জন্য প্রতিষ্ঠানের একাউন্ট স্থগিতকরণ (Suspension) স্থগিত থাকবে। এই সিদ্ধান্ত অডিট লগে
              স্থায়ীভাবে সংরক্ষিত হবে।
            </div>

            {dunningError && (
              <div className="p-2.5 bg-rose-950 border border-rose-800 rounded-lg text-rose-300 text-xs">
                {dunningError}
              </div>
            )}

            <div>
              <label className="block text-slate-300 mb-1 font-medium">অতিরিক্ত সময়সীমা (দিন)</label>
              <Select
                value={dunningDays}
                onChange={(e) => setDunningDays(e.target.value)}
                options={[
                  { value: '7', label: '৭ দিন বৃদ্ধি' },
                  { value: '14', label: '১৪ দিন বৃদ্ধি' },
                  { value: '30', label: '৩০ দিন বিশেষ বৃদ্ধি' },
                ]}
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">
                ওভাররাইডের সুস্পষ্ট কারণ (বাধ্যতামূলক) <span className="text-rose-400">*</span>
              </label>
              <Textarea
                placeholder="যেমন: প্রতিষ্ঠান প্রধানের লিখিত আবেদনের প্রেক্ষিতে এবং সরকারি অনুদান প্রাপ্তির নিশ্চয়তা সাপেক্ষে..."
                value={dunningReason}
                onChange={(e) => setDunningReason(e.target.value)}
                rows={4}
                required
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDunningModalOpen(false)}
                className="text-slate-300 border-slate-700 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs"
              >
                ওভাররাইড নিশ্চিত করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
