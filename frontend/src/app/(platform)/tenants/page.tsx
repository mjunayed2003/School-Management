'use client';

import React, { useState } from 'react';
import { DataTable, type Column } from '../../../components/ui/data-table.js';
import { Button } from '../../../components/ui/button.js';

interface TenantRow {
  id: string;
  name: string;
  type: string;
  plan: string;
  domain: string;
  status: 'ACTIVE' | 'SUSPENDED';
}

const SAMPLE_TENANTS: TenantRow[] = [
  {
    id: 't-1',
    name: 'ঢাকা আইডিয়াল মডেল স্কুল',
    type: 'SCHOOL',
    plan: 'PREMIUM',
    domain: 'dhaka-ideal.smartcampus.edu.bd',
    status: 'ACTIVE',
  },
  {
    id: 't-2',
    name: 'দারুল উলুম কামিল মাদ্রাসা',
    type: 'MADRASA',
    plan: 'STANDARD',
    domain: 'darul-uloom.smartcampus.edu.bd',
    status: 'ACTIVE',
  },
  {
    id: 't-3',
    name: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    type: 'POLYTECHNIC',
    plan: 'PREMIUM',
    domain: 'dhaka-poly.smartcampus.edu.bd',
    status: 'ACTIVE',
  },
];

export default function PlatformTenantsPage() {
  const [data] = useState<TenantRow[]>(SAMPLE_TENANTS);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const columns: Column<TenantRow>[] = [
    { key: 'name', header: 'প্রতিষ্ঠানের নাম', sortable: true },
    { key: 'type', header: 'ধরন', sortable: true },
    { key: 'plan', header: 'সাবস্ক্রিপশন প্ল্যান' },
    { key: 'domain', header: 'ডোমেইন' },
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
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">শিক্ষাপ্রতিষ্ঠান তালিকা</h2>
          <p className="text-xs text-slate-400 mt-0.5">প্ল্যাটফর্মে নিবন্ধিত সকল প্রতিষ্ঠানের তথ্য</p>
        </div>
        <Button variant="primary" size="sm">
          + নতুন প্রতিষ্ঠান যুক্ত করুন
        </Button>
      </div>

      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
        <DataTable<TenantRow>
          columns={columns}
          data={data}
          totalCount={data.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
