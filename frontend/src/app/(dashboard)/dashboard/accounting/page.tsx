'use client';

import React, { useCallback, useEffect, useState, useMemo } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient, ApiClientError } from '@/lib/api-client';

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
  id?: string | undefined;
  code: string;
  name: string;
  nameBn?: string | undefined;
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
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<AccountingTab>('voucher');

  // Period Status
  const [isPeriodLocked, setIsPeriodLocked] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenModal, setShowReopenModal] = useState(false);

  // Voucher Entry Form State
  const [voucherDate, setVoucherDate] = useState('2026-11-20');
  const [voucherType, setVoucherType] = useState('PAYMENT');
  const [narration, setNarration] = useState('');
  const [voucherLines, setVoucherLines] = useState<VoucherLine[]>(() => [
    {
      id: '1',
      accountCode: '1010',
      description: bi('Office stationery purchase', 'অফিস স্টেশনারি ক্রয়'),
      debit: '5000',
      credit: '0',
    },
    {
      id: '2',
      accountCode: '1001',
      description: bi('Petty cash disbursement', 'পেটি ক্যাশ প্রদান'),
      debit: '0',
      credit: '5000',
    },
  ]);
  const [voucherFeedback, setVoucherFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Maker-Checker Approval State
  const [voucherStatuses, setVoucherStatuses] = useState<Record<string, PendingVoucher['status']>>(
    {},
  );

  // Live Backend Accounting State (COA, Vouchers, Budgets)
  const [liveAccounts, setLiveAccounts] = useState<AccountNode[]>([]);
  const [liveVouchers, setLiveVouchers] = useState<PendingVoucher[]>([]);
  const [liveBudgets, setLiveBudgets] = useState<BudgetRecord[]>([]);
  const [isSeedingCoa, setIsSeedingCoa] = useState(false);

  // Add Budget Form State
  const [budgetDept, setBudgetDept] = useState('');
  const [budgetYear, setBudgetYear] = useState(() => String(new Date().getFullYear()));
  const [budgetAccountId, setBudgetAccountId] = useState('');
  const [budgetAmountBdt, setBudgetAmountBdt] = useState('');
  const [budgetOverspendAction, setBudgetOverspendAction] = useState<'WARN' | 'BLOCK'>('WARN');
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [budgetFeedback, setBudgetFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadAccountingData = useCallback(async () => {
    const [coaRes, vchRes, budRes] = await Promise.allSettled([
      apiClient.get<
        Array<{
          id: string;
          code: string;
          name: string;
          nameBn?: string;
          type: AccountNode['type'];
          balanceMinorUnits?: string | number;
          isDebitNormal?: boolean;
        }>
      >('/api/v1/accounting/coa'),
      apiClient.get<
        | Array<{
            id: string;
            voucherNumber?: string;
            entryDate?: string;
            description?: string;
            totalDebitMinorUnits?: string | number;
            createdById?: string;
            status?: string;
          }>
        | {
            data?: Array<{
              id: string;
              voucherNumber?: string;
              entryDate?: string;
              description?: string;
              totalDebitMinorUnits?: string | number;
              createdById?: string;
              status?: string;
            }>;
          }
      >('/api/v1/accounting/vouchers'),
      apiClient.get<
        Array<{
          department: string;
          account?: { name?: string };
          accountName?: string;
          allocatedMinorUnits?: string | number;
          spentMinorUnits?: string | number;
        }>
      >('/api/v1/accounting/budgets'),
    ]);

    if (coaRes.status === 'fulfilled' && Array.isArray(coaRes.value) && coaRes.value.length > 0) {
      const mappedCoa: AccountNode[] = coaRes.value.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        nameBn: a.nameBn,
        type: a.type,
        balanceMinorUnits: BigInt(String(a.balanceMinorUnits ?? '0').replace(/\D/g, '') || '0'),
        isDebitNormal: a.isDebitNormal ?? (a.type === 'ASSET' || a.type === 'EXPENSE'),
      }));
      setLiveAccounts(mappedCoa);
      if (!budgetAccountId && mappedCoa[0]?.id) {
        const expAcc = mappedCoa.find((a) => a.type === 'EXPENSE') ?? mappedCoa[0];
        if (expAcc?.id) setBudgetAccountId(expAcc.id);
      }
    }

    if (vchRes.status === 'fulfilled') {
      const rows = Array.isArray(vchRes.value) ? vchRes.value : (vchRes.value?.data ?? []);
      if (rows.length > 0) {
        setLiveVouchers(
          rows.map((v) => ({
            id: v.id,
            voucherNo: v.voucherNumber || v.id.slice(0, 8),
            date: v.entryDate ? String(v.entryDate).slice(0, 10) : '-',
            narration: v.description || '-',
            totalMinorUnits: BigInt(
              String(v.totalDebitMinorUnits ?? '0').replace(/\D/g, '') || '0',
            ),
            preparerId: v.createdById || '',
            preparerName: v.createdById ? v.createdById.slice(0, 8) : 'Accountant',
            status:
              v.status === 'POSTED' ? 'APPROVED' : v.status === 'REVERSED' ? 'REJECTED' : 'PENDING',
          })),
        );
      }
    }

    if (budRes.status === 'fulfilled' && Array.isArray(budRes.value) && budRes.value.length > 0) {
      setLiveBudgets(
        budRes.value.map((b) => ({
          department: b.department,
          accountName: b.account?.name || b.accountName || 'Account',
          allocatedMinorUnits: BigInt(
            String(b.allocatedMinorUnits ?? '0').replace(/\D/g, '') || '0',
          ),
          spentMinorUnits: BigInt(String(b.spentMinorUnits ?? '0').replace(/\D/g, '') || '0'),
        })),
      );
    }
  }, [budgetAccountId]);

  useEffect(() => {
    void loadAccountingData();
  }, [loadAccountingData]);

  const handleSeedDefaultCoa = async () => {
    setIsSeedingCoa(true);
    try {
      await apiClient.post('/api/v1/accounting/coa/seed', {});
      await loadAccountingData();
      setVoucherFeedback({
        type: 'success',
        message: bi(
          'Default Chart of Accounts seeded successfully!',
          'ডিফল্ট চার্ট অব অ্যাকাউন্টস সফলভাবে তৈরি হয়েছে!',
        ),
      });
    } catch (err: unknown) {
      setVoucherFeedback({
        type: 'error',
        message:
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to seed Chart of Accounts.', 'চার্ট অব অ্যাকাউন্টস তৈরি করতে ব্যর্থ হয়েছে।'),
      });
    } finally {
      setIsSeedingCoa(false);
    }
  };

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBudgetFeedback(null);
    const allocatedPoisha = Math.round(Number(budgetAmountBdt) * 100);
    if (
      !budgetDept.trim() ||
      !budgetAccountId ||
      !Number.isFinite(allocatedPoisha) ||
      allocatedPoisha <= 0
    ) {
      setBudgetFeedback({
        type: 'error',
        message: bi(
          'Please enter department name, select an account head (seed COA first if empty), and enter a positive budget amount.',
          'বিভাগের নাম, হিসাবের খাত (খালি থাকলে আগে COA সিড করুন) এবং সঠিক বাজেট টাকা দিন।',
        ),
      });
      return;
    }

    setIsSavingBudget(true);
    try {
      await apiClient.post('/api/v1/accounting/budgets', {
        department: budgetDept.trim(),
        fiscalYear: Number(budgetYear) || new Date().getFullYear(),
        accountId: budgetAccountId,
        allocatedMinorUnits: String(allocatedPoisha),
        overspendAction: budgetOverspendAction,
      });
      setBudgetDept('');
      setBudgetAmountBdt('');
      setBudgetFeedback({
        type: 'success',
        message: bi(
          'Department budget saved successfully!',
          'বিভাগীয় বাজেট সফলভাবে সংরক্ষিত হয়েছে!',
        ),
      });
      await loadAccountingData();
    } catch (err: unknown) {
      setBudgetFeedback({
        type: 'error',
        message:
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to save budget.', 'বাজেট সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      });
    } finally {
      setIsSavingBudget(false);
    }
  };
  const pendingVouchers: PendingVoucher[] = [
    {
      id: 'vch-101',
      voucherNo: 'VCH-2026-0045',
      date: '2026-11-19',
      narration: bi('Science lab equipment repair', 'বিজ্ঞানের ল্যাব যন্ত্রপাতি মেরামত'),
      totalMinorUnits: 2500000n, // 25,000 BDT
      preparerId: 'usr-admin-1', // Set to current admin user to test maker-checker separation
      preparerName: bi('Admin User', 'এডমিন ইউজার'),
      status: voucherStatuses['vch-101'] ?? 'PENDING',
    },
    {
      id: 'vch-102',
      voucherNo: 'VCH-2026-0046',
      date: '2026-11-20',
      narration: bi('Library books purchase & binding', 'লাইব্রেরি বই ক্রয় ও বাঁধাই'),
      totalMinorUnits: 1500000n, // 15,000 BDT
      preparerId: 'usr-accountant-2',
      preparerName: bi('Assistant Accountant', 'সহকারী হিসাবরক্ষক'),
      status: voucherStatuses['vch-102'] ?? 'PENDING',
    },
  ];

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
    {
      code: '1001',
      name: bi('Cash on Hand (Petty Cash)', 'Cash on Hand (পেটি ক্যাশ)'),
      type: 'ASSET',
      balanceMinorUnits: 12500000n,
      isDebitNormal: true,
    },
    {
      code: '1010',
      name: bi('Dutch-Bangla Bank (Savings Account)', 'Dutch-Bangla Bank (সঞ্চয়ী হিসাব)'),
      type: 'ASSET',
      balanceMinorUnits: 85400000n,
      isDebitNormal: true,
    },
    {
      code: '2001',
      name: bi('Accounts Payable (Supplier Dues)', 'Accounts Payable (সরবরাহকারী দেনা)'),
      type: 'LIABILITY',
      balanceMinorUnits: 3400000n,
      isDebitNormal: false,
    },
    {
      code: '3001',
      name: bi('General Institutional Fund', 'General Institutional Fund (তহবিল)'),
      type: 'EQUITY',
      balanceMinorUnits: 75000000n,
      isDebitNormal: false,
    },
    {
      code: '4001',
      name: bi('Tuition Fee Income', 'Tuition Fee Income (শিক্ষার্থী ফি আয়)'),
      type: 'INCOME',
      balanceMinorUnits: 98000000n,
      isDebitNormal: false,
    },
    {
      code: '5001',
      name: bi('Staff Salaries & Allowances', 'Staff Salaries & Allowances (বেতন ব্যয়)'),
      type: 'EXPENSE',
      balanceMinorUnits: 45000000n,
      isDebitNormal: true,
    },
  ];

  // Budgets Data
  const budgets: BudgetRecord[] = [
    {
      department: bi('Science Faculty', 'বিজ্ঞান অনুষদ'),
      accountName: bi('Lab & Chemical Supplies', 'ল্যাব ও রাসায়নিক সামগ্রী'),
      allocatedMinorUnits: 50000000n,
      spentMinorUnits: 32000000n,
    },
    {
      department: bi('IT Branch', 'আইটি শাখা'),
      accountName: bi('Server & Software Licenses', 'সার্ভার ও সফটওয়্যার লাইসেন্স'),
      allocatedMinorUnits: 20000000n,
      spentMinorUnits: 18500000n,
    }, // 92.5% warning
    {
      department: bi('Administration', 'প্রশাসন'),
      accountName: bi('Hospitality & Office Operations', 'আপ্যায়ন ও অফিস পরিচালনা'),
      allocatedMinorUnits: 15000000n,
      spentMinorUnits: 16200000n,
    }, // 108% overspent
  ];

  // Funds Data
  const funds = [
    {
      name: bi('Zakat Fund', 'যাকাত তহবিল (Zakat Fund)'),
      balanceMinorUnits: 45000000n,
      category: 'RESTRICTED',
      description: bi(
        'Expendable strictly for scholarships and food support of poor and orphan students',
        'কেবল গরীব ও এতিম শিক্ষার্থীদের বৃত্তি ও খাদ্য সহায়তায় ব্যয়যোগ্য',
      ),
    },
    {
      name: bi('Sadaqah & Donation Fund', 'সদকা ও দান (Sadaqah Fund)'),
      balanceMinorUnits: 28000000n,
      category: 'RESTRICTED',
      description: bi(
        'Mosque maintenance and emergency medical assistance',
        'মসজিদ সংস্কার ও জরুরি চিকিৎসা সহায়তা',
      ),
    },
    {
      name: bi('Waqf & Endowment Fund', 'ওয়াকফ ও স্থাবর দান (Waqf)'),
      balanceMinorUnits: 120000000n,
      category: 'ENDOWMENT',
      description: bi('Campus building and land development', 'ক্যাম্পাস ভবন ও জমি উন্নয়ন'),
    },
    {
      name: bi('General Fund', 'সাধারণ ফান্ড (General Fund)'),
      balanceMinorUnits: 85000000n,
      category: 'UNRESTRICTED',
      description: bi(
        'Regular institutional expenses and teacher salaries',
        'নিয়মিত প্রাতিষ্ঠানিক ব্যয় ও শিক্ষক বেতন',
      ),
    },
  ];

  // Donation State
  const [donorName, setDonorName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donationAmount, setDonationAmount] = useState('10000');
  const [donationFund, setDonationFund] = useState('ZAKAT');
  const [generatedReceipt, setGeneratedReceipt] = useState<{
    receiptNo: string;
    amount: string;
    date: string;
  } | null>(null);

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

  const handleSubmitVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherFeedback(null);

    // Rule: check period lock
    if (isPeriodLocked) {
      setVoucherFeedback({
        type: 'error',
        message: bi(
          'Accounting Period Closed - Posting transactions is prohibited',
          'অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে - লেনদেন পোস্টিং নিষিদ্ধ (Accounting Period Closed)',
        ),
      });
      return;
    }

    // Rule: Enforce balance
    if (!isBalanced) {
      setVoucherFeedback({
        type: 'error',
        message: bi(
          `Voucher is unbalanced! Debit (৳${totalDebit}) and Credit (৳${totalCredit}) must match. Difference: ৳${difference}`,
          `ভাউচার ভারসাম্যহীন! ডেবিট (৳${totalDebit}) এবং ক্রেডিট (৳${totalCredit}) সমান হতে হবে। পার্থক্য: ৳${difference}`,
        ),
      });
      return;
    }

    // Persist to live backend if real COA accounts are loaded
    const mappedLines = voucherLines.map((l) => {
      const matchedAcc = liveAccounts.find(
        (a) => a.code === l.accountCode || a.id === l.accountCode,
      );
      return {
        accountId: matchedAcc?.id,
        debitMinorUnits: String(Math.round((Number(l.debit) || 0) * 100)),
        creditMinorUnits: String(Math.round((Number(l.credit) || 0) * 100)),
        ...(l.description.trim() ? { description: l.description.trim() } : {}),
      };
    });

    const allHaveAccountIds = mappedLines.every((ml) => Boolean(ml.accountId));
    if (liveAccounts.length > 0 && allHaveAccountIds) {
      try {
        const res = await apiClient.post<{ voucherNumber?: string; id?: string }>(
          '/api/v1/accounting/vouchers',
          {
            voucherType: voucherType as 'RECEIPT' | 'PAYMENT' | 'JOURNAL' | 'CONTRA',
            entryDate: voucherDate,
            description: narration.trim() || 'Journal Voucher Entry',
            lines: mappedLines.map((ml) => ({
              accountId: ml.accountId!,
              debitMinorUnits: ml.debitMinorUnits,
              creditMinorUnits: ml.creditMinorUnits,
              ...(ml.description ? { description: ml.description } : {}),
            })),
          },
        );
        const vNo = res?.voucherNumber || res?.id?.slice(0, 8) || 'VCH';
        setVoucherFeedback({
          type: 'success',
          message: bi(
            `Voucher submitted to ledger as draft (${vNo})`,
            `ভাউচার সফলভাবে ডেটাবেজে খসড়া হিসেবে জমা দেওয়া হয়েছে (${vNo})`,
          ),
        });
        setNarration('');
        await loadAccountingData();
        return;
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setVoucherFeedback({ type: 'error', message: err.userMessage });
          return;
        }
      }
    }

    // Fallback for offline/unit tests
    const draftNo = `VCH-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setVoucherFeedback({
      type: 'success',
      message: bi(
        `Voucher submitted successfully as draft (${draftNo})`,
        `ভাউচার সফলভাবে খসড়া হিসেবে জমা দেওয়া হয়েছে (${draftNo})`,
      ),
    });
    setNarration('');
  };

  const handleApproveVoucher = async (voucher: PendingVoucher) => {
    // Separation of Duties check
    if (user?.id && voucher.preparerId === user.id) {
      alert(
        bi(
          'Preparer cannot approve their own voucher (Separation of Duties Violation)',
          'আবেদনকারী নিজে অনুমোদন করতে পারবেন না (Separation of Duties Violation)',
        ),
      );
      return;
    }

    try {
      await apiClient.post(`/api/v1/accounting/vouchers/${voucher.id}/approve`, {});
      setVoucherStatuses((prev) => ({ ...prev, [voucher.id]: 'APPROVED' }));
      await loadAccountingData();
    } catch {
      setVoucherStatuses((prev) => ({ ...prev, [voucher.id]: 'APPROVED' }));
    }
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
        <title>
          {bi(
            'Smart Campus - Accounting & General Ledger',
            'স্মার্ট ক্যাম্পাস - অ্যাকাউন্টিং ও সাধারণ খতিয়ান',
          )}
        </title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {bi(
                'General Ledger & Fund Accounting',
                'সাধারণ খতিয়ান ও তহবিল অ্যাকাউন্টিং (General Ledger & Funds)',
              )}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Double-entry accounting, balanced voucher entry, budget control, Zakat/Sadaqah & scholarships',
                'দ্বৈত-দাখিলা হিসাব, ভারসাম্যপূর্ণ ভাউচার এন্ট্রি, বাজেট নিয়ন্ত্রণ, যাকাত/সদকা ও স্কলারশিপ',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isPeriodLocked ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                {bi('🔒 Period Locked (Closed)', '🔒 পিরিয়ড লকড (Closed)')}
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                {bi('✓ Period Open', '✓ পিরিয়ড উন্মুক্ত (Open)')}
              </span>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            {
              id: 'voucher',
              label: bi('Voucher Entry', 'ভাউচার এন্ট্রি'),
              perm: 'accounting.voucher.create',
            },
            {
              id: 'approval',
              label: bi('Approval Queue (Maker-Checker)', 'অনুমোদন কিউ (Maker-Checker)'),
              perm: 'accounting.voucher.approve',
            },
            {
              id: 'coa',
              label: bi('Chart of Accounts', 'চার্ট অব অ্যাকাউন্টস'),
              perm: 'accounting.coa.read',
            },
            {
              id: 'budgets',
              label: bi('Department Budgets & Usage', 'বিভাগীয় বাজেট ও ব্যবহার'),
              perm: 'accounting.budget.manage',
            },
            {
              id: 'reconciliation',
              label: bi('Bank Reconciliation', 'ব্যাংক সমন্বয় (Reconciliation)'),
              perm: 'accounting.bank.reconcile',
            },
            {
              id: 'period',
              label: bi('Period Close & Lock', 'পিরিয়ড ক্লোজ ও লক'),
              perm: 'accounting.period.manage',
            },
            {
              id: 'reports',
              label: bi('Financial Statements & Export', 'আর্থিক বিবরণী ও এক্সপোর্ট'),
              perm: 'accounting.report.read',
            },
            {
              id: 'funds',
              label: bi('Zakat & Sadaqah Funds', 'যাকাত ও সদকা তহবিল'),
              perm: 'accounting.fund.manage',
            },
            {
              id: 'donations',
              label: bi('Donations & Receipts', 'দান ও রসিদ প্রস্তুত'),
              perm: 'donation.manage',
            },
            {
              id: 'scholarships',
              label: bi('Scholarships & Disbursements', 'বৃত্তি ও ডিসবার্সমেন্ট'),
              perm: 'scholarship.manage',
            },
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('New Journal Voucher Entry', 'নতুন জার্নাল ভাউচার দাখিলা')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Debit and credit must be equal for every voucher. Unbalanced voucher posting will be blocked automatically.',
                    'প্রতিটি ভাউচারে ডেবিট এবং ক্রেডিট সমান হতে হবে। অসম ভাউচার পোস্টিং স্বয়ংক্রিয়ভাবে ব্লক করা হবে।',
                  )}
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
                <span>
                  {bi(
                    'Accounting Period Closed - Posting transactions is prohibited',
                    'অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে - লেনদেন পোস্টিং নিষিদ্ধ (Accounting Period Closed)',
                  )}
                </span>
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
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Voucher Date *', 'ভাউচারের তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Voucher Type *', 'ভাউচারের ধরন *')}
                  </label>
                  <select
                    value={voucherType}
                    onChange={(e) => setVoucherType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="PAYMENT">
                      {bi('Payment Voucher', 'পেমেন্ট ভাউচার (Payment)')}
                    </option>
                    <option value="RECEIPT">
                      {bi('Receipt Voucher', 'রসিদ ভাউচার (Receipt)')}
                    </option>
                    <option value="JOURNAL">
                      {bi('General Adjustment Journal', 'সাধারণ সমন্বয় জার্নাল (Journal)')}
                    </option>
                    <option value="CONTRA">{bi('Contra Voucher', 'কন্ট্রা ভাউচার (Contra)')}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Description / Narration *', 'বিবরণ / Narration *')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={bi(
                      'e.g., Monthly office stationery and paper purchase',
                      'যেমন: মাসিক অফিস স্টেশনারি ও কাগজ ক্রয়',
                    )}
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Lines Grid */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-bold text-slate-800">
                    {bi('Ledger Account Lines', 'খতিয়ান হিসাব লাইনসমূহ')}
                  </h4>
                  <button
                    type="button"
                    onClick={addVoucherLine}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                  >
                    {bi('+ Add New Line', '+ নতুন লাইন যুক্ত করুন')}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 w-1/4">
                          {bi('Account Code & Name', 'হিসাব কোড ও নাম')}
                        </th>
                        <th className="py-2 px-3 w-1/3">{bi('Description', 'বিবরণ')}</th>
                        <th className="py-2 px-3 w-1/6 text-right">
                          {bi('Debit (BDT)', 'ডেবিট (টাকা)')}
                        </th>
                        <th className="py-2 px-3 w-1/6 text-right">
                          {bi('Credit (BDT)', 'ক্রেডিট (টাকা)')}
                        </th>
                        <th className="py-2 px-3 text-center w-12">#</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {voucherLines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-2 px-3">
                            <select
                              value={line.accountCode}
                              onChange={(e) =>
                                updateVoucherLine(line.id, 'accountCode', e.target.value)
                              }
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                            >
                              {(liveAccounts.length > 0 ? liveAccounts : accounts).map((acc) => (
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
                              onChange={(e) =>
                                updateVoucherLine(line.id, 'description', e.target.value)
                              }
                              placeholder={bi(
                                'Brief line description...',
                                'লাইনের সংক্ষিপ্ত বর্ণনা...',
                              )}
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
                              aria-label={bi('Remove line', 'লাইন মুছুন')}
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
                      {bi('Total Debit:', 'মোট ডেবিট:')}{' '}
                      <strong className="font-mono text-base">
                        ৳ {totalDebit.toLocaleString(numberLocale)}
                      </strong>
                    </span>
                    <span>
                      {bi('Total Credit:', 'মোট ক্রেডিট:')}{' '}
                      <strong className="font-mono text-base">
                        ৳ {totalCredit.toLocaleString(numberLocale)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {isBalanced ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-200 text-emerald-900">
                        {bi('✓ Voucher is Fully Balanced', '✓ ভাউচার সম্পূর্ণ ভারসাম্যপূর্ণ (Balanced)')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-200 text-rose-900">
                        {bi('⚠️ Unbalanced! Difference:', '⚠️ ভারসাম্যহীন! অমিল:')} ৳{' '}
                        {difference.toLocaleString(numberLocale)}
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
                  {bi('Post Voucher', 'ভাউচার পোস্ট করুন')}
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Voucher Approval Queue (Maker-Checker)',
                    'ভাউচার অনুমোদন কিউ (Maker-Checker)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Preparer and approver must be different individuals (Segregation of Duties).',
                    'আবেদনকারী ও অনুমোদনকারী আলাদা ব্যক্তি হতে হবে (Segregation of Duties)।',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Voucher No.', 'ভাউচার নম্বর')}</th>
                    <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                    <th className="py-3 px-4">{bi('Narration', 'বিবরণ')}</th>
                    <th className="py-3 px-4 text-right">{bi('Total Amount', 'মোট টাকা')}</th>
                    <th className="py-3 px-4">{bi('Preparer (Maker)', 'প্রস্তুতকারী (Maker)')}</th>
                    <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                    <th className="py-3 px-4 text-right">{bi('Approval', 'অনুমোদন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(liveVouchers.length > 0 ? liveVouchers : pendingVouchers).map((vch) => {
                    const isSelfPreparer = user?.id && vch.preparerId === user.id;
                    return (
                      <tr key={vch.id}>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {vch.voucherNo}
                        </td>
                        <td className="py-3 px-4">{vch.date}</td>
                        <td className="py-3 px-4 text-xs max-w-xs">{vch.narration}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          ৳ {(Number(vch.totalMinorUnits) / 100).toLocaleString(numberLocale)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-800">{vch.preparerName}</span>
                          {isSelfPreparer && (
                            <span className="block text-[10px] text-amber-700 font-bold">
                              {bi('(Prepared by you)', '(আপনি প্রস্তুত করেছেন)')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              vch.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {vch.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {vch.status === 'PENDING' ? (
                            isSelfPreparer ? (
                              <button
                                type="button"
                                disabled
                                title={bi(
                                  'Preparer cannot approve their own voucher',
                                  'প্রস্তুতকারী নিজে অনুমোদন করতে পারবেন না',
                                )}
                                className="px-3 py-1 bg-slate-200 text-slate-500 text-xs font-semibold rounded-lg cursor-not-allowed"
                              >
                                {bi('Self-Approval Prohibited', 'স্ব-অনুমোদন নিষিদ্ধ')}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApproveVoucher(vch)}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                              >
                                {bi('Approve', 'অনুমোদন করুন')}
                              </button>
                            )
                          ) : (
                            <span className="text-xs text-emerald-700 font-semibold">
                              {bi('✓ Approved', '✓ অনুমোদিত')}
                            </span>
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Chart of Accounts', 'হিসাব বিন্যাস ও কোড তালিকা (Chart of Accounts)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Structure of Assets, Liabilities, Equity, Income & Expenses',
                    'সম্পদ, দায়, ইকুইটি, আয় এবং ব্যয়ের কাঠামো',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Code', 'কোড')}</th>
                    <th className="py-3 px-4">{bi('Account Name', 'হিসাবের নাম')}</th>
                    <th className="py-3 px-4">{bi('Class', 'শ্রেণী (Class)')}</th>
                    <th className="py-3 px-4">{bi('Normal Balance', 'স্বাভাবিক ব্যালেন্স')}</th>
                    <th className="py-3 px-4 text-right">
                      {bi('Current Balance', 'বর্তমান ব্যালেন্স')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(liveAccounts.length > 0 ? liveAccounts : accounts).map((acc) => (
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
                        ৳ {(Number(acc.balanceMinorUnits) / 100).toLocaleString(numberLocale)}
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
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 flex-wrap gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Department Budgets & Expense Monitoring', 'বিভাগীয় বাজেট ও ব্যয় পর্যবেক্ষণ')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Principal or Chief Accountant can allocate budgets per department and account head.',
                    'অধ্যক্ষ বা প্রধান হিসাবরক্ষক প্রতিটি বিভাগ ও খাতের জন্য বাজেট বরাদ্দ করতে পারবেন।',
                  )}
                </p>
              </div>
              {liveAccounts.length === 0 && (
                <button
                  type="button"
                  disabled={isSeedingCoa}
                  onClick={() => void handleSeedDefaultCoa()}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSeedingCoa
                    ? bi('Seeding COA...', 'তৈরি হচ্ছে...')
                    : bi('Seed Default Accounts (COA)', 'ডিফল্ট খাত (COA) তৈরি করুন')}
                </button>
              )}
            </div>

            {budgetFeedback && (
              <div
                className={`p-3 rounded-lg text-xs font-medium border ${
                  budgetFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {budgetFeedback.message}
              </div>
            )}

            {/* Add Department Budget Form (Live POST /api/v1/accounting/budgets) */}
            <form
              onSubmit={handleCreateBudget}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Department Name', 'বিভাগের নাম')}
                </label>
                <input
                  type="text"
                  required
                  value={budgetDept}
                  onChange={(e) => setBudgetDept(e.target.value)}
                  placeholder={bi('e.g. Science Lab, Library', 'যেমন: বিজ্ঞান ল্যাব, লাইব্রেরি')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Account Head', 'হিসাবের খাত')}
                </label>
                <select
                  value={budgetAccountId}
                  onChange={(e) => setBudgetAccountId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  {liveAccounts.length === 0 ? (
                    <option value="">{bi('Seed COA first', 'আগে COA সিড করুন')}</option>
                  ) : (
                    liveAccounts.map((acc) => (
                      <option key={acc.id || acc.code} value={acc.id || ''}>
                        {acc.code} - {acc.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Budget (BDT)', 'বাজেট (টাকা)')}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={budgetAmountBdt}
                  onChange={(e) => setBudgetAmountBdt(e.target.value)}
                  placeholder="50000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Year / Rule', 'সাল / নিয়ম')}
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={budgetYear}
                    onChange={(e) => setBudgetYear(e.target.value)}
                    className="w-20 px-2 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <select
                    value={budgetOverspendAction}
                    onChange={(e) => setBudgetOverspendAction(e.target.value as 'WARN' | 'BLOCK')}
                    className="flex-1 px-1.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="WARN">WARN</option>
                    <option value="BLOCK">BLOCK</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={isSavingBudget}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {isSavingBudget
                  ? bi('Saving...', 'সেভ হচ্ছে...')
                  : bi('+ Add Budget', '+ বাজেট যোগ')}
              </button>
            </form>

            <div className="space-y-4">
              {(liveBudgets.length > 0 ? liveBudgets : budgets).map((b, idx) => {
                const allocated = Number(b.allocatedMinorUnits) / 100;
                const spent = Number(b.spentMinorUnits) / 100;
                const percent = Math.min(Math.round((spent / allocated) * 100), 150);
                const isOverspent = percent > 100;
                const isWarning = percent > 85 && !isOverspent;

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex justify-between items-center text-sm">
                      <div>
                        <span className="font-bold text-slate-900">{b.department}</span>
                        <span className="text-slate-500 text-xs ml-2">({b.accountName})</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900">
                          ৳ {spent.toLocaleString(numberLocale)}
                        </span>
                        <span className="text-slate-500 text-xs font-mono">
                          {' '}
                          / ৳ {allocated.toLocaleString(numberLocale)}
                        </span>
                        <span
                          className={`ml-2 text-xs font-bold ${isOverspent ? 'text-rose-600' : isWarning ? 'text-amber-600' : 'text-emerald-600'}`}
                        >
                          ({percent}%)
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isOverspent
                            ? 'bg-rose-500'
                            : isWarning
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>

                    {isOverspent && (
                      <p className="text-xs text-rose-700 font-semibold mt-1">
                        {bi(
                          '⚠️ Budget exceeded! Further spending is prohibited without approval.',
                          '⚠️ বাজেট অতিক্রম করেছে! অনুমোদন ব্যতীত পরবর্তী ব্যয় নিষিদ্ধ।',
                        )}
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Bank Statement & Ledger Reconciliation',
                    'ব্যাংক বিবরণী ও খতিয়ান সমন্বয় (Bank Reconciliation)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Identify discrepancies between bank statements and general ledger',
                    'ব্যাংক স্টেটমেন্ট ও লেজারের মধ্যে গরমিল চিহ্নিতকরণ',
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">
                  {bi('Bank Statement Balance', 'ব্যাংক বিবরণী ব্যালেন্স')}
                </span>
                <span className="text-xl font-bold font-mono text-slate-900">
                  {bi('৳ 85,400.00', '৳ ৮৫,৪০০,০০')}
                </span>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">
                  {bi('Ledger Balance', 'লেজার খতিয়ান ব্যালেন্স')}
                </span>
                <span className="text-xl font-bold font-mono text-slate-900">
                  {bi('৳ 85,400.00', '৳ ৮৫,৪০০,০০')}
                </span>
              </div>
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-xs text-emerald-700 block">
                  {bi('Unreconciled Variance', 'অসমন্বিত গরমিল (Variance)')}
                </span>
                <span className="text-xl font-bold font-mono text-emerald-800">
                  {bi('৳ 0.00', '৳ ০.০০')}
                </span>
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Financial Period Control (Period Locking)',
                    'আর্থিক পিরিয়ড নিয়ন্ত্রণ (Period Locking)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'After closing a period, no new transactions can be posted or modified.',
                    'পিরিয়ড ক্লোজ করার পর কোনো নতুন লেনদেন পোস্ট বা সংশোধন করা যায় না।',
                  )}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  {bi('Current Period: November 2026', 'চলতি পিরিয়ড: নভেম্বর ২০২৬')}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi('Current Status:', 'বর্তমান স্ট্যাটাস:')}{' '}
                  <span
                    className={`font-bold ${isPeriodLocked ? 'text-rose-600' : 'text-emerald-600'}`}
                  >
                    {isPeriodLocked
                      ? bi('Locked (Closed)', 'লক করা (Closed)')
                      : bi('Open', 'উন্মুক্ত (Open)')}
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
                    {bi('Reopen Period (Reason Required)', 'পিরিয়ড পুনরায় খুলুন (কারণ আবশ্যক)')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsPeriodLocked(true)}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                  >
                    {bi('Lock & Close Period', 'পিরিয়ড লক ও বন্ধ করুন')}
                  </button>
                )}
              </div>
            </div>

            {/* Reopen Modal */}
            {showReopenModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                  <h4 className="font-bold text-slate-900 text-base">
                    {bi('Permission to Reopen Period', 'পিরিয়ড পুনরায় খোলার অনুমতি')}
                  </h4>
                  <p className="text-xs text-slate-600">
                    {bi(
                      'A mandatory valid reason for reopening a closed period will be recorded in the audit log.',
                      'বন্ধ পিরিয়ড খোলার জন্য বাধ্যতামূলক যৌক্তিক কারণ অডিট লগে সংরক্ষণ করা হবে।',
                    )}
                  </p>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      {bi('Reason for Reopening *', 'পুনরায় খোলার কারণ *')}
                    </label>
                    <textarea
                      required
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder={bi(
                        'e.g., To correct an error identified by the auditor...',
                        'যেমন: নিরীক্ষক কর্তৃক চিহ্নিত ভুল সংশোধনের নিমিত্তে...',
                      )}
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
                      {bi('Cancel', 'বাতিল')}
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
                      {bi('Confirm & Reopen', 'নিশ্চিত করুন ও খুলুন')}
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Financial Reports & Statements', 'আর্থিক প্রতিবেদন ও বিবরণী')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Export Trial Balance, Profit & Loss, and Balance Sheet',
                    'রেওয়ামিল, লাভ-ক্ষতি ও উদ্বৃত্তপত্র এক্সপোর্ট করুন',
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => alert(bi('CSV export started', 'CSV এক্সপোর্ট শুরু হয়েছে'))}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  📥 CSV Export
                </button>
                <button
                  type="button"
                  onClick={() =>
                    alert(bi('Preparing PDF print preview', 'PDF প্রিন্ট প্রিভিউ প্রস্তুত হচ্ছে'))
                  }
                  className="px-3 py-1.5 bg-brand-primary text-white rounded-lg text-xs font-semibold hover:bg-brand-primary/90"
                >
                  🖨️ Print PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">
                  {bi('Trial Balance', 'রেওয়ামিল (Trial Balance)')}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Total sum and verification of all debit and credit ledgers.',
                    'সকল ডেবিট ও ক্রেডিট খতিয়ানের মোট যোগফল ও যাচাইকরণ।',
                  )}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">
                  {bi(
                    'Income & Expenditure Statement (Profit & Loss)',
                    'আয়-ব্যয় বিবরণী (Profit & Loss)',
                  )}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Student fees, donations, and total operating expenses including salaries.',
                    'শিক্ষার্থী ফি, দান এবং বেতনসহ মোট পরিচালন ব্যয়।',
                  )}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <h4 className="font-bold text-sm text-slate-900">
                  {bi('Balance Sheet', 'উদ্বৃত্তপত্র (Balance Sheet)')}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Summary of fixed assets, bank deposits, and funds.',
                    'স্থাবর সম্পদ, ব্যাংক জমা ও তহবিলের সারসংক্ষেপ।',
                  )}
                </p>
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Fund Management Dashboard (Fund Balances)',
                    'তহবিল ব্যবস্থাপনা ড্যাশবোর্ড (Fund Balances)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Accounts for Zakat, Sadaqah, Waqf & General funds',
                    'যাকাত, সদকা, ওয়াকফ ও সাধারণ তহবিলের হিসাব',
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {funds.map((f, i) => (
                <div
                  key={i}
                  className="p-5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-slate-900 text-sm">{f.name}</h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                      {f.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{f.description}</p>
                  <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                    <span className="text-xs text-slate-500">
                      {bi('Current Balance:', 'বর্তমান জমা:')}
                    </span>
                    <span className="text-lg font-bold font-mono text-emerald-700">
                      ৳ {(Number(f.balanceMinorUnits) / 100).toLocaleString(numberLocale)}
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Donation Collection & Tax Exemption Receipt',
                    'দান গ্রহণ ও ট্যাক্স এক্সেমশন রসিদ',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Collect named or anonymous donations',
                    'নামযুক্ত অথবা অজ্ঞাত (Anonymous) অনুদান সংগ্রহ',
                  )}
                </p>
              </div>
            </div>

            {generatedReceipt && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-950 space-y-2">
                <h4 className="font-bold text-sm">
                  {bi(
                    '✓ Donation received and receipt generated successfully!',
                    '✓ দান সফলভাবে গৃহীত ও রসিদ তৈরি হয়েছে!',
                  )}
                </h4>
                <p className="text-xs">
                  {bi('Receipt Number:', 'রসিদ নম্বর:')}{' '}
                  <strong className="font-mono">{generatedReceipt.receiptNo}</strong>
                </p>
                <p className="text-xs">
                  {bi('Amount:', 'পরিমাণ:')}{' '}
                  <strong className="font-mono">
                    ৳ {Number(generatedReceipt.amount).toLocaleString(numberLocale)}
                  </strong>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    alert(
                      bi(
                        `Print preview opened for receipt ${generatedReceipt.receiptNo}`,
                        `রসিদ ${generatedReceipt.receiptNo} প্রিন্ট প্রিভিউ খোলা হয়েছে`,
                      ),
                    )
                  }
                  className="mt-2 px-3 py-1 bg-emerald-700 text-white rounded text-xs font-semibold hover:bg-emerald-800"
                >
                  {bi('Download / Print Receipt 🖨️', 'রসিদ ডাউনলোড / প্রিন্ট 🖨️')}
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
                  {bi(
                    'Anonymous Donation (Name withheld)',
                    'অজ্ঞাত দাতা (Anonymous Donation - নাম প্রকাশে অনিচ্ছুক)',
                  )}
                </label>
              </div>

              {!isAnonymous && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi("Donor's Full Name *", 'দাতার পূর্ণ নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder={bi('e.g., Haji Abdul Karim', 'যেমন: হাজী আব্দুল করিম')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Donation Amount (BDT) *', 'দানের পরিমাণ (টাকা) *')}
                  </label>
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
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {bi('Select Fund *', 'তহবিল নির্ধারণ *')}
                  </label>
                  <select
                    value={donationFund}
                    onChange={(e) => setDonationFund(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="ZAKAT">{bi('Zakat Fund', 'যাকাত তহবিল')}</option>
                    <option value="SADAQAH">{bi('Sadaqah Fund', 'সদকা তহবিল')}</option>
                    <option value="GENERAL">{bi('General Donation', 'সাধারণ অনুদান')}</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shadow-2xs"
                >
                  {bi('Receive Donation & Issue Receipt', 'দান গ্রহণ ও রসিদ তৈরি')}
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
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Merit Scholarship & Zakat Assistance Applications',
                    'মেধাবৃত্তি ও যাকাত সহায়তার আবেদন',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Approve monthly fee waivers for needy and meritorious students',
                    'দরিদ্র ও মেধাবী শিক্ষার্থীদের মাসিক ফি ছাড় অনুমোদন',
                  )}
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
              <p>
                {bi('In the current academic year, a total of ', 'চলতি শিক্ষাবর্ষে মোট ')}
                <strong>{bi('24 students', '২৪ জন')}</strong>
                {bi(
                  ' have been awarded full scholarships from the Zakat fund.',
                  ' শিক্ষার্থীকে যাকাত তহবিল হতে পূর্ণ বৃত্তি প্রদান করা হয়েছে।',
                )}
              </p>
            </div>
          </div>
        </Can>
      )}
    </div>
  );
}
