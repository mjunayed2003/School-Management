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
  oldValues: Record<string, any> | null;
  newValues: Record<string, any> | null;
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

  // Format UTC timestamp to Asia/Dhaka
  const formatTimestamp = (utcDateStr: string) => {
    try {
      const date = new Date(utcDateStr);
      return new Intl.DateTimeFormat('bn-BD', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(date);
    } catch {
      return utcDateStr;
    }
  };

  const columns: Column<AuditRecord>[] = [
    {
      key: 'createdAt',
      header: 'সময় (Asia/Dhaka)',
      render: (row) => (
        <span className="font-mono text-xs text-slate-300">{formatTimestamp(row.createdAt)}</span>
      ),
    },
    {
      key: 'action',
      header: 'অ্যাকশন ও সত্তা',
      render: (row) => {
        const isSuspension = row.action.includes('SUSPEND');
        const isImpersonation = row.action.includes('IMPERSONATION');
        return (
          <div>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                isSuspension
                  ? 'bg-rose-950 text-rose-300 border border-rose-800'
                  : isImpersonation
                    ? 'bg-amber-950 text-amber-300 border border-amber-800'
                    : 'bg-indigo-950 text-indigo-300 border border-indigo-800'
              }`}
            >
              {row.action}
            </span>
            <div className="text-[11px] text-slate-400 mt-1 font-mono">
              {row.entityType} ({row.entityId.slice(0, 12)}...)
            </div>
          </div>
        );
      },
    },
    {
      key: 'tenantName',
      header: 'সম্পর্কিত প্রতিষ্ঠান',
      render: (row) => (
        <div>
          <div className="font-medium text-white text-xs">{row.tenantName}</div>
          <div className="text-[10px] text-slate-400 font-mono">{row.tenantId}</div>
        </div>
      ),
    },
    {
      key: 'actorId',
      header: 'সম্পাদনকারী (Actor)',
      render: (row) => (
        <div>
          <span className="text-xs text-slate-200 font-medium block">{row.actorId}</span>
          <span className="text-[10px] text-indigo-400 font-mono">{row.actorRole}</span>
        </div>
      ),
    },
    {
      key: 'ipAddress',
      header: 'আইপি ও ইন্টিগ্রিটি',
      render: (row) => (
        <div className="space-y-1">
          <span className="font-mono text-[11px] text-slate-300 block">{row.ipAddress}</span>
          <span className="inline-flex items-center space-x-1 rtl:space-x-reverse text-[10px] text-emerald-400 font-mono bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800">
            <span>🔒</span>
            <span>{row.hash.slice(0, 8)}...</span>
          </span>
        </div>
      ),
    },
    {
      key: 'id',
      header: 'বিবরণ',
      render: (row) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelectedRecord(row)}
          className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800"
          data-testid={`view-audit-diff-${row.id}`}
        >
          🔍 পরিবর্তন দেখুন
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-white">প্ল্যাটফর্ম অডিট লগ ভিউয়ার</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          ক্রস-টেন্যান্ট অপরিবর্তনীয় অডিট ট্রেইল ও ক্রিপ্টোগ্রাফিক হ্যাশ চেইন যাচাই
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="auditSearch"
          placeholder="প্রতিষ্ঠান, ইউজার বা অ্যাকশন অনুসন্ধান..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="bg-slate-900 border-slate-800 text-white placeholder-slate-500 text-xs"
        />

        <Select
          id="actionFilter"
          label=""
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'সকল অ্যাকশন (All Actions)' },
            { value: 'IMPERSONATION_STARTED', label: 'ইম্পারসনেশন শুরু (Impersonation Start)' },
            { value: 'IMPERSONATION_REVOKED', label: 'ইম্পারসনেশন প্রত্যাহার (Impersonation Revoke)' },
            { value: 'TENANT_SUSPENDED', label: 'প্রতিষ্ঠান স্থগিত (Tenant Suspended)' },
            { value: 'TENANT_PLAN_UPDATED', label: 'প্ল্যান আপডেট (Plan Updated)' },
            { value: 'FEATURE_FLAGS_UPDATED', label: 'ফিচার ফ্ল্যাগ পরিবর্তন (Flags Updated)' },
          ]}
          className="bg-slate-900 border-slate-800 text-white text-xs"
        />
      </div>

      {/* Table */}
      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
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
            <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 grid grid-cols-2 gap-2 text-slate-300">
              <div>
                <span className="text-slate-500 block">রেকর্ড আইডি:</span>
                <span className="font-mono text-white">{selectedRecord.id}</span>
              </div>
              <div>
                <span className="text-slate-500 block">কার্যকলাপ (Action):</span>
                <span className="font-mono text-indigo-400 font-bold">{selectedRecord.action}</span>
              </div>
              <div>
                <span className="text-slate-500 block">সম্পাদনকারী (Actor):</span>
                <span className="font-mono text-white">
                  {selectedRecord.actorId} ({selectedRecord.actorRole})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">সময়কাল (Asia/Dhaka):</span>
                <span className="text-white">{formatTimestamp(selectedRecord.createdAt)}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">SHA-256 ইন্টিগ্রিটি হ্যাশ:</span>
                <span className="font-mono text-[10px] text-emerald-400 break-all bg-slate-950 p-1.5 rounded block border border-slate-800">
                  {selectedRecord.hash}
                </span>
              </div>
            </div>

            {/* Old vs New Values Diff */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span className="font-bold text-slate-400 block border-b border-slate-800 pb-1">
                  পূর্ববর্তী মান (Old Values)
                </span>
                <pre className="font-mono text-[11px] text-slate-300 whitespace-pre-wrap overflow-x-auto">
                  {selectedRecord.oldValues
                    ? JSON.stringify(selectedRecord.oldValues, null, 2)
                    : '(কোন পূর্ববর্তী মান নেই - নতুন সৃষ্টি)'}
                </pre>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <span className="font-bold text-emerald-400 block border-b border-slate-800 pb-1">
                  নতুন মান (New Values)
                </span>
                <pre className="font-mono text-[11px] text-slate-200 whitespace-pre-wrap overflow-x-auto">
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
