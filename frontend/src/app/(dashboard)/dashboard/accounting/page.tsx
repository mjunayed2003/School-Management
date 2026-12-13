'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { AlertTriangleIcon, CheckCircleIcon, LockIcon, XIcon } from '@/components/ui/icons';
import {
  FeedbackBanner,
  formatBdtFromMinor,
  parseBigIntMinor,
  type AccountNode,
  type AccountingTab,
  type BankStatementSummary,
  type BudgetRecord,
  type DonationReceiptRecord,
  type DonorRecord,
  type FeedbackMessage,
  type FundBalanceRecord,
  type PeriodRecord,
  type ScholarshipApplicationRecord,
  type ScholarshipSchemeRecord,
  type VoucherRecord,
} from './_components/shared';
import { OperationsTabs } from './_components/OperationsTabs';
import { FundTabs } from './_components/FundTabs';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface VoucherLineForm {
  id: string;
  accountId: string;
  description: string;
  debit: string;
  credit: string;
}

export default function AccountingDashboardPage() {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const todayIso = useMemo(() => getDhakaDateIso(), []);

  const [activeTab, setActiveTab] = useState<AccountingTab>('voucher');
  const [isLoading, setIsLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Live Domain State
  const [accounts, setAccounts] = useState<AccountNode[]>([]);
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [periods, setPeriods] = useState<PeriodRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [statements, setStatements] = useState<BankStatementSummary[]>([]);
  const [funds, setFunds] = useState<FundBalanceRecord[]>([]);
  const [donors, setDonors] = useState<DonorRecord[]>([]);
  const [receipts, setReceipts] = useState<DonationReceiptRecord[]>([]);
  const [schemes, setSchemes] = useState<ScholarshipSchemeRecord[]>([]);
  const [applications, setApplications] = useState<ScholarshipApplicationRecord[]>([]);

  // Voucher Entry State
  const [voucherDate, setVoucherDate] = useState(todayIso);
  const [voucherType, setVoucherType] = useState<'PAYMENT' | 'RECEIPT' | 'JOURNAL' | 'CONTRA'>(
    'PAYMENT',
  );
  const [narration, setNarration] = useState('');
  const [voucherFundId, setVoucherFundId] = useState('');
  const [voucherLines, setVoucherLines] = useState<VoucherLineForm[]>(() => [
    { id: '1', accountId: '', description: '', debit: '5000', credit: '0' },
    { id: '2', accountId: '', description: '', debit: '0', credit: '5000' },
  ]);
  const [isSubmittingVoucher, setIsSubmittingVoucher] = useState(false);
  const [voucherFeedback, setVoucherFeedback] = useState<FeedbackMessage>(null);

  // Approval / Reversal Queue State
  const [approvalFeedback, setApprovalFeedback] = useState<FeedbackMessage>(null);
  const [reverseTarget, setReverseTarget] = useState<VoucherRecord | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseDate, setReverseDate] = useState(todayIso);
  const [isActioningVoucherId, setIsActioningVoucherId] = useState<string | null>(null);

  // COA State
  const [coaFilterType, setCoaFilterType] = useState('ALL');
  const [isSeedingCoa, setIsSeedingCoa] = useState(false);
  const [newAccCode, setNewAccCode] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<AccountNode['type']>('EXPENSE');
  const [newAccCategory, setNewAccCategory] = useState('GENERAL');
  const [newAccReconcilable, setNewAccReconcilable] = useState(false);
  const [isCreatingAcc, setIsCreatingAcc] = useState(false);
  const [coaFeedback, setCoaFeedback] = useState<FeedbackMessage>(null);

  const errMsg = (err: unknown, fallback: string) =>
    err instanceof ApiClientError ? err.userMessage : fallback;

  const loadAccountingData = useCallback(async () => {
    setIsLoading(true);
    setGlobalError(null);
    const [coaRes, vchRes, perRes, budRes, stmtRes, fundRes, donorRes, rcpRes, schRes, appRes] =
      await Promise.allSettled([
        apiClient.get<
          Array<
            Partial<AccountNode> & {
              id: string;
              code: string;
              name: string;
              type: AccountNode['type'];
            }
          >
        >('/api/v1/accounting/coa'),
        apiClient.get<
          | { data?: Array<Partial<VoucherRecord> & { id: string }> }
          | Array<Partial<VoucherRecord> & { id: string }>
        >('/api/v1/accounting/vouchers?limit=50'),
        apiClient.get<PeriodRecord[]>('/api/v1/accounting/periods'),
        apiClient.get<
          Array<
            Partial<BudgetRecord> & {
              id: string;
              department: string;
              fiscalYear: number;
              accountId: string;
              spentMinorUnits?: string;
              account?: { name?: string; code?: string };
            }
          >
        >('/api/v1/accounting/budgets'),
        apiClient.get<BankStatementSummary[]>('/api/v1/accounting/bank-statements'),
        apiClient.get<FundBalanceRecord[]>('/api/v1/donations/reports/fund-balances'),
        apiClient.get<{ data?: DonorRecord[] } | DonorRecord[]>('/api/v1/donations/donors'),
        apiClient.get<{ data?: DonationReceiptRecord[] } | DonationReceiptRecord[]>(
          '/api/v1/donations/receipts',
        ),
        apiClient.get<ScholarshipSchemeRecord[]>('/api/v1/scholarships/schemes'),
        apiClient.get<{ data?: ScholarshipApplicationRecord[] } | ScholarshipApplicationRecord[]>(
          '/api/v1/scholarships/applications',
        ),
      ]);

    if (coaRes.status === 'fulfilled' && Array.isArray(coaRes.value)) {
      const mapped: AccountNode[] = coaRes.value.map((a) => {
        const isDebitNormal = a.isDebitNormal ?? (a.type === 'ASSET' || a.type === 'EXPENSE');
        return {
          id: a.id,
          code: a.code,
          name: a.name,
          nameBn: a.nameBn ?? null,
          type: a.type,
          category: a.category || 'GENERAL',
          isHeader: Boolean(a.isHeader),
          isReconcilable: Boolean(a.isReconcilable),
          isActive: a.isActive ?? true,
          normalBalance: a.normalBalance ?? (isDebitNormal ? 'DEBIT' : 'CREDIT'),
          isDebitNormal,
          balanceMinorUnits: parseBigIntMinor(a.balanceMinorUnits),
        };
      });
      setAccounts(mapped);
      const postable = mapped.filter((a) => !a.isHeader && a.isActive);
      if (postable.length > 0) {
        setVoucherLines((prev) =>
          prev.map((line, i) =>
            line.accountId
              ? line
              : { ...line, accountId: postable[i % postable.length]?.id ?? postable[0]!.id },
          ),
        );
      }
    } else if (
      coaRes.status === 'rejected' &&
      coaRes.reason instanceof ApiClientError &&
      coaRes.reason.status !== 403
    ) {
      setGlobalError(coaRes.reason.userMessage);
    }

    if (vchRes.status === 'fulfilled') {
      const rows = Array.isArray(vchRes.value) ? vchRes.value : (vchRes.value?.data ?? []);
      setVouchers(
        rows.map((v) => ({
          id: v.id,
          voucherNumber: v.voucherNumber || v.id.slice(0, 8),
          voucherType: v.voucherType ?? 'JOURNAL',
          entryDate: v.entryDate ? String(v.entryDate).slice(0, 10) : '-',
          description: v.description || '-',
          status: v.status ?? 'DRAFT',
          totalDebitMinorUnits: parseBigIntMinor(v.totalDebitMinorUnits),
          createdById: v.createdById || '',
          approvedById: v.approvedById ?? null,
          isReversal: Boolean(v.isReversal),
        })),
      );
    }

    if (perRes.status === 'fulfilled' && Array.isArray(perRes.value)) setPeriods(perRes.value);
    if (budRes.status === 'fulfilled' && Array.isArray(budRes.value)) {
      setBudgets(
        budRes.value.map((b) => ({
          id: b.id,
          department: b.department,
          fiscalYear: b.fiscalYear,
          accountId: b.accountId,
          accountCode: b.accountCode ?? b.account?.code,
          accountName: b.accountName ?? b.account?.name ?? 'Account',
          allocatedMinorUnits: parseBigIntMinor(b.allocatedMinorUnits),
          utilizedMinorUnits: parseBigIntMinor(b.utilizedMinorUnits ?? b.spentMinorUnits),
          overspendAction: b.overspendAction ?? 'WARN',
        })),
      );
    }
    if (stmtRes.status === 'fulfilled' && Array.isArray(stmtRes.value))
      setStatements(stmtRes.value);
    if (fundRes.status === 'fulfilled' && Array.isArray(fundRes.value)) setFunds(fundRes.value);
    if (donorRes.status === 'fulfilled') {
      setDonors(Array.isArray(donorRes.value) ? donorRes.value : (donorRes.value?.data ?? []));
    }
    if (rcpRes.status === 'fulfilled') {
      setReceipts(Array.isArray(rcpRes.value) ? rcpRes.value : (rcpRes.value?.data ?? []));
    }
    if (schRes.status === 'fulfilled' && Array.isArray(schRes.value)) setSchemes(schRes.value);
    if (appRes.status === 'fulfilled') {
      setApplications(Array.isArray(appRes.value) ? appRes.value : (appRes.value?.data ?? []));
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadAccountingData();
  }, [loadAccountingData]);

  const activePeriod = useMemo(
    () => periods.find((p) => p.startDate <= voucherDate && p.endDate >= voucherDate) ?? null,
    [periods, voucherDate],
  );
  const isPeriodLocked = Boolean(activePeriod && (activePeriod.isClosed || activePeriod.isLocked));
  const postableAccounts = useMemo(
    () => accounts.filter((a) => !a.isHeader && a.isActive),
    [accounts],
  );
  const filteredAccounts = useMemo(
    () => (coaFilterType === 'ALL' ? accounts : accounts.filter((a) => a.type === coaFilterType)),
    [accounts, coaFilterType],
  );
  const pendingDraftCount = useMemo(
    () => vouchers.filter((v) => v.status === 'DRAFT').length,
    [vouchers],
  );

  const { totalDebit, totalCredit, isBalanced, difference } = useMemo(() => {
    let deb = 0;
    let cred = 0;
    for (const line of voucherLines) {
      deb += parseFloat(line.debit) || 0;
      cred += parseFloat(line.credit) || 0;
    }
    const diff = Math.abs(deb - cred);
    return {
      totalDebit: deb,
      totalCredit: cred,
      isBalanced: diff < 0.005 && (deb > 0 || cred > 0),
      difference: Number(diff.toFixed(2)),
    };
  }, [voucherLines]);

  const handleSeedCoa = async () => {
    setIsSeedingCoa(true);
    setCoaFeedback(null);
    setVoucherFeedback(null);
    try {
      const res = await apiClient.post<{ count: number }>('/api/v1/accounting/coa/seed', {});
      await loadAccountingData();
      const msg = bi(
        `Standard COA seeded (${res?.count ?? 0} accounts).`,
        `ডিফল্ট COA তৈরি (${res?.count ?? 0}টি খাত)।`,
      );
      setCoaFeedback({ type: 'success', message: msg });
      setVoucherFeedback({ type: 'success', message: msg });
    } catch (err) {
      const msg = errMsg(err, bi('Failed to seed COA.', 'COA সিড ব্যর্থ হয়েছে।'));
      setCoaFeedback({ type: 'error', message: msg });
      setVoucherFeedback({ type: 'error', message: msg });
    } finally {
      setIsSeedingCoa(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoaFeedback(null);
    setIsCreatingAcc(true);
    try {
      await apiClient.post('/api/v1/accounting/coa', {
        code: newAccCode.trim(),
        name: newAccName.trim(),
        type: newAccType,
        category: newAccCategory.trim() || 'GENERAL',
        isReconcilable: newAccReconcilable,
        normalBalance: newAccType === 'ASSET' || newAccType === 'EXPENSE' ? 'DEBIT' : 'CREDIT',
      });
      setNewAccCode('');
      setNewAccName('');
      setCoaFeedback({
        type: 'success',
        message: bi('Account added to Chart of Accounts.', 'নতুন খাত যুক্ত হয়েছে।'),
      });
      await loadAccountingData();
    } catch (err) {
      setCoaFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to create account.', 'খাত তৈরি ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsCreatingAcc(false);
    }
  };

  const handleSubmitVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherFeedback(null);
    if (isPeriodLocked) {
      setVoucherFeedback({
        type: 'error',
        message: bi('Accounting period is closed.', 'অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে।'),
      });
      return;
    }
    if (!isBalanced) {
      setVoucherFeedback({
        type: 'error',
        message: bi('Voucher must balance.', 'ডেবিট এবং ক্রেডিট সমান হতে হবে।'),
      });
      return;
    }
    if (postableAccounts.length === 0 || voucherLines.some((l) => !l.accountId)) {
      setVoucherFeedback({
        type: 'error',
        message: bi('Seed COA and select valid accounts.', 'আগে COA সিড করে হিসাব নির্বাচন করুন।'),
      });
      return;
    }
    setIsSubmittingVoucher(true);
    try {
      const res = await apiClient.post<{ voucherNumber?: string }>('/api/v1/accounting/vouchers', {
        voucherType,
        entryDate: voucherDate,
        description: narration.trim() || 'Journal Voucher Entry',
        lines: voucherLines.map((ml) => ({
          accountId: ml.accountId,
          debitMinorUnits: String(Math.round((Number(ml.debit) || 0) * 100)),
          creditMinorUnits: String(Math.round((Number(ml.credit) || 0) * 100)),
          ...(ml.description.trim() ? { description: ml.description.trim() } : {}),
          ...(voucherFundId ? { fundId: voucherFundId } : {}),
        })),
      });
      setVoucherFeedback({
        type: 'success',
        message: bi(
          `Voucher ${res?.voucherNumber || ''} saved as Draft.`,
          `ভাউচার ${res?.voucherNumber || ''} খসড়া হিসেবে সংরক্ষিত হয়েছে।`,
        ),
      });
      setNarration('');
      await loadAccountingData();
    } catch (err) {
      setVoucherFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to submit voucher.', 'ভাউচার জমা ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsSubmittingVoucher(false);
    }
  };

  const handleApproveVoucher = async (vch: VoucherRecord) => {
    setApprovalFeedback(null);
    if (user?.id && vch.createdById === user.id) {
      setApprovalFeedback({
        type: 'error',
        message: bi('Self-approval is prohibited.', 'নিজে অনুমোদন করা নিষিদ্ধ।'),
      });
      return;
    }
    setIsActioningVoucherId(vch.id);
    try {
      await apiClient.post(`/api/v1/accounting/vouchers/${vch.id}/approve`, {});
      setApprovalFeedback({
        type: 'success',
        message: bi(`Approved ${vch.voucherNumber}.`, `${vch.voucherNumber} অনুমোদিত হয়েছে।`),
      });
      await loadAccountingData();
    } catch (err) {
      setApprovalFeedback({
        type: 'error',
        message: errMsg(err, bi('Approval failed.', 'অনুমোদন ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsActioningVoucherId(null);
    }
  };

  const handleReverseVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setApprovalFeedback(null);
    setIsActioningVoucherId(reverseTarget.id);
    try {
      const res = await apiClient.post<{ voucherNumber?: string }>(
        `/api/v1/accounting/vouchers/${reverseTarget.id}/reverse`,
        {
          reversalDate: reverseDate,
          reason: reverseReason.trim(),
        },
      );
      setApprovalFeedback({
        type: 'success',
        message: bi(
          `Reversed via ${res?.voucherNumber || ''}.`,
          `${res?.voucherNumber || ''} দিয়ে রিভার্স হয়েছে।`,
        ),
      });
      setReverseTarget(null);
      setReverseReason('');
      await loadAccountingData();
    } catch (err) {
      setApprovalFeedback({
        type: 'error',
        message: errMsg(err, bi('Reversal failed.', 'রিভার্স ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsActioningVoucherId(null);
    }
  };

  const tabs: Array<{ id: AccountingTab; label: string; perm: string }> = [
    {
      id: 'voucher',
      label: bi('Voucher Entry', 'ভাউচার এন্ট্রি'),
      perm: 'accounting.voucher.create',
    },
    {
      id: 'approval',
      label: bi(`Approval Queue (${pendingDraftCount})`, `অনুমোদন কিউ (${pendingDraftCount})`),
      perm: 'accounting.voucher.approve',
    },
    { id: 'coa', label: bi('Chart of Accounts', 'চার্ট অব অ্যাকাউন্টস'), perm: 'accounting.coa.read' },
    {
      id: 'budgets',
      label: bi('Department Budgets', 'বিভাগীয় বাজেট'),
      perm: 'accounting.budget.manage',
    },
    {
      id: 'reconciliation',
      label: bi('Bank Reconciliation', 'ব্যাংক সমন্বয়'),
      perm: 'accounting.bank.reconcile',
    },
    {
      id: 'period',
      label: bi('Period Close & Lock', 'পিরিয়ড ক্লোজ ও লক'),
      perm: 'accounting.period.manage',
    },
    {
      id: 'reports',
      label: bi('Financial Statements', 'আর্থিক বিবরণী'),
      perm: 'accounting.report.read',
    },
    {
      id: 'funds',
      label: bi('Zakat & Sadaqah Funds', 'যাকাত ও সদকা তহবিল'),
      perm: 'accounting.fund.manage',
    },
    { id: 'donations', label: bi('Donations & Receipts', 'দান ও রসিদ'), perm: 'donation.manage' },
    {
      id: 'scholarships',
      label: bi('Scholarships', 'বৃত্তি ও ডিসবার্সমেন্ট'),
      perm: 'scholarship.manage',
    },
  ];

  return (
    <div className="space-y-6">
      <Head>
        <title>
          {bi('Smart Campus - Accounting & General Ledger', 'স্মার্ট ক্যাম্পাস - অ্যাকাউন্টিং')}
        </title>
      </Head>

      <div className="bg-white rounded-none border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {bi('General Ledger & Fund Accounting', 'সাধারণ খতিয়ান ও তহবিল অ্যাকাউন্টিং')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Double-entry accounting, maker-checker vouchers, budgets, bank reconciliation & funds',
                'দ্বৈত-দাখিলা হিসাব, মেকার-চেকার ভাউচার, বাজেট, ব্যাংক সমন্বয় ও তহবিল ব্যবস্থাপনা',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isPeriodLocked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-rose-300 text-xs font-semibold bg-rose-50 text-rose-800">
                <LockIcon className="w-3.5 h-3.5" />
                {bi('Period Locked', 'পিরিয়ড লকড')}
              </span>
            ) : activePeriod ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-[#2E7D32]/30 text-xs font-semibold bg-[#EDF7EE] text-[#2E7D32]">
                <CheckCircleIcon className="w-3.5 h-3.5" />
                {activePeriod.name}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-amber-300 text-xs font-semibold bg-amber-50 text-amber-800">
                <AlertTriangleIcon className="w-3.5 h-3.5" />
                {bi('No Period for Date', 'পিরিয়ড সেট নেই')}
              </span>
            )}
          </div>
        </div>

        {globalError && (
          <div className="mt-4">
            <FeedbackBanner feedback={{ type: 'error', message: globalError }} />
          </div>
        )}

        <div className="flex overflow-x-auto gap-1 border-b border-slate-200 mt-6 pt-1">
          {tabs.map((tab) => (
            <Can key={tab.id} permission={tab.perm}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap rounded-none transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            </Can>
          ))}
        </div>
      </div>

      {activeTab === 'voucher' && (
        <Can permission="accounting.voucher.create">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 flex-wrap gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('New Journal Voucher Entry', 'নতুন জার্নাল ভাউচার')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Manual vouchers enter Draft for Maker-Checker review.',
                    'ম্যানুয়াল ভাউচার অনুমোদন কিউতে খসড়া হিসেবে জমা হবে।',
                  )}
                </p>
              </div>
              {!isLoading && postableAccounts.length === 0 && (
                <button
                  type="button"
                  disabled={isSeedingCoa}
                  onClick={() => void handleSeedCoa()}
                  className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isSeedingCoa
                    ? bi('Seeding COA...', 'তৈরি হচ্ছে...')
                    : bi('Seed Default COA', 'ডিফল্ট COA তৈরি করুন')}
                </button>
              )}
            </div>
            <FeedbackBanner feedback={voucherFeedback} />
            <form onSubmit={handleSubmitVoucher} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <input
                  type="date"
                  required
                  value={voucherDate}
                  onChange={(e) => setVoucherDate(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-sm bg-white"
                />
                <select
                  value={voucherType}
                  onChange={(e) => setVoucherType(e.target.value as VoucherRecord['voucherType'])}
                  className="px-3 py-2 border border-slate-300 rounded-none text-sm bg-white"
                >
                  <option value="PAYMENT">{bi('Payment Voucher', 'পেমেন্ট')}</option>
                  <option value="RECEIPT">{bi('Receipt Voucher', 'রসিদ')}</option>
                  <option value="JOURNAL">{bi('Journal Adjustment', 'জার্নাল')}</option>
                  <option value="CONTRA">{bi('Contra Voucher', 'কন্ট্রা')}</option>
                </select>
                <select
                  value={voucherFundId}
                  onChange={(e) => setVoucherFundId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-sm bg-white"
                >
                  <option value="">{bi('General Ledger (No Fund)', 'সাধারণ খতিয়ান')}</option>
                  {funds.map((f) => (
                    <option key={f.fundId} value={f.fundId}>
                      {f.code} - {f.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  minLength={3}
                  placeholder={bi('Description / Narration *', 'বিবরণ *')}
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-sm bg-white"
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-bold text-slate-800">
                    {bi('Ledger Lines', 'খতিয়ান লাইন')}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setVoucherLines((p) => [
                        ...p,
                        {
                          id: String(Date.now()),
                          accountId: postableAccounts[0]?.id ?? '',
                          description: '',
                          debit: '0',
                          credit: '0',
                        },
                      ])
                    }
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                  >
                    {bi('+ Add Line', '+ নতুন লাইন')}
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 w-1/4">{bi('Account', 'হিসাব')}</th>
                        <th className="py-2 px-3 w-1/3">{bi('Description', 'বিবরণ')}</th>
                        <th className="py-2 px-3 w-1/6 text-right">{bi('Debit', 'ডেবিট')}</th>
                        <th className="py-2 px-3 w-1/6 text-right">{bi('Credit', 'ক্রেডিট')}</th>
                        <th className="py-2 px-3 w-12 text-center">#</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {voucherLines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-2 px-3">
                            <select
                              value={line.accountId}
                              onChange={(e) =>
                                setVoucherLines((p) =>
                                  p.map((l) =>
                                    l.id === line.id ? { ...l, accountId: e.target.value } : l,
                                  ),
                                )
                              }
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-none text-xs bg-white"
                            >
                              {postableAccounts.length === 0 ? (
                                <option value="">{bi('Seed COA first', 'আগে COA সিড করুন')}</option>
                              ) : (
                                postableAccounts.map((acc) => (
                                  <option key={acc.id} value={acc.id}>
                                    {acc.code} - {acc.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={line.description}
                              onChange={(e) =>
                                setVoucherLines((p) =>
                                  p.map((l) =>
                                    l.id === line.id ? { ...l, description: e.target.value } : l,
                                  ),
                                )
                              }
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-none text-xs"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={line.debit}
                              onChange={(e) =>
                                setVoucherLines((p) =>
                                  p.map((l) =>
                                    l.id === line.id ? { ...l, debit: e.target.value } : l,
                                  ),
                                )
                              }
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-none text-xs text-right font-mono"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={line.credit}
                              onChange={(e) =>
                                setVoucherLines((p) =>
                                  p.map((l) =>
                                    l.id === line.id ? { ...l, credit: e.target.value } : l,
                                  ),
                                )
                              }
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-none text-xs text-right font-mono"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              disabled={voucherLines.length <= 2}
                              onClick={() =>
                                setVoucherLines((p) => p.filter((l) => l.id !== line.id))
                              }
                              className="text-rose-600 disabled:opacity-30 p-1 cursor-pointer"
                            >
                              <XIcon className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  data-testid="voucher-balance-bar"
                  className={`p-4 rounded-none border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${
                    isBalanced
                      ? 'bg-[#EDF7EE] border-[#2E7D32]/30 text-[#2E7D32]'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-4 font-mono">
                    <span>
                      {bi('Debit:', 'ডেবিট:')} {totalDebit.toLocaleString(numberLocale)}
                    </span>
                    <span>
                      {bi('Credit:', 'ক্রেডিট:')} {totalCredit.toLocaleString(numberLocale)}
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-none text-xs font-bold text-white ${
                      isBalanced ? 'bg-[#2E7D32]' : 'bg-rose-600'
                    }`}
                  >
                    {isBalanced
                      ? bi('Voucher is Fully Balanced', 'ভাউচার সম্পূর্ণ ভারসাম্যপূর্ণ')
                      : `${bi('Unbalanced! Difference:', 'ভারসাম্যহীন! অমিল:')} ${difference.toLocaleString(numberLocale)}`}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!isBalanced || isPeriodLocked || isSubmittingVoucher}
                  className="px-6 py-2.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-sm font-bold rounded-none disabled:opacity-40 cursor-pointer"
                >
                  {isSubmittingVoucher
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Post Voucher', 'ভাউচার পোস্ট করুন')}
                </button>
              </div>
            </form>
          </div>
        </Can>
      )}

      {activeTab === 'approval' && (
        <Can permission="accounting.voucher.approve">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Voucher Approval Queue (Maker-Checker)', 'ভাউচার অনুমোদন কিউ (Maker-Checker)')}
              </h3>
            </div>
            <FeedbackBanner feedback={approvalFeedback} />
            {vouchers.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No vouchers recorded yet.', 'কোনো ভাউচার নেই।')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">{bi('Voucher No.', 'নম্বর')}</th>
                      <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                      <th className="py-3 px-4">{bi('Narration', 'বিবরণ')}</th>
                      <th className="py-3 px-4 text-right">{bi('Amount', 'টাকা')}</th>
                      <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-3 px-4 text-right">{bi('Actions', 'কার্যক্রম')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vouchers.map((vch) => {
                      const isSelf = Boolean(user?.id && vch.createdById === user.id);
                      const busy = isActioningVoucherId === vch.id;
                      return (
                        <tr key={vch.id}>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {vch.voucherNumber}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">{vch.entryDate}</td>
                          <td className="py-3 px-4 text-xs">{vch.description}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold">
                            {formatBdtFromMinor(vch.totalDebitMinorUnits, numberLocale)}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">{vch.status}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {vch.status === 'DRAFT' ? (
                              isSelf ? (
                                <button
                                  type="button"
                                  disabled
                                  className="px-3 py-1 bg-slate-200 text-slate-500 text-xs font-semibold rounded-none cursor-not-allowed"
                                >
                                  {bi('Self-Approval Prohibited', 'স্ব-অনুমোদন নিষিদ্ধ')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApproveVoucher(vch)}
                                  className="px-3 py-1 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                                >
                                  {bi('Approve', 'অনুমোদন করুন')}
                                </button>
                              )
                            ) : vch.status === 'POSTED' && !vch.isReversal ? (
                              <button
                                type="button"
                                onClick={() => setReverseTarget(vch)}
                                className="px-3 py-1 border border-rose-300 text-rose-700 text-xs font-semibold rounded-none cursor-pointer"
                              >
                                {bi('Reverse', 'রিভার্স')}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">{vch.status}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {reverseTarget && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <form
                  onSubmit={handleReverseVoucher}
                  className="bg-white rounded-none border border-slate-200 max-w-md w-full p-6 space-y-4"
                >
                  <h4 className="font-bold text-slate-900">{reverseTarget.voucherNumber}</h4>
                  <input
                    type="date"
                    required
                    value={reverseDate}
                    onChange={(e) => setReverseDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                  <textarea
                    required
                    minLength={5}
                    rows={3}
                    placeholder={bi('Reason *', 'কারণ *')}
                    value={reverseReason}
                    onChange={(e) => setReverseReason(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReverseTarget(null)}
                      className="px-4 py-1.5 bg-slate-100 text-xs font-semibold rounded-none"
                    >
                      {bi('Cancel', 'বাতিল')}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-rose-600 text-white text-xs font-semibold rounded-none"
                    >
                      {bi('Confirm Reversal', 'নিশ্চিত করুন')}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'coa' && (
        <Can permission="accounting.coa.read">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 flex-wrap gap-3">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Chart of Accounts', 'চার্ট অব অ্যাকাউন্টস')}
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={coaFilterType}
                  onChange={(e) => setCoaFilterType(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="ALL">{bi('All Types', 'সকল')}</option>
                  <option value="ASSET">ASSET</option>
                  <option value="LIABILITY">LIABILITY</option>
                  <option value="EQUITY">EQUITY</option>
                  <option value="INCOME">INCOME</option>
                  <option value="EXPENSE">EXPENSE</option>
                </select>
                <button
                  type="button"
                  disabled={isSeedingCoa}
                  onClick={() => void handleSeedCoa()}
                  className="px-3 py-1.5 rounded-none bg-[#2E7D32] text-white text-xs font-semibold cursor-pointer"
                >
                  {bi('Seed Standard COA', 'স্ট্যান্ডার্ড COA সিড')}
                </button>
              </div>
            </div>
            <FeedbackBanner feedback={coaFeedback} />
            <form
              onSubmit={handleCreateAccount}
              className="p-4 bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <input
                type="text"
                required
                placeholder={bi('Code *', 'কোড *')}
                value={newAccCode}
                onChange={(e) => setNewAccCode(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <input
                type="text"
                required
                placeholder={bi('Account Name *', 'নাম *')}
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <select
                value={newAccType}
                onChange={(e) => setNewAccType(e.target.value as AccountNode['type'])}
                className="px-2.5 py-2 border border-slate-300 rounded-none text-xs bg-white"
              >
                <option value="ASSET">ASSET</option>
                <option value="LIABILITY">LIABILITY</option>
                <option value="EQUITY">EQUITY</option>
                <option value="INCOME">INCOME</option>
                <option value="EXPENSE">EXPENSE</option>
              </select>
              <input
                type="text"
                required
                value={newAccCategory}
                onChange={(e) => setNewAccCategory(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <div className="flex flex-col gap-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={newAccReconcilable}
                    onChange={(e) => setNewAccReconcilable(e.target.checked)}
                  />
                  {bi('Reconcilable', 'ব্যাংক খাত')}
                </label>
                <button
                  type="submit"
                  disabled={isCreatingAcc}
                  className="px-3 py-2 bg-[#2E7D32] text-white text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('+ Add Account', '+ খাত যোগ')}
                </button>
              </div>
            </form>
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4">{bi('Code', 'কোড')}</th>
                    <th className="py-3 px-4">{bi('Account Name', 'নাম')}</th>
                    <th className="py-3 px-4">{bi('Class', 'শ্রেণী')}</th>
                    <th className="py-3 px-4">{bi('Normal', 'স্বাভাবিক')}</th>
                    <th className="py-3 px-4 text-right">{bi('Live Balance', 'ব্যালেন্স')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAccounts.map((acc) => (
                    <tr key={acc.id}>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{acc.code}</td>
                      <td className="py-3 px-4">
                        {locale === 'bn' && acc.nameBn ? `${acc.nameBn} (${acc.name})` : acc.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">{acc.type}</td>
                      <td className="py-3 px-4 text-xs">{acc.normalBalance}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {formatBdtFromMinor(acc.balanceMinorUnits, numberLocale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      <OperationsTabs
        activeTab={activeTab}
        postableAccounts={postableAccounts}
        budgets={budgets}
        periods={periods}
        statements={statements}
        numberLocale={numberLocale}
        todayIso={todayIso}
        bi={bi}
        onRefresh={loadAccountingData}
      />

      <FundTabs
        activeTab={activeTab}
        funds={funds}
        donors={donors}
        receipts={receipts}
        schemes={schemes}
        applications={applications}
        numberLocale={numberLocale}
        todayIso={todayIso}
        bi={bi}
        onRefresh={loadAccountingData}
      />
    </div>
  );
}
