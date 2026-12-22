'use client';

import React, { useMemo } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { getTenantBaseDomain } from '@/lib/host-config';
import { INSTITUTION_TYPE_LABELS, type TenantRow } from './types';

interface TenantsTableProps {
  data: TenantRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onImpersonate: (row: TenantRow) => void;
  onSuspendOrReactivate: (row: TenantRow, action: 'SUSPEND' | 'REACTIVATE') => void;
  onExport: (row: TenantRow) => void;
  onOffboard: (row: TenantRow) => void;
}

export function TenantsTable({
  data,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onImpersonate,
  onSuspendOrReactivate,
  onExport,
  onOffboard,
}: TenantsTableProps) {
  const columns = useMemo<Column<TenantRow>[]>(
    () => [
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
          <span className="font-mono text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/70 font-semibold">
            {row.subdomain}.{getTenantBaseDomain()}
          </span>
        ),
      },
      {
        key: 'institutionType',
        header: 'ধরন',
        render: (row) => (
          <span className="text-xs font-medium text-slate-700">
            {INSTITUTION_TYPE_LABELS[row.institutionType] || row.institutionType}
          </span>
        ),
      },
      {
        key: 'plan',
        header: 'প্ল্যান',
        render: (row) => (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              row.plan === 'PREMIUM'
                ? 'bg-purple-50 text-purple-700 border-purple-200'
                : row.plan === 'STANDARD'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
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
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
              row.status === 'ACTIVE'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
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
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-xl"
              onClick={() => onImpersonate(row)}
              data-testid={`impersonate-btn-${row.subdomain}`}
            >
              🕵️ ইম্পারসনেট
            </Button>

            {row.status === 'ACTIVE' ? (
              <Button
                type="button"
                size="sm"
                variant="danger"
                className="text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl"
                onClick={() => onSuspendOrReactivate(row, 'SUSPEND')}
                data-testid={`suspend-btn-${row.subdomain}`}
              >
                স্থগিত করুন
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-xs border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl"
                onClick={() => onSuspendOrReactivate(row, 'REACTIVATE')}
                data-testid={`reactivate-btn-${row.subdomain}`}
              >
                পুনরায় সক্রিয়
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl"
              onClick={() => onExport(row)}
              data-testid={`export-btn-${row.subdomain}`}
            >
              📦 এক্সপোর্ট
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 hover:border-rose-200 font-semibold rounded-xl"
              onClick={() => onOffboard(row)}
              data-testid={`offboard-btn-${row.subdomain}`}
            >
              অফবোর্ডিং
            </Button>
          </div>
        ),
      },
    ],
    [onExport, onImpersonate, onOffboard, onSuspendOrReactivate],
  );

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200/70 shadow-sm space-y-4">
      <DataTable<TenantRow>
        columns={columns}
        data={data}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}
