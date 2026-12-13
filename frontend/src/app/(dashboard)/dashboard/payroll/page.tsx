'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  FileTextIcon,
  LockIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  extractArray,
  formatBdtFromPoisha,
  getComponentValue,
  type DecryptedRunItemRow,
  type EmployeeLoanItem,
  type PayrollAssignment,
  type PayrollRunItem,
  type PayrollTab,
  type SalaryComponent,
  type SalaryStructure,
  type TeacherOption,
} from './_components/types';
import { RunDetailsModal } from './_components/run-details-modal';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

const RUN_STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]',
  FINALIZED: 'bg-[#2E7D32] text-white border-[#2E7D32]',
  PAID: 'bg-[#2E7D32] text-white border-[#2E7D32]',
};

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

  // Run Details Modal state
  const [inspectingRun, setInspectingRun] = useState<PayrollRunItem | null>(null);
  const [inspectItems, setInspectItems] = useState<DecryptedRunItemRow[]>([]);
  const [loadingRunDetails, setLoadingRunDetails] = useState(false);

  // Tab 1: Create Salary Structure form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basicBdt, setBasicBdt] = useState('');
  const [houseRentBdt, setHouseRentBdt] = useState('');
  const [medicalBdt, setMedicalBdt] = useState('');
  const [conveyanceBdt, setConveyanceBdt] = useState('');
  const [pfDeductionBdt, setPfDeductionBdt] = useState('');

  // Tab 2: Assign Salary form
  const [assignTeacherId, setAssignTeacherId] = useState('');
  const [assignStructureId, setAssignStructureId] = useState('');
  const [assignBaseBdt, setAssignBaseBdt] = useState('');
  const [assignEffectiveFrom, setAssignEffectiveFrom] = useState(getDhakaDateIso());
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
  const [exportFormatByRun, setExportFormatByRun] = useState<Record<string, string>>({});

  // Tab 4: Loans & Advances form
  const [loanTeacherId, setLoanTeacherId] = useState('');
  const [loanType, setLoanType] = useState<
    'SALARY_ADVANCE' | 'PROVIDENT_FUND_LOAN' | 'EMERGENCY_LOAN' | 'GENERAL_LOAN'
  >('SALARY_ADVANCE');
  const [loanPrincipalBdt, setLoanPrincipalBdt] = useState('');
  const [loanInstallments, setLoanInstallments] = useState('6');
  const [loanReason, setLoanReason] = useState('');

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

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
        if (tList.length > 0) {
          setAssignTeacherId((prev) => prev || tList[0]!.id);
          setLoanTeacherId((prev) => prev || tList[0]!.id);
        }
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
  }, [bi]);

  const loadTeacherLoans = useCallback(
    async (teacherId: string) => {
      if (!teacherId) {
        setTeacherLoans([]);
        return;
      }
      try {
        const res = await apiClient.get<unknown>(`/api/v1/payroll/loans/teacher/${teacherId}`);
        setTeacherLoans(extractArray<EmployeeLoanItem>(res));
      } catch (err) {
        setTeacherLoans([]);
        if (err instanceof ApiClientError && err.status !== 404) {
          showMessage('error', err.userMessage);
        }
      }
    },
    [showMessage],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab === 'loans' && loanTeacherId) {
      void loadTeacherLoans(loanTeacherId);
    }
  }, [activeTab, loanTeacherId, loadTeacherLoans]);

  // 1. Create & Toggle Salary Structure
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
      if (Number(pfDeductionBdt) > 0) {
        components.push({
          name: 'Provident Fund',
          type: 'DEDUCTION',
          calculation: 'FIXED',
          value: Math.round(Number(pfDeductionBdt) * 100),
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
      setPfDeductionBdt('');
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

  const handleToggleStructureActive = async (structure: SalaryStructure) => {
    try {
      await apiClient.put(`/api/v1/payroll/structures/${structure.id}`, {
        isActive: !structure.isActive,
      });
      showMessage(
        'success',
        bi('Salary structure status updated.', 'বেতন কাঠামোর স্ট্যাটাস আপডেট হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update salary structure.', 'বেতন কাঠামো আপডেট ব্যর্থ হয়েছে।'),
      );
    }
  };

  // 2. Assign Salary to Teacher (also copies allowances & deductions from selected structure)
  const handleAssignSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTeacherId) return;
    setSubmitting(true);
    try {
      const selectedStruct = structures.find((s) => s.id === assignStructureId);
      const baseMinor = Math.round((Number(assignBaseBdt) || 0) * 100);
      const allowances =
        selectedStruct?.components
          ?.filter((c) => c.type === 'ALLOWANCE')
          .map((c) => ({
            name: c.name,
            amountMinorUnits:
              c.calculation === 'PERCENTAGE'
                ? Math.round((baseMinor * Number(c.value || 0)) / 100)
                : Math.round(Number(c.value || 0)),
          })) ?? [];
      const deductions =
        selectedStruct?.components
          ?.filter((c) => c.type === 'DEDUCTION')
          .map((c) => ({
            name: c.name,
            amountMinorUnits:
              c.calculation === 'PERCENTAGE'
                ? Math.round((baseMinor * Number(c.value || 0)) / 100)
                : Math.round(Number(c.value || 0)),
          })) ?? [];

      await apiClient.post('/api/v1/payroll/assignments', {
        teacherId: assignTeacherId,
        ...(assignStructureId ? { salaryStructureId: assignStructureId } : {}),
        effectiveFrom: assignEffectiveFrom,
        baseSalaryMinorUnits: baseMinor,
        ...(allowances.length > 0 ? { allowances } : {}),
        ...(deductions.length > 0 ? { deductions } : {}),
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

  // 3. Draft Monthly Payroll Run & Lifecycle Actions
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

  const handleInspectRun = async (run: PayrollRunItem) => {
    setInspectingRun(run);
    setLoadingRunDetails(true);
    try {
      const detail = await apiClient.get<{ run?: PayrollRunItem; items?: DecryptedRunItemRow[] }>(
        `/api/v1/payroll/runs/${run.id}`,
      );
      if (detail.run) setInspectingRun(detail.run);
      setInspectItems(detail.items ?? []);
    } catch (err) {
      setInspectItems([]);
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load run breakdown.', 'বেতনের বিস্তারিত তালিকা লোড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setLoadingRunDetails(false);
    }
  };

  const handleAddAdjustment = async (payload: {
    teacherId: string;
    adjustmentAmountMinorUnits: number;
    adjustmentReason: string;
  }) => {
    if (!inspectingRun) return;
    try {
      await apiClient.post(`/api/v1/payroll/runs/${inspectingRun.id}/adjust`, payload);
      showMessage('success', bi('Adjustment applied.', 'সমন্বয় সংরক্ষণ করা হয়েছে।'));
      await Promise.all([handleInspectRun(inspectingRun), loadData()]);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to apply adjustment.', 'সমন্বয় সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    }
  };

  const handleExportRun = async (run: PayrollRunItem) => {
    const format = exportFormatByRun[run.id] ?? 'BEFTN';
    try {
      const res = await fetch(
        `/api/v1/payroll/runs/${encodeURIComponent(run.id)}/export?format=${encodeURIComponent(format)}`,
        { credentials: 'include' },
      );
      if (!res.ok) {
        let errText = bi('Export failed.', 'এক্সপোর্ট ব্যর্থ হয়েছে।');
        try {
          const json = (await res.json()) as { message?: string };
          if (json.message) errText = json.message;
        } catch {
          // ignore non-json error body
        }
        showMessage('error', errText);
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payroll_${format.toLowerCase()}_${run.year}_${run.month}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showMessage(
        'success',
        bi(`${format} payout file exported.`, `${format} ফাইল ডাউনলোড হয়েছে।`),
      );
    } catch {
      showMessage('error', bi('Failed to export payout file.', 'পেমেন্ট ফাইল এক্সপোর্ট ব্যর্থ হয়েছে।'));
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
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Payroll.', 'পেরোল দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-5 max-w-7xl mx-auto">
        {/* Header Card */}
        <div className="bg-white p-5 rounded-none border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Payroll & Salaries', 'বেতন ও পেরোল ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Configure salary structures, assign encrypted pay scales, process two-person monthly payroll runs, and manage advances.',
                  'বেতন কাঠামো তৈরি, এনক্রিপ্টেড বেতন নির্ধারণ, দ্বৈত-অনুমোদন পেরোল রান এবং অগ্রিম/লোন পরিচালনা করুন।',
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-[#C8E6C9] text-xs font-semibold bg-[#EDF7EE] text-[#2E7D32]">
                <LockIcon className="w-3.5 h-3.5" />
                <span>{bi('Encrypted AES-256-GCM', 'সুরক্ষিত ও এনক্রিপ্টেড')}</span>
              </span>
              <button
                type="button"
                onClick={() => void loadData()}
                className="px-3.5 py-1.5 rounded-none border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                {bi('Refresh', 'রিফ্রেশ')}
              </button>
            </div>
          </div>

          {/* KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3.5 bg-slate-50/70 rounded-none border border-slate-200">
              <span className="text-[11px] uppercase text-slate-500 font-bold">
                {bi('Salary Structures', 'বেতন কাঠামো')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {loading ? '...' : structures.length}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50/70 rounded-none border border-slate-200">
              <span className="text-[11px] uppercase text-slate-500 font-bold">
                {bi('Active Staff Assignments', 'সক্রিয় স্টাফ অ্যাসাইনমেন্ট')}
              </span>
              <p className="text-2xl font-bold text-[#2E7D32] mt-0.5">
                {loading ? '...' : assignments.length}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50/70 rounded-none border border-slate-200">
              <span className="text-[11px] uppercase text-slate-500 font-bold">
                {bi('Monthly Payroll Runs', 'মাসিক পেরোল রান')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {loading ? '...' : runs.length}
              </p>
            </div>
          </div>

          {/* Boxed Tabs (PeopleDesk Green) */}
          <div className="flex flex-wrap gap-1.5 border-t border-slate-200 pt-3">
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
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#C8E6C9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-none bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="p-3.5 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] text-xs font-medium text-[#2E7D32] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: SALARY STRUCTURES */}
        {activeTab === 'structures' && (
          <div className="space-y-5">
            <form
              onSubmit={(e) => void handleCreateStructure(e)}
              className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Salary Structure', 'নতুন বেতন কাঠামো তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Structure Name *', 'কাঠামোর নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bi('e.g. Senior Teacher', 'যেমন: সিনিয়র শিক্ষক')}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Basic Salary (BDT) *', 'মূল বেতন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={basicBdt}
                    onChange={(e) => setBasicBdt(e.target.value)}
                    placeholder="20000"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('House Rent Allowance (BDT)', 'বাড়ি ভাড়া ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={houseRentBdt}
                    onChange={(e) => setHouseRentBdt(e.target.value)}
                    placeholder="5000"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Medical Allowance (BDT)', 'চিকিৎসা ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={medicalBdt}
                    onChange={(e) => setMedicalBdt(e.target.value)}
                    placeholder="1500"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Conveyance Allowance (BDT)', 'যাতায়াত ভাতা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={conveyanceBdt}
                    onChange={(e) => setConveyanceBdt(e.target.value)}
                    placeholder="1000"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('PF Deduction (BDT)', 'প্রভিডেন্ট ফান্ড কর্তন (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={pfDeductionBdt}
                    onChange={(e) => setPfDeductionBdt(e.target.value)}
                    placeholder="500"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Structure', 'কাঠামো সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-5 rounded-none border border-slate-200">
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
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Basic', 'মূল বেতন')}</th>
                        <th className="py-2.5 px-3">{bi('Allowances', 'ভাতা')}</th>
                        <th className="py-2.5 px-3">{bi('Deductions', 'কর্তন')}</th>
                        <th className="py-2.5 px-3">{bi('Net Estimate', 'প্রাক্কলিত নিট')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {structures.map((s) => {
                        const basic = getComponentValue(s.components, (c) => c.type === 'BASIC');
                        const allowances = (s.components ?? [])
                          .filter((c) => c.type === 'ALLOWANCE' && c.calculation === 'FIXED')
                          .reduce((sum, c) => sum + Number(c.value || 0), 0);
                        const deductions = (s.components ?? [])
                          .filter((c) => c.type === 'DEDUCTION' && c.calculation === 'FIXED')
                          .reduce((sum, c) => sum + Number(c.value || 0), 0);
                        return (
                          <tr key={s.id} className="hover:bg-[#EDF7EE]/40">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {s.name}
                              {s.description && (
                                <div className="text-[11px] font-normal text-slate-500">
                                  {s.description}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{formatBdtFromPoisha(basic)}</td>
                            <td className="py-2.5 px-3 font-mono">
                              {formatBdtFromPoisha(allowances)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-rose-700">
                              {formatBdtFromPoisha(deductions)}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">
                              {formatBdtFromPoisha(basic + allowances - deductions)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 text-[11px] font-semibold rounded-none border ${
                                  s.isActive !== false
                                    ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]'
                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}
                              >
                                {s.isActive !== false
                                  ? bi('ACTIVE', 'সক্রিয়')
                                  : bi('INACTIVE', 'নিষ্ক্রিয়')}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => void handleToggleStructureActive(s)}
                                className="px-2.5 py-1 text-[11px] font-semibold border border-slate-200 bg-white hover:bg-slate-50 rounded-none text-slate-700 cursor-pointer"
                              >
                                {s.isActive !== false
                                  ? bi('Deactivate', 'নিষ্ক্রিয়')
                                  : bi('Activate', 'সক্রিয় করুন')}
                              </button>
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
          <div className="space-y-5">
            <form
              onSubmit={(e) => void handleAssignSalary(e)}
              className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Assign Salary to Teacher / Staff', 'শিক্ষক / স্টাফের বেতন নির্ধারণ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={assignTeacherId}
                    onChange={(e) => setAssignTeacherId(e.target.value)}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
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
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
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
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Base Salary (BDT) *', 'মূল বেতন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={assignBaseBdt}
                    onChange={(e) => setAssignBaseBdt(e.target.value)}
                    placeholder="25000"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Effective From *', 'কার্যকর তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={assignEffectiveFrom}
                    onChange={(e) => setAssignEffectiveFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Payment Method *', 'পেমেন্ট মাধ্যম *')}
                  </label>
                  <select
                    value={assignPaymentMethod}
                    onChange={(e) =>
                      setAssignPaymentMethod(e.target.value as typeof assignPaymentMethod)
                    }
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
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
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {bi('Bank Name', 'ব্যাংকের নাম')}
                      </label>
                      <input
                        value={assignBankName}
                        onChange={(e) => setAssignBankName(e.target.value)}
                        placeholder="Dutch-Bangla Bank"
                        className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {bi('Account Number', 'অ্যাকাউন্ট নম্বর')}
                      </label>
                      <input
                        value={assignBankAccount}
                        onChange={(e) => setAssignBankAccount(e.target.value)}
                        placeholder="101.151.12345"
                        className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                      />
                    </div>
                  </>
                ) : assignPaymentMethod !== 'CASH' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {bi('Mobile Wallet Number', 'মোবাইল ওয়ালেট নম্বর')}
                    </label>
                    <input
                      value={assignMobileWallet}
                      onChange={(e) => setAssignMobileWallet(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                    />
                  </div>
                ) : null}
              </div>
              <button
                type="submit"
                disabled={submitting || !assignTeacherId}
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Assigning...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Salary Assignment', 'বেতন নির্ধারণ করুন')}
              </button>
            </form>

            <div className="bg-white p-5 rounded-none border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Active Staff Salary Assignments', 'সক্রিয় বেতন অ্যাসাইনমেন্ট তালিকা')}
              </h2>
              {assignments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No staff salaries assigned yet.', 'এখনও কোনো স্টাফের বেতন নির্ধারণ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Teacher / Staff', 'শিক্ষক / স্টাফ')}</th>
                        <th className="py-2.5 px-3">{bi('Scale', 'কাঠামো')}</th>
                        <th className="py-2.5 px-3">{bi('Base Salary', 'মূল বেতন')}</th>
                        <th className="py-2.5 px-3">{bi('Payment Method', 'মাধ্যম')}</th>
                        <th className="py-2.5 px-3">{bi('Effective From', 'কার্যকর তারিখ')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assignments.map((a) => (
                        <tr key={a.id} className="hover:bg-[#EDF7EE]/40">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            <div>
                              {a.teacherNameEn ||
                                a.teacher?.nameEn ||
                                a.teacherNameBn ||
                                a.teacher?.nameBn ||
                                a.teacherId}
                            </div>
                            {(a.designation || a.teacher?.designation) && (
                              <div className="text-[11px] font-normal text-slate-500">
                                {a.designation ?? a.teacher?.designation}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {a.salaryStructureName ??
                              a.salaryStructure?.name ??
                              bi('Custom', 'কাস্টম')}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">
                            {formatBdtFromPoisha(a.baseSalaryMinorUnits ?? a.baseSalary)}
                          </td>
                          <td className="py-2.5 px-3">{a.paymentMethod ?? '-'}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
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
          <div className="space-y-5">
            <form
              onSubmit={(e) => void handleDraftRun(e)}
              className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Start New Monthly Payroll Run', 'নতুন মাসিক বেতন রান তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Month *', 'মাস *')}
                  </label>
                  <select
                    value={runMonth}
                    onChange={(e) => setRunMonth(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {bi(`Month ${m}`, `মাস ${m}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Year *', 'বছর *')}
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={runYear}
                    onChange={(e) => setRunYear(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('+ Create Draft Payroll Run', '+ ড্রাফট পেরোল রান তৈরি করুন')}
              </button>
            </form>

            <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Payroll Runs History & Approval', 'পেরোল রান ইতিহাস ও অনুমোদন')}
                </h2>
                <span className="text-[11px] text-slate-500">
                  {bi(
                    'Two-person rule: Preparer (Calculate) and Approver must be separate users.',
                    'দ্বৈত নীতি: বেতন প্রস্তুতকারী এবং চূড়ান্ত অনুমোদনকারী ভিন্ন ব্যক্তি হতে হবে।',
                  )}
                </span>
              </div>
              {runs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi(
                    'No monthly payroll runs created yet.',
                    'এখনও কোনো মাসিক পেরোল রান তৈরি হয়নি।',
                  )}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {runs.map((run) => {
                    const gross = run.totalGrossSalary ?? run.totalGrossMinorUnits ?? 0;
                    const net = run.totalNetSalary ?? run.totalNetMinorUnits ?? 0;
                    const ded = run.totalDeductions ?? 0;
                    return (
                      <div
                        key={run.id}
                        className="p-4 rounded-none border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:border-[#2E7D32]/40 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-900">
                              {run.title}
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[10px] rounded-none border font-bold ${
                                RUN_STATUS_BADGE[run.status] ??
                                'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {run.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 font-mono">
                            {run.month}/{run.year} · {bi('Gross:', 'মোট:')}{' '}
                            {formatBdtFromPoisha(gross)} · {bi('Deductions:', 'কর্তন:')}{' '}
                            {formatBdtFromPoisha(ded)} ·{' '}
                            <strong className="text-[#2E7D32]">
                              {bi('Net Payable:', 'মোট প্রদেয়:')} {formatBdtFromPoisha(net)}
                            </strong>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(run.status === 'DRAFT' || run.status === 'REVIEW') && (
                            <button
                              type="button"
                              disabled={busyRunId === run.id}
                              onClick={() => void handleRunAction(run.id, 'calculate')}
                              className="px-3 py-1.5 text-xs font-semibold rounded-none border border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] hover:text-white disabled:opacity-50 cursor-pointer"
                            >
                              {run.status === 'DRAFT'
                                ? bi('1. Calculate', '১. হিসাব করুন')
                                : bi('Recalculate', 'পুনরায় হিসাব')}
                            </button>
                          )}
                          {run.status === 'REVIEW' && (
                            <button
                              type="button"
                              disabled={busyRunId === run.id}
                              onClick={() => void handleRunAction(run.id, 'approve')}
                              className="px-3 py-1.5 text-xs font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckIcon className="w-3.5 h-3.5" />
                              <span>{bi('2. Approve', '২. অনুমোদন করুন')}</span>
                            </button>
                          )}
                          {run.status === 'APPROVED' && (
                            <button
                              type="button"
                              disabled={busyRunId === run.id}
                              onClick={() => void handleRunAction(run.id, 'finalize')}
                              className="px-3 py-1.5 text-xs font-semibold rounded-none bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50 cursor-pointer"
                            >
                              {bi('3. Finalize & Lock', '৩. চূড়ান্ত ও লক করুন')}
                            </button>
                          )}
                          {run.status !== 'DRAFT' && (
                            <button
                              type="button"
                              onClick={() => void handleInspectRun(run)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileTextIcon className="w-3.5 h-3.5" />
                              <span>{bi('Breakdown & Payslips', 'বিস্তারিত ও পে-স্লিপ')}</span>
                            </button>
                          )}
                          {(run.status === 'APPROVED' ||
                            run.status === 'FINALIZED' ||
                            run.status === 'PAID') && (
                            <div className="inline-flex items-center border border-slate-300 rounded-none bg-white">
                              <select
                                value={exportFormatByRun[run.id] ?? 'BEFTN'}
                                onChange={(e) =>
                                  setExportFormatByRun((prev) => ({
                                    ...prev,
                                    [run.id]: e.target.value,
                                  }))
                                }
                                className="px-2 py-1.5 text-xs bg-white border-r border-slate-300"
                              >
                                <option value="BEFTN">BEFTN</option>
                                <option value="NPSB">NPSB</option>
                                <option value="BKASH">bKash</option>
                                <option value="NAGAD">Nagad</option>
                                <option value="ROCKET">Rocket</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleExportRun(run)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-[#2E7D32] hover:bg-[#EDF7EE] cursor-pointer"
                              >
                                {bi('Export CSV', 'এক্সপোর্ট')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: LOANS & ADVANCES */}
        {activeTab === 'loans' && (
          <div className="space-y-5">
            <form
              onSubmit={(e) => void handleCreateLoan(e)}
              className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Record Employee Loan / Salary Advance', 'কর্মচারী লোন / বেতন অগ্রিম যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={loanTeacherId}
                    onChange={(e) => setLoanTeacherId(e.target.value)}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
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
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Loan / Advance Type *', 'লোন / অগ্রিমের ধরন *')}
                  </label>
                  <select
                    value={loanType}
                    onChange={(e) => setLoanType(e.target.value as typeof loanType)}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs bg-white"
                  >
                    <option value="SALARY_ADVANCE">Salary Advance</option>
                    <option value="PROVIDENT_FUND_LOAN">Provident Fund Loan</option>
                    <option value="EMERGENCY_LOAN">Emergency Loan</option>
                    <option value="GENERAL_LOAN">General Loan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Principal Amount (BDT) *', 'মোট লোন (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={loanPrincipalBdt}
                    onChange={(e) => setLoanPrincipalBdt(e.target.value)}
                    placeholder="10000"
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Reason / Notes (Optional)', 'কারণ / মন্তব্য (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={loanReason}
                    onChange={(e) => setLoanReason(e.target.value)}
                    placeholder={bi('e.g. Medical emergency advance', 'যেমন: জরুরি চিকিৎসা অগ্রিম')}
                    className="w-full px-3 py-2 rounded-none border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !loanTeacherId}
                className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Loan / Advance', 'লোন সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-5 rounded-none border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Selected Teacher Loans & Advances', 'নির্বাচিত শিক্ষকের লোন তালিকা')}
              </h2>
              {teacherLoans.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No active loans for this teacher.', 'এই শিক্ষকের কোনো লোন নেই।')}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Principal', 'মূল টাকা')}</th>
                        <th className="py-2.5 px-3">{bi('Monthly EMI', 'মাসিক কিস্তি')}</th>
                        <th className="py-2.5 px-3">{bi('Remaining', 'অবশিষ্ট')}</th>
                        <th className="py-2.5 px-3">{bi('Installments', 'কিস্তি')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teacherLoans.map((l) => (
                        <tr key={l.id} className="hover:bg-[#EDF7EE]/40">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            <div>{l.loanType}</div>
                            {l.reason && (
                              <div className="text-[11px] font-normal text-slate-500">
                                {l.reason}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {formatBdtFromPoisha(l.principalAmount ?? l.principalAmountMinorUnits)}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {formatBdtFromPoisha(
                              l.monthlyInstallment ?? l.monthlyInstallmentMinorUnits,
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">
                            {formatBdtFromPoisha(
                              l.remainingBalance ?? l.remainingBalanceMinorUnits,
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {l.paidInstallments ?? 0}/{l.totalInstallments ?? 0}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 text-[11px] rounded-none border font-semibold ${
                                l.status === 'ACTIVE'
                                  ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]'
                                  : 'bg-slate-100 text-slate-700 border-slate-300'
                              }`}
                            >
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

      {inspectingRun && (
        <RunDetailsModal
          run={inspectingRun}
          items={inspectItems}
          loading={loadingRunDetails}
          onClose={() => setInspectingRun(null)}
          onAddAdjustment={handleAddAdjustment}
        />
      )}
    </Can>
  );
}
