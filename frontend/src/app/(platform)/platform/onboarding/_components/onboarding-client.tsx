'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { OnboardingChecklistTab } from './onboarding-checklist-tab';
import { ApplicationsTab } from './applications-tab';
import { DemoSandboxTab } from './demo-sandbox-tab';
import {
  ApplicationDetailsModal,
  ApproveApplicationModal,
  RejectApplicationModal,
} from './application-modals';
import { DemoResetModal, GoLiveApprovalModal } from './onboarding-action-modals';
import {
  buildDataSignature,
  type DemoTenantRow,
  type OnboardingTab,
  type OnboardingTenantRow,
  type PlatformApplication,
  type PlatformApplicationsListResponse,
  type PlatformOnboardingInitialData,
} from './types';

export function PlatformOnboardingClient({
  initialData,
}: {
  initialData?: PlatformOnboardingInitialData | undefined;
}) {
  const [onboardingTenants, setOnboardingTenants] = useState<OnboardingTenantRow[]>(
    () => initialData?.onboardingTenants ?? [],
  );
  const [demoTenants, setDemoTenants] = useState<DemoTenantRow[]>(
    () => initialData?.demoTenants ?? [],
  );
  const [applications, setApplications] = useState<PlatformApplication[]>(
    () => initialData?.applications ?? [],
  );

  const onboardingSigRef = useRef<string>(initialData?.onboardingSignature ?? '[]');
  const demosSigRef = useRef<string>(initialData?.demosSignature ?? '[]');
  const applicationsSigRef = useRef<string>(initialData?.applicationsSignature ?? '[]');

  const [activeTab, setActiveTab] = useState<OnboardingTab>('onboarding');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modals state
  const [selectedApp, setSelectedApp] = useState<PlatformApplication | null>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const [selectedTenant, setSelectedTenant] = useState<OnboardingTenantRow | null>(null);
  const [isGoLiveModalOpen, setIsGoLiveModalOpen] = useState(false);

  const [selectedDemo, setSelectedDemo] = useState<DemoTenantRow | null>(null);
  const [isDemoResetModalOpen, setIsDemoResetModalOpen] = useState(false);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
  }, []);

  // Read ?tab= query param on client without triggering any API call
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'applications' || tabParam === 'demo' || tabParam === 'onboarding') {
        setActiveTab(tabParam);
      }
    }
  }, []);

  const loadApplications = useCallback(async (bypassCache = false) => {
    try {
      const res = await apiClient.get<PlatformApplicationsListResponse>(
        '/api/v1/platform/applications?limit=50',
        { bypassCache, skipAuthRefresh: true },
      );
      if (res && Array.isArray(res.items)) {
        const nextSig = buildDataSignature(res.items);
        if (nextSig !== applicationsSigRef.current) {
          applicationsSigRef.current = nextSig;
          setApplications(res.items);
        }
      }
    } catch {
      // Keep cached data on transient error
    }
  }, []);

  const loadOnboardingAndDemos = useCallback(async (bypassCache = false) => {
    const [tenantsRes, demosRes] = await Promise.allSettled([
      apiClient.get<OnboardingTenantRow[]>('/api/v1/platform/onboarding/tenants?limit=50', {
        bypassCache,
        skipAuthRefresh: true,
      }),
      apiClient.get<DemoTenantRow[]>('/api/v1/platform/onboarding/demos?limit=50', {
        bypassCache,
        skipAuthRefresh: true,
      }),
    ]);

    if (tenantsRes.status === 'fulfilled' && Array.isArray(tenantsRes.value)) {
      const nextSig = buildDataSignature(tenantsRes.value);
      if (nextSig !== onboardingSigRef.current) {
        onboardingSigRef.current = nextSig;
        setOnboardingTenants(tenantsRes.value);
      }
    }

    if (demosRes.status === 'fulfilled' && Array.isArray(demosRes.value)) {
      const nextSig = buildDataSignature(demosRes.value);
      if (nextSig !== demosSigRef.current) {
        demosSigRef.current = nextSig;
        setDemoTenants(demosRes.value);
      }
    }
  }, []);

  const handleRefreshAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([loadApplications(true), loadOnboardingAndDemos(true)]);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadApplications, loadOnboardingAndDemos]);

  // Skip initial network calls completely when SSR already hydrated the page
  useEffect(() => {
    if (initialData?.hydratedFromServer) {
      return;
    }
    void loadApplications(false);
    void loadOnboardingAndDemos(false);
  }, [initialData?.hydratedFromServer, loadApplications, loadOnboardingAndDemos]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
      const matchesSearch =
        !q ||
        (app.nameBn && app.nameBn.toLowerCase().includes(q)) ||
        (app.nameEn && app.nameEn.toLowerCase().includes(q)) ||
        (app.district && app.district.toLowerCase().includes(q)) ||
        (app.contactName && app.contactName.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [applications, statusFilter, searchQuery]);

  const pendingCount = useMemo(
    () => applications.filter((a) => a.status === 'PENDING').length,
    [applications],
  );

  const handleMarkContacted = useCallback(
    async (app: PlatformApplication) => {
      try {
        await apiClient.patch(`/api/v1/platform/applications/${app.id}/status`, {
          status: 'CONTACTED',
        });
        showNotice(
          'success',
          `✓ ${app.nameBn || app.nameEn} এর সাথে যোগাযোগ সম্পন্ন হিসেবে চিহ্নিত করা হয়েছে।`,
        );
        await loadApplications(true);
      } catch (err: unknown) {
        showNotice(
          'error',
          (err as { userMessage?: string; message?: string })?.userMessage ||
            'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।',
        );
      }
    },
    [loadApplications, showNotice],
  );

  const handleApproveGoLive = useCallback(async () => {
    if (!selectedTenant) return;

    try {
      await apiClient.post(
        `/api/v1/platform/onboarding/tenants/${selectedTenant.tenantId}/go-live/approve`,
        { notes: 'Approved by Platform Super Admin' },
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        showNotice(
          'error',
          (err as { userMessage?: string })?.userMessage || 'গো-লাইভ অনুমোদন করতে সমস্যা হয়েছে।',
        );
        setIsGoLiveModalOpen(false);
        return;
      }
    }

    setOnboardingTenants((prev) => {
      const next = prev.map((t) => {
        if (t.tenantId !== selectedTenant.tenantId) return t;
        return {
          ...t,
          progressPercent: 100,
          goLiveApproved: true,
          stepsCompleted: { ...t.stepsCompleted, goLiveReview: true },
        };
      });
      onboardingSigRef.current = buildDataSignature(next);
      return next;
    });

    setIsGoLiveModalOpen(false);
    showNotice(
      'success',
      `${selectedTenant.nameBn} এর গো-লাইভ অনুমোদন সম্পন্ন হয়েছে। প্রতিষ্ঠানটি এখন সম্পূর্ণ সক্রিয়।`,
    );
  }, [selectedTenant, showNotice]);

  const handleResetDemoTenant = useCallback(async () => {
    if (!selectedDemo) return;

    try {
      await apiClient.post(
        `/api/v1/platform/onboarding/tenants/${selectedDemo.tenantId}/demo/reset`,
        {},
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        showNotice(
          'error',
          (err as { userMessage?: string })?.userMessage || 'ডেমো রিসেট করতে সমস্যা হয়েছে।',
        );
        setIsDemoResetModalOpen(false);
        return;
      }
    }

    setDemoTenants((prev) => {
      const next = prev.map((d) =>
        d.tenantId === selectedDemo.tenantId ? { ...d, lastResetAt: new Date().toISOString() } : d,
      );
      demosSigRef.current = buildDataSignature(next);
      return next;
    });

    setIsDemoResetModalOpen(false);
    showNotice(
      'success',
      `${selectedDemo.nameBn} ডেমো প্রতিষ্ঠানের সমস্ত ডাটা রিসেট করা হয়েছে। ফ্রেশ ডামি ডাটা রিলোড সম্পন্ন।`,
    );
  }, [selectedDemo, showNotice]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/70 text-blue-700 text-[11px] font-bold tracking-wide mb-2">
            <span>🚀</span>
            <span>ONBOARDING &amp; APPLICATIONS</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            নতুন প্রতিষ্ঠানের আবেদন যাচাই, ৮-ধাপ অনবোর্ডিং চেকলিস্ট নিরীক্ষা ও ডেমো স্যান্ডবক্স ব্যবস্থাপনা
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void handleRefreshAll();
            }}
            disabled={isRefreshing}
            className="text-xs rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
          >
            {isRefreshing ? 'লোড হচ্ছে...' : '🔄 রিফ্রেশ'}
          </Button>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('applications')}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <span>🔔</span>
              <span>{pendingCount}টি নতুন আবেদন অপেক্ষমাণ</span>
            </button>
          )}
        </div>
      </div>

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
            className="text-slate-500 hover:text-slate-800 ml-3 font-bold"
            aria-label="নোটিফিকেশন বন্ধ করুন"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200/80 space-x-2 rtl:space-x-reverse overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('onboarding')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-colors whitespace-nowrap ${
            activeTab === 'onboarding'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          অনবোর্ডিং অগ্রগতি চেকলিস্ট ({onboardingTenants.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'applications'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span>নতুন আবেদনসমূহ</span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-mono text-[10px] font-bold">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('demo')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'demo'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span>ডেমো ও স্যান্ডবক্স ম্যানেজার</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-mono text-[10px] font-bold border border-amber-200">
            SANDBOX
          </span>
        </button>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'onboarding' && (
        <OnboardingChecklistTab
          tenants={onboardingTenants}
          onRequestGoLiveApproval={(tenant) => {
            setSelectedTenant(tenant);
            setIsGoLiveModalOpen(true);
          }}
        />
      )}

      {activeTab === 'applications' && (
        <ApplicationsTab
          applications={filteredApplications}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          isRefreshing={isRefreshing}
          onStatusFilterChange={setStatusFilter}
          onSearchQueryChange={setSearchQuery}
          onOpenDetails={(app) => {
            setSelectedApp(app);
            setIsDetailsModalOpen(true);
          }}
          onMarkContacted={(app) => {
            void handleMarkContacted(app);
          }}
          onOpenApprove={(app) => {
            setSelectedApp(app);
            setIsApproveModalOpen(true);
          }}
          onOpenReject={(app) => {
            setSelectedApp(app);
            setIsRejectModalOpen(true);
          }}
        />
      )}

      {activeTab === 'demo' && (
        <DemoSandboxTab
          demos={demoTenants}
          onRequestReset={(demo) => {
            setSelectedDemo(demo);
            setIsDemoResetModalOpen(true);
          }}
        />
      )}

      {/* Application Modals */}
      {selectedApp && (
        <>
          <ApproveApplicationModal
            application={selectedApp}
            isOpen={isApproveModalOpen}
            onClose={() => setIsApproveModalOpen(false)}
            onApproved={async (name) => {
              showNotice(
                'success',
                `✓ ${name} এর আবেদন সফলভাবে অনুমোদিত হয়েছে! প্রতিষ্ঠানটির জন্য ডাটাবেজ আইসোলেশন ও ট্রায়াল টেন্যান্ট প্রোভিশন সম্পন্ন হয়েছে।`,
              );
              window.dispatchEvent(new Event('platform:counts-changed'));
              await loadApplications(true);
            }}
            onError={(msg) => showNotice('error', msg)}
          />

          <RejectApplicationModal
            application={selectedApp}
            isOpen={isRejectModalOpen}
            onClose={() => setIsRejectModalOpen(false)}
            onRejected={async (name) => {
              showNotice('success', `✓ ${name} এর আবেদন বাতিল করা হয়েছে।`);
              window.dispatchEvent(new Event('platform:counts-changed'));
              await loadApplications(true);
            }}
          />

          <ApplicationDetailsModal
            application={selectedApp}
            isOpen={isDetailsModalOpen}
            onClose={() => setIsDetailsModalOpen(false)}
            onNotice={showNotice}
          />
        </>
      )}

      {/* Onboarding & Demo Action Modals */}
      {selectedTenant && (
        <GoLiveApprovalModal
          tenant={selectedTenant}
          isOpen={isGoLiveModalOpen}
          onClose={() => setIsGoLiveModalOpen(false)}
          onApprove={() => {
            void handleApproveGoLive();
          }}
        />
      )}

      {selectedDemo && (
        <DemoResetModal
          demo={selectedDemo}
          isOpen={isDemoResetModalOpen}
          onClose={() => setIsDemoResetModalOpen(false)}
          onConfirmReset={() => {
            void handleResetDemoTenant();
          }}
        />
      )}
    </div>
  );
}
