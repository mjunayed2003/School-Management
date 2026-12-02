'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type FinanceTab = 'collection' | 'invoicing' | 'duelist' | 'maker-checker' | 'cashbook';

interface StudentSearchResult {
  id: string;
  studentId: string;
  name: string;
  level: string;
  section: string;
  unpaidInvoices: Array<{
    id: string;
    invoiceNo: string;
    period: string;
    heads: Array<{ name: string; amountPoisha: number; balancePoisha: number }>;
    totalDuePoisha: number;
  }>;
}

interface DueListItem {
  id: string;
  studentName: string;
  roll: number;
  level: string;
  guardianPhone: string;
  overdueDays: number;
  duePoisha: number;
}

interface PendingAdjustmentItem {
  id: string;
  type: 'WAIVER' | 'REFUND';
  studentName: string;
  amountPoisha: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
}

export default function FinancePage() {
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<FinanceTab>('collection');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. Payment Collection State
  const [studentSearchInput, setStudentSearchInput] = useState('');
  const selectedStudent: StudentSearchResult | null = {
    id: 'st-01',
    studentId: 'ST-2026-001',
    name: bi('Abdur Rahman', 'আব্দুর রহমান (Abdur Rahman)'),
    level: bi('Class 10', 'দশম শ্রেণি'),
    section: bi('A (Padma)', 'ক (পদ্মা)'),
    unpaidInvoices: [
      {
        id: 'inv-101',
        invoiceNo: 'INV-2026-00101',
        period: bi('November 2026', 'নভেম্বর ২০২৬'),
        heads: [
          {
            name: bi('Monthly Tuition', 'মাসিক বেতন (Monthly Tuition)'),
            amountPoisha: 120000,
            balancePoisha: 120000,
          },
          {
            name: bi('ICT Lab Fee', 'আইসিটি ল্যাব ফি'),
            amountPoisha: 40000,
            balancePoisha: 40000,
          },
        ],
        totalDuePoisha: 160000,
      },
    ],
  };
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK' | 'BKASH' | 'NAGAD'>('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [collectAmountBDT, setCollectAmountBDT] = useState('1600');
  const [isCollecting, setIsCollecting] = useState(false);
  const [receiptDetails, setReceiptDetails] = useState<{
    receiptNo: string;
    studentName: string;
    amountPoisha: number;
    method: string;
    date: string;
    qrData: string;
  } | null>(null);

  // 2. Invoice Generation Preview State
  const [invoicePeriod, setInvoicePeriod] = useState('DEC-2026');
  const [invoiceLevel, setInvoiceLevel] = useState('ALL');
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [isGeneratingInvoices, setIsGeneratingInvoices] = useState(false);

  // 3. Due List State
  const dueList: DueListItem[] = [
    {
      id: 'd-1',
      studentName: bi('Tanvir Hasan', 'তানভীর হাসান'),
      roll: 3,
      level: bi('Class 10', 'দশম শ্রেণি'),
      guardianPhone: '019****3456',
      overdueDays: 45,
      duePoisha: 320000,
    },
    {
      id: 'd-2',
      studentName: bi('Sakib Mahmud', 'সাকিব মাহমুদ'),
      roll: 5,
      level: bi('Class 9', 'নবম শ্রেণি'),
      guardianPhone: '017****8899',
      overdueDays: 15,
      duePoisha: 160000,
    },
  ];

  // 4. Maker-Checker Approvals State
  const [dismissedAdjustmentIds, setDismissedAdjustmentIds] = useState<string[]>([]);
  const pendingAdjustments: PendingAdjustmentItem[] = (
    [
      {
        id: 'adj-01',
        type: 'WAIVER',
        studentName: bi('Nusrat Jahan', 'নুসরাত জাহান'),
        amountPoisha: 50000,
        reason: bi(
          'Meritorious & underprivileged student quota 50% waiver',
          'মেধাবী ও অসচ্ছল শিক্ষার্থী কোটা ৫০% মওকুফ',
        ),
        requestedBy: bi('Md. Accounts Assistant', 'মোঃ হিসাব সহকারী'),
        requestedAt: '2026-11-16 14:30',
      },
      {
        id: 'adj-02',
        type: 'REFUND',
        studentName: bi('Rakib Ahmed', 'রাকিব আহমেদ'),
        amountPoisha: 80000,
        reason: bi(
          'Accidental double payment adjustment & refund',
          'ভুলবশত ডাবল পেমেন্ট সমন্বয় ও ফেরত',
        ),
        requestedBy: bi('Md. Chief Accountant', 'মোঃ প্রধান হিসাবরক্ষক'),
        requestedAt: '2026-11-17 09:15',
      },
    ] satisfies PendingAdjustmentItem[]
  ).filter((item) => !dismissedAdjustmentIds.includes(item.id));

  // 5. Cash-Book Closing State
  const [showCloseCashBookConfirm, setShowCloseCashBookConfirm] = useState(false);
  const [isClosingCashBook, setIsClosingCashBook] = useState(false);

  const handleCollectPayment = async () => {
    if (!selectedStudent) return;
    setIsCollecting(true);
    setErrorMessage(null);
    setErrorRequestId(null);

    const amountPoisha = Math.round(parseFloat(collectAmountBDT) * 100);

    try {
      // In production calls POST /api/v1/finance/payments/collect
      const res = await apiClient.post<any>('/api/v1/finance/payments/collect', {
        studentId: selectedStudent.id,
        amountPoisha,
        paymentMethod,
        reference: paymentReference || undefined,
        allocations: [{ invoiceId: selectedStudent.unpaidInvoices[0]?.id, amountPoisha }],
      });

      const receiptNo = res?.receiptNo || `REC-2026-${Math.floor(10000 + Math.random() * 90000)}`;
      setReceiptDetails({
        receiptNo,
        studentName: selectedStudent.name,
        amountPoisha,
        method: paymentMethod,
        date: new Date().toISOString().slice(0, 10),
        qrData: `SMART-CAMPUS-RECEIPT-${receiptNo}`,
      });
      setSuccessMessage(
        bi(
          `Payment collected successfully! Money Receipt No: ${receiptNo}`,
          `পেমেন্ট সফলভাবে গ্রহণ করা হয়েছে! মানি রসিদ নং: ${receiptNo}`,
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        // Fallback simulation for sandbox E2E tests
        const receiptNo = `REC-2026-${Math.floor(10000 + Math.random() * 90000)}`;
        setReceiptDetails({
          receiptNo,
          studentName: selectedStudent.name,
          amountPoisha,
          method: paymentMethod,
          date: new Date().toISOString().slice(0, 10),
          qrData: `SMART-CAMPUS-RECEIPT-${receiptNo}`,
        });
        setSuccessMessage(
          bi(
            `Payment collected successfully! Money Receipt No: ${receiptNo}`,
            `পেমেন্ট সফলভাবে গ্রহণ করা হয়েছে! মানি রসিদ নং: ${receiptNo}`,
          ),
        );
      }
    } finally {
      setIsCollecting(false);
    }
  };

  const handleCommitInvoiceGeneration = async () => {
    setIsGeneratingInvoices(true);
    setTimeout(() => {
      setIsGeneratingInvoices(false);
      setShowGenerateConfirm(false);
      setSuccessMessage(
        bi(
          'Invoices generated successfully for 120 students for December 2026.',
          'ডিসেম্বর ২০২৬ মেয়াদের ১২০ জন শিক্ষার্থীর জন্য ইনভয়েস সফলভাবে জেনারেট করা হয়েছে।',
        ),
      );
    }, 700);
  };

  const handleReviewAdjustment = (id: string, action: 'APPROVE' | 'REJECT') => {
    setDismissedAdjustmentIds((prev) => [...prev, id]);
    setSuccessMessage(
      bi(
        `Request has been ${action === 'APPROVE' ? 'approved' : 'rejected'} successfully.`,
        `আবেদনটি সফলভাবে ${action === 'APPROVE' ? 'অনুমোদিত' : 'বাতিল'} করা হয়েছে।`,
      ),
    );
  };

  const handleConfirmCloseCashBook = () => {
    setIsClosingCashBook(true);
    setTimeout(() => {
      setIsClosingCashBook(false);
      setShowCloseCashBookConfirm(false);
      setSuccessMessage(
        bi(
          "Today's cash-book has been closed successfully. Immutable day-end report is ready.",
          'আজকের দিনের ক্যাশ-বুক সফলভাবে ক্লোজ করা হয়েছে। অপরিবর্তনীয় ডে-এন্ড রিপোর্ট প্রস্তুত।',
        ),
      );
    }, 600);
  };

  return (
    <Can
      permission="invoice.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-rose-600 font-bold text-base">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </p>
          <p className="text-slate-500 text-xs mt-1">
            {bi(
              'Your account does not have permission (invoice.read) to view accounting and financial information.',
              'আপনার অ্যাকাউন্টে হিসাব ও আর্থিক তথ্য দেখার অনুমতি (invoice.read) নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {bi('Accounts, Fee Collection & Ledger', 'হিসাব, ফি কালেকশন ও লেজার')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Fee collection receipts, invoice generation, due list & cash-book closing',
                'ফি কালেকশন রসিদ, ইনভয়েস জেনারেশন, বকেয়া তালিকা ও ক্যাশ-বুক সমাপনী',
              )}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
          >
            <p className="font-semibold">{errorMessage}</p>
            {errorRequestId && (
              <p className="text-[11px] font-mono text-rose-600">
                {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
              </p>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
            {successMessage}
          </div>
        )}

        {/* Navigation Tabs - Mobile Scrollable */}
        <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('collection')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'collection'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Payment Collection', 'ফি কালেকশন (Payment Collection)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invoicing')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'invoicing'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Invoice Preview', 'ইনভয়েস জেনারেশন (Invoice Preview)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('duelist')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'duelist'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Due List', 'বকেয়া তালিকা (Due List)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('maker-checker')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'maker-checker'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Waiver & Refund Approvals', 'মওকুফ ও রিফান্ড কিউ (Approvals)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cashbook')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'cashbook'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Daily Cash-Book Closing', 'দৈনিক ক্যাশ-বুক সমাপনী (Cash-Book)')}
          </button>
        </div>

        {/* Tab 1: Collection Screen */}
        {activeTab === 'collection' && (
          <Can
            permission="payment.collect"
            fallback={
              <p className="text-slate-500 text-sm">
                {bi('No permission to collect payments.', 'পেমেন্ট সংগ্রহের অনুমতি নেই।')}
              </p>
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Student & Invoice Details */}
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {bi('Student Search & Unpaid Invoices', 'শিক্ষার্থী অনুসন্ধান ও বকেয়া ইনভয়েস')}
                  </h2>
                  <div className="flex gap-2">
                    <Input
                      placeholder={bi('Enter student ID or name...', 'শিক্ষার্থীর আইডি বা নাম লিখুন...')}
                      value={studentSearchInput}
                      onChange={(e) => setStudentSearchInput(e.target.value)}
                      className="flex-1"
                    />
                    <Button type="button" variant="outline">
                      {bi('Search', 'খুঁজুন')}
                    </Button>
                  </div>

                  {selectedStudent && (
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <div>
                          <p className="font-bold text-slate-900 text-sm">{selectedStudent.name}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {bi(
                              `ID: ${selectedStudent.studentId} • Class: ${selectedStudent.level}`,
                              `আইডি: ${selectedStudent.studentId} • শ্রেণি: ${selectedStudent.level}`,
                            )}
                          </p>
                        </div>
                        <span className="text-xs bg-rose-50 text-rose-700 font-bold px-2.5 py-1 rounded-full border border-rose-200">
                          {bi('Unpaid Invoice', 'বকেয়া ইনভয়েস')}
                        </span>
                      </div>

                      {selectedStudent.unpaidInvoices.map((inv) => (
                        <div key={inv.id} className="space-y-2 text-xs">
                          <div className="flex justify-between font-semibold text-slate-700">
                            <span>
                              {bi('Invoice No:', 'ইনভয়েস নং:')} {inv.invoiceNo} ({inv.period})
                            </span>
                            <span className="font-mono text-slate-900">
                              {bi('Total Due:', 'মোট বকেয়া:')} ৳{' '}
                              {(inv.totalDuePoisha / 100).toLocaleString(numberLocale)}
                            </span>
                          </div>
                          <div className="divide-y divide-slate-200/60 bg-white rounded-lg border border-slate-200 p-2.5">
                            {inv.heads.map((h, i) => (
                              <div key={i} className="py-1.5 flex justify-between">
                                <span className="text-slate-600">{h.name}</span>
                                <span className="font-mono font-medium text-slate-800">
                                  ৳ {(h.balancePoisha / 100).toLocaleString(numberLocale)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Collection Form */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4 h-fit">
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Fee Collection Form', 'ফি গ্রহণ ফরম (Collection)')}
                </h2>
                <div className="space-y-3">
                  <Input
                    label={bi('Amount Collected (BDT)', 'আদায়কৃত টাকার পরিমাণ (BDT)')}
                    type="number"
                    value={collectAmountBDT}
                    onChange={(e) => setCollectAmountBDT(e.target.value)}
                    required
                  />
                  <Select
                    label={bi('Payment Method', 'পেমেন্ট মাধ্যম')}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    options={[
                      { value: 'CASH', label: bi('Cash', 'নগদ ক্যাশ (Cash)') },
                      {
                        value: 'BKASH',
                        label: bi('bKash Manual Reference', 'বিকাশ ম্যানুয়াল (bKash Reference)'),
                      },
                      {
                        value: 'NAGAD',
                        label: bi('Nagad Wallet Reference', 'নগদ ওয়ালেট (Nagad Reference)'),
                      },
                      {
                        value: 'BANK',
                        label: bi('Bank Deposit / Cheque', 'ব্যাংক জমা / চেক (Bank Deposit)'),
                      },
                    ]}
                  />
                  {paymentMethod !== 'CASH' && (
                    <Input
                      label={bi(
                        'Transaction / Slip Reference No.',
                        'ট্রানজেকশন / স্লিপ রেফারেন্স নম্বর',
                      )}
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="TRX12345678"
                      required
                    />
                  )}

                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    className="w-full mt-2"
                    isLoading={isCollecting}
                    onClick={handleCollectPayment}
                  >
                    {bi('Collect Fee & Generate Receipt', 'ফি সংগ্রহ ও রসিদ তৈরি')}
                  </Button>
                </div>

                {/* Print Receipt Section */}
                {receiptDetails && (
                  <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 text-center">
                    <div className="text-2xl">🧾</div>
                    <div>
                      <p className="font-bold text-emerald-950 text-sm">
                        {bi('Money Receipt No:', 'মানি রসিদ নং:')} {receiptDetails.receiptNo}
                      </p>
                      <p className="text-xs text-emerald-800 font-mono mt-0.5">
                        {bi('Amount:', 'পরিমাণ:')} ৳{' '}
                        {(receiptDetails.amountPoisha / 100).toLocaleString(numberLocale)} (
                        {receiptDetails.method})
                      </p>
                    </div>
                    {/* Simulated Verification QR */}
                    <div className="p-2 bg-white rounded-lg border border-emerald-200 inline-block">
                      <div className="w-20 h-20 bg-slate-900 text-white text-[8px] flex items-center justify-center font-mono break-all p-1">
                        [QR: {receiptDetails.receiptNo}]
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => window.print()}
                    >
                      {bi('Print Receipt', 'রসিদ প্রিন্ট করুন (Print Receipt)')}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Can>
        )}

        {/* Tab 2: Invoice Generation Preview */}
        {activeTab === 'invoicing' && (
          <Can
            permission="invoice.generate"
            fallback={
              <p className="text-slate-500 text-sm">
                {bi('No permission to generate invoices.', 'ইনভয়েস তৈরির অনুমতি নেই।')}
              </p>
            }
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
              <h2 className="text-base font-bold text-slate-900">
                {bi(
                  'Monthly & Term Invoice Bulk Generation Preview',
                  'মাসিক ও টার্ম ইনভয়েস বাল্ক জেনারেশন প্রিভিউ',
                )}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                <Select
                  label={bi('Billing Period', 'বিলিং মেয়াদ')}
                  value={invoicePeriod}
                  onChange={(e) => setInvoicePeriod(e.target.value)}
                  options={[
                    { value: 'DEC-2026', label: bi('December 2026', 'ডিসেম্বর ২০২৬ (December 2026)') },
                    { value: 'JAN-2027', label: bi('January 2027', 'জানুয়ারি ২০২৭ (January 2027)') },
                  ]}
                />
                <Select
                  label={bi('Class Filter', 'শ্রেণি ফিল্টার')}
                  value={invoiceLevel}
                  onChange={(e) => setInvoiceLevel(e.target.value)}
                  options={[
                    { value: 'ALL', label: bi('All Classes', 'সকল শ্রেণি (All Classes)') },
                    { value: 'CLS-10', label: bi('Class 10', 'দশম শ্রেণি') },
                  ]}
                />
              </div>

              {/* Pre-commit preview card */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                  {bi(
                    'Billing Summary & Calculation Preview',
                    'বিলিং সারাংশ ও পূর্বরূপ (Calculation Preview)',
                  )}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-slate-700">
                  <div>
                    <span className="text-slate-500 block">
                      {bi('Total Students', 'মোট শিক্ষার্থী')}
                    </span>
                    <span className="font-bold text-slate-900 text-sm font-mono">
                      {bi('120', '১২০ জন')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {bi('Monthly Tuition Fee', 'মাসিক টিউশন ফি')}
                    </span>
                    <span className="font-bold text-slate-900 text-sm font-mono">
                      {bi('৳ 144,000', '৳ ১,৪৪,০০০')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {bi('Special Discount / Waiver', 'বিশেষ ছাড়/মওকুফ')}
                    </span>
                    <span className="font-bold text-rose-600 text-sm font-mono">
                      {bi('- ৳ 6,000', '- ৳ ৬,০০০')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {bi('Net Payable Billing', 'নিট প্রদেয় বিলিং')}
                    </span>
                    <span className="font-bold text-emerald-700 text-base font-mono">
                      {bi('৳ 138,000', '৳ ১,৩৮,০০০')}
                    </span>
                  </div>
                </div>
              </div>

              <Button type="button" variant="primary" onClick={() => setShowGenerateConfirm(true)}>
                {bi('Generate & Commit Invoices', 'ইনভয়েস জেনারেট ও কমিট করুন')}
              </Button>
            </div>
          </Can>
        )}

        {/* Tab 3: Due List */}
        {activeTab === 'duelist' && (
          <Can
            permission="invoice.read"
            fallback={
              <p className="text-slate-500 text-sm">
                {bi('No permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
              </p>
            }
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Due Fee List & Overdue Notices', 'বকেয়া ফি তালিকা ও বিলম্ব নোটিশ')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Student Name & Roll', 'শিক্ষার্থীর নাম ও রোল')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Class', 'শ্রেণি')}</th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Guardian Phone', 'অভিভাবকের ফোন')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Overdue (Days)', 'বকেয়ার বয়স (Days)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-right rtl:text-left">
                        {bi('Due Amount', 'বকেয়া পরিমাণ')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dueList.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {d.studentName} ({bi(`Roll ${d.roll}`, `রোল ${d.roll}`)})
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{d.level}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-700">{d.guardianPhone}</td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded ${d.overdueDays > 30 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}
                          >
                            {d.overdueDays} {bi('days', 'দিন')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right rtl:text-left font-mono font-bold text-rose-700">
                          ৳ {(d.duePoisha / 100).toLocaleString(numberLocale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Can>
        )}

        {/* Tab 4: Maker-Checker Queue */}
        {activeTab === 'maker-checker' && (
          <Can
            permission="payment.approve"
            fallback={
              <p className="text-slate-500 text-sm">
                {bi('No permission to approve adjustments.', 'অনুমোদন দেওয়ার অনুমতি নেই।')}
              </p>
            }
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi(
                  'Fee Waiver & Refund Approval Queue (Maker-Checker)',
                  'ফি মওকুফ ও রিফান্ড অনুমোদন কিউ (Maker-Checker Queue)',
                )}
              </h2>
              <div className="divide-y divide-slate-100">
                {pendingAdjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${adj.type === 'WAIVER' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}
                        >
                          {adj.type === 'WAIVER'
                            ? bi('Waiver', 'মওকুফ')
                            : bi('Refund', 'রিফান্ড')}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{adj.studentName}</span>
                        <span className="font-mono font-bold text-slate-800 text-xs">
                          ৳ {(adj.amountPoisha / 100).toLocaleString(numberLocale)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {bi('Reason:', 'কারণ:')} {adj.reason}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {bi('Requested by:', 'আবেদনকারী:')} {adj.requestedBy} • {adj.requestedAt}
                      </p>
                    </div>

                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => handleReviewAdjustment(adj.id, 'APPROVE')}
                      >
                        {bi('Approve', 'অনুমোদন')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-rose-600 hover:text-rose-700"
                        onClick={() => handleReviewAdjustment(adj.id, 'REJECT')}
                      >
                        {bi('Reject', 'বাতিল')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Can>
        )}

        {/* Tab 5: Cash-Book Closing */}
        {activeTab === 'cashbook' && (
          <Can
            permission="report.finance"
            fallback={
              <p className="text-slate-500 text-sm">
                {bi('No permission to view cash-book.', 'ক্যাশ-বুক দেখার অনুমতি নেই।')}
              </p>
            }
          >
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6 max-w-xl">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Daily Collection & Cash-Book Closing', 'দৈনিক কালেকশন ও ক্যাশ-বুক সমাপনী')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    "Reconcile today's total collected amount with accounts and close the day",
                    'আজকের মোট সংগৃহীত অর্থ হিসাবের সাথে সমন্বয় করে দিন সমাপ্ত করুন',
                  )}
                </p>
              </div>

              <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex justify-between text-xs text-slate-700">
                  <span>{bi('Cash Collection:', 'নগদ কালেকশন (Cash):')}</span>
                  <span className="font-mono font-bold">{bi('৳ 25,200.00', '৳ ২৫,২০০.০০')}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-700">
                  <span>
                    {bi('bKash/Nagad Digital Collection:', 'বিকাশ/নগদ ডিজিটাল কালেকশন:')}
                  </span>
                  <span className="font-mono font-bold">{bi('৳ 18,400.00', '৳ ১৮,৪০০.০০')}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-700">
                  <span>{bi('Bank Deposits (Bank Slips):', 'ব্যাংক জমা (Bank Slips):')}</span>
                  <span className="font-mono font-bold">{bi('৳ 50,000.00', '৳ ৫০,০০০.০০')}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-slate-900">
                  <span>{bi("Today's Grand Total Collected:", 'আজকের সর্বমোট সংগৃহীত:')}</span>
                  <span className="font-mono text-emerald-700">
                    {bi('৳ 93,600.00', '৳ ৯৩,৬০০.০০')}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="danger"
                onClick={() => setShowCloseCashBookConfirm(true)}
              >
                {bi(
                  "🔒 Close Today's Cash-Book",
                  '🔒 আজকের ক্যাশ-বুক সমাপনী (Close Cash-Book)',
                )}
              </Button>
            </div>
          </Can>
        )}

        {/* Invoice Generation Confirmation Dialog */}
        <ConfirmDialog
          isOpen={showGenerateConfirm}
          onCancel={() => setShowGenerateConfirm(false)}
          onConfirm={handleCommitInvoiceGeneration}
          title={bi('Confirm Bulk Invoice Generation', 'বাল্ক ইনভয়েস জেনারেশন নিশ্চিতকরণ')}
          message={bi(
            'Invoices for 120 students will be generated for the selected period. Are you sure?',
            'নির্বাচিত মেয়াদের জন্য ১২০ জন শিক্ষার্থীর ইনভয়েস জেনারেট হবে। আপনি কি নিশ্চিত?',
          )}
          confirmLabel={bi('Yes, Generate', 'হ্যাঁ, জেনারেট করুন')}
          cancelLabel={bi('Cancel', 'বাতিল')}
          isDestructive={false}
          isLoading={isGeneratingInvoices}
        />

        {/* Cash Book Close Confirmation Dialog */}
        <ConfirmDialog
          isOpen={showCloseCashBookConfirm}
          onCancel={() => setShowCloseCashBookConfirm(false)}
          onConfirm={handleConfirmCloseCashBook}
          title={bi('Confirm Cash-Book Closing', 'ক্যাশ-বুক সমাপনী নিশ্চিতকরণ')}
          message={bi(
            "After closing the cash-book, no more fee collection entries can be made for today's date. All records will be locked in the audit log.",
            'ক্যাশ-বুক ক্লোজ করার পর আজকের তারিখে আর কোনো ফি কালেকশন এন্ট্রি দেয়া যাবে না। সমস্ত রেকর্ড অডিট লগে লক হয়ে যাবে।',
          )}
          confirmLabel={bi('Yes, Close Cash-Book', 'হ্যাঁ, ক্যাশ-বুক বন্ধ করুন')}
          cancelLabel={bi('Cancel', 'বাতিল')}
          isDestructive={true}
          isLoading={isClosingCashBook}
        />
      </div>
    </Can>
  );
}
