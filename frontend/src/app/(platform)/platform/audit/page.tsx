'use client';

import React, { useState, useMemo } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

export interface AuditRecord {
  id: string;
  tenantId: string;
  tenantName: string;
  actorRole: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string;
  hash: string;
  createdAt: string;
}

const SAMPLE_AUDIT_LOGS: AuditRecord[] = [
  {
    id: 'audit-001',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    actorRole: 'SUPER_ADMIN',
    actorId: 'super-admin-root',
    action: 'IMPERSONATION_STARTED',
    entityType: 'ImpersonationSession',
    entityId: 'imp-8841-a201',
    oldValues: null,
    newValues: {
      reason: 'গ্রেডিং কনফিগারেশন টিকিটের অনুসন্ধান',
      durationMinutes: 15,
      isReadOnly: true,
    },
    ipAddress: '103.205.180.12',
    hash: 'a4b1c2d3e4f50123456789abcdef0123456789abcdef0123456789abcdef0123',
    createdAt: '2026-11-18T09:30:15Z',
  },
  {
    id: 'audit-002',
    tenantId: 't-1002',
    tenantName: 'দারুল উলুম কামিল মাদ্রাসা',
    actorRole: 'SUPER_ADMIN',
    actorId: 'super-admin-root',
    action: 'FEATURE_FLAGS_UPDATED',
    entityType: 'TenantFeatureFlags',
    entityId: 't-1002',
    oldValues: { biometric_attendance: false },
    newValues: { biometric_attendance: true },
    ipAddress: '103.205.180.12',
    hash: 'b5c2d3e4f5a60123456789abcdef0123456789abcdef0123456789abcdef0124',
    createdAt: '2026-11-18T08:15:20Z',
  },
  {
    id: 'audit-003',
    tenantId: 't-1004',
    tenantName: 'উত্তরপাড়া মডেল কিন্ডারগার্টেন',
    actorRole: 'SUPER_ADMIN',
    actorId: 'super-admin-root',
    action: 'TENANT_SUSPENDED',
    entityType: 'Tenant',
    entityId: 't-1004',
    oldValues: { status: 'ACTIVE' },
    newValues: { status: 'SUSPENDED', reason: 'সাবস্ক্রিপশন ফি অপরিশোধিত' },
    ipAddress: '103.205.180.12',
    hash: 'c6d3e4f5a6b70123456789abcdef0123456789abcdef0123456789abcdef0125',
    createdAt: '2026-11-17T14:22:10Z',
  },
  {
    id: 'audit-004',
    tenantId: 't-1003',
    tenantName: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    actorRole: 'SUPER_ADMIN',
    actorId: 'super-admin-root',
    action: 'TENANT_PLAN_UPDATED',
    entityType: 'Tenant',
    entityId: 't-1003',
    oldValues: { plan: 'STANDARD' },
    newValues: { plan: 'PREMIUM', reason: 'শিক্ষার্থী সংখ্যা বৃদ্ধি' },
    ipAddress: '103.205.180.12',
    hash: 'd7e4f5a6b7c80123456789abcdef0123456789abcdef0123456789abcdef0126',
    createdAt: '2026-11-16T11:05:40Z',
  },
  {
    id: 'audit-005',
    tenantId: 't-1001',
    tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
    actorRole: 'SUPER_ADMIN',
    actorId: 'super-admin-root',
    action: 'IMPERSONATION_REVOKED',
    entityType: 'ImpersonationSession',
    entityId: 'imp-8841-a201',
    oldValues: { isRevoked: false },
    newValues: { isRevoked: true },
    ipAddress: '103.205.180.12',
    hash: 'e8f5a6b7c8d90123456789abcdef0123456789abcdef0123456789abcdef0127',
    createdAt: '2026-11-18T09:45:00Z',
  },
];

export default function PlatformAuditPage() {
  const [data] = useState<AuditRecord[]>(SAMPLE_AUDIT_LOGS);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Selected Log for detail diff modal
  const [selectedRecord, setSelectedRecord] = useState<AuditRecord | null>(null);

  const filteredLogs = useMemo(() => {
    return data.filter((item) => {
      const matchesAction = actionFilter === 'ALL' || item.action === actionFilter;
      const matchesSearch =
        search === '' ||
        item.tenantName.toLowerCase().includes(search.toLowerCase()) ||
        item.action.toLowerCase().includes(search.toLowerCase()) ||
        item.actorId.toLowerCase().includes(search.toLowerCase());
      return matchesAction && matchesSearch;
    });
  }, [data, actionFilter, search]);

  const paginatedLogs = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, page, pageSize]);

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const columns: Column<AuditRecord>[] = [
    {
      key: 'createdAt',
      header: 'সময় (Asia/Dhaka)',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 whitespace-nowrap">
          {formatTimestamp(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'tenantName',
      header: 'প্রতিষ্ঠান ও লক্ষ্য',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.tenantName}</span>
          <span className="font-mono text-[10px] text-slate-500">
            {row.entityType}: {row.entityId}
          </span>
        </div>
      ),
    },
    {
      key: 'actorId',
      header: 'সম্পাদনকারী',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-800 text-xs block">{row.actorId}</span>
          <span className="text-[10px] text-amber-900 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/70 inline-block">
            {row.actorRole}
          </span>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'কার্যকলাপ (Action)',
      render: (row) => {
        let badgeColor = 'bg-slate-100 text-slate-700 border-slate-200';
        if (row.action.includes('IMPERSONATION')) {
          badgeColor = 'bg-amber-50 text-amber-900 border-amber-200';
        } else if (row.action.includes('SUSPENDED')) {
          badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';
        } else if (row.action.includes('UPDATED')) {
          badgeColor = 'bg-sky-50 text-sky-800 border-sky-200';
        }

        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${badgeColor}`}
          >
            {row.action}
          </span>
        );
      },
    },
    {
      key: 'ipAddress',
      header: 'আইপি ও ইন্টিগ্রিটি হ্যাশ',
      render: (row) => (
        <div className="text-xs">
          <span className="font-mono text-slate-700 block font-medium">{row.ipAddress}</span>
          <span
            title={row.hash}
            className="font-mono text-[10px] text-emerald-700 truncate max-w-[120px] block"
          >
            {row.hash.slice(0, 16)}...
          </span>
        </div>
      ),
    },
    {
      key: 'id',
      header: 'বিবরণ ও ডিফল্ট',
      render: (row) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelectedRecord(row)}
          className="text-xs bg-white hover:bg-slate-50 text-slate-700 border-slate-200 rounded-xl"
        >
          বিশদ বিবরণ &rarr;
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>🛡️</span>
            <span>IMMUTABLE AUDIT TRAIL</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            প্ল্যাটফর্ম সিস্টেম অডিট লগ
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            ক্রিপ্টোগ্রাফিক চেইন ও অপরিবর্তনীয় অডিট ট্রেইল (Tenant RLS বিচ্ছিন্নতা সহ)
          </p>
        </div>

        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-bold flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>SHA-256 Chain Verified</span>
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="search"
          name="search"
          label="খুঁজুন (প্রতিষ্ঠান, কার্যকলাপ বা আইডি)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="যেমন: ঢাকা আইডিয়াল, IMPERSONATION..."
          className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
        />

        <Select
          id="actionFilter"
          label="অ্যাকশন ফিল্টার"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          options={[
            { value: 'ALL', label: 'সকল অ্যাকশন (All Actions)' },
            { value: 'IMPERSONATION_STARTED', label: 'ইম্পারসনেশন শুরু (Impersonation Start)' },
            { value: 'IMPERSONATION_REVOKED', label: 'ইম্পারসনেশন প্রত্যাহার (Impersonation Revoke)' },
            { value: 'TENANT_SUSPENDED', label: 'প্রতিষ্ঠান স্থগিত (Tenant Suspended)' },
            { value: 'TENANT_PLAN_UPDATED', label: 'প্ল্যান আপডেট (Plan Updated)' },
            { value: 'FEATURE_FLAGS_UPDATED', label: 'ফিচার ফ্ল্যাগ পরিবর্তন (Flags Updated)' },
          ]}
          className="bg-slate-50 border-slate-200 text-slate-900 text-xs rounded-xl"
        />
      </div>

      {/* Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
        <DataTable<AuditRecord>
          columns={columns}
          data={paginatedLogs}
          totalCount={filteredLogs.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Audit Log Diff Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        title="অডিট লগ রেকর্ড বিস্তারিত"
        size="md"
      >
        {selectedRecord && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 grid grid-cols-2 gap-2 text-slate-700">
              <div>
                <span className="text-slate-500 block">রেকর্ড আইডি:</span>
                <span className="font-mono text-slate-900 font-bold">{selectedRecord.id}</span>
              </div>
              <div>
                <span className="text-slate-500 block">কার্যকলাপ (Action):</span>
                <span className="font-mono text-amber-900 font-extrabold">
                  {selectedRecord.action}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">সম্পাদনকারী (Actor):</span>
                <span className="font-mono text-slate-900 font-bold">
                  {selectedRecord.actorId} ({selectedRecord.actorRole})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">সময়কাল (Asia/Dhaka):</span>
                <span className="text-slate-900 font-bold">
                  {formatTimestamp(selectedRecord.createdAt)}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">SHA-256 ইন্টিগ্রিটি হ্যাশ:</span>
                <span className="font-mono text-[10px] text-emerald-800 break-all bg-emerald-50/70 p-2 rounded-xl block border border-emerald-200">
                  {selectedRecord.hash}
                </span>
              </div>
            </div>

            {/* Old vs New Values Diff */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-bold text-slate-700 block border-b border-slate-200 pb-1">
                  পূর্ববর্তী মান (Old Values)
                </span>
                <pre className="font-mono text-[11px] text-slate-600 whitespace-pre-wrap overflow-x-auto">
                  {selectedRecord.oldValues
                    ? JSON.stringify(selectedRecord.oldValues, null, 2)
                    : '(কোন পূর্ববর্তী মান নেই - নতুন সৃষ্টি)'}
                </pre>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-1">
                <span className="font-bold text-emerald-800 block border-b border-emerald-200 pb-1">
                  নতুন মান (New Values)
                </span>
                <pre className="font-mono text-[11px] text-emerald-900 whitespace-pre-wrap overflow-x-auto">
                  {selectedRecord.newValues
                    ? JSON.stringify(selectedRecord.newValues, null, 2)
                    : '(কোন পরিবর্তন মান নেই)'}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedRecord(null)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বন্ধ করুন
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
