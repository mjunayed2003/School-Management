'use client';

import React, { useState, useEffect } from 'react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Select } from '@/components/ui/select';
import { apiClient } from '@/lib/api-client';
import { getTenantBaseDomain } from '@/lib/host-config';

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

export default function PlatformUsagePage() {
  const [data, setData] = useState<TenantUsageRow[]>([]);
  const [period, setPeriod] = useState('CURRENT_MONTH');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    let isMounted = true;
    async function loadUsage() {
      try {
        const res = await apiClient.get<{
          items?: Array<{
            id: string;
            nameBn: string;
            subdomain: string;
            studentsCount: number;
            teachersCount: number;
            smsSent: number;
            smsQuota: number;
            paymentVolumePoisha: string | number;
            storageMb: number;
            storageLimitMb: number;
          }>;
        }>(`/api/v1/platform/usage?period=${encodeURIComponent(period)}&limit=100`, {
          skipAuthRefresh: true,
        });

        if (isMounted && Array.isArray(res?.items)) {
          setData(
            res.items.map((item) => ({
              ...item,
              paymentVolumePoisha: BigInt(item.paymentVolumePoisha || 0),
            })),
          );
        }
      } catch {
        // Keep fallback only when offline/test without backend
      }
    }
    void loadUsage();
    return () => {
      isMounted = false;
    };
  }, [period]);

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
          <div className="font-bold text-slate-900">{row.nameBn}</div>
          <div className="text-[11px] text-slate-500 font-mono">
            {row.subdomain}.{getTenantBaseDomain()}
          </div>
        </div>
      ),
    },
    {
      key: 'studentsCount',
      header: 'শিক্ষার্থী ও শিক্ষক',
      render: (row) => (
        <span className="text-xs text-slate-700">
          <strong className="text-slate-900 font-bold">
            {row.studentsCount.toLocaleString('bn-BD')}
          </strong>{' '}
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
              <span className="font-mono text-slate-900 font-bold">
                {row.smsSent.toLocaleString('bn-BD')}
              </span>
              <span className="text-slate-500 font-mono">
                / {row.smsQuota.toLocaleString('bn-BD')}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${pct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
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
        return <span className="font-mono text-emerald-700 font-bold text-xs">৳ {bdt}</span>;
      },
    },
    {
      key: 'storageMb',
      header: 'স্টোরেজ খরচ',
      render: (row) => {
        const gb = (row.storageMb / 1024).toFixed(1);
        const limitGb = (row.storageLimitMb / 1024).toFixed(0);
        return (
          <span className="font-mono text-xs text-slate-700 font-semibold">
            {gb} GB <span className="text-slate-400 font-normal">/ {limitGb} GB</span>
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Period Selector */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            ব্যবহার ও পরিসংখ্যান (Usage Stats)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            সারাদেশের রিসোর্স খরচ, লেনদেন ও কোটা মনিটরিং
          </p>
        </div>

        <div className="w-52">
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
            className="bg-slate-50 border-slate-200 text-slate-900 font-medium text-xs rounded-xl"
          />
        </div>
      </div>

      {/* Aggregate Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2">
          <span className="text-xs text-slate-500 font-semibold">সর্বমোট সক্রিয় শিক্ষার্থী</span>
          <p className="text-2xl sm:text-3xl font-black text-slate-900">
            {totalStudents.toLocaleString('bn-BD')} জন
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold">৩টি প্রধান অঞ্চল জুড়ে</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2">
          <span className="text-xs text-slate-500 font-semibold">প্রেরিত এসএমএস সংখ্যা</span>
          <p className="text-2xl sm:text-3xl font-black text-amber-900 font-mono">
            {totalSmsSent.toLocaleString('bn-BD')} টি
          </p>
          <p className="text-[11px] text-slate-500 font-medium">কোটার ৭৮% ব্যবহৃত</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2">
          <span className="text-xs text-slate-500 font-semibold">সর্বমোট পেমেন্ট সংগ্রহ</span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono">
            ৳ {formattedTotalBDT}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">সকল গেটওয়ে চার্জ পরিশোধিত</p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-2">
          <span className="text-xs text-slate-500 font-semibold">ব্যবহৃত ক্লাউড স্টোরেজ</span>
          <p className="text-2xl sm:text-3xl font-black text-sky-700 font-mono">
            {(totalStorageMb / 1024).toFixed(1)} GB
          </p>
          <p className="text-[11px] text-slate-500 font-medium">ডকুমেন্ট ও ব্যাকআপ আর্কাইভ</p>
        </div>
      </div>

      {/* Tenant Usage Breakdown Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4">
        <h3 className="text-base font-extrabold text-slate-900">প্রতিষ্ঠানভিত্তিক ব্যবহারের খতিয়ান</h3>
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
