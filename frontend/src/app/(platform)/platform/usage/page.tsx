'use client';

import React, { useState } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Select } from '@/components/ui/select';

interface TenantUsageRow {
  id: string;
  nameBn: string;
  subdomain: string;
  studentsCount: number;
  teachersCount: number;
  smsSent: number;
  smsQuota: number;
  paymentVolumePoisha: bigint;
  storageMb: number;
  storageLimitMb: number;
}

const SAMPLE_USAGE: TenantUsageRow[] = [
  {
    id: 't-1001',
    nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
    subdomain: 'dhaka-ideal',
    studentsCount: 1250,
    teachersCount: 65,
    smsSent: 8200,
    smsQuota: 10000,
    paymentVolumePoisha: 650000000n, // 6,500,000.00 BDT
    storageMb: 14200,
    storageLimitMb: 50000,
  },
  {
    id: 't-1002',
    nameBn: 'দারুল উলুম কামিল মাদ্রাসা',
    subdomain: 'darul-uloom',
    studentsCount: 840,
    teachersCount: 42,
    smsSent: 3400,
    smsQuota: 5000,
    paymentVolumePoisha: 280000000n, // 2,800,000.00 BDT
    storageMb: 8500,
    storageLimitMb: 25000,
  },
  {
    id: 't-1003',
    nameBn: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
    subdomain: 'dhaka-poly',
    studentsCount: 2100,
    teachersCount: 95,
    smsSent: 15400,
    smsQuota: 20000,
    paymentVolumePoisha: 520000000n, // 5,200,000.00 BDT
    storageMb: 32000,
    storageLimitMb: 100000,
  },
];

export default function PlatformUsagePage() {
  const [data] = useState<TenantUsageRow[]>(SAMPLE_USAGE);
  const [period, setPeriod] = useState('CURRENT_MONTH');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Aggregate stats
  const totalStudents = data.reduce((acc, row) => acc + row.studentsCount, 0);
  const totalSmsSent = data.reduce((acc, row) => acc + row.smsSent, 0);
  const totalStorageMb = data.reduce((acc, row) => acc + row.storageMb, 0);
  const totalPoisha = data.reduce((acc, row) => acc + row.paymentVolumePoisha, 0n);

  const formattedTotalBDT = (Number(totalPoisha) / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const columns: Column<TenantUsageRow>[] = [
    {
      key: 'nameBn',
      header: 'প্রতিষ্ঠান',
      render: (row) => (
        <div>
          <div className="font-semibold text-white">{row.nameBn}</div>
          <div className="text-[11px] text-slate-400 font-mono">
            {row.subdomain}.smartcampus.edu.bd
          </div>
        </div>
      ),
    },
    {
      key: 'studentsCount',
      header: 'শিক্ষার্থী ও শিক্ষক',
      render: (row) => (
        <span className="text-xs text-slate-300">
          <strong className="text-white">{row.studentsCount.toLocaleString('bn-BD')}</strong>{' '}
          শিক্ষার্থী / {row.teachersCount} শিক্ষক
        </span>
      ),
    },
    {
      key: 'smsSent',
      header: 'এসএমএস ব্যবহার',
      render: (row) => {
        const pct = Math.round((row.smsSent / row.smsQuota) * 100);
        return (
          <div className="space-y-1 w-36">
            <div className="flex justify-between text-[11px]">
              <span className="font-mono text-white">{row.smsSent.toLocaleString('bn-BD')}</span>
              <span className="text-slate-400 font-mono">
                / {row.smsQuota.toLocaleString('bn-BD')}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${pct > 80 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'paymentVolumePoisha',
      header: 'পেমেন্ট ট্রানজেকশন ভলিউম',
      render: (row) => {
        const bdt = (Number(row.paymentVolumePoisha) / 100).toLocaleString('bn-BD', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        return <span className="font-mono text-emerald-400 font-bold text-xs">৳ {bdt}</span>;
      },
    },
    {
      key: 'storageMb',
      header: 'স্টোরেজ খরচ',
      render: (row) => {
        const gb = (row.storageMb / 1024).toFixed(1);
        const limitGb = (row.storageLimitMb / 1024).toFixed(0);
        return (
          <span className="font-mono text-xs text-slate-300">
            {gb} GB <span className="text-slate-500">/ {limitGb} GB</span>
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">ব্যবহার ও পরিসংখ্যান (Usage Stats)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            সারাদেশের রিসোর্স খরচ, লেনদেন ও কোটা মনিটরিং
          </p>
        </div>

        <div className="w-48">
          <Select
            id="period"
            label=""
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            options={[
              { value: 'CURRENT_MONTH', label: 'চলতি মাস (নভেম্বর ২০২৬)' },
              { value: 'LAST_MONTH', label: 'গত মাস (অক্টোবর ২০২৬)' },
              { value: 'ALL_TIME', label: 'সার্বিক সময়কাল' },
            ]}
            className="bg-slate-950 border-slate-800 text-white text-xs"
          />
        </div>
      </div>

      {/* Aggregate Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-xs text-slate-400 font-medium">সর্বমোট সক্রিয় শিক্ষার্থী</span>
          <p className="text-2xl font-bold text-white">
            {totalStudents.toLocaleString('bn-BD')} জন
          </p>
          <p className="text-[11px] text-emerald-400">৩টি প্রধান অঞ্চল জুড়ে</p>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-xs text-slate-400 font-medium">প্রেরিত এসএমএস সংখ্যা</span>
          <p className="text-2xl font-bold text-indigo-400">
            {totalSmsSent.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-400">কোটার ৭৮% ব্যবহৃত</p>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-xs text-slate-400 font-medium">সর্বমোট পেমেন্ট সংগ্রহ</span>
          <p className="text-2xl font-bold text-emerald-400">৳ {formattedTotalBDT}</p>
          <p className="text-[11px] text-slate-400">সকল গেটওয়ে চার্জ পরিশোধিত</p>
        </div>

        <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-xs text-slate-400 font-medium">ব্যবহৃত ক্লাউড স্টোরেজ</span>
          <p className="text-2xl font-bold text-sky-400">{(totalStorageMb / 1024).toFixed(1)} GB</p>
          <p className="text-[11px] text-slate-400">ডকুমেন্ট ও ব্যাকআপ আর্কাইভ</p>
        </div>
      </div>

      {/* Tenant Usage Breakdown Table */}
      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white">প্রতিষ্ঠানভিত্তিক ব্যবহারের খতিয়ান</h3>
        <DataTable<TenantUsageRow>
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
