'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { toBengaliDigits } from '@/lib/i18n/formatters';

interface BranchItem {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  address?: Record<string, unknown> | null;
  status: 'ACTIVE' | 'INACTIVE';
  isDefault: boolean;
  headUserId?: string | null;
  createdAt?: string;
}

interface ConsolidatedMetrics {
  calculatedAt: string;
  totalBranches: number;
  totalStudents: number;
  totalSections: number;
  totalTeachers: number;
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  branchBreakdown: Array<{
    branchId: string;
    code: string;
    nameBn: string;
    nameEn: string;
    isDefault: boolean;
    studentCount: number;
    sectionCount: number;
    teacherCount: number;
    invoicedMinor: number;
    collectedMinor: number;
  }>;
}

interface TransferRecord {
  id: string;
  studentId: string;
  fromBranchId: string;
  toBranchId: string;
  fromBranchName?: string;
  toBranchName?: string;
  reason: string;
  carriedOverDuesMinorUnits?: number;
  transferredAt: string;
  transferredBy?: string;
}

export default function BranchesPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'list' | 'consolidated' | 'transfer' | 'history'>('list');

  // Branch list state
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [branchError, setBranchError] = useState<string | null>(null);

  // New branch modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBranch, setNewBranch] = useState({
    nameBn: '',
    nameEn: '',
    code: '',
    city: 'ঢাকা',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Consolidated dashboard state
  const [consolidatedData, setConsolidatedData] = useState<ConsolidatedMetrics | null>(null);
  const [loadingConsolidated, setLoadingConsolidated] = useState(false);
  const [consolidatedError, setConsolidatedError] = useState<string | null>(null);

  // Transfer Wizard state
  const [transferStep, setTransferStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [transferForm, setTransferForm] = useState({
    studentId: '',
    studentCode: '',
    fromBranchId: '',
    toBranchId: '',
    reason: '',
    carryOverDues: true,
  });
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Transfer History state
  const [historyList, setHistoryList] = useState<TransferRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Load branches
  const fetchBranches = async () => {
    try {
      setLoadingBranches(true);
      setBranchError(null);
      const data = await apiClient.get<BranchItem[]>('/api/v1/branches');
      setBranches(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setBranchError(
        err instanceof ApiClientError ? err.userMessage : 'শাখা তালিকা লোড করা যায়নি।',
      );
    } finally {
      setLoadingBranches(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  // Load consolidated metrics when tab opens
  useEffect(() => {
    if (activeTab === 'consolidated') {
      loadConsolidated();
    }
  }, [activeTab]);

  const loadConsolidated = async () => {
    try {
      setLoadingConsolidated(true);
      setConsolidatedError(null);
      const data = await apiClient.get<ConsolidatedMetrics>('/api/v1/branches/dashboard/consolidated');
      setConsolidatedData(data);
    } catch (err: unknown) {
      setConsolidatedError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'সমন্বিত ড্যাশবোর্ড মেট্রিক্স লোড করা যায়নি। আপনার পর্যাপ্ত অনুমতি নাও থাকতে পারে।',
      );
    } finally {
      setLoadingConsolidated(false);
    }
  };

  // Handle branch creation
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBranch(true);
    setCreateError(null);

    try {
      await apiClient.post('/api/v1/branches', {
        nameBn: newBranch.nameBn.trim(),
        nameEn: newBranch.nameEn.trim(),
        code: newBranch.code.trim().toUpperCase(),
        address: { city: newBranch.city },
        status: newBranch.status,
      });

      setIsModalOpen(false);
      setNewBranch({ nameBn: '', nameEn: '', code: '', city: 'ঢাকা', status: 'ACTIVE' });
      await fetchBranches();
    } catch (err: unknown) {
      setCreateError(
        err instanceof ApiClientError ? err.userMessage : 'শাখা তৈরি ব্যর্থ হয়েছে। তথ্য যাচাই করুন।',
      );
    } finally {
      setCreatingBranch(false);
    }
  };

  // Handle student transfer submit
  const handleTransferSubmit = async () => {
    setTransferring(true);
    setTransferError(null);

    try {
      const res = await apiClient.post<{ message: string; transferId: string }>(
        '/api/v1/branches/transfers',
        {
          studentId: transferForm.studentId.trim(),
          fromBranchId: transferForm.fromBranchId,
          toBranchId: transferForm.toBranchId,
          reason: transferForm.reason.trim(),
          carryOverDues: transferForm.carryOverDues,
        },
      );

      setTransferSuccess(true);
      // Prepend to transfer history
      const fromB = branches.find((b) => b.id === transferForm.fromBranchId);
      const toB = branches.find((b) => b.id === transferForm.toBranchId);
      setHistoryList((prev) => [
        {
          id: res.transferId || `tx-${Date.now()}`,
          studentId: transferForm.studentId,
          fromBranchId: transferForm.fromBranchId,
          toBranchId: transferForm.toBranchId,
          fromBranchName: fromB ? `${fromB.nameBn} (${fromB.code})` : 'পূর্ববর্তী শাখা',
          toBranchName: toB ? `${toB.nameBn} (${toB.code})` : 'নতুন শাখা',
          reason: transferForm.reason,
          transferredAt: new Date().toISOString(),
          transferredBy: user?.name || 'Authorized Staff',
        },
        ...prev,
      ]);
    } catch (err: unknown) {
      setTransferError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'শিক্ষার্থী বদলি প্রক্রিয়া সম্পন্ন করা যায়নি।',
      );
    } finally {
      setTransferring(false);
    }
  };

  const resetTransferWizard = () => {
    setTransferStep(1);
    setTransferForm({
      studentId: '',
      studentCode: '',
      fromBranchId: branches[0]?.id || '',
      toBranchId: branches[1]?.id || '',
      reason: '',
      carryOverDues: true,
    });
    setTransferSuccess(false);
    setTransferError(null);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto" data-testid="branches-management-page">
      {/* Page Title & Scope Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center space-x-2 rtl:space-x-reverse">
            <span>মাল্টি-ক্যাম্পাস ও শাখা ব্যবস্থাপনা</span>
            {user?.isOrgWide ? (
              <span className="text-xs bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                সংগঠন-ব্যাপী পরিধি (Org-Wide)
              </span>
            ) : (
              <span className="text-xs bg-slate-100 text-slate-800 font-semibold px-2 py-0.5 rounded-full">
                ক্যাম্পাস-নির্দিষ্ট স্কোপ (Branch-Scoped)
              </span>
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            প্রতিষ্ঠানের সকল ক্যাম্পাস, সমন্বিত পরিসংখ্যান এবং আন্তঃশাখা শিক্ষার্থী বদলি নিয়ন্ত্রণ কেন্দ্র।
          </p>
        </div>

        <Can permission="branch.manage">
          <button
            type="button"
            data-testid="open-create-branch-modal-btn"
            onClick={() => {
              setCreateError(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-brand-primary/90 transition shadow-xs"
          >
            + নতুন ক্যাম্পাস / শাখা যুক্ত করুন
          </button>
        </Can>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-4 rtl:space-x-reverse text-sm font-medium overflow-x-auto">
        <button
          type="button"
          data-testid="tab-branch-list"
          onClick={() => setActiveTab('list')}
          className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
            activeTab === 'list'
              ? 'border-brand-primary text-brand-primary font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          ক্যাম্পাস তালিকা ({toBengaliDigits(branches.length)})
        </button>

        <Can permission="org.dashboard.read">
          <button
            type="button"
            data-testid="tab-consolidated-dashboard"
            onClick={() => setActiveTab('consolidated')}
            className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'consolidated'
                ? 'border-brand-primary text-brand-primary font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            মালিকের সমন্বিত ড্যাশবোর্ড ও তুলনা
          </button>
        </Can>

        <Can permission="branch.manage">
          <button
            type="button"
            data-testid="tab-transfer-wizard"
            onClick={() => setActiveTab('transfer')}
            className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'transfer'
                ? 'border-brand-primary text-brand-primary font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            আন্তঃশাখা বদলি উইজার্ড
          </button>
        </Can>

        <Can permission="branch.manage">
          <button
            type="button"
            data-testid="tab-transfer-history"
            onClick={() => setActiveTab('history')}
            className={`pb-3 px-1 border-b-2 transition whitespace-nowrap ${
              activeTab === 'history'
                ? 'border-brand-primary text-brand-primary font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            বদলি ইতিহাস
          </button>
        </Can>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: BRANCH LIST */}
      {/* ========================================================================= */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {branchError && (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {branchError}
            </div>
          )}

          {loadingBranches ? (
            <div className="p-8 text-center text-slate-400 text-sm">শাখা তালিকা লোড হচ্ছে...</div>
          ) : branches.length === 0 ? (
            <div className="p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-xl">
              কোনো শাখা পাওয়া যায়নি।
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm" data-testid="branches-table">
                <thead className="bg-slate-50 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-3 px-4">ক্যাম্পাস / শাখা</th>
                    <th className="py-3 px-4">কোড</th>
                    <th className="py-3 px-4">ধরন / স্থিতি</th>
                    <th className="py-3 px-4">ঠিকানা</th>
                    <th className="py-3 px-4">স্ট্যাটাস</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {branches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{b.nameBn}</div>
                        <div className="text-xs text-slate-400">{b.nameEn}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 font-bold">
                        {b.code}
                      </td>
                      <td className="py-3.5 px-4">
                        {b.isDefault ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                            ★ মূল ক্যাম্পাস (Default)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
                            শাখা ক্যাম্পাস
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        {typeof b.address === 'object' && b.address?.city
                          ? String(b.address.city)
                          : 'ঢাকা'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            b.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {b.status === 'ACTIVE' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: OWNER CONSOLIDATED DASHBOARD & COMPARISON CHARTS */}
      {/* ========================================================================= */}
      {activeTab === 'consolidated' && (
        <div className="space-y-6" data-testid="consolidated-dashboard-section">
          {consolidatedError && (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {consolidatedError}
            </div>
          )}

          {loadingConsolidated ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              সমন্বিত ড্যাশবোর্ড ও ব্রাঞ্চ তুলনামূলক মেট্রিক্স হিসাব করা হচ্ছে...
            </div>
          ) : !consolidatedData ? (
            <div className="p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-xl">
              তথ্য উপলব্ধ নয়।
            </div>
          ) : (
            <>
              {/* Summary KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    মোট ক্যাম্পাস
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-2">
                    {toBengaliDigits(consolidatedData.totalBranches)}
                  </div>
                  <div className="text-xs text-emerald-600 mt-1 font-medium">
                    সকল শাখায় ডেটা আইসোলেশন সক্রিয়
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    মোট শিক্ষার্থী
                  </div>
                  <div className="text-3xl font-extrabold text-indigo-600 mt-2">
                    {toBengaliDigits(consolidatedData.totalStudents)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    মোট সেকশন: {toBengaliDigits(consolidatedData.totalSections)}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    মোট শিক্ষক ও স্টাফ
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-2">
                    {toBengaliDigits(consolidatedData.totalTeachers)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">ক্যাম্পাস-ভিত্তিক নিয়োগপ্রাপ্ত</div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    মোট ফি আদায় (BDT)
                  </div>
                  <div className="text-3xl font-extrabold text-emerald-600 mt-2">
                    ৳{toBengaliDigits(Math.round(consolidatedData.totalCollectedMinor / 100))}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    মোট ইনভয়েস: ৳{toBengaliDigits(Math.round(consolidatedData.totalInvoicedMinor / 100))}
                  </div>
                </div>
              </div>

              {/* Branch Comparison Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 1. Student Count Comparison Chart */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="font-bold text-slate-900 text-base">ক্যাম্পাস-ভিত্তিক শিক্ষার্থী বন্টন</h2>
                    <span className="text-xs text-slate-400 font-mono">তুলনামূলক চার্ট</span>
                  </div>

                  <div className="space-y-3" role="region" aria-label="শিক্ষার্থী বন্টন চার্ট">
                    {consolidatedData.branchBreakdown.map((b) => {
                      const pct =
                        consolidatedData.totalStudents > 0
                          ? Math.round((b.studentCount / consolidatedData.totalStudents) * 100)
                          : 0;
                      return (
                        <div key={b.branchId} className="space-y-1">
                          <div className="flex justify-between text-xs font-medium text-slate-700">
                            <span className="truncate">
                              {b.nameBn} ({b.code})
                            </span>
                            <span className="font-mono">
                              {toBengaliDigits(b.studentCount)} জন ({toBengaliDigits(pct)}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
                            <div
                              className="bg-indigo-600 h-3.5 rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(5, pct)}%` }}
                              aria-valuenow={pct}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Fee Collection vs Dues Comparison Chart */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="font-bold text-slate-900 text-base">ক্যাম্পাস-ভিত্তিক ফি আদায় হার</h2>
                    <span className="text-xs text-slate-400 font-mono">আদায় শতকরা</span>
                  </div>

                  <div className="space-y-3" role="region" aria-label="ফি আদায় হার চার্ট">
                    {consolidatedData.branchBreakdown.map((b) => {
                      const rate =
                        b.invoicedMinor > 0
                          ? Math.min(100, Math.round((b.collectedMinor / b.invoicedMinor) * 100))
                          : 100;
                      return (
                        <div key={b.branchId} className="space-y-1">
                          <div className="flex justify-between text-xs font-medium text-slate-700">
                            <span className="truncate">
                              {b.nameBn} ({b.code})
                            </span>
                            <span className="font-mono text-emerald-700 font-bold">
                              আদায়: {toBengaliDigits(rate)}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
                            <div
                              className={`h-3.5 rounded-full transition-all duration-500 ${
                                rate >= 80 ? 'bg-emerald-500' : rate >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.max(5, rate)}%` }}
                              aria-valuenow={rate}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>আদায়: ৳{toBengaliDigits(Math.round(b.collectedMinor / 100))}</span>
                            <span>বকেয়া: ৳{toBengaliDigits(Math.max(0, Math.round((b.invoicedMinor - b.collectedMinor) / 100)))}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CROSS-BRANCH STUDENT TRANSFER WIZARD */}
      {/* ========================================================================= */}
      {activeTab === 'transfer' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs max-w-3xl mx-auto space-y-6" data-testid="transfer-wizard-container">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">আন্তঃশাখা শিক্ষার্থী বদলি উইজার্ড</h2>
            <p className="text-xs text-slate-500 mt-1">
              এক শাখা থেকে অন্য শাখায় শিক্ষার্থী স্থানান্তর করুন। সকল বদলি অডিট লগে স্থায়ীভাবে সংরক্ষিত হয়।
            </p>
          </div>

          {/* Stepper Progress */}
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-4">
            <span className={transferStep >= 1 ? 'text-brand-primary font-bold' : ''}>১. শিক্ষার্থী</span>
            <span>&gt;</span>
            <span className={transferStep >= 2 ? 'text-brand-primary font-bold' : ''}>২. ক্যাম্পাস নির্বাচন</span>
            <span>&gt;</span>
            <span className={transferStep >= 3 ? 'text-brand-primary font-bold' : ''}>৩. কারণ</span>
            <span>&gt;</span>
            <span className={transferStep >= 4 ? 'text-brand-primary font-bold' : ''}>৪. বকেয়া নীতি</span>
            <span>&gt;</span>
            <span className={transferStep === 5 ? 'text-brand-primary font-bold' : ''}>৫. নিশ্চিতকরণ</span>
          </div>

          {transferError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {transferError}
            </div>
          )}

          {transferSuccess ? (
            <div className="p-6 text-center space-y-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                ✓
              </div>
              <h3 className="text-base font-bold text-slate-900">শিক্ষার্থী বদলি সফলভাবে সম্পন্ন হয়েছে!</h3>
              <p className="text-xs text-slate-600">
                শিক্ষার্থীর শাখা পরিবর্তন করা হয়েছে এবং পূর্ববর্তী সেকশন অ্যাসাইনমেন্ট রিসেট করা হয়েছে।
              </p>
              <button
                type="button"
                onClick={resetTransferWizard}
                className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
              >
                আরেকটি বদলি করুন
              </button>
            </div>
          ) : (
            <div className="space-y-6 pt-2">
              {/* STEP 1: Student Code/ID */}
              {transferStep === 1 && (
                <div className="space-y-4">
                  <label htmlFor="transfer-student-id" className="block text-sm font-semibold text-slate-800">
                    শিক্ষার্থী আইডি বা কোড (Student ID / UUID)
                  </label>
                  <input
                    id="transfer-student-id"
                    type="text"
                    data-testid="transfer-student-id-input"
                    value={transferForm.studentId}
                    onChange={(e) => setTransferForm({ ...transferForm, studentId: e.target.value })}
                    placeholder="e.g. 11111111-1111-4111-a111-111111111101"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-1 focus:ring-brand-primary"
                  />
                  <p className="text-xs text-slate-400">
                    শিক্ষার্থীর অনন্য সিস্টেম আইডি বা কোড প্রদান করুন।
                  </p>
                  <div className="flex justify-end pt-4">
                    <button
                      type="button"
                      disabled={!transferForm.studentId.trim()}
                      onClick={() => setTransferStep(2)}
                      className="px-4 py-2 bg-brand-primary text-white text-sm font-semibold rounded-lg disabled:opacity-50"
                    >
                      পরবর্তী ধাপ &gt;
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Branches */}
              {transferStep === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="transfer-from-branch" className="block text-sm font-semibold text-slate-800 mb-1">
                        বর্তমান ক্যাম্পাস (From Branch)
                      </label>
                      <select
                        id="transfer-from-branch"
                        data-testid="transfer-from-branch-select"
                        value={transferForm.fromBranchId}
                        onChange={(e) => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      >
                        <option value="">ক্যাম্পাস নির্বাচন করুন</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.nameBn} ({b.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="transfer-to-branch" className="block text-sm font-semibold text-slate-800 mb-1">
                        গন্তব্য ক্যাম্পাস (To Branch)
                      </label>
                      <select
                        id="transfer-to-branch"
                        data-testid="transfer-to-branch-select"
                        value={transferForm.toBranchId}
                        onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      >
                        <option value="">ক্যাম্পাস নির্বাচন করুন</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.nameBn} ({b.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {transferForm.fromBranchId &&
                    transferForm.toBranchId &&
                    transferForm.fromBranchId === transferForm.toBranchId && (
                      <p className="text-xs text-rose-600 font-semibold">
                        বর্তমান শাখা ও গন্তব্য শাখা অভিন্ন হতে পারে না!
                      </p>
                    )}

                  <div className="flex justify-between pt-4">
                    <button
                      type="button"
                      onClick={() => setTransferStep(1)}
                      className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg"
                    >
                      &lt; পূর্ববর্তী
                    </button>
                    <button
                      type="button"
                      disabled={
                        !transferForm.fromBranchId ||
                        !transferForm.toBranchId ||
                        transferForm.fromBranchId === transferForm.toBranchId
                      }
                      onClick={() => setTransferStep(3)}
                      className="px-4 py-2 bg-brand-primary text-white text-sm font-semibold rounded-lg disabled:opacity-50"
                    >
                      পরবর্তী ধাপ &gt;
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Reason */}
              {transferStep === 3 && (
                <div className="space-y-4">
                  <label htmlFor="transfer-reason" className="block text-sm font-semibold text-slate-800">
                    বদলির কারণ (Transfer Reason)
                  </label>
                  <textarea
                    id="transfer-reason"
                    rows={3}
                    data-testid="transfer-reason-input"
                    value={transferForm.reason}
                    onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                    placeholder="বদলির সুনির্দিষ্ট কারণ লিখুন (যেমন: পারিবারিক বাসস্থান স্থানান্তর)..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-1 focus:ring-brand-primary"
                  />
                  <div className="flex justify-between pt-4">
                    <button
                      type="button"
                      onClick={() => setTransferStep(2)}
                      className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg"
                    >
                      &lt; পূর্ববর্তী
                    </button>
                    <button
                      type="button"
                      disabled={transferForm.reason.trim().length < 3}
                      onClick={() => setTransferStep(4)}
                      className="px-4 py-2 bg-brand-primary text-white text-sm font-semibold rounded-lg disabled:opacity-50"
                    >
                      পরবর্তী ধাপ &gt;
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: Carry Over Dues Toggle */}
              {transferStep === 4 && (
                <div className="space-y-4">
                  <div className="border border-slate-200 p-4 rounded-xl space-y-3 bg-slate-50">
                    <label className="flex items-start space-x-3 rtl:space-x-reverse cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="transfer-carry-dues-checkbox"
                        checked={transferForm.carryOverDues}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, carryOverDues: e.target.checked })
                        }
                        className="mt-1 w-4 h-4 text-brand-primary rounded border-slate-300"
                      />
                      <div>
                        <span className="text-sm font-bold text-slate-900 block">
                          বকেয়া ফি নতুন শাখায় স্থানান্তর করুন (Carry Over Dues)
                        </span>
                        <span className="text-xs text-slate-500 block mt-0.5">
                          সক্রিয় থাকলে শিক্ষার্থীর পূর্ববর্তী ক্যাম্পাসের সকল অপরিশোধিত ইনভয়েস ও বকেয়া ফি স্বয়ংক্রিয়ভাবে নতুন ক্যাম্পাসের সাথে যুক্ত থাকবে।
                        </span>
                      </div>
                    </label>
                  </div>

                  <div className="flex justify-between pt-4">
                    <button
                      type="button"
                      onClick={() => setTransferStep(3)}
                      className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg"
                    >
                      &lt; পূর্ববর্তী
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferStep(5)}
                      className="px-4 py-2 bg-brand-primary text-white text-sm font-semibold rounded-lg"
                    >
                      পরবর্তী ধাপ &gt;
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5: Review & Confirm */}
              {transferStep === 5 && (
                <div className="space-y-5">
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl text-xs space-y-1">
                    <div className="font-bold flex items-center space-x-1">
                      <span>⚠️ গুরুত্বপূর্ণ সতর্কতা:</span>
                    </div>
                    <div>
                      বদলির পর শিক্ষার্থীর পূর্ববর্তী শাখার সেকশন অ্যাসাইনমেন্ট স্বয়ংক্রিয়ভাবে মুছে যাবে। নতুন ক্যাম্পাসের অ্যাডমিনকে শিক্ষার্থীকে উপযুক্ত সেকশনে যুক্ত করতে হবে।
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">শিক্ষার্থী আইডি:</span>
                      <span className="font-mono font-semibold">{transferForm.studentId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">বর্তমান ক্যাম্পাস:</span>
                      <span className="font-semibold">
                        {branches.find((b) => b.id === transferForm.fromBranchId)?.nameBn || transferForm.fromBranchId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">গন্তব্য ক্যাম্পাস:</span>
                      <span className="font-semibold text-indigo-700">
                        {branches.find((b) => b.id === transferForm.toBranchId)?.nameBn || transferForm.toBranchId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">কারণ:</span>
                      <span className="font-semibold">{transferForm.reason}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">বকেয়া স্থানান্তর:</span>
                      <span className="font-semibold">
                        {transferForm.carryOverDues ? 'হ্যাঁ (বকেয়া বহন হবে)' : 'না'}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between pt-4">
                    <button
                      type="button"
                      disabled={transferring}
                      onClick={() => setTransferStep(4)}
                      className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg"
                    >
                      &lt; পূর্ববর্তী
                    </button>
                    <button
                      type="button"
                      data-testid="transfer-submit-btn"
                      disabled={transferring}
                      onClick={handleTransferSubmit}
                      className="px-5 py-2.5 bg-brand-primary text-white text-sm font-bold rounded-lg shadow-xs hover:bg-brand-primary/90 disabled:opacity-50 flex items-center space-x-2"
                    >
                      {transferring ? <span>বদলি প্রসেস হচ্ছে...</span> : <span>বদলি নিশ্চিত করুন</span>}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: TRANSFER HISTORY */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs" data-testid="transfer-history-section">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm">সাম্প্রতিক শিক্ষার্থী বদলির রেকর্ড</h2>
            <span className="text-xs text-slate-400">অডিট হিস্ট্রি</span>
          </div>

          {historyList.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              এই সেশনে এখনও কোনো বদলি সম্পন্ন হয়নি।
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">শিক্ষার্থী</th>
                  <th className="py-2.5 px-3">উৎপত্তি শাখা</th>
                  <th className="py-2.5 px-3">গন্তব্য শাখা</th>
                  <th className="py-2.5 px-3">কারণ</th>
                  <th className="py-2.5 px-3">তারিখ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyList.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-mono font-semibold">{rec.studentId}</td>
                    <td className="py-3 px-3 text-slate-700">{rec.fromBranchName || rec.fromBranchId}</td>
                    <td className="py-3 px-3 font-semibold text-indigo-700">
                      {rec.toBranchName || rec.toBranchId}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{rec.reason}</td>
                    <td className="py-3 px-3 text-slate-400">
                      {new Date(rec.transferredAt).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE BRANCH */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={() => setIsModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 z-10 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">নতুন ক্যাম্পাস / শাখা তৈরি</h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateBranch} className="space-y-4" data-testid="create-branch-form">
              <div>
                <label htmlFor="create-branch-name-bn" className="block text-xs font-semibold text-slate-700 mb-1">
                  শাখার নাম (বাংলা) *
                </label>
                <input
                  id="create-branch-name-bn"
                  type="text"
                  required
                  data-testid="branch-name-bn-input"
                  value={newBranch.nameBn}
                  onChange={(e) => setNewBranch({ ...newBranch, nameBn: e.target.value })}
                  placeholder="যেমন: মিরপুর ক্যাম্পাস"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label htmlFor="create-branch-name-en" className="block text-xs font-semibold text-slate-700 mb-1">
                  শাখার নাম (ইংরেজি) *
                </label>
                <input
                  id="create-branch-name-en"
                  type="text"
                  required
                  data-testid="branch-name-en-input"
                  value={newBranch.nameEn}
                  onChange={(e) => setNewBranch({ ...newBranch, nameEn: e.target.value })}
                  placeholder="e.g. Mirpur Campus"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label htmlFor="create-branch-code" className="block text-xs font-semibold text-slate-700 mb-1">
                  ক্যাম্পাস কোড (অনন্য কোড) *
                </label>
                <input
                  id="create-branch-code"
                  type="text"
                  required
                  data-testid="branch-code-input"
                  value={newBranch.code}
                  onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. MIRPUR"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase font-mono"
                />
              </div>

              <div>
                <label htmlFor="create-branch-city" className="block text-xs font-semibold text-slate-700 mb-1">
                  অবস্থান / জেলা
                </label>
                <input
                  id="create-branch-city"
                  type="text"
                  value={newBranch.city}
                  onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })}
                  placeholder="ঢাকা"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  data-testid="submit-branch-btn"
                  disabled={creatingBranch}
                  className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {creatingBranch ? 'সংরক্ষণ হচ্ছে...' : 'শাখা সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
