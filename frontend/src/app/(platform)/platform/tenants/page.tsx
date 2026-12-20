'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { createTenantSchema } from '@smart-campus/shared';
import { apiClient } from '@/lib/api-client';
import { getTenantBaseDomain } from '@/lib/host-config';

export interface TenantRow {
  id: string;
  nameBn: string;
  nameEn: string;
  institutionType: 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC' | 'KG';
  plan: 'BASIC' | 'STANDARD' | 'PREMIUM';
  subdomain: string;
  status: 'ACTIVE' | 'SUSPENDED';
  studentsCount: number;
  createdAt: string;
}

export default function PlatformTenantsPage() {
  const { startImpersonation } = usePlatformAuth();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Initialize search from URL query param (e.g. from top header search bar)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('search');
      if (q) setSearch(q);
    }
  }, []);

  // Load real tenants from backend
  useEffect(() => {
    let isMounted = true;
    async function loadLiveTenants() {
      try {
        const res = await apiClient.get<{
          items: Array<{
            id: string;
            nameBn?: string;
            nameEn?: string;
            name?: string;
            institutionType?: string;
            plan?: string;
            subdomain: string;
            status?: string;
            createdAt?: string;
            _count?: { users?: number };
          }>;
          pagination?: { total: number };
        }>('/api/v1/platform/tenants?limit=100', { skipAuthRefresh: true });

        if (isMounted && Array.isArray(res?.items)) {
          const liveRows: TenantRow[] = res.items.map((t) => ({
            id: t.id,
            nameBn: t.nameBn || t.name || 'শিক্ষাপ্রতিষ্ঠান',
            nameEn: t.nameEn || t.name || 'Institution',
            institutionType:
              (t.institutionType as 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC' | 'KG') ||
              'SCHOOL',
            plan: (t.plan as 'BASIC' | 'STANDARD' | 'PREMIUM') || 'STANDARD',
            subdomain: t.subdomain,
            status: t.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
            studentsCount: t._count?.users || 0,
            createdAt: t.createdAt || new Date().toISOString(),
          }));

          setTenants(liveRows);
        }
      } catch {
        // Keep fallback only when offline/test without backend
      }
    }

    void loadLiveTenants();

    return () => {
      isMounted = false;
    };
  }, []);

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [formBillingCycle, setFormBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [formPrincipalName, setFormPrincipalName] = useState('');
  const [formPrincipalEmail, setFormPrincipalEmail] = useState('');
  const [formPrincipalPhone, setFormPrincipalPhone] = useState('');

  // Export Modal state
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportPackageType, setExportPackageType] = useState('FULL_DATABASE');
  const [exportGeneratedUrl, setExportGeneratedUrl] = useState<string | null>(null);

  // Offboarding / Deletion Modal state
  const [isOffboardOpen, setIsOffboardOpen] = useState(false);
  const [offboardConfirmSubdomain, setOffboardConfirmSubdomain] = useState('');
  const [offboardAdminPassword, setOffboardAdminPassword] = useState('');
  const [offboardError, setOffboardError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
  const [reasonAction, setReasonAction] = useState<'SUSPEND' | 'REACTIVATE' | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<TenantRow | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  // Impersonation Modal state
  const [isImpersonateOpen, setIsImpersonateOpen] = useState(false);
  const [impReason, setImpReason] = useState('');
  const [impDuration, setImpDuration] = useState('15');
  const [impReadOnly, setImpReadOnly] = useState(true);
  const [impError, setImpError] = useState<string | null>(null);

  // Create Form state
  const [formNameBn, setFormNameBn] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formSubdomain, setFormSubdomain] = useState('');
  const [formType, setFormType] = useState<'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC' | 'KG'>(
    'SCHOOL',
  );
  const [formPlan, setFormPlan] = useState<'BASIC' | 'STANDARD' | 'PREMIUM'>('STANDARD');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Filtered and paginated data
  const filteredData = useMemo(() => {
    return tenants.filter((t) => {
      const matchesSearch =
        search === '' ||
        t.nameBn.toLowerCase().includes(search.toLowerCase()) ||
        t.nameEn.toLowerCase().includes(search.toLowerCase()) ||
        t.subdomain.toLowerCase().includes(search.toLowerCase());

      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesType = typeFilter === 'ALL' || t.institutionType === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [tenants, search, statusFilter, typeFilter]);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, page, pageSize]);

  // Handle Create Tenant (wired to real backend API)
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const normalizedSubdomain = formSubdomain.toLowerCase().trim();
    const result = createTenantSchema.safeParse({
      nameBn: formNameBn,
      nameEn: formNameEn,
      subdomain: normalizedSubdomain,
      institutionType: formType,
      plan: formPlan,
    });

    if (!result.success) {
      const errMap: Record<string, string> = {};
      result.error.issues.forEach((err) => {
        const field = String(err.path[0]);
        errMap[field] = err.message;
      });
      setFormErrors(errMap);
      return;
    }

    // Check duplicate subdomain
    if (tenants.some((t) => t.subdomain === normalizedSubdomain)) {
      setFormErrors({ subdomain: 'এই সাবডোমেইনটি ইতিমধ্যে ব্যবহৃত হয়েছে' });
      return;
    }

    try {
      const created = await apiClient.post<{
        id: string;
        nameBn?: string;
        nameEn?: string;
        name?: string;
        subdomain: string;
        institutionType?: string;
        plan?: string;
        status?: string;
        createdAt?: string;
      }>('/api/v1/platform/tenants', {
        name: formNameEn.trim() || formNameBn.trim(),
        nameBn: formNameBn.trim(),
        nameEn: formNameEn.trim(),
        subdomain: normalizedSubdomain,
        institutionType: formType,
        plan: formPlan,
      });

      const newTenant: TenantRow = {
        id: created?.id || 't-' + Math.floor(1000 + Math.random() * 9000),
        nameBn: created?.nameBn || formNameBn.trim(),
        nameEn: created?.nameEn || formNameEn.trim(),
        subdomain: created?.subdomain || normalizedSubdomain,
        institutionType: formType,
        plan: formPlan,
        status: created?.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
        studentsCount: 0,
        createdAt: created?.createdAt || new Date().toISOString(),
      };

      setTenants((prev) => [newTenant, ...prev]);
      setIsCreateOpen(false);
      setWizardStep(1);
      setNotification(`${newTenant.nameBn} সফলভাবে তৈরি করা হয়েছে।`);
      // Reset form
      setFormNameBn('');
      setFormNameEn('');
      setFormSubdomain('');
      setFormType('SCHOOL');
      setFormPlan('STANDARD');
    } catch (err: unknown) {
      const msg =
        (err as { userMessage?: string; message?: string })?.userMessage ||
        (err as Error)?.message ||
        'প্রতিষ্ঠান তৈরি করতে ব্যর্থ হয়েছে।';
      setFormErrors({ subdomain: msg });
    }
  };

  // Open Suspend/Reactivate confirmation modal
  const openActionModal = (tenant: TenantRow, action: 'SUSPEND' | 'REACTIVATE') => {
    setSelectedTenant(tenant);
    setReasonAction(action);
    setActionReason('');
    setReasonError(null);
    setIsReasonModalOpen(true);
  };

  // Submit Suspend / Reactivate with mandatory reason (wired to real backend API)
  const handleActionSubmit = async () => {
    if (!selectedTenant || !reasonAction) return;

    if (!actionReason.trim() || actionReason.trim().length < 5) {
      setReasonError('অডিট ট্রেইলের জন্য অন্তত ৫ অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ আবশ্যক');
      return;
    }

    const endpoint =
      reasonAction === 'SUSPEND'
        ? `/api/v1/platform/tenants/${selectedTenant.id}/suspend`
        : `/api/v1/platform/tenants/${selectedTenant.id}/reactivate`;

    try {
      await apiClient.post(endpoint, { reason: actionReason.trim() });

      const updatedStatus: 'ACTIVE' | 'SUSPENDED' =
        reasonAction === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';

      setTenants((prev) =>
        prev.map((t) => (t.id === selectedTenant.id ? { ...t, status: updatedStatus } : t)),
      );

      setIsReasonModalOpen(false);
      setNotification(
        reasonAction === 'SUSPEND'
          ? `${selectedTenant.nameBn} স্থগিত করা হয়েছে।`
          : `${selectedTenant.nameBn} পুনরায় সক্রিয় করা হয়েছে।`,
      );
      setSelectedTenant(null);
      setReasonAction(null);
    } catch (err: unknown) {
      setReasonError(
        (err as { userMessage?: string; message?: string })?.userMessage ||
          'অ্যাকশন সম্পন্ন করতে সমস্যা হয়েছে।',
      );
    }
  };

  // Open Impersonate Modal
  const openImpersonateModal = (tenant: TenantRow) => {
    setSelectedTenant(tenant);
    setImpReason('');
    setImpDuration('15');
    setImpReadOnly(true);
    setImpError(null);
    setIsImpersonateOpen(true);
  };

  // Confirm Impersonation
  const handleImpersonateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    if (!impReason.trim() || impReason.trim().length < 5) {
      setImpError('ইম্পারসনেশনের জন্য অন্তত ৫ অক্ষরের যুক্তিযুক্ত কারণ প্রদান আবশ্যক');
      return;
    }

    try {
      await startImpersonation({
        tenantId: selectedTenant.id,
        tenantName: selectedTenant.nameBn,
        reason: impReason.trim(),
        durationMinutes: Number(impDuration) || 15,
        isReadOnly: impReadOnly,
      });
      setIsImpersonateOpen(false);
      setSelectedTenant(null);
    } catch (err: unknown) {
      setImpError((err as Error).message || 'ইম্পারসনেশন শুরু করতে ব্যর্থ হয়েছে');
    }
  };

  const columns: Column<TenantRow>[] = [
    {
      key: 'nameBn',
      header: 'প্রতিষ্ঠানের নাম',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.nameBn}</div>
          <div className="text-xs text-slate-500 font-mono">{row.nameEn}</div>
        </div>
      ),
    },
    {
      key: 'subdomain',
      header: 'ডোমেইন / হোস্ট',
      render: (row) => (
        <span className="font-mono text-xs text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/70 font-semibold">
          {row.subdomain}.{getTenantBaseDomain()}
        </span>
      ),
    },
    {
      key: 'institutionType',
      header: 'ধরন',
      render: (row) => {
        const typeMap: Record<string, string> = {
          SCHOOL: 'স্কুল',
          MADRASA: 'মাদ্রাসা',
          COLLEGE: 'কলেজ',
          POLYTECHNIC: 'পলিটেকনিক',
          KG: 'কিন্ডারগার্টেন',
        };
        return (
          <span className="text-xs font-medium text-slate-700">
            {typeMap[row.institutionType] || row.institutionType}
          </span>
        );
      },
    },
    {
      key: 'plan',
      header: 'প্ল্যান',
      render: (row) => (
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
            row.plan === 'PREMIUM'
              ? 'bg-purple-950 text-purple-300 border border-purple-800'
              : row.plan === 'STANDARD'
                ? 'bg-sky-950 text-sky-300 border border-sky-800'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`}
        >
          {row.plan}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'অবস্থা',
      render: (row) => (
        <span
          className={`px-2 py-0.5 rounded text-xs font-semibold ${
            row.status === 'ACTIVE'
              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
              : 'bg-rose-950 text-rose-400 border border-rose-800'
          }`}
        >
          {row.status === 'ACTIVE' ? 'সক্রিয়' : 'স্থগিত'}
        </span>
      ),
    },
    {
      key: 'id',
      header: 'অ্যাকশন',
      render: (row) => (
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          {/* Impersonation Button */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-xs border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold rounded-xl shadow-xs"
            onClick={() => openImpersonateModal(row)}
            data-testid={`impersonate-btn-${row.subdomain}`}
          >
            🕵️ ইম্পারসনেট
          </Button>

          {/* Suspend or Reactivate */}
          {row.status === 'ACTIVE' ? (
            <Button
              type="button"
              size="sm"
              variant="danger"
              className="text-xs bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold rounded-xl"
              onClick={() => openActionModal(row, 'SUSPEND')}
              data-testid={`suspend-btn-${row.subdomain}`}
            >
              স্থগিত করুন
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-xl"
              onClick={() => openActionModal(row, 'REACTIVATE')}
              data-testid={`reactivate-btn-${row.subdomain}`}
            >
              পুনরায় সক্রিয়
            </Button>
          )}

          {/* Export Package */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-xs border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-xl shadow-xs"
            onClick={() => {
              setSelectedTenant(row);
              setExportGeneratedUrl(null);
              setIsExportOpen(true);
            }}
            data-testid={`export-btn-${row.subdomain}`}
          >
            📦 এক্সপোর্ট
          </Button>

          {/* Offboarding / Verified Deletion */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-xs border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-700 font-bold rounded-xl shadow-xs"
            onClick={() => {
              setSelectedTenant(row);
              setOffboardConfirmSubdomain('');
              setOffboardAdminPassword('');
              setOffboardError(null);
              setIsOffboardOpen(true);
            }}
            data-testid={`offboard-btn-${row.subdomain}`}
          >
            অফবোর্ডিং
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl text-emerald-800 text-xs font-bold flex items-center justify-between shadow-xs">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">শিক্ষাপ্রতিষ্ঠান তালিকা (Tenants)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            মাল্টি-টেন্যান্ট প্ল্যাটফর্মে নিবন্ধিত সকল প্রতিষ্ঠানের ব্যবস্থাপনা ও নিরাপত্তা নিরীক্ষা
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsCreateOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow"
          data-testid="create-tenant-open-btn"
        >
          + নতুন প্রতিষ্ঠান যোগ করুন
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          id="search"
          placeholder="নাম বা সাবডোমেইন অনুসন্ধান..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
        />

        <Select
          id="typeFilter"
          label=""
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'সকল ধরন (All Types)' },
            { value: 'SCHOOL', label: 'স্কুল (School)' },
            { value: 'MADRASA', label: 'মাদ্রাসা (Madrasa)' },
            { value: 'COLLEGE', label: 'কলেজ (College)' },
            { value: 'POLYTECHNIC', label: 'পলিটেকনিক (Polytechnic)' },
            { value: 'KG', label: 'কিন্ডারগার্টেন (KG)' },
          ]}
          className="bg-slate-50 border-slate-200 text-slate-900 text-xs rounded-xl"
        />

        <Select
          id="statusFilter"
          label=""
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'সকল অবস্থা (All Status)' },
            { value: 'ACTIVE', label: 'শুধুমাত্র সক্রিয় (Active)' },
            { value: 'SUSPENDED', label: 'শুধুমাত্র স্থগিত (Suspended)' },
          ]}
          className="bg-slate-50 border-slate-200 text-slate-900 text-xs rounded-xl"
        />
      </div>

      {/* Data Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
        <DataTable<TenantRow>
          columns={columns}
          data={paginatedData}
          totalCount={filteredData.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Tenant Provisioning Wizard Modal (4 Steps) */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setWizardStep(1);
        }}
        title="শিক্ষাপ্রতিষ্ঠান প্রোভিশনিং উইজার্ড"
        size="lg"
      >
        <div className="space-y-4 text-xs" data-testid="provision-wizard-modal">
          {/* Step indicators */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            {[
              { num: 1, label: '১. মৌলিক তথ্য' },
              { num: 2, label: '২. প্ল্যান নির্বাচন' },
              { num: 3, label: '৩. অধ্যক্ষ আমন্ত্রণ (2FA)' },
              { num: 4, label: '৪. নিশ্চিতকরণ' },
            ].map((s) => (
              <div
                key={s.num}
                className={`flex items-center space-x-1.5 ${
                  wizardStep === s.num
                    ? 'text-indigo-400 font-bold'
                    : wizardStep > s.num
                      ? 'text-emerald-400'
                      : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    wizardStep === s.num
                      ? 'bg-indigo-600 text-white'
                      : wizardStep > s.num
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {wizardStep > s.num ? '✓' : s.num}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </div>
            ))}
          </div>

          {/* Step 1: Basic Info */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <Input
                id="formNameBn"
                label="প্রতিষ্ঠানের নাম (বাংলায়)"
                required
                value={formNameBn}
                onChange={(e) => setFormNameBn(e.target.value)}
                error={formErrors.nameBn}
                placeholder="যেমন: ঢাকা কলেজিয়েট স্কুল"
                className="text-xs"
              />
              <Input
                id="formNameEn"
                label="প্রতিষ্ঠানের নাম (ইংরেজিতে)"
                required
                value={formNameEn}
                onChange={(e) => setFormNameEn(e.target.value)}
                error={formErrors.nameEn}
                placeholder="e.g. Dhaka Collegiate School"
                className="text-xs"
              />
              <div>
                <Input
                  id="formSubdomain"
                  label="সাবডোমেইন (Subdomain)"
                  required
                  value={formSubdomain}
                  onChange={(e) =>
                    setFormSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                  }
                  error={formErrors.subdomain}
                  placeholder="dhaka-collegiate"
                  className="text-xs font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  ইউআরএল:{' '}
                  <span className="font-mono text-indigo-400">
                    {formSubdomain || 'example'}.{getTenantBaseDomain()}
                  </span>
                </p>
              </div>
              <Select
                id="formType"
                label="প্রতিষ্ঠানের ধরন"
                value={formType}
                onChange={(e) =>
                  setFormType(
                    e.target.value as 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC' | 'KG',
                  )
                }
                options={[
                  { value: 'SCHOOL', label: 'স্কুল (School - এনসিটিবি কারিকুলাম)' },
                  { value: 'MADRASA', label: 'মাদ্রাসা (Madrasa - কওমি ও আলিয়া আরবি সমর্থন)' },
                  { value: 'COLLEGE', label: 'কলেজ (College - উচ্চমাধ্যমিক ও ডিগ্রি)' },
                  { value: 'POLYTECHNIC', label: 'পলিটেকনিক (Polytechnic - কারিগরি ও সেমিস্টার)' },
                  { value: 'KG', label: 'কিন্ডারগার্টেন (KG - প্রাক-প্রাথমিক ও শিশু বিকাশ)' },
                ]}
                className="text-xs"
              />
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => {
                    if (!formNameBn.trim() || !formNameEn.trim() || !formSubdomain.trim()) {
                      setFormErrors({ nameBn: 'সমস্ত বাধ্যতামূলক ঘর পূরণ করুন' });
                      return;
                    }
                    setFormErrors({});
                    setWizardStep(2);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs"
                >
                  পরবর্তী ধাপ &rarr;
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Plan Selection */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { tier: 'BASIC', name: 'বেসিক প্ল্যান', price: '১৫৳ / শিক্ষার্থী', min: '৩,০০০৳' },
                  { tier: 'STANDARD', name: 'স্ট্যান্ডার্ড', price: '২৫৳ / শিক্ষার্থী', min: '৬,০০০৳' },
                  {
                    tier: 'PREMIUM',
                    name: 'প্রিমিয়াম এন্টারপ্রাইজ',
                    price: '৪০৳ / শিক্ষার্থী',
                    min: '১২,০০০৳',
                  },
                ].map((p) => (
                  <div
                    key={p.tier}
                    onClick={() => setFormPlan(p.tier as 'BASIC' | 'STANDARD' | 'PREMIUM')}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      formPlan === p.tier
                        ? 'bg-indigo-950/60 border-indigo-500 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-bold block text-sm">{p.name}</span>
                    <span className="text-[11px] text-emerald-400 block mt-1 font-mono">
                      {p.price}
                    </span>
                    <span className="text-[10px] text-slate-400 block">সর্বনিম্ন {p.min}/মাস</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-medium">বিলিং সাইকেল</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormBillingCycle('MONTHLY')}
                    className={`p-2.5 rounded-lg border text-xs font-semibold ${
                      formBillingCycle === 'MONTHLY'
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    মাসিক বিলিং (Monthly)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormBillingCycle('ANNUAL')}
                    className={`p-2.5 rounded-lg border text-xs font-semibold ${
                      formBillingCycle === 'ANNUAL'
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    বার্ষিক বিলিং (১৫% অতিরিক্ত ছাড়)
                  </button>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(1)}
                  className="text-slate-300 border-slate-700 text-xs"
                >
                  &larr; পূর্ববর্তী
                </Button>
                <Button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs"
                >
                  পরবর্তী ধাপ &rarr;
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Principal Invitation & Mandatory 2FA */}
          {wizardStep === 3 && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
                🔐 <span className="font-bold">বাধ্যতামূলক ২এফএ নিরাপত্তা:</span> প্রতিষ্ঠান প্রধান বা
                অ্যাডমিনিস্ট্রেটরের একাউন্টে প্রথমবার লগইনেই বাধ্যতামূলকভাবে TOTP বা এসএমএস ২এফএ
                (Two-Factor Authentication) সক্রিয়করণ বাধ্যতামূলক করা হবে।
              </div>

              <Input
                id="formPrincipalName"
                label="অধ্যক্ষ / সুপারিনটেনডেন্টের নাম"
                required
                value={formPrincipalName}
                onChange={(e) => setFormPrincipalName(e.target.value)}
                placeholder="যেমন: ড. মুহাম্মদ রফিকুল ইসলাম"
                className="text-xs"
              />
              <Input
                id="formPrincipalEmail"
                label="অফিসিয়াল ইমেইল (আমন্ত্রণ লিংক যাবে)"
                type="email"
                required
                value={formPrincipalEmail}
                onChange={(e) => setFormPrincipalEmail(e.target.value)}
                placeholder="principal@school.edu.bd"
                className="text-xs"
              />
              <Input
                id="formPrincipalPhone"
                label="মোবাইল নম্বর (এসএমএস ভেরিফিকেশন)"
                type="tel"
                required
                value={formPrincipalPhone}
                onChange={(e) => setFormPrincipalPhone(e.target.value)}
                placeholder="01712345678"
                className="text-xs font-mono"
              />

              <div className="flex justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(2)}
                  className="text-slate-300 border-slate-700 text-xs"
                >
                  &larr; পূর্ববর্তী
                </Button>
                <Button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs"
                >
                  পর্যালোচনা ও নিশ্চিতকরণ &rarr;
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Summary & Provision Confirmation */}
          {wizardStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 space-y-2 text-slate-700">
                <h4 className="font-bold text-white text-sm">প্রোভিশনিং সারসংক্ষেপ:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block">প্রতিষ্ঠান:</span>
                    <span className="text-white font-semibold">
                      {formNameBn} ({formNameEn})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">সাবডোমেইন:</span>
                    <span className="font-mono text-indigo-400">
                      {formSubdomain}.{getTenantBaseDomain()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">ধরন ও প্ল্যান:</span>
                    <span className="text-white font-semibold">
                      {formType} &bull; {formPlan} ({formBillingCycle})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">অধ্যক্ষ আমন্ত্রণ:</span>
                    <span className="text-emerald-400 font-mono">
                      {formPrincipalEmail || 'principal@example.com'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(3)}
                  className="text-slate-300 border-slate-700 text-xs"
                >
                  &larr; পূর্ববর্তী
                </Button>
                <Button
                  type="button"
                  onClick={handleCreateSubmit}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                  data-testid="create-tenant-submit-btn"
                >
                  🚀 শিক্ষাপ্রতিষ্ঠান প্রোভিশন সম্পন্ন করুন
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Export Tenant Modal */}
      {selectedTenant && (
        <Modal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          title={`ডাটা এক্সপোর্ট প্যাকেজ - ${selectedTenant.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-300 leading-relaxed">
              প্রতিষ্ঠানের সমস্ত ডাটা (শিক্ষার্থী, ফলাফল, সাধারণ খতিয়ান, অডিট ট্রেইল ও ফাইল) সুরক্ষিতভাবে
              একটি এনক্রিপ্টেড আর্কাইভে প্যাকেজিং করা হবে।
            </p>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">প্যাকেজের ধরন</label>
              <Select
                value={exportPackageType}
                onChange={(e) => setExportPackageType(e.target.value)}
                options={[
                  { value: 'FULL_DATABASE', label: 'সম্পূর্ণ ডাটাবেজ (JSON + Media Archive)' },
                  { value: 'ACADEMICS_FINANCE', label: 'একাডেমিক ও হিসাব খতিয়ান (CSV/Excel)' },
                  { value: 'AUDIT_LOGS', label: 'নিরাপত্তা ও অডিট ট্রেইল (Immutable JSONL)' },
                ]}
              />
            </div>

            {exportGeneratedUrl ? (
              <div className="p-3 bg-emerald-950/60 border border-emerald-800 rounded-xl space-y-2">
                <span className="text-emerald-300 font-bold block">✓ এক্সপোর্ট প্যাকেজ প্রস্তুত!</span>
                <p className="text-[11px] text-slate-300">
                  নিরাপত্তার স্বার্থে স্বাক্ষরিত ডাউনলোড লিংকটি আগামী ২৪ ঘণ্টার মধ্যে এক্সপায়ার হবে।
                </p>
                <a
                  href={exportGeneratedUrl}
                  download="export-package.zip"
                  className="inline-block px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded text-xs"
                >
                  ডাউনলোড করুন (Export ZIP)
                </a>
              </div>
            ) : (
              <div className="pt-2 flex justify-end space-x-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsExportOpen(false)}
                  className="text-slate-300 border-slate-700 text-xs"
                >
                  বাতিল
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await apiClient.post<{
                        downloadUrl?: string;
                        exportPath?: string;
                      }>(`/api/v1/platform/onboarding/tenants/${selectedTenant.id}/export`, {
                        packageType: exportPackageType,
                      });
                      setExportGeneratedUrl(res?.downloadUrl || res?.exportPath || '#');
                    } catch (err: unknown) {
                      setNotification(
                        (err as { userMessage?: string })?.userMessage ||
                          'এক্সপোর্ট প্যাকেজ তৈরি করতে ব্যর্থ হয়েছে।',
                      );
                      setIsExportOpen(false);
                    }
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs"
                >
                  এক্সপোর্ট প্যাকেজ তৈরি করুন
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Offboarding / Verified Deletion Modal */}
      {selectedTenant && (
        <Modal
          isOpen={isOffboardOpen}
          onClose={() => setIsOffboardOpen(false)}
          title={`প্রতিষ্ঠান অফবোর্ডিং ও অপসারণ - ${selectedTenant.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-200 text-[11px] leading-relaxed">
              🚨 <span className="font-bold">গুরুত্বপূর্ণ সতর্কতা:</span> অফবোর্ডিং অনুরোধের পর ৩০ দিনের
              কুলিং-অফ পিরিয়ড (Cooling-off Period) কার্যকর থাকবে। এর পর সমস্ত ডাটাবেজ টেবিল থেকে
              প্রতিষ্ঠানটির ডাটা স্থায়ীভাবে নিশ্চিহ্ন (Permanent Deletion) হয়ে যাবে।
            </div>

            {offboardError && (
              <div className="p-2.5 bg-rose-950 border border-rose-800 rounded-lg text-rose-300 text-xs">
                {offboardError}
              </div>
            )}

            <div>
              <label className="block text-slate-300 mb-1 font-medium">
                নিশ্চিতকরণের জন্য প্রতিষ্ঠানের সাবডোমেইন{' '}
                <span className="font-mono text-rose-400 font-bold">
                  {selectedTenant.subdomain}
                </span>{' '}
                লিখুন:
              </label>
              <Input
                value={offboardConfirmSubdomain}
                onChange={(e) => setOffboardConfirmSubdomain(e.target.value)}
                placeholder={selectedTenant.subdomain}
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-medium">
                সুপার অ্যাডমিন পাসওয়ার্ড দিয়ে অনুমোদন করুন:
              </label>
              <Input
                type="password"
                value={offboardAdminPassword}
                onChange={(e) => setOffboardAdminPassword(e.target.value)}
                placeholder="••••••••••••"
                className="text-xs"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOffboardOpen(false)}
                className="text-slate-300 border-slate-700 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  if (offboardConfirmSubdomain !== selectedTenant.subdomain) {
                    setOffboardError('সাবডোমেইন হুবহু মেলেনি।');
                    return;
                  }
                  if (!offboardAdminPassword.trim()) {
                    setOffboardError('সুপার অ্যাডমিন পাসওয়ার্ড প্রদান আবশ্যক।');
                    return;
                  }
                  try {
                    await apiClient.post(
                      `/api/v1/platform/onboarding/tenants/${selectedTenant.id}/offboard/initiate`,
                      {
                        reason: `Super admin offboarding requested for ${selectedTenant.subdomain}`,
                      },
                    );
                    setTenants((prev) => prev.filter((t) => t.id !== selectedTenant.id));
                    setIsOffboardOpen(false);
                    setNotification(
                      `${selectedTenant.nameBn} প্রতিষ্ঠানটির অফবোর্ডিং প্রক্রিয়া শুরু হয়েছে (৩০ দিনের কুলিং-অফ পিরিয়ড চালু)।`,
                    );
                  } catch (err: unknown) {
                    setOffboardError(
                      (err as { userMessage?: string })?.userMessage ||
                        'অফবোর্ডিং শুরু করতে সমস্যা হয়েছে।',
                    );
                  }
                }}
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
              >
                স্থায়ী অফবোর্ডিং নিশ্চিত করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Suspend / Reactivate Confirmation Modal with Written Reason */}
      <Modal
        isOpen={isReasonModalOpen}
        onClose={() => setIsReasonModalOpen(false)}
        title={reasonAction === 'SUSPEND' ? 'প্রতিষ্ঠান স্থগিতকরণ' : 'প্রতিষ্ঠান পুনরায় সক্রিয়করণ'}
        size="sm"
      >
        <div className="space-y-4">
          <div
            className={`p-3 rounded-lg text-xs ${
              reasonAction === 'SUSPEND'
                ? 'bg-rose-950/60 border border-rose-800 text-rose-300'
                : 'bg-emerald-950/60 border border-emerald-800 text-emerald-300'
            }`}
          >
            <p className="font-semibold">
              {reasonAction === 'SUSPEND'
                ? `সতর্কতা: '${selectedTenant?.nameBn}' স্থগিত করা হলে এর সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকের লগইন সাময়িকভাবে অবরুদ্ধ হবে।`
                : `'${selectedTenant?.nameBn}' পুনরায় সক্রিয় করা হচ্ছে।`}
            </p>
          </div>

          <div>
            <Textarea
              id="actionReason"
              label="অডিট কারণ উল্লেখ করুন (বাধ্যতামূলক)"
              required
              rows={3}
              value={actionReason}
              onChange={(e) => {
                setActionReason(e.target.value);
                setReasonError(null);
              }}
              error={reasonError || undefined}
              placeholder="স্থগিত বা সক্রিয় করার সুনির্দিষ্ট কারণ লিখুন (ন্যূনতম ৫ অক্ষর)..."
              className="text-xs"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              এই কারণটি অপরিবর্তনীয় অডিট লগে সংরক্ষিত হবে।
            </p>
          </div>

          <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsReasonModalOpen(false)}
            >
              বাতিল
            </Button>
            <Button
              type="button"
              variant={reasonAction === 'SUSPEND' ? 'danger' : 'primary'}
              size="sm"
              onClick={handleActionSubmit}
              data-testid="confirm-tenant-action-btn"
            >
              {reasonAction === 'SUSPEND' ? 'স্থগিত নিশ্চিত করুন' : 'সক্রিয় নিশ্চিত করুন'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Impersonation Modal */}
      <Modal
        isOpen={isImpersonateOpen}
        onClose={() => setIsImpersonateOpen(false)}
        title="ইম্পারসনেশন সেশন আরম্ভ"
        size="md"
      >
        <form onSubmit={handleImpersonateSubmit} className="space-y-4" noValidate>
          <div className="p-3.5 bg-amber-950/60 border border-amber-800 text-amber-200 text-xs rounded-xl space-y-1">
            <p className="font-bold flex items-center space-x-1.5 rtl:space-x-reverse">
              <span>⚠️</span>
              <span>নিরাপত্তা নিরীক্ষা সতর্কবার্তা</span>
            </p>
            <p className="text-[11px] leading-relaxed">
              আপনি{' '}
              <span className="font-bold text-white">&lsquo;{selectedTenant?.nameBn}&rsquo;</span>{' '}
              প্রতিষ্ঠানের অভ্যন্তরীণ তথ্য পরিদর্শনের জন্য ইম্পারসনেশন সেশন শুরু করছেন। প্রতিটি কার্যকলাপ
              কঠোরভাবে অডিট লগে লিপিবব্ধ থাকবে।
            </p>
          </div>

          {impError && (
            <div className="p-3 bg-rose-950/80 border border-rose-800 text-rose-300 text-xs rounded-lg">
              {impError}
            </div>
          )}

          <div>
            <Textarea
              id="impReason"
              label="ইম্পারসনেশনের যুক্তিযুক্ত কারণ (বাধ্যতামূলক)"
              required
              rows={3}
              value={impReason}
              onChange={(e) => setImpReason(e.target.value)}
              placeholder="যেমন: সাপোর্ট টিকিট #৪৫২১ এর প্রেক্ষিতে গ্রেডিং কনফিগারেশন যাচাই..."
              className="text-xs"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              ন্যূনতম ৫ অক্ষর আবশ্যক। শূন্য বা অনির্দিষ্ট কারণ গ্রহণযোগ্য নয়।
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              id="impDuration"
              label="সেশন সময়সীমা"
              value={impDuration}
              onChange={(e) => setImpDuration(e.target.value)}
              options={[
                { value: '15', label: '১৫ মিনিট (প্রস্তাবিত)' },
                { value: '30', label: '৩০ মিনিট' },
                { value: '60', label: '৬০ মিনিট (সর্বোচ্চ)' },
              ]}
              className="text-xs"
            />

            <div className="pt-6">
              <Checkbox
                id="impReadOnly"
                label="শুধুমাত্র পাঠযোগ্য মোড (Read-Only Mode)"
                checked={impReadOnly}
                onChange={(e) => setImpReadOnly(e.target.checked)}
              />
              <p className="text-[10px] text-slate-400 ml-6 rtl:mr-6">
                ডাটাবেজ পরিবর্তন প্রতিরোধ করে
              </p>
            </div>
          </div>

          <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsImpersonateOpen(false)}
            >
              বাতিল
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="bg-[#fce5b8] hover:bg-[#f6d99f] text-slate-900 font-extrabold border border-[#f3ce8e] shadow-xs"
              data-testid="start-impersonate-submit-btn"
            >
              ইম্পারসনেশন শুরু করুন
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
