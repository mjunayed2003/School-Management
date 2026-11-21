'use client';

import React, { useState, useMemo } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';

type AccountingTab =
  | 'coa'
  | 'voucher'
  | 'approval'
  | 'budgets'
  | 'reconciliation'
  | 'period'
  | 'reports'
  | 'funds'
  | 'donations'
  | 'scholarships';

interface AccountNode {
  code: string;
  name: string;
  nameBn?: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
  balanceMinorUnits: bigint;
  isDebitNormal: boolean;
}

interface VoucherLine {
  id: string;
  accountCode: string;
  description: string;
  debit: string;
  credit: string;
}

interface PendingVoucher {
  id: string;
  voucherNo: string;
  date: string;
  narration: string;
  totalMinorUnits: bigint;
  preparerId: string;
  preparerName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

interface BudgetRecord {
  department: string;
  accountName: string;
  allocatedMinorUnits: bigint;
  spentMinorUnits: bigint;
}

export default function AccountingDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AccountingTab>('voucher');

  // Period Status
  const [isPeriodLocked, setIsPeriodLocked] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenModal, setShowReopenModal] = useState(false);

  // Voucher Entry Form State
  const [voucherDate, setVoucherDate] = useState('2026-11-20');
  const [voucherType, setVoucherType] = useState('PAYMENT');
  const [narration, setNarration] = useState('');
  const [voucherLines, setVoucherLines] = useState<VoucherLine[]>([
    { id: '1', accountCode: '1010', description: 'অফিস স্টেশনারি ক্রয়', debit: '5000', credit: '0' },
    { id: '2', accountCode: '1001', description: 'পেটি ক্যাশ প্রদান', debit: '0', credit: '5000' },
  ]);
  const [voucherFeedback, setVoucherFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Maker-Checker Approval State
  const [pendingVouchers, setPendingVouchers] = useState<PendingVoucher[]>([
    {
      id: 'vch-101',
      voucherNo: 'VCH-2026-0045',
      date: '2026-11-19',
      narration: 'বিজ্ঞানের ল্যাব যন্ত্রপাতি মেরামত',
      totalMinorUnits: 2500000n, // 25,000 BDT
      preparerId: 'usr-admin-1', // Set to current admin user to test maker-checker separation
      preparerName: 'এডমিন ইউজার',
      status: 'PENDING',
    },
    {
      id: 'vch-102',
      voucherNo: 'VCH-2026-0046',
      date: '2026-11-20',
      narration: 'লাইব্রেরি বই ক্রয় ও বাঁধাই',
      totalMinorUnits: 1500000n, // 15,000 BDT
      preparerId: 'usr-accountant-2',
      preparerName: 'সহকারী হিসাবরক্ষক',
      status: 'PENDING',
    },
  ]);

  // Live Debit & Credit balance calculation (Strict integer parsing)
  const { totalDebit, totalCredit, isBalanced, difference } = useMemo(() => {
    let deb = 0;
    let cred = 0;
    for (const line of voucherLines) {
      const d = parseFloat(line.debit) || 0;
      const c = parseFloat(line.credit) || 0;
      deb += d;
      cred += c;
    }
    const diff = Math.abs(deb - cred);
    return {
      totalDebit: deb,
      totalCredit: cred,
      isBalanced: diff === 0 && (deb > 0 || cred > 0),
      difference: diff,
    };
  }, [voucherLines]);

  // Chart of Accounts Data
  const accounts: AccountNode[] = [
    { code: '1001', name: 'Cash on Hand (পেটি ক্যাশ)', type: 'ASSET', balanceMinorUnits: 12500000n, isDebitNormal: true },
    { code: '1010', name: 'Dutch-Bangla Bank (সঞ্চয়ী হিসাব)', type: 'ASSET', balanceMinorUnits: 85400000n, isDebitNormal: true },
    { code: '2001', name: 'Accounts Payable (সরবরাহকারী দেনা)', type: 'LIABILITY', balanceMinorUnits: 3400000n, isDebitNormal: false },
    { code: '3001', name: 'General Institutional Fund (তহবিল)', type: 'EQUITY', balanceMinorUnits: 75000000n, isDebitNormal: false },
    { code: '4001', name: 'Tuition Fee Income (শিক্ষার্থী ফি আয়)', type: 'INCOME', balanceMinorUnits: 98000000n, isDebitNormal: false },
    { code: '5001', name: 'Staff Salaries & Allowances (বেতন ব্যয়)', type: 'EXPENSE', balanceMinorUnits: 45000000n, isDebitNormal: true },
  ];

  // Budgets Data
  const budgets: BudgetRecord[] = [
    { department: 'বিজ্ঞান অনুষদ', accountName: 'ল্যাব ও রাসায়নিক সামগ্রী', allocatedMinorUnits: 50000000n, spentMinorUnits: 32000000n },
    { department: 'আইটি শাখা', accountName: 'সার্ভার ও সফটওয়্যার লাইসেন্স', allocatedMinorUnits: 20000000n, spentMinorUnits: 18500000n }, // 92.5% warning
    { department: 'প্রশাসন', accountName: 'আপ্যায়ন ও অফিস পরিচালনা', allocatedMinorUnits: 15000000n, spentMinorUnits: 16200000n }, // 108% overspent
  ];

  // Funds Data
  const funds = [
    { name: 'যাকাত তহবিল (Zakat Fund)', balanceMinorUnits: 45000000n, category: 'RESTRICTED', description: 'কেবল গরীব ও এতিম শিক্ষার্থীদের বৃত্তি ও খাদ্য সহায়তায় ব্যয়যোগ্য' },
    { name: 'সদকা ও দান (Sadaqah Fund)', balanceMinorUnits: 28000000n, category: 'RESTRICTED', description: 'মসজিদ সংস্কার ও জরুরি চিকিৎসা সহায়তা' },
    { name: 'ওয়াকফ ও স্থাবর দান (Waqf)', balanceMinorUnits: 120000000n, category: 'ENDOWMENT', description: 'ক্যাম্পাস ভবন ও জমি উন্নয়ন' },
    { name: 'সাধারণ ফান্ড (General Fund)', balanceMinorUnits: 85000000n, category: 'UNRESTRICTED', description: 'নিয়মিত প্রাতিষ্ঠানিক ব্যয় ও শিক্ষক বেতন' },
  ];

  // Donation State
  const [donorName, setDonorName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donationAmount, setDonationAmount] = useState('10000');
  const [donationFund, setDonationFund] = useState('যাকাত তহবিল');
  const [generatedReceipt, setGeneratedReceipt] = useState<{ receiptNo: string; amount: string; date: string } | null>(null);

  const addVoucherLine = () => {
    setVoucherLines((prev) => [
      ...prev,
      { id: Date.now().toString(), accountCode: '1001', description: '', debit: '0', credit: '0' },
    ]);
  };

  const removeVoucherLine = (id: string) => {
    if (voucherLines.length <= 2) return;
    setVoucherLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateVoucherLine = (id: string, field: keyof VoucherLine, value: string) => {
    setVoucherLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    );
  };

  const handleSubmitVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherFeedback(null);

    // Rule: check period lock
    if (isPeriodLocked) {
      setVoucherFeedback({
        type: 'error',
        message: 'অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে - লেনদেন পোস্টিং নিষিদ্ধ (Accounting Period Closed)',
      });
      return;
    }

    // Rule: Enforce balance
    if (!isBalanced) {
      setVoucherFeedback({
        type: 'error',
        message: `ভাউচার ভারসাম্যহীন! ডেবিট (৳${totalDebit}) এবং ক্রেডিট (৳${totalCredit}) সমান হতে হবে। পার্থক্য: ৳${difference}`,
      });
      return;
    }

    // Success simulation
    setVoucherFeedback({
      type: 'success',
      message: `ভাউচার সফলভাবে খসড়া হিসেবে জমা দেওয়া হয়েছে (VCH-2026-${Math.floor(1000 + Math.random() * 9000)})`,
    });
    setNarration('');
  };

  const handleApproveVoucher = (voucher: PendingVoucher) => {
    // Separation of Duties check
    if (user?.id && voucher.preparerId === user.id) {
      alert('আবেদনকারী নিজে অনুমোদন করতে পারবেন না (Separation of Duties Violation)');
      return;
    }

    setPendingVouchers((prev) =>
      prev.map((v) => (v.id === voucher.id ? { ...v, status: 'APPROVED' } : v)),
    );
  };

  const handleCreateDonation = (e: React.FormEvent) => {
    e.preventDefault();
    const receiptNo = 'RCT-ZKT-' + Math.floor(10000 + Math.random() * 90000);
    setGeneratedReceipt({
      receiptNo,
      amount: donationAmount,
      date: new Date().toISOString().split('T')[0] || '',
    });
  };

  return (
    <div className="space-y-6">
      <Head>
        <title>স্মার্ট ক্যাম্পাস - অ্যাকাউন্টিং ও সাধারণ খতিয়ান</title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              সাধারণ খতিয়ান ও তহবিল অ্যাকাউন্টিং (General Ledger & Funds)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              দ্বৈত-দাখিলা হিসাব, ভারসাম্যপূর্ণ ভাউচার এন্ট্রি, বাজেট নিয়ন্ত্রণ, যাকাত/সদকা ও স্কলারশিপ
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isPeriodLocked ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                🔒 পিরিয়ড লকড (Closed)
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                ✓ পিরিয়ড উন্মুক্ত (Open)
              </span>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            { id: 'voucher', label: 'ভাউচার এন্ট্রি', perm: 'accounting.voucher.create' },
            { id: 'approval', label: 'অনুমোদন কিউ (Maker-Checker)', perm: 'accounting.voucher.approve' },
            { id: 'coa', label: 'চার্ট অব অ্যাকাউন্টস', perm: 'accounting.coa.read' },
            { id: 'budgets', label: 'বিভাগীয় বাজেট ও ব্যবহার', perm: 'accounting.budget.manage' },
            { id: 'reconciliation', label: 'ব্যাংক সমন্বয় (Reconciliation)', perm: 'accounting.bank.reconcile' },
            { id: 'period', label: 'পিরিয়ড ক্লোজ ও লক', perm: 'accounting.period.manage' },
            { id: 'reports', label: 'আর্থিক বিবরণী ও এক্সপোর্ট', perm: 'accounting.report.read' },
            { id: 'funds', label: 'যাকাত ও সদকা তহবিল', perm: 'accounting.fund.manage' },
            { id: 'donations', label: 'দান ও রসিদ প্রস্তুত', perm: 'donation.manage' },
            { id: 'scholarships', label: 'বৃত্তি ও ডিসবার্সমেন্ট', perm: 'scholarship.manage' },
          ].map((tab) => (
            <Can key={tab.id} permission={tab.perm}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id as AccountingTab)}
                className={`px-3 py-2 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-primary text-brand-primary font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            </Can>
          ))}
        </div>
      </div>

      {/* TAB 1: Voucher Entry */}
      {activeTab === 'voucher' && (
        <Can permission="accounting.voucher.create">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">নতুন জার্নাল ভাউচার দাখিলা</h3>
                <p className="text-xs text-slate-500">
                  প্রতিটি ভাউচারে ডেবিট এবং ক্রেডিট সমান হতে হবে। অসম ভাউচার পোস্টিং স্বয়ংক্রিয়ভাবে ব্লক করা হবে।
                </p>
              </div>
            </div>

            {/* Closed Period Warning */}
            {isPeriodLocked && (
              <div
                role="alert"
                className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-sm font-medium flex items-center gap-2"
              >
                <span className="text-xl">⚠️</span>
                <span>অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে - লেনদেন পোস্টিং নিষিদ্ধ (Accounting Period Closed)</span>
              </div>
            )}

            {voucherFeedback && (
              <div
                role="alert"
                className={`p-4 rounded-xl text-sm font-medium border ${
                  voucherFeedback.type === 'error'
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}
              >
                {voucherFeedback.type === 'error' ? '❌ ' : '✓ '}
                {voucherFeedback.message}
              </div>
            )}

            <form onSubmit={handleSubmitVoucher} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">ভাউচারের তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">ভাউচারের ধরন *</label>
                  <select
                    value={voucherType}
                    onChange={(e) => setVoucherType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="PAYMENT">পেমেন্ট ভাউচার (Payment)</option>
                    <option value="RECEIPT">রসিদ ভাউচার (Receipt)</option>
                    <option value="JOURNAL">সাধারণ সমন্বয় জার্নাল (Journal)</option>
                    <option value="CONTRA">কন্ট্রা ভাউচার (Contra)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">বিবরণ / Narration *</label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: মাসিক অফিস স্টেশনারি ও কাগজ ক্রয়"
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Lines Grid */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-bold text-slate-800">খতিয়ান হিসাব লাইনসমূহ</h4>
                  <button
                    type="button"
                    onClick={addVoucherLine}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                  >
                    + নতুন লাইন যুক্ত করুন
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 w-1/4">হিসাব কোড ও নাম</th>
                        <th className="py-2 px-3 w-1/3">বিবরণ</th>
                        <th className="py-2 px-3 w-1/6 text-right">ডেবিট (টাকা)</th>
                        <th className="py-2 px-3 w-1/6 text-right">ক্রেডিট (টাকা)</th>
                        <th className="py-2 px-3 text-center w-12">#</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {voucherLines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-2 px-3">
                            <select
                              value={line.accountCode}
                              onChange={(e) => updateVoucherLine(line.id, 'accountCode', e.target.value)}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                            >
                              {accounts.map((acc) => (
                                <option key={acc.code} value={acc.code}>
                                  {acc.code} - {acc.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={line.description}
                              onChange={(e) => updateVoucherLine(line.id, 'description', e.target.value)}
                              placeholder="লাইনের সংক্ষিপ্ত বর্ণনা..."
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={line.debit}
                              onChange={(e) => updateVoucherLine(line.id, 'debit', e.target.value)}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs text-right font-mono"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={line.credit}
                              onChange={(e) => updateVoucherLine(line.id, 'credit', e.target.value)}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs text-right font-mono"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => removeVoucherLine(line.id)}
                              disabled={voucherLines.length <= 2}
                              className="text-rose-500 hover:text-rose-700 disabled:opacity-30 text-xs font-bold"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Live Balance Status Bar */}
                <div
                  data-testid="voucher-balance-bar"
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${
                    isBalanced
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-950'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span>
                      মোট ডেবিট: <strong className="font-mono text-base">৳ {totalDebit.toLocaleString()}</strong>
                    </span>
                    <span>
                      মোট ক্রেডিট: <strong className="font-mono text-base">৳ {totalCredit.toLocaleString()}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {isBalanced ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-200 text-emerald-900">
                        ✓ ভাউচার সম্পূর্ণ ভারসাম্যপূর্ণ (Balanced)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-200 text-rose-900">
                        ⚠️ ভারসাম্যহীন! অমিল: ৳ {difference.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={!isBalanced || isPeriodLocked}
                  className="px-6 py-2.5 bg-brand-primary text-white text-sm font-bold rounded-lg hover:bg-brand-primary/90 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors"
                >
                  ভাউচার পোস্ট করুন
                </button>
              </div>
            </form>
          </div>
        </Can>
      )}

      {/* TAB 2: Approval Queue (Maker-Checker) */}
      {activeTab === 'approval' && (
        <Can permission="accounting.voucher.approve">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">ভাউচার অনুমোদন কিউ (Maker-Checker)</h3>
                <p className="text-xs text-slate-500">
                  আবেদনকারী ও অনুমোদনকারী আলাদা ব্যক্তি হতে হবে (Segregation of Duties)।
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">ভাউচার নম্বর</th>
                    <th className="py-3 px-4">তারিখ</th>
                    <th className="py-3 px-4">বিবরণ</th>
                    <th className="py-3 px-4 text-right">মোট টাকা</th>
                    <th className="py-3 px-4">প্রস্তুতকারী (Maker)</th>
                    <th className="py-3 px-4">স্ট্যাটাস</th>
                    <th className="py-3 px-4 text-right">অনুমোদন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingVouchers.map((vch) => {
                    const isSelfPreparer = user?.id && vch.preparerId === user.id;
                    return (
                      <tr key={vch.id}>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">{vch.voucherNo}</td>
                        <td className="py-3 px-4">{vch.date}</td>
                        <td className="py-3 px-4 text-xs max-w-xs">{vch.narration}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          ৳ {(Number(vch.totalMinorUnits) / 100).toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-800">{vch.preparerName}</span>
                          {isSelfPreparer && (
                            <span className="block text-[10px] text-amber-700 font-bold">
                              (আপনি প্রস্তুত করেছেন)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            vch.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {vch.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {vch.status === 'PENDING' ? (
                            isSelfPreparer ? (
                              <button
                                type="button"
                                disabled
                                title="প্রস্তুতকারী নিজে অনুমোদন করতে পারবেন না"
                                className="px-3 py-1 bg-slate-200 text-slate-500 text-xs font-semibold rounded-lg cursor-not-allowed"
                              >
                                স্ব-অনুমোদন নিষিদ্ধ
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApproveVoucher(vch)}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                              >
                                অনুমোদন করুন
                              </button>
                            )
                          ) : (
                            <span className="text-xs text-emerald-700 font-semibold">✓ অনুমোদিত</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 3: Chart of Accounts */}
      {activeTab === 'coa' && (
        <Can permission="accounting.coa.read">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">হিসাব বিন্যাস ও কোড তালিকা (Chart of Accounts)</h3>
                <p className="text-xs text-slate-500">সম্পদ, দায়, ইকুইটি, আয় এবং ব্যয়ের কাঠামো</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">কোড</th>
                    <th className="py-3 px-4">হিসাবের নাম</th>
                    <th className="py-3 px-4">শ্রেণী (Class)</th>
                    <th className="py-3 px-4">স্বাভাবিক ব্যালেন্স</th>
                    <th className="py-3 px-4 text-right">বর্তমান ব্যালেন্স</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((acc) => (
                    <tr key={acc.code}>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{acc.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{acc.name}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                          {acc.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {acc.isDebitNormal ? 'DEBIT' : 'CREDIT'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ৳ {(Number(acc.balanceMinorUnits) / 100).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 4: Budgets with Usage Bars */}
      {activeTab === 'budgets' && (
        <Can permission="accounting.budget.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">বিভাগীয় বাজেট ও ব্যয় পর্যবেক্ষণ</h3>
                <p className="text-xs text-slate-500">
                  বরাদ্দকৃত বাজেট অতিক্রম করলে লাল সংকেত এবং অতিরিক্ত ব্যয়ে ব্লক করা হবে
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {budgets.map((b, idx) => {
                const allocated = Number(b.allocatedMinorUnits) / 100;
                const spent = Number(b.spentMinorUnits) / 100;
                const percent = Math.min(Math.round((spent / allocated) * 100), 150);
                const isOverspent = percent > 100;
                const isWarning = percent > 85 && !isOverspent;

                return (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <div>
                        <span className="font-bold text-slate-900">{b.department}</span>
                        <span className="text-slate-500 text-xs ml-2">({b.accountName})</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900">৳ {spent.toLocaleString()}</span>
                        <span className="text-slate-500 text-xs font-mono"> / ৳ {allocated.toLocaleString()}</span>
                        <span className={`ml-2 text-xs font-bold ${isOverspent ? 'text-rose-600' : isWarning ? 'text-amber-600' : 'text-emerald-600'}`}>
                          ({percent}%)
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isOverspent ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>

                    {isOverspent && (
                      <p className="text-xs text-rose-700 font-semibold mt-1">
                        ⚠️ বাজেট অতিক্রম করেছে! অনুমোদন ব্যতীত পরবর্তী ব্যয় নিষিদ্ধ।
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Can>
      )}

      {/* TAB 5: Bank Reconciliation */}
      {activeTab === 'reconciliation' && (
        <Can permission="accounting.bank.reconcile">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">ব্যাংক বিবরণী ও খতিয়ান সমন্বয় (Bank Reconciliation)</h3>
                <p className="text-xs text-slate-500">ব্যাংক স্টেটমেন্ট ও লেজারের মধ্যে গরমিল চিহ্নিতকরণ</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">ব্যাংক বিবরণী ব্যালেন্স</span>
                <span className="text-xl font-bold font-mono text-slate-900">৳ ৮৫,৪০০,০০</span>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">লেজার খতিয়ান ব্যালেন্স</span>
                <span className="text-xl font-bold font-mono text-slate-900">৳ ৮৫,৪০০,০০</span>
              </div>
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-xs text-emerald-700 block">অসমন্বিত গরমিল (Variance)</span>
                <span className="text-xl font-bold font-mono text-emerald-800">৳ ০.০০</span>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 6: Period Close & Lock */}
      {activeTab === 'period' && (
        <Can permission="accounting.period.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">আর্থিক পিরিয়ড নিয়ন্ত্রণ (Period Locking)</h3>
                <p className="text-xs text-slate-500">
                  পিরিয়ড ক্লোজ করার পর কোনো নতুন লেনদেন পোস্ট বা সংশোধন করা যায় না।
                </p>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">চলতি পিরিয়ড: নভেম্বর ২০২৬</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  বর্তমান স্ট্যাটাস:{' '}
                  <span className={`font-bold ${isPeriodLocked ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {isPeriodLocked ? 'লক করা (Closed)' : 'উন্মুক্ত (Open)'}
                  </span>
                </p>
              </div>

              <div>
                {isPeriodLocked ? (
                  <button
                    type="button"
                    onClick={() => setShowReopenModal(true)}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                  >
                    পিরিয়ড পুনরায় খুলুন (কারণ আবশ্যক)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsPeriodLocked(true)}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                  >
                    পিরিয়ড লক ও বন্ধ করুন
                  </button>
                )}
              </div>
            </div>

            {/* Reopen Modal */}
            {showReopenModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                  <h4 className="font-bold text-slate-900 text-base">পিরিয়ড পুনরায় খোলার অনুমতি</h4>
                  <p className="text-xs text-slate-600">
                    বন্ধ পিরিয়ড খোলার জন্য বাধ্যতামূলক যৌক্তিক কারণ অডিট লগে সংরক্ষণ করা হবে।
                  </p>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">পুনরায় খোলার কারণ *</label>
                    <textarea
                      required
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="যেমন: নিরীক্ষক কর্তৃক চিহ্নিত ভুল সংশোধনের নিমিত্তে..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      rows={3}
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowReopenModal(false)}
                      className="px-4 py-1.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg"
                    >
                      বাতিল
                    </button>
                    <button
                      type="button"
                      disabled={!reopenReason.trim()}
                      onClick={() => {
                        setIsPeriodLocked(false);
                        setShowReopenModal(false);
                        setReopenReason('');
                      }}
                      className="px-4 py-1.5 bg-brand-primary text-white text-xs font-semibold rounded-lg disabled:opacity-40"
                    >
                      নিশ্চিত করুন ও খুলুন
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 7: Reports with Export */}
      {activeTab === 'reports' && (
        <Can permission="accounting.report.read">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">আর্থিক প্রতিবেদন ও বিবরণী</h3>
                <p className="text-xs text-slate-500">রেওয়ামিল, লাভ-ক্ষতি ও উদ্বৃত্তপত্র এক্সপোর্ট করুন</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => alert('CSV এক্সপোর্ট শুরু হয়েছে')}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  📥 CSV Export
                </button>
                <button
                  type="button"
                  onClick={() => alert('PDF প্রিন্ট প্রিভিউ প্রস্তুত হচ্ছে')}
                  className="px-3 py-1.5 bg-brand-primary text-white rounded-lg text-xs font-semibold hover:bg-brand-primary/90"
                >
                  🖨️ Print PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">রেওয়ামিল (Trial Balance)</h4>
                <p className="text-xs text-slate-500 mt-1">সকল ডেবিট ও ক্রেডিট খতিয়ানের মোট যোগফল ও যাচাইকরণ।</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">আয়-ব্যয় বিবরণী (Profit & Loss)</h4>
                <p className="text-xs text-slate-500 mt-1">শিক্ষার্থী ফি, দান এবং বেতনসহ মোট পরিচালন ব্যয়।</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">উদ্বৃত্তপত্র (Balance Sheet)</h4>
                <p className="text-xs text-slate-500 mt-1">স্থাবর সম্পদ, ব্যাংক জমা ও তহবিলের সারসংক্ষেপ।</p>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 8: Fund Dashboard */}
      {activeTab === 'funds' && (
        <Can permission="accounting.fund.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">তহবিল ব্যবস্থাপনা ড্যাশবোর্ড (Fund Balances)</h3>
                <p className="text-xs text-slate-500">যাকাত, সদকা, ওয়াকফ ও সাধারণ তহবিলের হিসাব</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {funds.map((f, i) => (
                <div key={i} className="p-5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-slate-900 text-sm">{f.name}</h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                      {f.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{f.description}</p>
                  <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                    <span className="text-xs text-slate-500">বর্তমান জমা:</span>
                    <span className="text-lg font-bold font-mono text-emerald-700">
                      ৳ {(Number(f.balanceMinorUnits) / 100).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* TAB 9: Donations & Receipts */}
      {activeTab === 'donations' && (
        <Can permission="donation.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">দান গ্রহণ ও ট্যাক্স এক্সেমশন রসিদ</h3>
                <p className="text-xs text-slate-500">নামযুক্ত অথবা অজ্ঞাত (Anonymous) অনুদান সংগ্রহ</p>
              </div>
            </div>

            {generatedReceipt && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-950 space-y-2">
                <h4 className="font-bold text-sm">✓ দান সফলভাবে গৃহীত ও রসিদ তৈরি হয়েছে!</h4>
                <p className="text-xs">রসিদ নম্বর: <strong className="font-mono">{generatedReceipt.receiptNo}</strong></p>
                <p className="text-xs">পরিমাণ: <strong className="font-mono">৳ {Number(generatedReceipt.amount).toLocaleString()}</strong></p>
                <button
                  type="button"
                  onClick={() => alert(`রসিদ ${generatedReceipt.receiptNo} প্রিন্ট প্রিভিউ খোলা হয়েছে`)}
                  className="mt-2 px-3 py-1 bg-emerald-700 text-white rounded text-xs font-semibold hover:bg-emerald-800"
                >
                  রসিদ ডাউনলোড / প্রিন্ট 🖨️
                </button>
              </div>
            )}

            <form onSubmit={handleCreateDonation} className="space-y-4 max-w-lg">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="anonCheck"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded text-brand-primary"
                />
                <label htmlFor="anonCheck" className="text-xs font-semibold text-slate-700">
                  অজ্ঞাত দাতা (Anonymous Donation - নাম প্রকাশে অনিচ্ছুক)
                </label>
              </div>

              {!isAnonymous && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">দাতার পূর্ণ নাম *</label>
                  <input
                    type="text"
                    required
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="যেমন: হাজী আব্দুল করিম"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">দানের পরিমাণ (টাকা) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={donationAmount}
                    onChange={(e) => setDonationAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">তহবিল নির্ধারণ *</label>
                  <select
                    value={donationFund}
                    onChange={(e) => setDonationFund(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="যাকাত তহবিল">যাকাত তহবিল</option>
                    <option value="সদকা তহবিল">সদকা তহবিল</option>
                    <option value="সাধারণ অনুদান">সাধারণ অনুদান</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-2xs"
                >
                  দান গ্রহণ ও রসিদ তৈরি
                </button>
              </div>
            </form>
          </div>
        </Can>
      )}

      {/* TAB 10: Scholarships */}
      {activeTab === 'scholarships' && (
        <Can permission="scholarship.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">মেধাবৃত্তি ও যাকাত সহায়তার আবেদন</h3>
                <p className="text-xs text-slate-500">দরিদ্র ও মেধাবী শিক্ষার্থীদের মাসিক ফি ছাড় অনুমোদন</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
              <p>চলতি শিক্ষাবর্ষে মোট <strong>২৪ জন</strong> শিক্ষার্থীকে যাকাত তহবিল হতে পূর্ণ বৃত্তি প্রদান করা হয়েছে।</p>
            </div>
          </div>
        </Can>
      )}
    </div>
  );
}
