'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type PayrollTab = 'structures' | 'assignments' | 'runs' | 'loans';

interface SalaryComponent {
  name: string;
  type: 'BASIC' | 'ALLOWANCE' | 'DEDUCTION';
  calculation: 'FIXED' | 'PERCENTAGE';
  value: number;
}

interface SalaryStructure {
  id: string;
  name: string;
  description?: string | null;
  components?: SalaryComponent[];
  isActive?: boolean;
}

interface TeacherOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  designation?: string;
}

interface PayrollAssignment {
  id: string;
  teacherId?: string;
  teacherNameEn?: string;
  teacherNameBn?: string;
  teacher?: { nameEn?: string; nameBn?: string; designation?: string };
  salaryStructureId?: string | null;
  salaryStructure?: { name?: string } | null;
  baseSalaryMinorUnits?: number;
  baseSalary?: number;
  paymentMethod?: string;
  effectiveFrom?: string;
  isActive?: boolean;
}

interface PayrollRunItem {
  id: string;
  title: string;
  year: number;
  month: number;
  status: string;
  totalGrossMinorUnits?: number | string;
  totalNetMinorUnits?: number | string;
  totalStaffCount?: number;
  createdAt?: string;
}

interface EmployeeLoanItem {
  id: string;
  loanType: string;
  principalAmountMinorUnits?: number;
  principalAmount?: number;
  remainingBalanceMinorUnits?: number;
  remainingBalance?: number;
  totalInstallments?: number;
  paidInstallments?: number;
  monthlyInstallmentMinorUnits?: number;
  monthlyInstallment?: number;
  status: string;
  reason?: string | null;
}

function formatBdtFromPoisha(poisha: number | string | undefined): string {
  const num = typeof poisha === 'string' ? Number(poisha) : poisha;
  const safe = typeof num === 'number' && Number.isFinite(num) ? num : 0;
  const taka = Math.floor(safe / 100);
  const rem = Math.abs(Math.round(safe % 100));
  return `৳ ${taka.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

function getComponentValue(
  components: SalaryComponent[] | undefined,
  matcher: (c: SalaryComponent) => boolean,
): number {
  if (!Array.isArray(components)) return 0;
  const found = components.find(matcher);
  return found ? Number(found.value || 0) : 0;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function PayrollDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<PayrollTab>('structures');

  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  const [assignments, setAssignments] = useState<PayrollAssignment[]>([]);
  const [runs, setRuns] = useState<PayrollRunItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teacherLoans, setTeacherLoans] = useState<EmployeeLoanItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tab 1: Create Salary Structure form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basicBdt, setBasicBdt] = useState('');
  const [houseRentBdt, setHouseRentBdt] = useState('');
  const [medicalBdt, setMedicalBdt] = useState('');
  const [conveyanceBdt, setConveyanceBdt] = useState('');

  // Tab 2: Assign Salary form
  const [assignTeacherId, setAssignTeacherId] = useState('');
  const [assignStructureId, setAssignStructureId] = useState('');
  const [assignBaseBdt, setAssignBaseBdt] = useState('');
  const [assignEffectiveFrom, setAssignEffectiveFrom] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-01',
  );
  const [assignPaymentMethod, setAssignPaymentMethod] = useState<
    'BANK_TRANSFER' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'CASH'
  >('BANK_TRANSFER');
  const [assignBankName, setAssignBankName] = useState('');
  const [assignBankAccount, setAssignBankAccount] = useState('');
  const [assignMobileWallet, setAssignMobileWallet] = useState('');

  // Tab 3: Draft Payroll Run form
  const now = new Date();
  const [runYear, setRunYear] = useState(now.getFullYear());
  const [runMonth, setRunMonth] = useState(now.getMonth() + 1);
  const [runTitle, setRunTitle] = useState(
    `Monthly Payroll - ${now.toLocaleString('en-US', { month: 'long' })} ${now.getFullYear()}`,
  );
  const [busyRunId, setBusyRunId] = useState<string | null>(null);

  // Tab 4: Loans & Advances form
  const [loanTeacherId, setLoanTeacherId] = useState('');
  const [loanType, setLoanType] = useState<
    'SALARY_ADVANCE' | 'PROVIDENT_FUND_LOAN' | 'EMERGENCY_LOAN' | 'GENERAL_LOAN'
  >('SALARY_ADVANCE');
  const [loanPrincipalBdt, setLoanPrincipalBdt] = useState('');
  const [loanInstallments, setLoanInstallments] = useState('6');
  const [loanReason, setLoanReason] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, aRes, rRes, tRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/payroll/structures'),
        apiClient.get<unknown>('/api/v1/payroll/assignments'),
        apiClient.get<unknown>('/api/v1/payroll/runs'),
        apiClient.get<unknown>('/api/v1/teachers?limit=100'),
      ]);

      if (sRes.status === 'fulfilled') setStructures(extractArray<SalaryStructure>(sRes.value));
      if (aRes.status === 'fulfilled') setAssignments(extractArray<PayrollAssignment>(aRes.value));
      if (rRes.status === 'fulfilled') setRuns(extractArray<PayrollRunItem>(rRes.value));
      if (tRes.status === 'fulfilled') {
        const tList = extractArray<TeacherOption>(tRes.value);
        setTeachers(tList);
        if (tList.length > 0 && !assignTeacherId) setAssignTeacherId(tList[0]!.id);
        if (tList.length > 0 && !loanTeacherId) setLoanTeacherId(tList[0]!.id);
      }

      if (sRes.status === 'rejected' && aRes.status === 'rejected') {
        const err = sRes.reason;
        setError(
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to load payroll data.', 'পেরোল ডেটা লোড করতে ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [bi, assignTeacherId, loanTeacherId]);

  const loadTeacherLoans = useCallback(async (teacherId: string) => {
    if (!teacherId) {
      setTeacherLoans([]);
      return;
    }
    try {
      const res = await apiClient.get<unknown>(`/api/v1/payroll/loans/teacher/${teacherId}`);
      setTeacherLoans(extractArray<EmployeeLoanItem>(res));
    } catch {
      setTeacherLoans([]);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab === 'loans' && loanTeacherId) {
      void loadTeacherLoans(loanTeacherId);
    }
  }, [activeTab, loanTeacherId, loadTeacherLoans]);

  // 1. Create Salary Structure (matches CreateSalaryStructureDto: { name, description?, components[] })
  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const components: SalaryComponent[] = [
        {
          name: 'Basic Salary',
          type: 'BASIC',
          calculation: 'FIXED',
          value: Math.round((Number(basicBdt) || 0) * 100),
        },
      ];
      if (Number(houseRentBdt) > 0) {
        components.push({
          name: 'House Rent',
          type: 'ALLOWANCE',
          calculation: 'FIXED',
          value: Math.round(Number(houseRentBdt) * 100),
        });
      }
      if (Number(medicalBdt) > 0) {
        components.push({
          name: 'Medical Allowance',
          type: 'ALLOWANCE',
          calculation: 'FIXED',
          value: Math.round(Number(medicalBdt) * 100),
        });
      }
      if (Number(conveyanceBdt) > 0) {
        components.push({
          name: 'Conveyance',
          type: 'ALLOWANCE',
          calculation: 'FIXED',
          value: Math.round(Number(conveyanceBdt) * 100),
        });
      }

      await apiClient.post('/api/v1/payroll/structures', {
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        components,
      });

      setName('');
      setDescription('');
      setBasicBdt('');
      setHouseRentBdt('');
      setMedicalBdt('');
      setConveyanceBdt('');
      showMessage(
        'success',
        bi('Salary structure created successfully.', 'বেতন কাঠামো সফলভাবে তৈরি হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Could not create salary structure.', 'বেতন কাঠামো তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Assign Salary to Teacher (matches AssignSalaryDto)
  const handleAssignSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTeacherId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/payroll/assignments', {
        teacherId: assignTeacherId,
        ...(assignStructureId ? { salaryStructureId: assignStructureId } : {}),
        effectiveFrom: assignEffectiveFrom,
        baseSalaryMinorUnits: Math.round((Number(assignBaseBdt) || 0) * 100),
        paymentMethod: assignPaymentMethod,
        ...(assignBankName.trim() ? { bankName: assignBankName.trim() } : {}),
        ...(assignBankAccount.trim() ? { bankAccountNumber: assignBankAccount.trim() } : {}),
        ...(assignMobileWallet.trim() ? { mobileWalletNumber: assignMobileWallet.trim() } : {}),
      });
      setAssignBaseBdt('');
      setAssignBankName('');
      setAssignBankAccount('');
      setAssignMobileWallet('');
      showMessage(
        'success',
        bi('Staff salary assigned successfully.', 'স্টাফের বেতন সফলভাবে নির্ধারণ হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to assign salary.', 'বেতন নির্ধারণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Draft Monthly Payroll Run
  const handleDraftRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!runTitle.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/payroll/runs', {
        year: Number(runYear),
        month: Number(runMonth),
        title: runTitle.trim(),
      });
      showMessage('success', bi('Draft payroll run created.', 'ড্রাফট পেরোল রান তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create payroll run.', 'পেরোল রান তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunAction = async (runId: string, action: 'calculate' | 'approve' | 'finalize') => {
    setBusyRunId(runId);
    try {
      await apiClient.post(`/api/v1/payroll/runs/${runId}/${action}`, {});
      showMessage(
        'success',
        action === 'calculate'
          ? bi('Payroll calculated for all assigned staff.', 'সকল স্টাফের বেতন হিসাব সম্পন্ন হয়েছে।')
          : action === 'approve'
            ? bi('Payroll run approved.', 'পেরোল রান অনুমোদিত হয়েছে।')
            : bi('Payroll run finalized and locked.', 'পেরোল রান চূড়ান্ত ও লক করা হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi(`Failed to ${action} payroll run.`, `পেরোল ${action} ব্যর্থ হয়েছে।`),
      );
    } finally {
      setBusyRunId(null);
    }
  };

  // 4. Create Employee Loan / Advance
  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanTeacherId) return;
    const principalMinor = Math.round((Number(loanPrincipalBdt) || 0) * 100);
    const installments = Math.max(1, Number(loanInstallments) || 1);
    const monthlyMinor = Math.max(100, Math.round(principalMinor / installments));
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/payroll/loans', {
        teacherId: loanTeacherId,
        loanType,
        principalAmountMinorUnits: principalMinor,
        totalInstallments: installments,
        monthlyInstallmentMinorUnits: monthlyMinor,
        ...(loanReason.trim() ? { reason: loanReason.trim() } : {}),
      });
      setLoanPrincipalBdt('');
      setLoanReason('');
      showMessage(
        'success',
        bi('Loan/advance recorded successfully.', 'লোন / অগ্রিম সফলভাবে সংরক্ষিত হয়েছে।'),
      );
      await loadTeacherLoans(loanTeacherId);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create loan.', 'লোন তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['payroll.read', 'payroll.manage', 'payroll.run', 'hr.staff.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Payroll.', 'পেরোল দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Payroll & Salaries', 'বেতন ও পেরোল ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Configure salary structures, assign teacher/staff pay, process monthly payroll runs, and manage advances.',
                  'বেতন কাঠামো তৈরি, স্টাফদের বেতন নির্ধারণ, মাসিক পেরোল রান এবং অগ্রিম/লোন পরিচালনা করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          {/* KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Salary Structures', 'বেতন কাঠামো')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : structures.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Active Staff Assignments', 'সক্রিয় স্টাফ অ্যাসাইনমেন্ট')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : assignments.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Monthly Payroll Runs', 'মাসিক পেরোল রান')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : runs.length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'structures', label: bi('1. Salary Structures', '১. বেতন কাঠামো') },
                {
                  id: 'assignments',
                  label: bi('2. Staff Salary Assignment', '২. স্টাফ বেতন নির্ধারণ'),
                },
                { id: 'runs', label: bi('3. Monthly Payroll Runs', '৩. মাসিক বেতন রান') },
                { id: 'loans', label: bi('4. Loans & Advances', '৪. লোন ও অগ্রিম') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        {/* TAB 1: SALARY STRUCTURES */}
        {activeTab === 'structures' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateStructure}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Salary Structure', 'নতুন বেতন কাঠামো তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Structure Name *', 'কাঠামোর নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bi('e.g. Senior Teacher', 'যেমন: সিনিয়র শিক্ষক')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={bi(
                      'Short description of this pay scale',
                      'এই বেতন কাঠামোর সংক্ষিপ্ত বিবরণ',
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Basic Salary (BDT) *', 'মূল বেতন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={basicBdt}
                    onChange={(e) => setBasicBdt(e.target.value)}
                    placeholder="20000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('House Rent Allowance (BDT)', 'বাড়ি ভাড়া ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={houseRentBdt}
                    onChange={(e) => setHouseRentBdt(e.target.value)}
                    placeholder="5000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Medical Allowance (BDT)', 'চিকিৎসা ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={medicalBdt}
                    onChange={(e) => setMedicalBdt(e.target.value)}
                    placeholder="1500"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Conveyance Allowance (BDT)', 'যাতায়াত ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={conveyanceBdt}
                    onChange={(e) => setConveyanceBdt(e.target.value)}
                    placeholder="1000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Structure', 'কাঠামো সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Configured Salary Structures', 'সংরক্ষিত বেতন কাঠামো')}
              </h2>
              {loading ? (
                <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
              ) : structures.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No salary structures configured yet.', 'এখনও কোনো বেতন কাঠামো তৈরি হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Basic', 'মূল বেতন')}</th>
                        <th className="py-2.5 px-3">{bi('Allowances', 'ভাতা সমূহ')}</th>
                        <th className="py-2.5 px-3">{bi('Gross Total', 'মোট বেতন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {structures.map((s) => {
                        const basic = getComponentValue(s.components, (c) => c.type === 'BASIC');
                        const allowances = (s.components ?? [])
                          .filter((c) => c.type === 'ALLOWANCE' && c.calculation === 'FIXED')
                          .reduce((sum, c) => sum + Number(c.value || 0), 0);
                        return (
                          <tr key={s.id}>
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {s.name}
                              {s.description && (
                                <div className="text-[11px] text-slate-500">{s.description}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">{formatBdtFromPoisha(basic)}</td>
                            <td className="py-2.5 px-3">{formatBdtFromPoisha(allowances)}</td>
                            <td className="py-2.5 px-3 font-semibold text-emerald-700">
                              {formatBdtFromPoisha(basic + allowances)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STAFF SALARY ASSIGNMENT */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAssignSalary}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Assign Salary to Teacher / Staff', 'শিক্ষক / স্টাফের বেতন নির্ধারণ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={assignTeacherId}
                    onChange={(e) => setAssignTeacherId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {teachers.length === 0 ? (
                      <option value="">{bi('No teachers found', 'কোনো শিক্ষক নেই')}</option>
                    ) : (
                      teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nameEn || t.nameBn} {t.designation ? `(${t.designation})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Salary Structure (Optional)', 'বেতন কাঠামো (ঐচ্ছিক)')}
                  </label>
                  <select
                    value={assignStructureId}
                    onChange={(e) => {
                      const sid = e.target.value;
                      setAssignStructureId(sid);
                      const found = structures.find((s) => s.id === sid);
                      if (found) {
                        const basic = getComponentValue(
                          found.components,
                          (c) => c.type === 'BASIC',
                        );
                        if (basic > 0) setAssignBaseBdt(String(Math.round(basic / 100)));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">
                      {bi('-- Custom Base Salary --', '-- কাস্টম মূল বেতন --')}
                    </option>
                    {structures.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Base Salary (BDT) *', 'মূল বেতন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={assignBaseBdt}
                    onChange={(e) => setAssignBaseBdt(e.target.value)}
                    placeholder="25000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Effective From *', 'কার্যকর তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={assignEffectiveFrom}
                    onChange={(e) => setAssignEffectiveFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Payment Method *', 'পেমেন্ট মাধ্যম *')}
                  </label>
                  <select
                    value={assignPaymentMethod}
                    onChange={(e) =>
                      setAssignPaymentMethod(e.target.value as typeof assignPaymentMethod)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer (BEFTN)</option>
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="ROCKET">Rocket</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
                {assignPaymentMethod === 'BANK_TRANSFER' ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi('Bank Name', 'ব্যাংকের নাম')}
                      </label>
                      <input
                        value={assignBankName}
                        onChange={(e) => setAssignBankName(e.target.value)}
                        placeholder="Dutch-Bangla Bank"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi('Account Number', 'অ্যাকাউন্ট নম্বর')}
                      </label>
                      <input
                        value={assignBankAccount}
                        onChange={(e) => setAssignBankAccount(e.target.value)}
                        placeholder="101.151.12345"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </>
                ) : assignPaymentMethod !== 'CASH' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Mobile Wallet Number', 'মোবাইল ওয়ালেট নম্বর')}
                    </label>
                    <input
                      value={assignMobileWallet}
                      onChange={(e) => setAssignMobileWallet(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                ) : null}
              </div>
              <button
                type="submit"
                disabled={submitting || !assignTeacherId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? bi('Assigning...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Salary Assignment', 'বেতন নির্ধারণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Active Staff Salary Assignments', 'সক্রিয় বেতন অ্যাসাইনমেন্ট তালিকা')}
              </h2>
              {assignments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No staff salaries assigned yet.', 'এখনও কোনো স্টাফের বেতন নির্ধারণ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Teacher / Staff', 'শিক্ষক / স্টাফ')}</th>
                        <th className="py-2.5 px-3">{bi('Base Salary', 'মূল বেতন')}</th>
                        <th className="py-2.5 px-3">{bi('Payment Method', 'মাধ্যম')}</th>
                        <th className="py-2.5 px-3">{bi('Effective From', 'কার্যকর তারিখ')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assignments.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {a.teacherNameEn ||
                              a.teacher?.nameEn ||
                              a.teacherNameBn ||
                              a.teacher?.nameBn ||
                              a.teacherId}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-emerald-700">
                            {formatBdtFromPoisha(a.baseSalaryMinorUnits ?? a.baseSalary)}
                          </td>
                          <td className="py-2.5 px-3">{a.paymentMethod ?? '-'}</td>
                          <td className="py-2.5 px-3">
                            {a.effectiveFrom ? String(a.effectiveFrom).split('T')[0] : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: MONTHLY PAYROLL RUNS */}
        {activeTab === 'runs' && (
          <div className="space-y-6">
            <form
              onSubmit={handleDraftRun}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Start New Monthly Payroll Run', 'নতুন মাসিক বেতন রান তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Payroll Run Title *', 'পেরোল রানের শিরোনাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={runTitle}
                    onChange={(e) => setRunTitle(e.target.value)}
                    placeholder={bi(
                      'e.g. Monthly Payroll - December 2026',
                      'যেমন: মাসিক বেতন - ডিসেম্বর ২০২৬',
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Month *', 'মাস *')}
                  </label>
                  <select
                    value={runMonth}
                    onChange={(e) => setRunMonth(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {bi(`Month ${m}`, `মাস ${m}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Year *', 'বছর *')}
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={runYear}
                    onChange={(e) => setRunYear(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('+ Create Draft Payroll Run', '+ ড্রাফট পেরোল রান তৈরি করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Payroll Runs History & Workflow', 'পেরোল রান ইতিহাস ও অনুমোদন')}
              </h2>
              {runs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi(
                    'No monthly payroll runs created yet.',
                    'এখনও কোনো মাসিক পেরোল রান তৈরি হয়নি।',
                  )}
                </p>
              ) : (
                <div className="space-y-3">
                  {runs.map((run) => (
                    <div
                      key={run.id}
                      className="p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">{run.title}</span>
                          <span className="px-2 py-0.5 text-[11px] rounded-full bg-slate-100 text-slate-700 font-semibold">
                            {run.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {run.month}/{run.year} • {bi('Net Payable', 'মোট প্রদেয়')}:{' '}
                          <strong className="text-emerald-700">
                            {formatBdtFromPoisha(run.totalNetMinorUnits)}
                          </strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {(run.status === 'DRAFT' || run.status === 'CALCULATED') && (
                          <button
                            type="button"
                            disabled={busyRunId === run.id}
                            onClick={() => void handleRunAction(run.id, 'calculate')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {bi('1. Calculate', '১. হিসাব করুন')}
                          </button>
                        )}
                        {run.status === 'CALCULATED' && (
                          <button
                            type="button"
                            disabled={busyRunId === run.id}
                            onClick={() => void handleRunAction(run.id, 'approve')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {bi('2. Approve', '২. অনুমোদন করুন')}
                          </button>
                        )}
                        {run.status === 'APPROVED' && (
                          <button
                            type="button"
                            disabled={busyRunId === run.id}
                            onClick={() => void handleRunAction(run.id, 'finalize')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {bi('3. Finalize & Lock', '৩. চূড়ান্ত ও লক করুন')}
                          </button>
                        )}
                        {(run.status === 'APPROVED' ||
                          run.status === 'FINALIZED' ||
                          run.status === 'PAID') && (
                          <a
                            href={`/api/v1/payroll/runs/${run.id}/export?format=BEFTN`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                          >
                            {bi('Export BEFTN', 'BEFTN ডাউনলোড')}
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: LOANS & ADVANCES */}
        {activeTab === 'loans' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateLoan}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Record Employee Loan / Salary Advance', 'কর্মচারী লোন / বেতন অগ্রিম যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={loanTeacherId}
                    onChange={(e) => setLoanTeacherId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {teachers.length === 0 ? (
                      <option value="">{bi('No teachers found', 'কোনো শিক্ষক নেই')}</option>
                    ) : (
                      teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nameEn || t.nameBn}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Loan / Advance Type *', 'লোন / অগ্রিমের ধরন *')}
                  </label>
                  <select
                    value={loanType}
                    onChange={(e) => setLoanType(e.target.value as typeof loanType)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="SALARY_ADVANCE">Salary Advance</option>
                    <option value="PROVIDENT_FUND_LOAN">Provident Fund Loan</option>
                    <option value="EMERGENCY_LOAN">Emergency Loan</option>
                    <option value="GENERAL_LOAN">General Loan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Principal Amount (BDT) *', 'মোট লোন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={loanPrincipalBdt}
                    onChange={(e) => setLoanPrincipalBdt(e.target.value)}
                    placeholder="10000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Installments (Months) *', 'কিস্তির সংখ্যা (মাস) *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={loanInstallments}
                    onChange={(e) => setLoanInstallments(e.target.value)}
                    placeholder="6"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Reason / Notes (Optional)', 'কারণ / মন্তব্য (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={loanReason}
                    onChange={(e) => setLoanReason(e.target.value)}
                    placeholder={bi('e.g. Medical emergency advance', 'যেমন: জরুরি চিকিৎসা অগ্রিম')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !loanTeacherId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Loan / Advance', 'লোন সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Selected Teacher Loans & Advances', 'নির্বাচিত শিক্ষকের লোন তালিকা')}
              </h2>
              {teacherLoans.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No active loans for this teacher.', 'এই শিক্ষকের কোনো লোন নেই।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Principal', 'মূল টাকা')}</th>
                        <th className="py-2.5 px-3">{bi('Monthly EMI', 'মাসিক কিস্তি')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teacherLoans.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2.5 px-3 font-medium">{l.loanType}</td>
                          <td className="py-2.5 px-3">
                            {formatBdtFromPoisha(l.principalAmountMinorUnits ?? l.principalAmount)}
                          </td>
                          <td className="py-2.5 px-3">
                            {formatBdtFromPoisha(
                              l.monthlyInstallmentMinorUnits ?? l.monthlyInstallment,
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                              {l.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}
