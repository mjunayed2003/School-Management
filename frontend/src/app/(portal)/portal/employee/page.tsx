'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { ApiClientError, apiClient } from '@/lib/api-client';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { MyStaffAttendanceView } from '@/components/attendance/my-staff-attendance-view';

type EmployeePortalTab = 'attendance' | 'leave' | 'payslips' | 'reviews' | 'documents';

interface StaffProfileSummary {
  id: string;
  teacherId?: string | null;
  employeeId: string;
  name?: string | null;
  department: string;
  designation: string;
}

interface LeaveTypeOption {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  daysPerYear: number;
  isActive: boolean;
}

interface PersonalLeaveBalance {
  id: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
}

interface SalaryAssignmentComponent {
  name?: string;
  amount?: number;
  value?: number;
}

interface EmployeeSalaryAssignment {
  id: string;
  teacherId: string;
  designation?: string;
  effectiveFrom: string;
  baseSalaryMinorUnits: number;
  allowances?: SalaryAssignmentComponent[];
  deductions?: SalaryAssignmentComponent[];
  paymentMethod?: string;
  isActive: boolean;
}

interface PayrollRunSummary {
  id: string;
  month: number;
  year: number;
  status: string;
  finalizedAt?: string | null;
}

interface PayrollRunDetail {
  id: string;
  month: number;
  year: number;
  status: string;
  items?: Array<{
    id: string;
    teacherId: string;
    grossSalary: number;
    totalDeductions: number;
    netSalary: number;
    status: string;
    components?: {
      basic?: number;
    };
  }>;
}

interface PersonalPayslip {
  id: string;
  month: string;
  year: number;
  basicSalaryMinorUnits: number;
  allowancesMinorUnits: number;
  deductionsMinorUnits: number;
  netSalaryMinorUnits: number;
  disbursedAt: string;
  status: string;
  canDownloadPdf: boolean;
}

interface PersonalReview {
  id: string;
  cycleTitle: string;
  reviewerName?: string;
  status: string;
  overallScore?: number | null;
  overallRating?: string | null;
  recommendations?: string | null;
  selfReview?: Record<string, unknown> | null;
  createdAt: string;
}

interface PersonalDocument {
  id: string;
  title: string;
  documentType: string;
  fileName: string;
  createdAt: string;
}

const MONTH_NAMES_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function sumComponents(items?: SalaryAssignmentComponent[]): number {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + Number(item.amount ?? item.value ?? 0), 0);
}

export default function EmployeeSelfServicePortalPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<EmployeePortalTab>('leave');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [staffProfile, setStaffProfile] = useState<StaffProfileSummary | null>(null);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeOption[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<PersonalLeaveBalance[]>([]);
  const [salaryAssignment, setSalaryAssignment] = useState<EmployeeSalaryAssignment | null>(null);
  const [payslips, setPayslips] = useState<PersonalPayslip[]>([]);
  const [reviews, setReviews] = useState<PersonalReview[]>([]);
  const [documents, setDocuments] = useState<PersonalDocument[]>([]);

  // Personal Leave Form State
  const [leaveTypeId, setLeaveTypeId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [submittingLeave, setSubmittingLeave] = useState<boolean>(false);
  const [leaveFeedback, setLeaveFeedback] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const loadEmployeeData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const profile = await apiClient.get<StaffProfileSummary>('/api/v1/hr/staff/me');
      setStaffProfile(profile);

      const currentYear = new Date().getFullYear();

      const [typesRes, balancesRes, reviewsRes, docsRes] = await Promise.all([
        apiClient
          .get<LeaveTypeOption[] | { data?: LeaveTypeOption[] }>('/api/v1/hr/leave/types')
          .catch(() => []),
        apiClient
          .get<PersonalLeaveBalance[] | { data?: PersonalLeaveBalance[] }>(
            `/api/v1/hr/staff/${encodeURIComponent(profile.id)}/leave/balances?year=${currentYear}`,
          )
          .catch(() => []),
        apiClient
          .get<PersonalReview[] | { data?: PersonalReview[] }>('/api/v1/hr/performance/reviews/me')
          .catch(() => []),
        apiClient
          .get<PersonalDocument[] | { data?: PersonalDocument[] }>(
            `/api/v1/hr/staff/${encodeURIComponent(profile.id)}/documents`,
          )
          .catch(() => []),
      ]);

      const activeTypes = (
        Array.isArray(typesRes) ? typesRes : Array.isArray(typesRes?.data) ? typesRes.data : []
      ).filter((t) => t.isActive !== false);
      setLeaveTypes(activeTypes);
      setLeaveTypeId((prev) =>
        activeTypes.some((t) => t.id === prev) ? prev : (activeTypes[0]?.id ?? ''),
      );

      setLeaveBalances(
        Array.isArray(balancesRes)
          ? balancesRes
          : Array.isArray(balancesRes?.data)
            ? balancesRes.data
            : [],
      );

      setReviews(
        Array.isArray(reviewsRes)
          ? reviewsRes
          : Array.isArray(reviewsRes?.data)
            ? reviewsRes.data
            : [],
      );

      setDocuments(
        Array.isArray(docsRes) ? docsRes : Array.isArray(docsRes?.data) ? docsRes.data : [],
      );

      if (profile.teacherId) {
        const [salaryRes, runsRes] = await Promise.all([
          apiClient
            .get<EmployeeSalaryAssignment>(
              `/api/v1/payroll/assignments/teacher/${encodeURIComponent(profile.teacherId)}`,
            )
            .catch(() => null),
          apiClient
            .get<PayrollRunSummary[] | { data?: PayrollRunSummary[] }>('/api/v1/payroll/runs')
            .catch(() => []),
        ]);

        setSalaryAssignment(salaryRes);

        const runList = Array.isArray(runsRes)
          ? runsRes
          : Array.isArray(runsRes?.data)
            ? runsRes.data
            : [];
        const recentRuns = runList.slice(0, 6);
        const runDetails = await Promise.all(
          recentRuns.map((r) =>
            apiClient
              .get<PayrollRunDetail>(`/api/v1/payroll/runs/${encodeURIComponent(r.id)}`)
              .catch(() => null),
          ),
        );

        const ownPayslips: PersonalPayslip[] = [];
        for (const detail of runDetails) {
          if (!detail?.items) continue;
          const myItem = detail.items.find((item) => item.teacherId === profile.teacherId);
          if (!myItem) continue;
          const basic = myItem.components?.basic ?? myItem.grossSalary;
          const allowances = Math.max(0, myItem.grossSalary - basic);
          ownPayslips.push({
            id: myItem.id,
            month: MONTH_NAMES_BN[(detail.month || 1) - 1] || String(detail.month),
            year: detail.year,
            basicSalaryMinorUnits: basic,
            allowancesMinorUnits: allowances,
            deductionsMinorUnits: myItem.totalDeductions,
            netSalaryMinorUnits: myItem.netSalary,
            disbursedAt: `${detail.year}-${String(detail.month).padStart(2, '0')}`,
            status: myItem.status,
            canDownloadPdf: true,
          });
        }
        setPayslips(ownPayslips);
      } else {
        setSalaryAssignment(null);
        setPayslips([]);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'এমপ্লয়ি প্রোফাইল লোড করা যায়নি। আপনার অ্যাকাউন্টের সাথে কোনো স্টাফ প্রোফাইল যুক্ত আছে কি না যাচাই করুন।',
      );
      setStaffProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployeeData();
  }, [loadEmployeeData]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveFeedback(null);
    setLeaveError(null);

    if (!leaveTypeId || !startDate || !endDate || !reason.trim()) {
      setLeaveError('অনুগ্রহ করে সকল আবশ্যক তথ্য পূরণ করুন।');
      return;
    }

    setSubmittingLeave(true);
    try {
      await apiClient.post('/api/v1/hr/leave/applications', {
        leaveTypeId,
        startDate,
        endDate,
        reason: reason.trim(),
      });
      setLeaveFeedback('আপনার ছুটির আবেদনটি সফলভাবে জমা হয়েছে এবং অনুমোদনের জন্য অপেক্ষমাণ রয়েছে।');
      setReason('');
      setStartDate('');
      setEndDate('');
      await loadEmployeeData();
    } catch (err) {
      setLeaveError(
        err instanceof ApiClientError ? err.userMessage : 'ছুটির আবেদন জমা দেওয়া যায়নি।',
      );
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleOpenDocument = async (docId: string) => {
    setOpeningDocId(docId);
    setDocError(null);
    try {
      const res = await apiClient.post<{ signedUrl: string }>(
        `/api/v1/hr/documents/${encodeURIComponent(docId)}/signed-url`,
        { accessReason: 'Employee self-service view' },
      );
      if (res?.signedUrl) {
        window.open(res.signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setDocError(
        err instanceof ApiClientError ? err.userMessage : 'ডকুমেন্ট ভিউ লিংক তৈরি করা যায়নি।',
      );
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-6 px-4 sm:px-6">
      <Head>
        <title>স্মার্ট ক্যাম্পাস - এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল</title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল (Self-Service)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              স্বাগতম,{' '}
              <strong className="text-slate-800">
                {staffProfile?.name || user?.name || 'স্টাফ মেম্বার'}
              </strong>
              ! আপনার ব্যক্তিগত ছুটি, পে-স্লিপ, মূল্যায়ন ও নথিপত্র।
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            🔒 সার্ভার-স্কোপড ব্যক্তিগত প্রোফাইল
          </span>
        </div>

        <div className="mt-4">
          <SensitiveAccessNotice moduleName="ব্যক্তিগত চাকরি ও বেতন তথ্য" />
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            { id: 'attendance', label: 'আমার উপস্থিতি (My Attendance)' },
            { id: 'leave', label: 'ছুটির ব্যালেন্স ও আবেদন' },
            { id: 'payslips', label: 'আমার পে-স্লিপ ও বেতন বিবরণী' },
            { id: 'reviews', label: 'আমার পারফরম্যান্স মূল্যায়ন' },
            { id: 'documents', label: 'আমার সার্ভিস ফাইল ও ডকুমেন্টস' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as EmployeePortalTab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-brand-primary text-brand-primary font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadEmployeeData()}
            className="px-3 py-1.5 bg-white border border-rose-300 text-rose-700 font-semibold rounded-lg hover:bg-rose-100 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          এমপ্লয়ি তথ্য লোড হচ্ছে...
        </div>
      ) : (
        <>
          {/* TAB 0: My Attendance (Principal-recorded) */}
          {activeTab === 'attendance' && <MyStaffAttendanceView />}

          {/* TAB 1: Leave Balances & Requests */}
          {activeTab === 'leave' && (
            <div className="space-y-6">
              {/* Balances Cards */}
              {leaveBalances.length === 0 ? (
                <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-400 text-sm">
                  চলতি বছরের জন্য কোনো ছুটির ব্যালেন্স বরাদ্দ পাওয়া যায়নি।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {leaveBalances.map((b) => {
                    const pct =
                      b.allocatedDays > 0
                        ? Math.min(100, Math.max(0, (b.remainingDays / b.allocatedDays) * 100))
                        : 0;
                    return (
                      <div
                        key={b.id}
                        className="p-5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-2"
                      >
                        <h4 className="text-xs font-semibold text-slate-500">{b.leaveTypeName}</h4>
                        <div className="flex justify-between items-baseline pt-1">
                          <span className="text-2xl font-bold font-mono text-slate-900">
                            {b.remainingDays}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            / {b.allocatedDays} দিন বরাদ্দ
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-2">
                          <div
                            className="bg-brand-primary h-full rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 pt-1">ব্যবহৃত: {b.usedDays} দিন</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Leave Application Form */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
                <h3 className="font-bold text-base text-slate-900">ছুটির নতুন আবেদন করুন</h3>

                {leaveFeedback && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm font-medium">
                    ✓ {leaveFeedback}
                  </div>
                )}

                {leaveError && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-sm font-medium">
                    {leaveError}
                  </div>
                )}

                <form onSubmit={(e) => void handleApplyLeave(e)} className="space-y-4 max-w-xl">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      ছুটির ধরন *
                    </label>
                    <select
                      required
                      value={leaveTypeId}
                      onChange={(e) => setLeaveTypeId(e.target.value)}
                      disabled={leaveTypes.length === 0}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      {leaveTypes.length === 0 ? (
                        <option value="">কোনো ছুটির ধরন কনফিগার করা নেই</option>
                      ) : (
                        leaveTypes.map((lt) => (
                          <option key={lt.id} value={lt.id}>
                            {lt.nameBn || lt.name} ({lt.code})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        শুরুর তারিখ *
                      </label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        শেষের তারিখ *
                      </label>
                      <input
                        type="date"
                        required
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      ছুটির কারণ ও বিস্তারিত *
                    </label>
                    <textarea
                      required
                      minLength={3}
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="ছুটির সুনির্দিষ্ট কারণ উল্লেখ করুন..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submittingLeave || leaveTypes.length === 0}
                      className="px-5 py-2.5 bg-brand-primary text-white text-xs font-bold rounded-none hover:bg-brand-primary/90 shadow-2xs disabled:opacity-50"
                    >
                      {submittingLeave ? 'জমা হচ্ছে...' : 'আবেদন জমা দিন'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: Own Payslips */}
          {activeTab === 'payslips' && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">আমার পে-স্লিপ ও বেতন রসিদ</h3>
                  <p className="text-xs text-slate-500">
                    নিরাপত্তা নীতি: কেবল আপনার নিজস্ব পে-স্লিপ দৃশ্যমান। প্রতিবার ভিউ বা ডাউনলোড অডিট
                    ট্রেইলে লগ করা হয়।
                  </p>
                </div>
              </div>

              {salaryAssignment && (
                <div className="p-5 rounded-xl border border-slate-200 bg-blue-50/40 space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">
                        বর্তমান নির্ধারিত বেতন কাঠামো
                      </h4>
                      <p className="text-xs text-slate-500">
                        কার্যকর তারিখ: {salaryAssignment.effectiveFrom}
                        {salaryAssignment.paymentMethod
                          ? ` | মাধ্যম: ${salaryAssignment.paymentMethod}`
                          : ''}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                      সক্রিয়
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-200">
                    <div>
                      <span className="text-slate-400 block">মূল বেতন</span>
                      <span className="font-mono font-bold text-slate-800">
                        ৳ {(salaryAssignment.baseSalaryMinorUnits / 100).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">ভাতা ও সুবিধাদি</span>
                      <span className="font-mono font-bold text-emerald-700">
                        + ৳{' '}
                        {(sumComponents(salaryAssignment.allowances) / 100).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">কর্তন</span>
                      <span className="font-mono font-bold text-rose-700">
                        - ৳{' '}
                        {(sumComponents(salaryAssignment.deductions) / 100).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="border-l border-slate-200 pl-3">
                      <span className="text-slate-500 font-semibold block">আনুমানিক নীট বেতন</span>
                      <span className="font-mono font-bold text-sm text-slate-950">
                        ৳{' '}
                        {(
                          (salaryAssignment.baseSalaryMinorUnits +
                            sumComponents(salaryAssignment.allowances) -
                            sumComponents(salaryAssignment.deductions)) /
                          100
                        ).toLocaleString('bn-BD')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {payslips.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  {salaryAssignment
                    ? 'কোনো মাসিক পে-স্লিপ এখনো প্রকাশিত হয়নি।'
                    : 'কোনো পে-স্লিপ বা বেতন বিবরণী পাওয়া যায়নি।'}
                </div>
              ) : (
                <div className="space-y-4">
                  {payslips.map((pay) => (
                    <div
                      key={pay.id}
                      className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-bold text-base text-slate-900">
                            {pay.month} {pay.year}
                          </h4>
                          <p className="text-xs text-slate-500">সময়কাল: {pay.disbursedAt}</p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          {pay.status === 'PAID' || pay.status === 'DISBURSED'
                            ? '✓ পরিশোধিত'
                            : pay.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-200">
                        <div>
                          <span className="text-slate-400 block">মূল বেতন</span>
                          <span className="font-mono font-bold text-slate-800">
                            ৳ {(pay.basicSalaryMinorUnits / 100).toLocaleString('bn-BD')}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">ভাতা ও সুবিধাদি</span>
                          <span className="font-mono font-bold text-emerald-700">
                            + ৳ {(pay.allowancesMinorUnits / 100).toLocaleString('bn-BD')}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">কর্তন (PF/লোন)</span>
                          <span className="font-mono font-bold text-rose-700">
                            - ৳ {(pay.deductionsMinorUnits / 100).toLocaleString('bn-BD')}
                          </span>
                        </div>
                        <div className="border-l border-slate-200 pl-3">
                          <span className="text-slate-500 font-semibold block">নীট প্রদেয় বেতন</span>
                          <span className="font-mono font-bold text-sm text-slate-950">
                            ৳ {(pay.netSalaryMinorUnits / 100).toLocaleString('bn-BD')}
                          </span>
                        </div>
                      </div>

                      {pay.canDownloadPdf && (
                        <div className="flex justify-end pt-2">
                          <a
                            href={`/api/v1/payroll/payslips/${encodeURIComponent(pay.id)}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-none-none text-xs font-semibold hover:bg-slate-50 shadow-2xs"
                          >
                            ডাউনলোড পে-স্লিপ (Logged) 📥
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Own Performance Reviews */}
          {activeTab === 'reviews' && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    আমার পারফরম্যান্স রিভিউ ও মূল্যায়ন
                  </h3>
                  <p className="text-xs text-slate-500">
                    কঠোর গোপনীয়তা: সহকর্মীদের মূল্যায়ন দেখা সম্পূর্ণভাবে ব্লক করা।
                  </p>
                </div>
              </div>

              {reviews.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  কোনো পারফরম্যান্স মূল্যায়ন পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev) => {
                    const selfScoreValue =
                      rev.selfReview && typeof rev.selfReview.score === 'number'
                        ? `${rev.selfReview.score}%`
                        : '—';
                    return (
                      <div
                        key={rev.id}
                        className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-bold text-slate-900 text-base">{rev.cycleTitle}</h4>
                            <p className="text-xs text-slate-500">
                              তারিখ: {rev.createdAt.slice(0, 10)}
                              {rev.reviewerName ? ` | মূল্যায়নকারী: ${rev.reviewerName}` : ''}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                            {rev.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-center">
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-xs text-slate-500 block">আমার স্ব-মূল্যায়ন</span>
                            <span className="text-xl font-bold font-mono text-blue-600">
                              {selfScoreValue}
                            </span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-xs text-slate-500 block">অনুমোদিত চূড়ান্ত স্কোর</span>
                            <span className="text-xl font-bold font-mono text-emerald-600">
                              {rev.overallScore !== null && rev.overallScore !== undefined
                                ? `${rev.overallScore}%`
                                : rev.overallRating || '—'}
                            </span>
                          </div>
                        </div>

                        {rev.recommendations && (
                          <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs text-slate-700">
                            <p className="font-semibold text-slate-900 mb-1">
                              মূল্যায়নকারীর পর্যবেক্ষণ ও মন্তব্য:
                            </p>
                            <p className="leading-relaxed">{rev.recommendations}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Own Documents */}
          {activeTab === 'documents' && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">আমার চাকরির নথি ও সার্টিফিকেট</h3>
                  <p className="text-xs text-slate-500">
                    এনক্রিপ্টেড নথিপত্র শর্ট-লাইভড সাইনড লিংকের মাধ্যমে নিরাপদে দেখুন
                  </p>
                </div>
              </div>

              {docError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {docError}
                </div>
              )}

              {documents.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  কোনো সার্ভিস ডকুমেন্ট পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex justify-between items-center"
                    >
                      <div>
                        <h4 className="font-semibold text-sm text-slate-900">{doc.title}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          আপলোড তারিখ: {doc.createdAt.slice(0, 10)} | ফাইল: {doc.fileName}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={openingDocId === doc.id}
                        onClick={() => void handleOpenDocument(doc.id)}
                        className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 shadow-2xs disabled:opacity-50"
                      >
                        {openingDocId === doc.id ? 'লিংক তৈরি হচ্ছে...' : 'ডকুমেন্ট দেখুন ↗'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
