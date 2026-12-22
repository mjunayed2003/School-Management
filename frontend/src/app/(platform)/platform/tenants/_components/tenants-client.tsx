'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { apiClient } from '@/lib/api-client';
import { TenantsFilters } from './tenants-filters';
import { TenantsTable } from './tenants-table';
import { TenantProvisionModal } from './tenant-provision-modal';
import {
  ExportTenantModal,
  ImpersonateTenantModal,
  OffboardTenantModal,
  TenantStatusReasonModal,
} from './tenant-action-modals';
import {
  buildDataSignature,
  mapRawTenantsToRows,
  type PlatformTenantsInitialData,
  type PlatformTenantsListResponse,
  type TenantRow,
} from './types';

export function PlatformTenantsClient({
  initialData,
}: {
  initialData?: PlatformTenantsInitialData | undefined;
}) {
  const { startImpersonation } = usePlatformAuth();
  const [tenants, setTenants] = useState<TenantRow[]>(() => initialData?.tenants ?? []);
  const tenantsSigRef = useRef<string>(initialData?.tenantsSignature ?? '[]');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantRow | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isOffboardOpen, setIsOffboardOpen] = useState(false);
  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
  const [reasonAction, setReasonAction] = useState<'SUSPEND' | 'REACTIVATE' | null>(null);
  const [isImpersonateOpen, setIsImpersonateOpen] = useState(false);

  // Initialize search from URL query param without triggering any API request
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('search');
      if (q) setSearch(q);
    }
  }, []);

  const fetchLiveTenants = useCallback(async (bypassCache = false) => {
    setIsRefreshing(true);
    try {
      const res = await apiClient.get<PlatformTenantsListResponse>(
        '/api/v1/platform/tenants?limit=100',
        {
          bypassCache,
          skipAuthRefresh: true,
        },
      );
      if (res && Array.isArray(res.items)) {
        const mapped = mapRawTenantsToRows(res.items);
        const nextSig = buildDataSignature(mapped);
        // Only update state when data actually changed
        if (nextSig !== tenantsSigRef.current) {
          tenantsSigRef.current = nextSig;
          setTenants(mapped);
        }
      }
    } catch {
      // Keep cached data on transient failure
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Skip initial network call completely when SSR already hydrated the page
  useEffect(() => {
    if (initialData?.hydratedFromServer) {
      return;
    }
    void fetchLiveTenants(false);
  }, [fetchLiveTenants, initialData?.hydratedFromServer]);

  const filteredData = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tenants.filter((t) => {
      const matchesSearch =
        query === '' ||
        t.nameBn.toLowerCase().includes(query) ||
        t.nameEn.toLowerCase().includes(query) ||
        t.subdomain.toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesType = typeFilter === 'ALL' || t.institutionType === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [tenants, search, statusFilter, typeFilter]);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, page, pageSize]);

  const existingSubdomains = useMemo(() => tenants.map((t) => t.subdomain), [tenants]);

  const handleOpenActionModal = useCallback(
    (tenant: TenantRow, action: 'SUSPEND' | 'REACTIVATE') => {
      setSelectedTenant(tenant);
      setReasonAction(action);
      setIsReasonModalOpen(true);
    },
    [],
  );

  const handleOpenImpersonate = useCallback((tenant: TenantRow) => {
    setSelectedTenant(tenant);
    setIsImpersonateOpen(true);
  }, []);

  const handleOpenExport = useCallback((tenant: TenantRow) => {
    setSelectedTenant(tenant);
    setIsExportOpen(true);
  }, []);

  const handleOpenOffboard = useCallback((tenant: TenantRow) => {
    setSelectedTenant(tenant);
    setIsOffboardOpen(true);
  }, []);

  const handleTenantCreated = useCallback((newTenant: TenantRow) => {
    setTenants((prev) => {
      const next = [newTenant, ...prev];
      tenantsSigRef.current = buildDataSignature(next);
      return next;
    });
    setNotification({
      type: 'success',
      message: `${newTenant.nameBn} সফলভাবে তৈরি করা হয়েছে।`,
    });
  }, []);

  const handleStatusConfirmed = useCallback(
    (tenantId: string, newStatus: 'ACTIVE' | 'SUSPENDED', tenantName: string) => {
      setTenants((prev) => {
        const next = prev.map((t) => (t.id === tenantId ? { ...t, status: newStatus } : t));
        tenantsSigRef.current = buildDataSignature(next);
        return next;
      });
      setNotification({
        type: 'success',
        message:
          newStatus === 'SUSPENDED'
            ? `${tenantName} স্থগিত করা হয়েছে।`
            : `${tenantName} পুনরায় সক্রিয় করা হয়েছে।`,
      });
    },
    [],
  );

  const handleOffboarded = useCallback((tenantId: string, tenantName: string) => {
    setTenants((prev) => {
      const next = prev.filter((t) => t.id !== tenantId);
      tenantsSigRef.current = buildDataSignature(next);
      return next;
    });
    setNotification({
      type: 'success',
      message: `${tenantName} প্রতিষ্ঠানটির অফবোর্ডিং প্রক্রিয়া শুরু হয়েছে (৩০ দিনের কুলিং-অফ পিরিয়ড চালু)।`,
    });
  }, []);

  return (
    <div className="space-y-6">
      {notification && (
        <div
          role="status"
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
              : 'bg-rose-50 border-rose-200/80 text-rose-800'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-slate-800 ml-4"
            aria-label="নোটিফিকেশন বন্ধ করুন"
          >
            ✕
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            শিক্ষাপ্রতিষ্ঠান তালিকা (Tenants)
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            মাল্টি-টেন্যান্ট প্ল্যাটফর্মে নিবন্ধিত সকল প্রতিষ্ঠানের ব্যবস্থাপনা ও নিরাপত্তা নিরীক্ষা
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void fetchLiveTenants(true);
            }}
            disabled={isRefreshing}
            className="text-xs rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
          >
            {isRefreshing ? 'লোড হচ্ছে...' : '🔄 রিফ্রেশ'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
            data-testid="create-tenant-open-btn"
          >
            + নতুন প্রতিষ্ঠান যোগ করুন
          </Button>
        </div>
      </div>

      {/* Filters */}
      <TenantsFilters
        search={search}
        typeFilter={typeFilter}
        statusFilter={statusFilter}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onTypeFilterChange={(val) => {
          setTypeFilter(val);
          setPage(1);
        }}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
      />

      {/* Data Table */}
      <TenantsTable
        data={paginatedData}
        totalCount={filteredData.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onImpersonate={handleOpenImpersonate}
        onSuspendOrReactivate={handleOpenActionModal}
        onExport={handleOpenExport}
        onOffboard={handleOpenOffboard}
      />

      {/* Provisioning Wizard Modal */}
      <TenantProvisionModal
        isOpen={isCreateOpen}
        existingSubdomains={existingSubdomains}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleTenantCreated}
      />

      {/* Export Modal */}
      {selectedTenant && (
        <ExportTenantModal
          tenant={selectedTenant}
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          onError={(msg) => setNotification({ type: 'error', message: msg })}
        />
      )}

      {/* Offboarding Modal */}
      {selectedTenant && (
        <OffboardTenantModal
          tenant={selectedTenant}
          isOpen={isOffboardOpen}
          onClose={() => setIsOffboardOpen(false)}
          onOffboarded={handleOffboarded}
        />
      )}

      {/* Suspend / Reactivate Reason Modal */}
      <TenantStatusReasonModal
        tenant={selectedTenant}
        action={reasonAction}
        isOpen={isReasonModalOpen}
        onClose={() => setIsReasonModalOpen(false)}
        onConfirmed={handleStatusConfirmed}
      />

      {/* Impersonation Modal */}
      <ImpersonateTenantModal
        tenant={selectedTenant}
        isOpen={isImpersonateOpen}
        onClose={() => setIsImpersonateOpen(false)}
        onSubmitImpersonation={startImpersonation}
      />
    </div>
  );
}
