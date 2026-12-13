'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckCircleIcon, LockIcon, PinIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import { BranchFormModal, type BranchFormPayload } from './_components/BranchFormModal';
import { BranchesConsolidatedTab } from './_components/BranchesConsolidatedTab';
import { BranchesHistoryTab } from './_components/BranchesHistoryTab';
import { BranchesListTab } from './_components/BranchesListTab';
import {
  BranchesTransferWizardTab,
  type TransferSubmitPayload,
} from './_components/BranchesTransferWizardTab';
import {
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  extractErrorMessage,
  normalizeArray,
  type BranchItem,
  type BranchesTab,
  type ConsolidatedMetrics,
  type TransferRecord,
} from './_components/types';

const REQUIRED_ANY_PERMISSIONS = [
  'branch.view',
  'branch.manage',
  'branch.switch',
  'org.dashboard.read',
];

export default function BranchesPage() {
  const { user, hasAnyPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const canAccess = hasAnyPermission(REQUIRED_ANY_PERMISSIONS);

  const [activeTab, setActiveTab] = useState<BranchesTab>('list');
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Branch list state
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(canAccess);
  const [branchError, setBranchError] = useState<string | null>(null);

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [savingBranch, setSavingBranch] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Consolidated dashboard state
  const [consolidatedData, setConsolidatedData] = useState<ConsolidatedMetrics | null>(null);
  const [loadingConsolidated, setLoadingConsolidated] = useState(false);
  const [consolidatedError, setConsolidatedError] = useState<string | null>(null);

  // Transfer wizard state
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Transfer history state
  const [historyList, setHistoryList] = useState<TransferRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchBranches = useCallback(async () => {
    if (!canAccess) {
      setLoadingBranches(false);
      return;
    }
    try {
      setLoadingBranches(true);
      setBranchError(null);
      const data = await apiClient.get<unknown>('/api/v1/branches');
      setBranches(normalizeArray<BranchItem>(data));
    } catch (err: unknown) {
      setBranchError(
        extractErrorMessage(err, bi('Failed to load branch list.', 'শাখা তালিকা লোড করা যায়নি।')),
      );
    } finally {
      setLoadingBranches(false);
    }
  }, [bi, canAccess]);

  const loadConsolidated = useCallback(async () => {
    if (!canAccess) return;
    try {
      setLoadingConsolidated(true);
      setConsolidatedError(null);
      const data = await apiClient.get<ConsolidatedMetrics>(
        '/api/v1/branches/dashboard/consolidated',
      );
      setConsolidatedData(data);
    } catch (err: unknown) {
      setConsolidatedError(
        extractErrorMessage(
          err,
          bi(
            'Failed to load consolidated dashboard metrics. You may not have sufficient permissions.',
            'সমন্বিত ড্যাশবোর্ড মেট্রিক্স লোড করা যায়নি। আপনার পর্যাপ্ত অনুমতি নাও থাকতে পারে।',
          ),
        ),
      );
    } finally {
      setLoadingConsolidated(false);
    }
  }, [bi, canAccess]);

  const loadHistory = useCallback(async () => {
    if (!canAccess) return;
    try {
      setLoadingHistory(true);
      const data = await apiClient.get<unknown>('/api/v1/branches/transfers');
      setHistoryList(normalizeArray<TransferRecord>(data));
    } catch {
      // Preserve current session history if permissions restrict transfer ledger read
    } finally {
      setLoadingHistory(false);
    }
  }, [canAccess]);

  useEffect(() => {
    void fetchBranches();
  }, [fetchBranches]);

  useEffect(() => {
    if (activeTab === 'consolidated') {
      void loadConsolidated();
    } else if (activeTab === 'history') {
      void loadHistory();
    }
  }, [activeTab, loadConsolidated, loadHistory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setFeedback(null);
    clearApiCache('/api/v1/branches');
    try {
      await fetchBranches();
      if (activeTab === 'consolidated') await loadConsolidated();
      if (activeTab === 'history') await loadHistory();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveBranch = async (payload: BranchFormPayload) => {
    setSavingBranch(true);
    setFormError(null);
    setFeedback(null);
    try {
      const body = {
        nameBn: payload.nameBn,
        nameEn: payload.nameEn,
        code: payload.code,
        address: { city: payload.city },
        status: payload.status,
      };
      if (editingBranch) {
        await apiClient.put(`/api/v1/branches/${encodeURIComponent(editingBranch.id)}`, body);
        setFeedback(
          bi('Campus branch updated successfully.', 'ক্যাম্পাস শাখা সফলভাবে হালনাগাদ হয়েছে।'),
        );
      } else {
        await apiClient.post('/api/v1/branches', body);
        setFeedback(
          bi('New campus branch created successfully.', 'নতুন ক্যাম্পাস শাখা সফলভাবে যুক্ত হয়েছে।'),
        );
      }
      setIsModalOpen(false);
      setEditingBranch(null);
      clearApiCache('/api/v1/branches');
      await fetchBranches();
    } catch (err: unknown) {
      setFormError(
        extractErrorMessage(
          err,
          bi(
            'Failed to save branch. Please verify the details.',
            'শাখা সংরক্ষণ ব্যর্থ হয়েছে। তথ্য যাচাই করুন।',
          ),
        ),
      );
    } finally {
      setSavingBranch(false);
    }
  };

  const handleArchiveBranch = async (branchId: string) => {
    setBranchError(null);
    setFeedback(null);
    try {
      await apiClient.delete(`/api/v1/branches/${encodeURIComponent(branchId)}`);
      setFeedback(bi('Campus branch archived successfully.', 'ক্যাম্পাস শাখা সফলভাবে আর্কাইভ হয়েছে।'));
      clearApiCache('/api/v1/branches');
      await fetchBranches();
    } catch (err: unknown) {
      setBranchError(
        extractErrorMessage(err, bi('Could not archive campus branch.', 'শাখা আর্কাইভ করা যায়নি।')),
      );
    }
  };

  const handleTransferSubmit = async (payload: TransferSubmitPayload) => {
    setTransferring(true);
    setTransferError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<{
        message: string;
        transferId: string;
        duesCarriedOverMinor?: number;
      }>('/api/v1/branches/transfers', {
        studentId: payload.studentId.trim(),
        fromBranchId: payload.fromBranchId,
        toBranchId: payload.toBranchId,
        reason: payload.reason.trim(),
        carryOverDues: payload.carryOverDues,
      });

      setTransferSuccess(true);
      const fromB = branches.find((b) => b.id === payload.fromBranchId);
      const toB = branches.find((b) => b.id === payload.toBranchId);
      setHistoryList((prev) => [
        {
          id: res.transferId || `tx-${Date.now()}`,
          studentId: payload.studentId,
          fromBranchId: payload.fromBranchId,
          toBranchId: payload.toBranchId,
          fromBranchName: fromB
            ? `${locale === 'bn' ? fromB.nameBn : fromB.nameEn || fromB.nameBn} (${fromB.code})`
            : bi('Previous Branch', 'পূর্ববর্তী শাখা'),
          toBranchName: toB
            ? `${locale === 'bn' ? toB.nameBn : toB.nameEn || toB.nameBn} (${toB.code})`
            : bi('New Branch', 'নতুন শাখা'),
          duesCarriedOverMinor: res.duesCarriedOverMinor ?? 0,
          reason: payload.reason,
          transferredAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      clearApiCache('/api/v1/branches');
    } catch (err: unknown) {
      setTransferError(
        extractErrorMessage(
          err,
          bi('Could not complete the student transfer.', 'শিক্ষার্থী বদলি প্রক্রিয়া সম্পন্ন করা যায়নি।'),
        ),
      );
    } finally {
      setTransferring(false);
    }
  };

  return (
    <Can
      anyPermissions={REQUIRED_ANY_PERMISSIONS}
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-8 text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi(
              'Access Denied — Multi-Campus & Branches',
              'প্রবেশাধিকার নেই — ক্যাম্পাস ও শাখা ব্যবস্থাপনা',
            )}
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have campus visibility or branch management permissions to open this section.',
              'এই শাখা ব্যবস্থাপনা কনসোল ব্যবহারের জন্য আপনার পর্যাপ্ত অনুমতি নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6 max-w-7xl mx-auto" data-testid="branches-management-page">
        {/* Page Title & Scope Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <PinIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <span>
                  {bi('Multi-Campus & Branch Management', 'মাল্টি-ক্যাম্পাস ও শাখা ব্যবস্থাপনা')}
                </span>
                {user?.isOrgWide ? (
                  <span className="inline-flex items-center gap-1 text-[11px] bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 font-semibold px-2 py-0.5">
                    <ShieldCheckIcon className="w-3 h-3" />
                    {bi('Org-Wide Scope', 'সংগঠন-ব্যাপী পরিধি (Org-Wide)')}
                  </span>
                ) : (
                  <span className="text-[11px] bg-slate-100 text-slate-700 border border-slate-200 font-semibold px-2 py-0.5">
                    {bi('Branch-Scoped', 'ক্যাম্পাস-নির্দিষ্ট স্কোপ (Branch-Scoped)')}
                  </span>
                )}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Central control for all campuses, consolidated analytics, and cross-branch student transfers.',
                  'প্রতিষ্ঠানের সকল ক্যাম্পাস, সমন্বিত পরিসংখ্যান এবং আন্তঃশাখা শিক্ষার্থী বদলি নিয়ন্ত্রণ কেন্দ্র।',
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || loadingBranches}
              className={OUTLINE_BTN_CLASS}
            >
              {refreshing ? bi('Refreshing...', 'রিফ্রেশ হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>

            <Can permission="branch.manage">
              <button
                type="button"
                data-testid="open-create-branch-modal-btn"
                onClick={() => {
                  setEditingBranch(null);
                  setFormError(null);
                  setIsModalOpen(true);
                }}
                className={PRIMARY_BTN_CLASS}
              >
                {bi('+ Add Campus / Branch', '+ নতুন ক্যাম্পাস / শাখা যুক্ত করুন')}
              </button>
            </Can>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 gap-1 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            data-testid="tab-branch-list"
            onClick={() => setActiveTab('list')}
            className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap rounded-none ${
              activeTab === 'list'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {bi(
              `Campus List (${formatDigits(branches.length, locale)})`,
              `ক্যাম্পাস তালিকা (${formatDigits(branches.length, locale)})`,
            )}
          </button>

          <Can permission="org.dashboard.read">
            <button
              type="button"
              data-testid="tab-consolidated-dashboard"
              onClick={() => setActiveTab('consolidated')}
              className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap rounded-none ${
                activeTab === 'consolidated'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {bi('Owner Consolidated Dashboard & Comparison', 'মালিকের সমন্বিত ড্যাশবোর্ড ও তুলনা')}
            </button>
          </Can>

          <Can permission="branch.manage">
            <button
              type="button"
              data-testid="tab-transfer-wizard"
              onClick={() => setActiveTab('transfer')}
              className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap rounded-none ${
                activeTab === 'transfer'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {bi('Cross-Branch Transfer Wizard', 'আন্তঃশাখা বদলি উইজার্ড')}
            </button>
          </Can>

          <Can permission="branch.manage">
            <button
              type="button"
              data-testid="tab-transfer-history"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap rounded-none ${
                activeTab === 'history'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {bi('Transfer History', 'বদলি ইতিহাস')}
            </button>
          </Can>
        </div>

        {feedback ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {activeTab === 'list' ? (
          <BranchesListTab
            locale={locale}
            bi={bi}
            loading={loadingBranches}
            error={branchError}
            branches={branches}
            onEditBranch={(b) => {
              setEditingBranch(b);
              setFormError(null);
              setIsModalOpen(true);
            }}
            onArchiveBranch={handleArchiveBranch}
          />
        ) : null}

        {activeTab === 'consolidated' ? (
          <BranchesConsolidatedTab
            locale={locale}
            bi={bi}
            loading={loadingConsolidated}
            error={consolidatedError}
            data={consolidatedData}
          />
        ) : null}

        {activeTab === 'transfer' ? (
          <BranchesTransferWizardTab
            locale={locale}
            bi={bi}
            branches={branches}
            transferring={transferring}
            transferError={transferError}
            transferSuccess={transferSuccess}
            onSubmitTransfer={handleTransferSubmit}
            onResetSuccess={() => setTransferSuccess(false)}
          />
        ) : null}

        {activeTab === 'history' ? (
          <BranchesHistoryTab
            locale={locale}
            bi={bi}
            loading={loadingHistory}
            historyList={historyList}
          />
        ) : null}

        <BranchFormModal
          isOpen={isModalOpen}
          editingBranch={editingBranch}
          saving={savingBranch}
          error={formError}
          bi={bi}
          onClose={() => {
            setIsModalOpen(false);
            setEditingBranch(null);
          }}
          onSubmit={handleSaveBranch}
        />
      </div>
    </Can>
  );
}
