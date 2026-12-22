'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError, apiClient } from '@/lib/api-client';
import { PlanChangeModal } from './plan-change-modal';
import { PlanRequestsSection } from './plan-requests-section';
import { SubscriptionsMetrics } from './subscriptions-metrics';
import { SubscriptionsTable } from './subscriptions-table';
import {
  buildDataSignature,
  mapRawSubscriptionsToRows,
  type LivePlanRequest,
  type PlatformSubscriptionsInitialData,
  type RawTenantSubscription,
  type SubscriptionRow,
} from './types';

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  return fallback;
}

export function PlatformSubscriptionsClient({
  initialData,
}: {
  initialData?: PlatformSubscriptionsInitialData | undefined;
}) {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>(
    () => initialData?.subscriptions ?? [],
  );
  const [planRequests, setPlanRequests] = useState<LivePlanRequest[]>(
    () => initialData?.planRequests ?? [],
  );

  const subscriptionsSigRef = useRef<string>(initialData?.subscriptionsSignature ?? '[]');
  const planRequestsSigRef = useRef<string>(initialData?.planRequestsSignature ?? '[]');

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedSub, setSelectedSub] = useState<SubscriptionRow | null>(null);
  const [isScheduleChangeOpen, setIsScheduleChangeOpen] = useState(false);
  const [isSubmittingPlanChange, setIsSubmittingPlanChange] = useState(false);
  const [targetPlan, setTargetPlan] = useState('PREMIUM');
  const [changeType, setChangeType] = useState<'UPGRADE' | 'DOWNGRADE'>('UPGRADE');

  const [isRefreshingRequests, setIsRefreshingRequests] = useState(false);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
  }, []);

  const fetchLivePlanRequests = useCallback(async (bypassCache = false) => {
    setIsRefreshingRequests(true);
    try {
      const res = await apiClient.get<LivePlanRequest[]>('/api/v1/platform/plan-requests', {
        bypassCache,
        skipAuthRefresh: true,
      });
      if (Array.isArray(res)) {
        const nextSig = buildDataSignature(res);
        // Only update state when data actually changed
        if (nextSig !== planRequestsSigRef.current) {
          planRequestsSigRef.current = nextSig;
          setPlanRequests(res);
        }
      }
    } catch {
      // Keep cached data on transient failure
    } finally {
      setIsRefreshingRequests(false);
    }
  }, []);

  const fetchLiveSubscriptions = useCallback(async (bypassCache = false) => {
    try {
      const res = await apiClient.get<RawTenantSubscription[]>(
        '/api/v1/platform/subscriptions/tenants',
        {
          bypassCache,
          skipAuthRefresh: true,
        },
      );
      if (Array.isArray(res)) {
        const mapped = mapRawSubscriptionsToRows(res);
        const nextSig = buildDataSignature(mapped);
        // Only update state when data actually changed
        if (nextSig !== subscriptionsSigRef.current) {
          subscriptionsSigRef.current = nextSig;
          setSubscriptions(mapped);
        }
      }
    } catch {
      // Keep cached data on transient failure
    }
  }, []);

  // Skip initial network calls completely when SSR already hydrated the page
  useEffect(() => {
    if (initialData?.hydratedFromServer) {
      return;
    }
    void fetchLivePlanRequests(false);
    void fetchLiveSubscriptions(false);
  }, [fetchLivePlanRequests, fetchLiveSubscriptions, initialData?.hydratedFromServer]);

  const handleApprovePlanRequest = useCallback(
    async (reqId: string) => {
      setProcessingRequestId(reqId);
      try {
        await apiClient.post(`/api/v1/platform/plan-requests/${reqId}/approve`, {
          reviewNote: 'অনুমোদিত (Approved by Super Admin)',
        });
        showNotice(
          'success',
          'প্ল্যান ও কারিকুলাম আপগ্রেড অনুরোধ সফলভাবে অনুমোদিত হয়েছে। প্রতিষ্ঠানে অ্যাক্সেস চালু হয়েছে।',
        );
        await Promise.all([fetchLivePlanRequests(true), fetchLiveSubscriptions(true)]);
      } catch (err) {
        showNotice('error', extractErrorMessage(err, 'অনুরোধ অনুমোদন করতে সমস্যা হয়েছে।'));
      } finally {
        setProcessingRequestId(null);
      }
    },
    [fetchLivePlanRequests, fetchLiveSubscriptions, showNotice],
  );

  const handleRejectPlanRequest = useCallback(
    async (reqId: string, reviewNote: string) => {
      setProcessingRequestId(reqId);
      try {
        await apiClient.post(`/api/v1/platform/plan-requests/${reqId}/reject`, {
          reviewNote: reviewNote || 'প্রত্যাখ্যাত (Rejected by Super Admin)',
        });
        showNotice('success', 'অনুরোধ বাতিল করা হয়েছে।');
        await fetchLivePlanRequests(true);
      } catch (err) {
        showNotice('error', extractErrorMessage(err, 'অনুরোধ বাতিল করতে সমস্যা হয়েছে।'));
      } finally {
        setProcessingRequestId(null);
      }
    },
    [fetchLivePlanRequests, showNotice],
  );

  const filteredSubscriptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      const matchesStatus = statusFilter === 'ALL' || sub.status === statusFilter;
      const matchesSearch =
        query === '' ||
        sub.tenantName.toLowerCase().includes(query) ||
        sub.subdomain.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [subscriptions, statusFilter, search]);

  const handleOpenPlanChange = useCallback((sub: SubscriptionRow) => {
    setSelectedSub(sub);
    setTargetPlan('PREMIUM');
    setChangeType('UPGRADE');
    setIsScheduleChangeOpen(true);
  }, []);

  const handleConfirmPlanChange = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedSub) return;

      setIsSubmittingPlanChange(true);
      try {
        await apiClient.patch(`/api/v1/platform/tenants/${selectedSub.tenantId}/plan-and-type`, {
          plan: targetPlan,
          institutionType: selectedSub.institutionType || 'SCHOOL',
        });

        setSubscriptions((prev) => {
          const next = prev.map((s) => {
            if (s.id !== selectedSub.id) return s;
            return {
              ...s,
              scheduledChange: {
                targetPlan,
                effectiveDate:
                  changeType === 'UPGRADE' ? 'তাৎক্ষণিকভাবে (Immediate)' : s.renewalDate,
                type: changeType,
              },
            };
          });
          subscriptionsSigRef.current = buildDataSignature(next);
          return next;
        });

        setIsScheduleChangeOpen(false);
        showNotice(
          'success',
          `${selectedSub.tenantName} এর জন্য ${targetPlan} প্ল্যান ${changeType === 'UPGRADE' ? 'আপগ্রেড' : 'ডাউনগ্রেড'} সফলভাবে নির্ধারিত হয়েছে।`,
        );
      } catch (err) {
        showNotice('error', extractErrorMessage(err, 'প্ল্যান পরিবর্তন সংরক্ষণ করা যায়নি।'));
      } finally {
        setIsSubmittingPlanChange(false);
      }
    },
    [changeType, selectedSub, showNotice, targetPlan],
  );

  return (
    <div className="space-y-6">
      {/* Inline Notification Banner */}
      {notification && (
        <div
          role="status"
          className={`p-4 rounded-2xl border text-xs font-semibold shadow-sm flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="ml-4 text-slate-500 hover:text-slate-800"
            aria-label="নোটিফিকেশন বন্ধ করুন"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Card */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/70 text-blue-700 text-[11px] font-bold tracking-wide mb-2">
            <span>💳</span>
            <span>SAAS SUBSCRIPTIONS &amp; MRR</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            গ্রাহক সাবস্ক্রিপশন তালিকা
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            সকল প্রতিষ্ঠানের প্ল্যান ভার্সনিং, স্বয়ংক্রিয় ডানিং ও রিনিউয়াল ট্র্যাকার
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>MRR &amp; Proration Synced</span>
          </span>
        </div>
      </div>

      {/* Metrics Row */}
      <SubscriptionsMetrics subscriptions={subscriptions} />

      {/* Live Plan Upgrade Requests */}
      <PlanRequestsSection
        requests={planRequests}
        isRefreshing={isRefreshingRequests}
        processingRequestId={processingRequestId}
        onRefresh={() => {
          void fetchLivePlanRequests(true);
        }}
        onApprove={(id) => {
          void handleApprovePlanRequest(id);
        }}
        onReject={(id, note) => {
          void handleRejectPlanRequest(id, note);
        }}
      />

      {/* Search, Filters & Subscriptions Table */}
      <SubscriptionsTable
        subscriptions={filteredSubscriptions}
        totalCount={subscriptions.length}
        search={search}
        statusFilter={statusFilter}
        onSearchChange={setSearch}
        onStatusFilterChange={setStatusFilter}
        onOpenPlanChange={handleOpenPlanChange}
      />

      {/* Modal: Schedule Upgrade / Downgrade */}
      {selectedSub && (
        <PlanChangeModal
          subscription={selectedSub}
          isOpen={isScheduleChangeOpen}
          isSubmitting={isSubmittingPlanChange}
          targetPlan={targetPlan}
          changeType={changeType}
          onTargetPlanChange={setTargetPlan}
          onChangeTypeChange={setChangeType}
          onClose={() => setIsScheduleChangeOpen(false)}
          onSubmit={handleConfirmPlanChange}
        />
      )}
    </div>
  );
}
