'use client';

import React, { useState, useMemo } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { usePlatformAuth } from '@/lib/platform/platform-context';
import { createTenantSchema } from '@smart-campus/shared';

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

const INITIAL_TENANTS: TenantRow[] = [
  {
    id: 't-1001',
    nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
    nameEn: 'Dhaka Ideal Model School',
    institutionType: 'SCHOOL',
    plan: 'PREMIUM',
    subdomain: 'dhaka-ideal',
    status: 'ACTIVE',
    studentsCount: 1250,
    createdAt: '2026-01-10T10:00:00Z',
  },
  {
    id: 't-1002',
    nameBn: 'দারুল উলুম কামিল মাদ্রাসা',
    nameEn: 'Darul Uloom Kamil Madrasa',
    institutionType: 'MADRASA',
    plan: 'STANDARD',
    subdomain: 'darul-uloom',
    status: 'ACTIVE',
    studentsCount: 840,
    createdAt: '2026-02-15T09:30:00Z',
  },
  {
    id: 't-1003',
    nameBn: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    nameEn: 'Government Polytechnic Institute',
    institutionType: 'POLYTECHNIC',
    plan: 'PREMIUM',
    subdomain: 'dhaka-poly',
    status: 'ACTIVE',
    studentsCount: 2100,
    createdAt: '2026-03-01T11:00:00Z',
  },
  {
    id: 't-1004',
    nameBn: 'উত্তরপাড়া মডেল কিন্ডারগার্টেন',
    nameEn: 'Uttorpara Model Kindergarten',
    institutionType: 'KG',
    plan: 'BASIC',
    subdomain: 'uttorpara-kg',
    status: 'SUSPENDED',
    studentsCount: 180,
    createdAt: '2026-04-20T14:00:00Z',
  },
];

export default function PlatformTenantsPage() {
  const { startImpersonation } = usePlatformAuth();
  const [tenants, setTenants] = useState<TenantRow[]>(INITIAL_TENANTS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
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

  // Handle Create Tenant
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const result = createTenantSchema.safeParse({
      nameBn: formNameBn,
      nameEn: formNameEn,
      subdomain: formSubdomain.toLowerCase().trim(),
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
    if (tenants.some((t) => t.subdomain === formSubdomain.toLowerCase().trim())) {
      setFormErrors({ subdomain: 'এই সাবডোমেইনটি ইতিমধ্যে ব্যবহৃত হয়েছে' });
      return;
    }

    const newTenant: TenantRow = {
      id: 't-' + Math.floor(1000 + Math.random() * 9000),
      nameBn: formNameBn.trim(),
      nameEn: formNameEn.trim(),
      subdomain: formSubdomain.toLowerCase().trim(),
      institutionType: formType,
      plan: formPlan,
      status: 'ACTIVE',
      studentsCount: 0,
      createdAt: new Date().toISOString(),
    };

    setTenants((prev) => [newTenant, ...prev]);
    setIsCreateOpen(false);
    // Reset form
    setFormNameBn('');
    setFormNameEn('');
    setFormSubdomain('');
    setFormType('SCHOOL');
    setFormPlan('STANDARD');
  };

  // Open Suspend/Reactivate confirmation modal
  const openActionModal = (tenant: TenantRow, action: 'SUSPEND' | 'REACTIVATE') => {
    setSelectedTenant(tenant);
    setReasonAction(action);
    setActionReason('');
    setReasonError(null);
    setIsReasonModalOpen(true);
  };

  // Submit Suspend / Reactivate with mandatory reason
  const handleActionSubmit = () => {
    if (!selectedTenant || !reasonAction) return;

    if (!actionReason.trim() || actionReason.trim().length < 5) {
      setReasonError('অডিট ট্রেইলের জন্য অন্তত ৫ অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ আবশ্যক');
      return;
    }

    const updatedStatus: 'ACTIVE' | 'SUSPENDED' =
      reasonAction === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';

    setTenants((prev) =>
      prev.map((t) => (t.id === selectedTenant.id ? { ...t, status: updatedStatus } : t)),
    );

    setIsReasonModalOpen(false);
    setSelectedTenant(null);
    setReasonAction(null);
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
    } catch (err: any) {
      setImpError(err.message || 'ইম্পারসনেশন শুরু করতে ব্যর্থ হয়েছে');
    }
  };

  const columns: Column<TenantRow>[] = [
    {
      key: 'nameBn',
      header: 'প্রতিষ্ঠানের নাম',
      render: (row) => (
        <div>
          <div className="font-semibold text-white">{row.nameBn}</div>
          <div className="text-xs text-slate-400 font-mono">{row.nameEn}</div>
        </div>
      ),
    },
    {
      key: 'subdomain',
      header: 'ডোমেইন / হোস্ট',
      render: (row) => (
        <span className="font-mono text-xs text-indigo-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
          {row.subdomain}.smartcampus.edu.bd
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
          <span className="text-xs text-slate-300">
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
            className="text-xs border-amber-600/60 text-amber-300 hover:bg-amber-950/40"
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
              className="text-xs bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800"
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
              className="text-xs border-emerald-700 text-emerald-300 hover:bg-emerald-950"
              onClick={() => openActionModal(row, 'REACTIVATE')}
              data-testid={`reactivate-btn-${row.subdomain}`}
            >
              পুনরায় সক্রিয়
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">শিক্ষাপ্রতিষ্ঠান তালিকা (Tenants)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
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
      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          id="search"
          placeholder="নাম বা সাবডোমেইন অনুসন্ধান..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="bg-slate-900 border-slate-800 text-white placeholder-slate-500 text-xs"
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
          className="bg-slate-900 border-slate-800 text-white text-xs"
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
          className="bg-slate-900 border-slate-800 text-white text-xs"
        />
      </div>

      {/* Data Table */}
      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
        <DataTable<TenantRow>
          columns={columns}
          data={paginatedData}
          totalCount={filteredData.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Create Tenant Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="নতুন শিক্ষাপ্রতিষ্ঠান নিবন্ধন"
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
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
                {formSubdomain || 'example'}.smartcampus.edu.bd
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              id="formType"
              label="প্রতিষ্ঠানের ধরন"
              value={formType}
              onChange={(e) => setFormType(e.target.value as any)}
              options={[
                { value: 'SCHOOL', label: 'স্কুল (School)' },
                { value: 'MADRASA', label: 'মাদ্রাসা (Madrasa)' },
                { value: 'COLLEGE', label: 'কলেজ (College)' },
                { value: 'POLYTECHNIC', label: 'পলিটেকনিক (Polytechnic)' },
                { value: 'KG', label: 'কিন্ডারগার্টেন (KG)' },
              ]}
              className="text-xs"
            />

            <Select
              id="formPlan"
              label="সাবস্ক্রিপশন প্ল্যান"
              value={formPlan}
              onChange={(e) => setFormPlan(e.target.value as any)}
              options={[
                { value: 'BASIC', label: 'বেসিক (Basic)' },
                { value: 'STANDARD', label: 'স্ট্যান্ডার্ড (Standard)' },
                { value: 'PREMIUM', label: 'প্রিমিয়াম (Premium)' },
              ]}
              className="text-xs"
            />
          </div>

          <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCreateOpen(false)}
            >
              বাতিল
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
              data-testid="create-tenant-submit-btn"
            >
              নিবন্ধন সম্পন্ন করুন
            </Button>
          </div>
        </form>
      </Modal>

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

          <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-4 border-t border-slate-200 dark:border-slate-800">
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
              className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold"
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
