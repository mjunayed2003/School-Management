'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { ApiClientError, apiClient, clearApiCache } from '@/lib/api-client';
import type { PlatformSmsTopupsInitialData } from './server-data';

export type SmsTopupPaymentMethod = 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';
export type SmsTopupRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface PlatformSmsTopupRequestRow {
  id: string;
  tenantId: string;
  requestedBy: string;
  amountPoisha: number;
  paymentMethod: SmsTopupPaymentMethod;
  transactionId: string;
  senderNumber: string | null;
  senderNumberMasked: string | null;
  hasPaymentProof?: boolean;
  proofMimeType?: string | null;
  proofSizeBytes?: number | null;
  note: string | null;
  status: SmsTopupRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
  tenant: {
    id: string;
    name: string;
    nameBn: string | null;
    subdomain: string;
  };
}

export interface SmsTopupSummary {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingAmountPoisha: number;
}

interface ListResponse {
  items: PlatformSmsTopupRequestRow[];
  summary: SmsTopupSummary;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ApproveResponse {
  request: PlatformSmsTopupRequestRow;
  wallet: {
    walletId: string;
    tenantId: string;
    balancePoisha: number;
  };
}

interface ProofUrlResponse {
  url: string;
  expiresInSeconds: number;
  mimeType: string;
  sizeBytes: number | null;
  provider: 'r2' | 'local';
}

const API_BASE = '/api/v1/platform/sms-topup-requests';

const METHOD_BADGE: Record<SmsTopupPaymentMethod, { label: string; className: string }> = {
  BKASH: { label: 'bKash', className: 'bg-pink-50 text-pink-700 border-pink-200' },
  NAGAD: { label: 'Nagad', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  ROCKET: { label: 'Rocket', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  BANK: { label: 'Bank', className: 'bg-blue-50 text-blue-700 border-blue-200' },
};

function formatBDT(poisha: number): string {
  return `৳ ${(poisha / 100).toLocaleString('bn-BD', { minimumFractionDigits: 2 })}`;
}

function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function PlatformSmsTopupsClient({
  initialData,
}: {
  initialData?: PlatformSmsTopupsInitialData | undefined;
}) {
  const [items, setItems] = useState<PlatformSmsTopupRequestRow[]>(() => initialData?.items ?? []);
  const [summary, setSummary] = useState<SmsTopupSummary>(
    () =>
      initialData?.summary ?? {
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        pendingAmountPoisha: 0,
      },
  );
  const [page, setPage] = useState(initialData?.page ?? 1);
  const [totalPages, setTotalPages] = useState(initialData?.totalPages ?? 1);
  const [totalCount, setTotalCount] = useState(initialData?.totalCount ?? 0);

  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>(
    'PENDING',
  );
  const [methodFilter, setMethodFilter] = useState<'ALL' | SmsTopupPaymentMethod>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const [isLoading, setIsLoading] = useState(!initialData?.hydratedFromServer);
  const skipInitialFetchRef = useRef(Boolean(initialData?.hydratedFromServer));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Approve modal state
  const [approveTarget, setApproveTarget] = useState<PlatformSmsTopupRequestRow | null>(null);
  const [approveNote, setApproveNote] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [approveProofUrl, setApproveProofUrl] = useState<string | null>(null);
  const [approveProofLoading, setApproveProofLoading] = useState(false);

  // Standalone Proof viewer modal state
  const [proofModalRow, setProofModalRow] = useState<PlatformSmsTopupRequestRow | null>(null);
  const [proofModalUrl, setProofModalUrl] = useState<string | null>(null);
  const [proofModalLoading, setProofModalLoading] = useState(false);
  const [proofModalError, setProofModalError] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<PlatformSmsTopupRequestRow | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectFormError, setRejectFormError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (methodFilter !== 'ALL') params.set('paymentMethod', methodFilter);
      if (activeSearch) params.set('search', activeSearch);

      const res = await apiClient.get<ListResponse>(`${API_BASE}?${params.toString()}`, {
        skipAuthRefresh: true,
      });
      setItems(res.items ?? []);
      setSummary(
        res.summary ?? {
          pendingCount: 0,
          approvedCount: 0,
          rejectedCount: 0,
          pendingAmountPoisha: 0,
        },
      );
      setTotalPages(res.pagination?.totalPages ?? 1);
      setTotalCount(res.pagination?.total ?? 0);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'SMS টপ-আপ অনুরোধের তালিকা লোড করা যায়নি।'));
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, methodFilter, activeSearch]);

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    void loadRequests();
  }, [loadRequests]);

  const refreshFresh = async () => {
    clearApiCache(API_BASE);
    await loadRequests();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
  };

  const openApproveModal = (row: PlatformSmsTopupRequestRow) => {
    setApproveTarget(row);
    setApproveNote('');
    setApproveProofUrl(null);
    setErrorMsg(null);
    if (row.hasPaymentProof) {
      setApproveProofLoading(true);
      void apiClient
        .get<ProofUrlResponse>(`${API_BASE}/${row.id}/proof`, { skipAuthRefresh: true })
        .then((res) => setApproveProofUrl(res.url))
        .catch(() => setApproveProofUrl(null))
        .finally(() => setApproveProofLoading(false));
    } else {
      setApproveProofLoading(false);
    }
  };

  const openProofModal = async (row: PlatformSmsTopupRequestRow) => {
    setProofModalRow(row);
    setProofModalUrl(null);
    setProofModalError(null);
    setProofModalLoading(true);
    try {
      const res = await apiClient.get<ProofUrlResponse>(`${API_BASE}/${row.id}/proof`, {
        skipAuthRefresh: true,
      });
      setProofModalUrl(res.url);
    } catch (err) {
      setProofModalError(extractApiError(err, 'পেমেন্ট স্ক্রিনশট লোড করা যায়নি।'));
    } finally {
      setProofModalLoading(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    setIsApproving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.post<ApproveResponse>(
        `${API_BASE}/${approveTarget.id}/approve`,
        approveNote.trim() ? { reviewNote: approveNote.trim() } : {},
        { skipAuthRefresh: true },
      );
      const schoolName = approveTarget.tenant.nameBn || approveTarget.tenant.name;
      setApproveTarget(null);
      setApproveNote('');
      setSuccessMsg(
        `${schoolName}-এর ${formatBDT(approveTarget.amountPoisha)} (TrxID: ${approveTarget.transactionId}) অনুমোদিত হয়েছে। নতুন ওয়ালেট ব্যালেন্স: ${formatBDT(res.wallet.balancePoisha)}`,
      );
      window.dispatchEvent(new Event('platform:counts-changed'));
      await refreshFresh();
    } catch (err) {
      setErrorMsg(extractApiError(err, 'অনুমোদন প্রক্রিয়া ব্যর্থ হয়েছে।'));
    } finally {
      setIsApproving(false);
    }
  };

  const openRejectModal = (row: PlatformSmsTopupRequestRow) => {
    setRejectTarget(row);
    setRejectNote('');
    setRejectFormError(null);
    setErrorMsg(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    if (rejectNote.trim().length < 3) {
      setRejectFormError('প্রত্যাখ্যানের কারণ কমপক্ষে ৩ অক্ষরের হতে হবে।');
      return;
    }
    setIsRejecting(true);
    setRejectFormError(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.post(
        `${API_BASE}/${rejectTarget.id}/reject`,
        { reviewNote: rejectNote.trim() },
        { skipAuthRefresh: true },
      );
      const schoolName = rejectTarget.tenant.nameBn || rejectTarget.tenant.name;
      setRejectTarget(null);
      setRejectNote('');
      setSuccessMsg(
        `${schoolName}-এর TrxID ${rejectTarget.transactionId} অনুরোধ প্রত্যাখ্যান করা হয়েছে। ওয়ালেট ব্যালেন্স অপরিবর্তিত রয়েছে।`,
      );
      window.dispatchEvent(new Event('platform:counts-changed'));
      await refreshFresh();
    } catch (err) {
      setRejectFormError(extractApiError(err, 'প্রত্যাখ্যান প্রক্রিয়া ব্যর্থ হয়েছে।'));
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            SMS ওয়ালেট টপ-আপ অনুমোদন (Manual SMS Top-up)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            প্রতিষ্ঠানের পাঠানো bKash, Nagad, Rocket ও ব্যাংক ট্রানজেকশন যাচাই করে অনুমোদন দিন — অনুমোদনের
            সাথে সাথে ওয়ালেটে ব্যালেন্স যুক্ত হবে।
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void refreshFresh()}
          disabled={isLoading}
          className="rounded-xl text-xs font-bold"
        >
          {isLoading ? 'লোড হচ্ছে...' : 'রিফ্রেশ করুন'}
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-amber-200/80 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
            অপেক্ষমাণ অনুরোধ (Pending)
          </p>
          <p
            className="text-2xl font-black text-slate-900 mt-1 font-mono"
            data-testid="platform-sms-pending-count"
          >
            {summary.pendingCount.toLocaleString('bn-BD')}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-blue-200/80 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            অপেক্ষমাণ মোট টাকা
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
            {formatBDT(summary.pendingAmountPoisha)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-200/80 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            অনুমোদিত (Approved)
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
            {summary.approvedCount.toLocaleString('bn-BD')}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-rose-200/80 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
            প্রত্যাখ্যাত (Rejected)
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
            {summary.rejectedCount.toLocaleString('bn-BD')}
          </p>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg ? (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 hover:text-rose-800 font-bold"
          >
            ✕
          </button>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between"
        >
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-600 hover:text-emerald-900 font-bold"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab === 'PENDING'
                ? `অপেক্ষমাণ (${summary.pendingCount})`
                : tab === 'APPROVED'
                  ? 'অনুমোদিত'
                  : tab === 'REJECTED'
                    ? 'প্রত্যাখ্যাত'
                    : 'সকল অনুরোধ'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="পেমেন্ট মাধ্যম ফিল্টার"
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value as 'ALL' | SmsTopupPaymentMethod);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
          >
            <option value="ALL">সব মাধ্যম</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="ROCKET">Rocket</option>
            <option value="BANK">Bank</option>
          </select>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="TrxID বা প্রতিষ্ঠানের নাম খুঁজুন..."
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs w-56 focus:outline-none focus:border-blue-500"
            />
            <Button type="submit" size="sm" className="rounded-xl text-xs">
              খুঁজুন
            </Button>
          </form>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">লোড হচ্ছে...</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              এই ফিল্টারে কোনো SMS টপ-আপ অনুরোধ পাওয়া যায়নি।
            </div>
          ) : (
            <table className="w-full text-xs text-left" data-testid="platform-sms-topups-table">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">প্রতিষ্ঠান</th>
                  <th className="py-3 px-4 font-bold">মাধ্যম</th>
                  <th className="py-3 px-4 font-bold">TrxID</th>
                  <th className="py-3 px-4 font-bold">প্রেরকের নম্বর</th>
                  <th className="py-3 px-4 font-bold">পরিমাণ</th>
                  <th className="py-3 px-4 font-bold">স্ক্রিনশট</th>
                  <th className="py-3 px-4 font-bold">সময়</th>
                  <th className="py-3 px-4 font-bold">অবস্থা</th>
                  <th className="py-3 px-4 font-bold text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => {
                  const methodInfo = METHOD_BADGE[row.paymentMethod];
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">
                          {row.tenant.nameBn || row.tenant.name}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {row.tenant.subdomain}
                        </p>
                        {row.note ? (
                          <p className="text-[10px] text-slate-500 mt-0.5 italic">
                            নোট: {row.note}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${methodInfo.className}`}
                        >
                          {methodInfo.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {row.transactionId}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {row.senderNumber || row.senderNumberMasked || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-extrabold text-slate-900 whitespace-nowrap">
                        {formatBDT(row.amountPoisha)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.hasPaymentProof ? (
                          <button
                            type="button"
                            onClick={() => void openProofModal(row)}
                            data-testid={`view-proof-${row.id}`}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors"
                          >
                            স্ক্রিনশট দেখুন
                          </button>
                        ) : (
                          <span className="text-slate-400">নেই</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(row.createdAt).toLocaleString('bn-BD', {
                          timeZone: 'Asia/Dhaka',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                            row.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : row.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {row.status === 'APPROVED'
                            ? 'অনুমোদিত'
                            : row.status === 'REJECTED'
                              ? 'প্রত্যাখ্যাত'
                              : 'অপেক্ষমাণ'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {row.status === 'PENDING' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openApproveModal(row)}
                              data-testid={`approve-topup-${row.id}`}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                            >
                              অনুমোদন (Approve)
                            </button>
                            <button
                              type="button"
                              onClick={() => openRejectModal(row)}
                              data-testid={`reject-topup-${row.id}`}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors"
                            >
                              প্রত্যাখ্যান
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {row.reviewNote || '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            মোট {totalCount.toLocaleString('bn-BD')}টি অনুরোধ (পৃষ্ঠা {page} / {totalPages})
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              পূর্ববর্তী
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => p + 1)}
            >
              পরবর্তী
            </Button>
          </div>
        </div>
      </div>

      {/* Approve Confirmation Modal */}
      <Modal
        isOpen={Boolean(approveTarget)}
        onClose={() => !isApproving && setApproveTarget(null)}
        title="SMS টপ-আপ অনুমোদন নিশ্চিত করুন"
        description="টাকা রিসিভ হয়েছে কি না যাচাই করার পর অনুমোদন দিন। অনুমোদনের সাথে সাথে প্রতিষ্ঠানের ওয়ালেটে ব্যালেন্স যুক্ত হয়ে যাবে।"
      >
        {approveTarget ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">প্রতিষ্ঠান:</span>
                <span className="font-bold text-slate-900">
                  {approveTarget.tenant.nameBn || approveTarget.tenant.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">মাধ্যম:</span>
                <span className="font-bold text-slate-900">{approveTarget.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">TrxID:</span>
                <span className="font-mono font-bold text-slate-900">
                  {approveTarget.transactionId}
                </span>
              </div>
              {approveTarget.senderNumber ? (
                <div className="flex justify-between">
                  <span className="text-slate-600">প্রেরকের নম্বর:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {approveTarget.senderNumber}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between pt-2 border-t border-emerald-200">
                <span className="font-bold text-emerald-900">ওয়ালেটে যুক্ত হবে:</span>
                <span className="font-mono text-base font-black text-emerald-700">
                  {formatBDT(approveTarget.amountPoisha)}
                </span>
              </div>
            </div>

            {approveTarget.hasPaymentProof ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700">পেমেন্ট স্ক্রিনশট:</p>
                {approveProofLoading ? (
                  <p className="text-[11px] text-slate-500 py-4 text-center bg-slate-50 rounded-xl border border-slate-200">
                    স্ক্রিনশট লোড হচ্ছে...
                  </p>
                ) : approveProofUrl ? (
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <img
                      src={approveProofUrl}
                      alt="Payment screenshot"
                      data-testid="approve-modal-proof-img"
                      className="max-h-56 w-auto mx-auto object-contain rounded-lg"
                    />
                    <div className="text-right">
                      <a
                        href={approveProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-blue-600 hover:underline"
                      >
                        বড় করে দেখুন ↗
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-rose-600">স্ক্রিনশট লোড করা যায়নি।</p>
                )}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="approveReviewNote"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                অ্যাডমিন নোট (ঐচ্ছিক)
              </label>
              <input
                id="approveReviewNote"
                type="text"
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="যেমন: bKash স্টেটমেন্টে টাকা পাওয়া গেছে"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isApproving}
                onClick={() => setApproveTarget(null)}
              >
                বাতিল
              </Button>
              <Button
                type="button"
                disabled={isApproving}
                onClick={() => void handleConfirmApprove()}
                data-testid="confirm-approve-topup-btn"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isApproving ? 'প্রক্রিয়াধীন...' : 'নিশ্চিত ও ব্যালেন্স যুক্ত করুন'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => !isRejecting && setRejectTarget(null)}
        title="SMS টপ-আপ অনুরোধ প্রত্যাখ্যান করুন"
        description="প্রত্যাখ্যান করলে প্রতিষ্ঠানের ওয়ালেটে কোনো ব্যালেন্স যুক্ত হবে না।"
      >
        {rejectTarget ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">
                {rejectTarget.tenant.nameBn || rejectTarget.tenant.name} —{' '}
                {formatBDT(rejectTarget.amountPoisha)}
              </p>
              <p className="font-mono text-slate-600">
                {rejectTarget.paymentMethod} | TrxID: {rejectTarget.transactionId}
              </p>
            </div>

            <div>
              <label
                htmlFor="rejectReviewNote"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                প্রত্যাখ্যানের কারণ (আবশ্যিক) *
              </label>
              <textarea
                id="rejectReviewNote"
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="যেমন: প্রদত্ত TrxID পাওয়া যায়নি অথবা টাকার পরিমাণ মিলছে না।"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-rose-500"
              />
              {rejectFormError ? (
                <p className="text-[11px] text-rose-600 font-semibold mt-1">{rejectFormError}</p>
              ) : null}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isRejecting}
                onClick={() => setRejectTarget(null)}
              >
                বাতিল
              </Button>
              <Button
                type="button"
                disabled={isRejecting}
                onClick={() => void handleConfirmReject()}
                data-testid="confirm-reject-topup-btn"
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {isRejecting ? 'প্রক্রিয়াধীন...' : 'প্রত্যাখ্যান করুন'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Standalone Proof Screenshot Viewer Modal */}
      <Modal
        isOpen={Boolean(proofModalRow)}
        onClose={() => {
          setProofModalRow(null);
          setProofModalUrl(null);
          setProofModalError(null);
        }}
        title={
          proofModalRow
            ? `পেমেন্ট স্ক্রিনশট — ${proofModalRow.tenant.nameBn || proofModalRow.tenant.name}`
            : 'পেমেন্ট স্ক্রিনশট'
        }
        {...(proofModalRow
          ? {
              description: `${proofModalRow.paymentMethod} | TrxID: ${proofModalRow.transactionId} | ${formatBDT(proofModalRow.amountPoisha)}`,
            }
          : {})}
        size="lg"
      >
        <div className="space-y-3">
          {proofModalLoading ? (
            <p className="py-10 text-center text-xs text-slate-500">স্ক্রিনশট লোড হচ্ছে...</p>
          ) : proofModalError ? (
            <p className="py-6 text-center text-xs text-rose-600 font-semibold">
              {proofModalError}
            </p>
          ) : proofModalUrl ? (
            <div className="space-y-2">
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex justify-center">
                <img
                  src={proofModalUrl}
                  alt="Payment screenshot"
                  data-testid="platform-proof-modal-img"
                  className="max-h-[65vh] w-auto object-contain rounded-lg"
                />
              </div>
              <div className="flex justify-end">
                <a
                  href={proofModalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  নতুন ট্যাবে সম্পূর্ণ স্ক্রিনশট দেখুন ↗
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
