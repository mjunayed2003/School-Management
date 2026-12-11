'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { FileTextIcon } from '@/components/ui/icons';
import {
  FeedbackBanner,
  formatBdtFromMinor,
  sanitizeCsvCell,
  type AccountNode,
  type AccountingTab,
  type BankStatementSummary,
  type BudgetRecord,
  type FeedbackMessage,
  type PeriodRecord,
} from './shared';

interface BankStatementDetail {
  id: string;
  accountCode: string;
  accountName: string;
  statementDate: string;
  lines: Array<{
    id: string;
    transactionDate: string;
    description: string;
    reference?: string | null;
    amountMinorUnits: string;
    isReconciled: boolean;
  }>;
}

interface TrialBalanceReport {
  fiscalYear: number;
  asOfDate: string;
  accounts: Array<{
    code: string;
    name: string;
    type: string;
    debitMinorUnits: string;
    creditMinorUnits: string;
  }>;
  totalDebitMinorUnits: string;
  totalCreditMinorUnits: string;
  isBalanced: boolean;
}

interface IncomeStatementReport {
  totalIncomeMinorUnits: string;
  totalExpensesMinorUnits: string;
  netProfitLossMinorUnits: string;
}

interface BalanceSheetReport {
  totalAssetsMinorUnits: string;
  totalLiabilitiesAndEquityMinorUnits: string;
  isTiedOut: boolean;
}

interface OperationsTabsProps {
  activeTab: AccountingTab;
  postableAccounts: AccountNode[];
  budgets: BudgetRecord[];
  periods: PeriodRecord[];
  statements: BankStatementSummary[];
  numberLocale: string;
  todayIso: string;
  bi: (en: string, bn: string) => string;
  onRefresh: () => Promise<void>;
}

export function OperationsTabs({
  activeTab,
  postableAccounts,
  budgets,
  periods,
  statements,
  numberLocale,
  todayIso,
  bi,
  onRefresh,
}: OperationsTabsProps) {
  const errMsg = (err: unknown, fallback: string) =>
    err instanceof ApiClientError ? err.userMessage : fallback;

  // Budgets state
  const [budgetDept, setBudgetDept] = useState('');
  const [budgetYear, setBudgetYear] = useState(() => String(new Date().getFullYear()));
  const [budgetAccountId, setBudgetAccountId] = useState('');
  const [budgetAmountBdt, setBudgetAmountBdt] = useState('');
  const [budgetPolicy, setBudgetPolicy] = useState<'WARN' | 'BLOCK'>('WARN');
  const [budgetFeedback, setBudgetFeedback] = useState<FeedbackMessage>(null);
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  // Bank Reconciliation state
  const reconcilableAccounts = postableAccounts.filter((a) => a.isReconcilable);
  const [reconAccountId, setReconAccountId] = useState('');
  const [reconDate, setReconDate] = useState(todayIso);
  const [reconOpeningBdt, setReconOpeningBdt] = useState('0');
  const [reconClosingBdt, setReconClosingBdt] = useState('0');
  const [reconCsv, setReconCsv] = useState('');
  const [selectedStatement, setSelectedStatement] = useState<BankStatementDetail | null>(null);
  const [reconFeedback, setReconFeedback] = useState<FeedbackMessage>(null);
  const [isImportingStatement, setIsImportingStatement] = useState(false);

  // Period state
  const [newFy, setNewFy] = useState(() => String(new Date().getFullYear()));
  const [startMonth, setStartMonth] = useState('7');
  const [reopenTargetId, setReopenTargetId] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [periodFeedback, setPeriodFeedback] = useState<FeedbackMessage>(null);
  const [isInitFy, setIsInitFy] = useState(false);

  // Reports state
  const [reportYear, setReportYear] = useState(() => String(new Date().getFullYear()));
  const [reportStartDate, setReportStartDate] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [reportEndDate, setReportEndDate] = useState(todayIso);
  const [trialBalance, setTrialBalance] = useState<TrialBalanceReport | null>(null);
  const [incomeStatement, setIncomeStatement] = useState<IncomeStatementReport | null>(null);
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetReport | null>(null);
  const [reportsFeedback, setReportsFeedback] = useState<FeedbackMessage>(null);
  const [isLoadingReports, setIsLoadingReports] = useState(false);

  const effectiveBudgetAccountId =
    budgetAccountId ||
    postableAccounts.find((a) => a.type === 'EXPENSE')?.id ||
    postableAccounts[0]?.id ||
    '';
  const effectiveReconAccountId = reconAccountId || reconcilableAccounts[0]?.id || '';

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBudgetFeedback(null);
    const allocatedPoisha = Math.round(Number(budgetAmountBdt) * 100);
    if (
      !budgetDept.trim() ||
      !effectiveBudgetAccountId ||
      !Number.isFinite(allocatedPoisha) ||
      allocatedPoisha <= 0
    ) {
      setBudgetFeedback({
        type: 'error',
        message: bi(
          'Enter department, account head, and positive amount.',
          'বিভাগ, হিসাব খাত এবং সঠিক টাকা দিন।',
        ),
      });
      return;
    }
    setIsSavingBudget(true);
    try {
      await apiClient.post('/api/v1/accounting/budgets', {
        department: budgetDept.trim(),
        fiscalYear: Number(budgetYear) || new Date().getFullYear(),
        accountId: effectiveBudgetAccountId,
        allocatedMinorUnits: String(allocatedPoisha),
        overspendAction: budgetPolicy,
      });
      setBudgetDept('');
      setBudgetAmountBdt('');
      setBudgetFeedback({
        type: 'success',
        message: bi('Department budget saved.', 'বিভাগীয় বাজেট সংরক্ষিত হয়েছে।'),
      });
      await onRefresh();
    } catch (err) {
      setBudgetFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to save budget.', 'বাজেট সংরক্ষণ ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleImportStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    setReconFeedback(null);
    if (!effectiveReconAccountId || !reconCsv.trim()) {
      setReconFeedback({
        type: 'error',
        message: bi('Select a bank account and paste CSV lines.', 'ব্যাংক হিসাব এবং CSV লাইন দিন।'),
      });
      return;
    }
    setIsImportingStatement(true);
    try {
      const res = await apiClient.post<{ statementId: string; linesCount: number }>(
        '/api/v1/accounting/bank-statements/import',
        {
          accountId: effectiveReconAccountId,
          statementDate: reconDate,
          openingBalanceMinorUnits: String(Math.round((Number(reconOpeningBdt) || 0) * 100)),
          closingBalanceMinorUnits: String(Math.round((Number(reconClosingBdt) || 0) * 100)),
          csvContent: reconCsv.trim(),
        },
      );
      setReconCsv('');
      setReconFeedback({
        type: 'success',
        message: bi(
          `Imported ${res?.linesCount ?? 0} statement lines.`,
          `${res?.linesCount ?? 0}টি লাইন ইমপোর্ট হয়েছে।`,
        ),
      });
      await onRefresh();
      if (res?.statementId) {
        setSelectedStatement(
          await apiClient.get<BankStatementDetail>(
            `/api/v1/accounting/bank-statements/${res.statementId}`,
          ),
        );
      }
    } catch (err) {
      setReconFeedback({
        type: 'error',
        message: errMsg(err, bi('Import failed.', 'ইমপোর্ট ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsImportingStatement(false);
    }
  };

  const handleInitFiscalYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setPeriodFeedback(null);
    setIsInitFy(true);
    try {
      const res = await apiClient.post<{ count: number }>(
        '/api/v1/accounting/periods/fiscal-year',
        {
          fiscalYear: Number(newFy) || new Date().getFullYear(),
          startMonth: Number(startMonth) || 7,
        },
      );
      setPeriodFeedback({
        type: 'success',
        message: bi(
          `Initialized ${res?.count ?? 12} monthly periods.`,
          `${res?.count ?? 12}টি মাসিক পিরিয়ড তৈরি হয়েছে।`,
        ),
      });
      await onRefresh();
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to initialize periods.', 'পিরিয়ড তৈরি ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsInitFy(false);
    }
  };

  const handleClosePeriod = async (periodId: string) => {
    setPeriodFeedback(null);
    try {
      await apiClient.post('/api/v1/accounting/periods/close', { periodId });
      setPeriodFeedback({
        type: 'success',
        message: bi('Period closed and locked.', 'পিরিয়ড লক ও বন্ধ করা হয়েছে।'),
      });
      await onRefresh();
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to close period.', 'পিরিয়ড বন্ধ করা যায়নি।')),
      });
    }
  };

  const handleReopenPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenTargetId) return;
    setPeriodFeedback(null);
    try {
      await apiClient.post('/api/v1/accounting/periods/reopen', {
        periodId: reopenTargetId,
        reopenReason: reopenReason.trim(),
      });
      setReopenTargetId(null);
      setReopenReason('');
      setPeriodFeedback({
        type: 'success',
        message: bi('Period reopened and audited.', 'পিরিয়ড পুনরায় খোলা হয়েছে।'),
      });
      await onRefresh();
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to reopen period.', 'পিরিয়ড খোলা যায়নি।')),
      });
    }
  };

  const handleLoadReports = async () => {
    setIsLoadingReports(true);
    setReportsFeedback(null);
    try {
      const fy = Number(reportYear) || new Date().getFullYear();
      const [tb, pnl, bs] = await Promise.all([
        apiClient.get<TrialBalanceReport>(
          `/api/v1/accounting/reports/trial-balance?fiscalYear=${fy}&asOfDate=${reportEndDate}`,
        ),
        apiClient.get<IncomeStatementReport>(
          `/api/v1/accounting/reports/income-statement?startDate=${reportStartDate}&endDate=${reportEndDate}`,
        ),
        apiClient.get<BalanceSheetReport>(
          `/api/v1/accounting/reports/balance-sheet?asOfDate=${reportEndDate}`,
        ),
      ]);
      setTrialBalance(tb);
      setIncomeStatement(pnl);
      setBalanceSheet(bs);
    } catch (err) {
      setReportsFeedback({
        type: 'error',
        message: errMsg(err, bi('Failed to generate reports.', 'প্রতিবেদন তৈরি ব্যর্থ হয়েছে।')),
      });
    } finally {
      setIsLoadingReports(false);
    }
  };

  const handleExportCsv = () => {
    if (!trialBalance || trialBalance.accounts.length === 0) {
      setReportsFeedback({
        type: 'error',
        message: bi('Generate statements first.', 'আগে বিবরণী তৈরি করুন।'),
      });
      return;
    }
    const headers = ['Code', 'Account Name', 'Type', 'Debit (BDT)', 'Credit (BDT)'];
    const rows = trialBalance.accounts.map((a) => [
      sanitizeCsvCell(a.code),
      sanitizeCsvCell(a.name),
      sanitizeCsvCell(a.type),
      sanitizeCsvCell((Number(a.debitMinorUnits) / 100).toFixed(2)),
      sanitizeCsvCell((Number(a.creditMinorUnits) / 100).toFixed(2)),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `trial-balance-FY${trialBalance.fiscalYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {activeTab === 'budgets' && (
        <Can permission="accounting.budget.manage">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Department Budgets & Expense Control', 'বিভাগীয় বাজেট ও ব্যয় পর্যবেক্ষণ')}
              </h3>
            </div>
            <FeedbackBanner feedback={budgetFeedback} />
            <form
              onSubmit={handleCreateBudget}
              className="p-4 rounded-none bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Department *', 'বিভাগের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={budgetDept}
                  onChange={(e) => setBudgetDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Account Head *', 'হিসাব খাত *')}
                </label>
                <select
                  value={effectiveBudgetAccountId}
                  onChange={(e) => setBudgetAccountId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-none border border-slate-300 text-xs bg-white"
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
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Budget (BDT) *', 'বাজেট (টাকা) *')}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={budgetAmountBdt}
                  onChange={(e) => setBudgetAmountBdt(e.target.value)}
                  className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
                />
              </div>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={budgetYear}
                  onChange={(e) => setBudgetYear(e.target.value)}
                  className="w-20 px-2 py-2 rounded-none border border-slate-300 text-xs bg-white"
                />
                <select
                  value={budgetPolicy}
                  onChange={(e) => setBudgetPolicy(e.target.value as 'WARN' | 'BLOCK')}
                  className="flex-1 px-1.5 py-2 rounded-none border border-slate-300 text-xs bg-white"
                >
                  <option value="WARN">WARN</option>
                  <option value="BLOCK">BLOCK</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={isSavingBudget}
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSavingBudget
                  ? bi('Saving...', 'সেভ হচ্ছে...')
                  : bi('+ Add Budget', '+ বাজেট যোগ')}
              </button>
            </form>

            {budgets.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No department budgets allocated yet.', 'এখনো কোনো বিভাগীয় বাজেট নেই।')}
              </div>
            ) : (
              <div className="space-y-3">
                {budgets.map((b) => {
                  const allocated = Number(b.allocatedMinorUnits) / 100;
                  const utilized = Number(b.utilizedMinorUnits) / 100;
                  const percent =
                    allocated > 0 ? Math.min(Math.round((utilized / allocated) * 100), 150) : 0;
                  const color =
                    percent > 100 ? 'bg-rose-600' : percent > 85 ? 'bg-amber-500' : 'bg-[#2E7D32]';
                  return (
                    <div
                      key={b.id}
                      className="p-4 rounded-none border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-slate-900">
                          {b.department} ({b.accountName} • FY{b.fiscalYear} • {b.overspendAction})
                        </span>
                        <span className="font-mono font-bold">
                          BDT {utilized.toLocaleString(numberLocale)} /{' '}
                          {allocated.toLocaleString(numberLocale)} ({percent}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-none h-2">
                        <div
                          className={`h-full ${color}`}
                          style={{ width: `${Math.min(percent, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'reconciliation' && (
        <Can permission="accounting.bank.reconcile">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Bank Statement Reconciliation', 'ব্যাংক বিবরণী সমন্বয়')}
              </h3>
            </div>
            <FeedbackBanner feedback={reconFeedback} />
            <form
              onSubmit={handleImportStatement}
              className="p-4 bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={effectiveReconAccountId}
                  onChange={(e) => setReconAccountId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {reconcilableAccounts.length === 0 ? (
                    <option value="">
                      {bi('No reconcilable accounts', 'কোনো ব্যাংক হিসাব নেই')}
                    </option>
                  ) : (
                    reconcilableAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} - {a.name}
                      </option>
                    ))
                  )}
                </select>
                <input
                  type="date"
                  required
                  value={reconDate}
                  onChange={(e) => setReconDate(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                />
                <input
                  type="number"
                  step="any"
                  placeholder={bi('Opening BDT', 'প্রারম্ভিক')}
                  value={reconOpeningBdt}
                  onChange={(e) => setReconOpeningBdt(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                />
                <input
                  type="number"
                  step="any"
                  placeholder={bi('Closing BDT', 'সমাপনী')}
                  value={reconClosingBdt}
                  onChange={(e) => setReconClosingBdt(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                />
              </div>
              <textarea
                rows={3}
                value={reconCsv}
                onChange={(e) => setReconCsv(e.target.value)}
                placeholder="2026-12-01,Tuition Deposit,REF-001,500000"
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs font-mono bg-white"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isImportingStatement}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {isImportingStatement
                    ? bi('Importing...', 'ইমপোর্ট হচ্ছে...')
                    : bi('Import CSV Statement', 'CSV ইমপোর্ট করুন')}
                </button>
              </div>
            </form>

            {statements.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No bank statements imported yet.', 'এখনো কোনো স্টেটমেন্ট ইমপোর্ট হয়নি।')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Account', 'হিসাব')}</th>
                      <th className="py-2.5 px-3">{bi('Date', 'তারিখ')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Closing', 'সমাপনী')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Unreconciled', 'বাকি')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Inspect', 'দেখুন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statements.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {s.accountCode} - {s.accountName}
                        </td>
                        <td className="py-2.5 px-3">{s.statementDate}</td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {formatBdtFromMinor(s.closingBalanceMinorUnits, numberLocale)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                          {s.unreconciledLines}/{s.totalLines}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              void apiClient
                                .get<BankStatementDetail>(
                                  `/api/v1/accounting/bank-statements/${s.id}`,
                                )
                                .then(setSelectedStatement)
                                .catch((e) =>
                                  setReconFeedback({
                                    type: 'error',
                                    message: errMsg(e, 'Load failed'),
                                  }),
                                )
                            }
                            className="px-2.5 py-1 border border-slate-300 hover:bg-slate-100 text-xs font-semibold rounded-none cursor-pointer"
                          >
                            {bi('View', 'দেখুন')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {selectedStatement && (
              <div className="p-4 border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>
                    {selectedStatement.accountCode} - {selectedStatement.accountName} (
                    {selectedStatement.statementDate})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedStatement(null)}
                    className="cursor-pointer text-slate-500"
                  >
                    {bi('Close', 'বন্ধ')}
                  </button>
                </div>
                {selectedStatement.lines.map((l) => (
                  <div
                    key={l.id}
                    className="flex justify-between text-xs bg-white p-2 border border-slate-200"
                  >
                    <span>
                      {l.transactionDate} — {l.description}
                    </span>
                    <span className="font-mono">
                      {formatBdtFromMinor(l.amountMinorUnits, numberLocale)} (
                      {l.isReconciled ? 'OK' : 'PENDING'})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'period' && (
        <Can permission="accounting.period.manage">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Fiscal Periods & Period Locking', 'অর্থবছরের পিরিয়ড ও লক নিয়ন্ত্রণ')}
              </h3>
            </div>
            <FeedbackBanner feedback={periodFeedback} />
            <form
              onSubmit={handleInitFiscalYear}
              className="p-4 bg-slate-50 border border-slate-200 flex flex-wrap gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Fiscal Year', 'অর্থবছর')}
                </label>
                <input
                  type="number"
                  required
                  value={newFy}
                  onChange={(e) => setNewFy(e.target.value)}
                  className="w-28 px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Start Month', 'শুরুর মাস')}
                </label>
                <select
                  value={startMonth}
                  onChange={(e) => setStartMonth(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="7">{bi('July (BD FY)', 'জুলাই')}</option>
                  <option value="1">{bi('January', 'জানুয়ারি')}</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={isInitFy}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
              >
                {isInitFy
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Initialize 12 Periods', '১২টি পিরিয়ড তৈরি করুন')}
              </button>
            </form>

            {periods.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-300 text-center text-xs text-slate-500 rounded-none">
                {bi('No accounting periods initialized yet.', 'কোনো পিরিয়ড তৈরি হয়নি।')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">{bi('Period', 'পিরিয়ড')}</th>
                      <th className="py-2.5 px-4">{bi('Dates', 'তারিখ')}</th>
                      <th className="py-2.5 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2.5 px-4 text-right">{bi('Control', 'নিয়ন্ত্রণ')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {periods.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{p.name}</td>
                        <td className="py-2.5 px-4 font-mono">
                          {p.startDate} .. {p.endDate}
                        </td>
                        <td className="py-2.5 px-4">
                          {p.isClosed ? bi('Closed', 'বন্ধ') : bi('Open', 'উন্মুক্ত')}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {p.isClosed ? (
                            <button
                              type="button"
                              onClick={() => setReopenTargetId(p.id)}
                              className="px-3 py-1 bg-amber-600 text-white text-xs font-semibold rounded-none cursor-pointer"
                            >
                              {bi('Reopen', 'পুনরায় খুলুন')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleClosePeriod(p.id)}
                              className="px-3 py-1 bg-rose-600 text-white text-xs font-semibold rounded-none cursor-pointer"
                            >
                              {bi('Lock & Close', 'লক ও বন্ধ করুন')}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {reopenTargetId && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <form
                  onSubmit={handleReopenPeriod}
                  className="bg-white rounded-none border border-slate-200 max-w-md w-full p-6 space-y-4"
                >
                  <h4 className="font-bold text-slate-900 text-base">
                    {bi('Reopen Period', 'পিরিয়ড পুনরায় খুলুন')}
                  </h4>
                  <textarea
                    required
                    minLength={10}
                    rows={3}
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder={bi(
                      'Audit reason (min 10 characters)...',
                      'কমপক্ষে ১০ অক্ষরের কারণ লিখুন...',
                    )}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReopenTargetId(null)}
                      className="px-4 py-1.5 bg-slate-100 text-xs font-semibold rounded-none"
                    >
                      {bi('Cancel', 'বাতিল')}
                    </button>
                    <button
                      type="submit"
                      disabled={reopenReason.trim().length < 10}
                      className="px-4 py-1.5 bg-[#2E7D32] text-white text-xs font-semibold rounded-none disabled:opacity-40"
                    >
                      {bi('Confirm & Reopen', 'নিশ্চিত করুন')}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </Can>
      )}

      {activeTab === 'reports' && (
        <Can permission="accounting.report.read">
          <div className="bg-white rounded-none border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 flex-wrap gap-3">
              <h3 className="text-lg font-bold text-slate-900">
                {bi('Financial Statements', 'আর্থিক প্রতিবেদন')}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-none text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileTextIcon className="w-3.5 h-3.5" />
                  {bi('CSV Export', 'CSV এক্সপোর্ট')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#2E7D32] text-white rounded-none text-xs font-semibold cursor-pointer"
                >
                  {bi('Print / PDF', 'প্রিন্ট / PDF')}
                </button>
              </div>
            </div>
            <FeedbackBanner feedback={reportsFeedback} />
            <div className="p-4 bg-slate-50 border border-slate-200 flex flex-wrap gap-3 items-end">
              <input
                type="number"
                value={reportYear}
                onChange={(e) => setReportYear(e.target.value)}
                className="w-28 px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <input
                type="date"
                value={reportStartDate}
                onChange={(e) => setReportStartDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <input
                type="date"
                value={reportEndDate}
                onChange={(e) => setReportEndDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
              />
              <button
                type="button"
                disabled={isLoadingReports}
                onClick={() => void handleLoadReports()}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
              >
                {isLoadingReports
                  ? bi('Generating...', 'তৈরি হচ্ছে...')
                  : bi('Generate Statements', 'বিবরণী তৈরি করুন')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 border border-slate-200 bg-slate-50 space-y-1">
                <h4 className="font-bold text-sm">{bi('Trial Balance', 'রেওয়ামিল')}</h4>
                {trialBalance ? (
                  <div className="font-mono space-y-1">
                    <p>
                      Debit: {formatBdtFromMinor(trialBalance.totalDebitMinorUnits, numberLocale)}
                    </p>
                    <p>
                      Credit: {formatBdtFromMinor(trialBalance.totalCreditMinorUnits, numberLocale)}
                    </p>
                    <p className="font-bold text-[#2E7D32]">
                      {trialBalance.isBalanced ? 'BALANCED' : 'MISMATCH'}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500">
                    {bi('Generate statements to view.', 'দেখতে বিবরণী তৈরি করুন।')}
                  </p>
                )}
              </div>
              <div className="p-4 border border-slate-200 bg-slate-50 space-y-1">
                <h4 className="font-bold text-sm">
                  {bi('Income Statement (P&L)', 'আয়-ব্যয় বিবরণী')}
                </h4>
                {incomeStatement ? (
                  <div className="font-mono space-y-1">
                    <p>
                      Income:{' '}
                      {formatBdtFromMinor(incomeStatement.totalIncomeMinorUnits, numberLocale)}
                    </p>
                    <p>
                      Expense:{' '}
                      {formatBdtFromMinor(incomeStatement.totalExpensesMinorUnits, numberLocale)}
                    </p>
                    <p className="font-bold text-[#2E7D32]">
                      Net:{' '}
                      {formatBdtFromMinor(incomeStatement.netProfitLossMinorUnits, numberLocale)}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500">
                    {bi('Income vs operating expenditure.', 'আয় ও ব্যয়ের সারসংক্ষেপ।')}
                  </p>
                )}
              </div>
              <div className="p-4 border border-slate-200 bg-slate-50 space-y-1">
                <h4 className="font-bold text-sm">{bi('Balance Sheet', 'উদ্বৃত্তপত্র')}</h4>
                {balanceSheet ? (
                  <div className="font-mono space-y-1">
                    <p>
                      Assets: {formatBdtFromMinor(balanceSheet.totalAssetsMinorUnits, numberLocale)}
                    </p>
                    <p>
                      L & E:{' '}
                      {formatBdtFromMinor(
                        balanceSheet.totalLiabilitiesAndEquityMinorUnits,
                        numberLocale,
                      )}
                    </p>
                    <p className="font-bold text-[#2E7D32]">
                      {balanceSheet.isTiedOut ? 'TIED' : 'MISMATCH'}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500">
                    {bi('Assets, liabilities and equity.', 'সম্পদ, দায় ও তহবিল।')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Can>
      )}
    </>
  );
}
