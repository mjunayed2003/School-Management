'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import {
  mapApplicationsToDisplayRows,
  mapAuditLogsToActivities,
  type DisplayApplicationRow,
  type LiveApplicationItem,
  type PlatformActivityItem,
  type PlatformOverviewInitialData,
  type PlatformStatsSummary,
} from './types';

export function PlatformOverviewClient({
  initialData,
}: {
  initialData?: PlatformOverviewInitialData | undefined;
}) {
  const [stats, setStats] = useState<PlatformStatsSummary | null>(initialData?.stats ?? null);

  // Integer poisha for payment volume (live from /api/v1/platform/stats)
  const totalVolumePoisha = BigInt(stats?.revenue?.paidPoisha ?? 0);
  const formattedVolumeBDT = (Number(totalVolumePoisha) / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const dueVolumeBDT = (Number(BigInt(stats?.revenue?.duePoisha ?? 0)) / 100).toLocaleString(
    'bn-BD',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  );

  const [totalInstitutionsCount, setTotalInstitutionsCount] = useState<number>(
    initialData?.totalInstitutionsCount ?? stats?.tenants?.total ?? 0,
  );
  const [totalApplicationsCount, setTotalApplicationsCount] = useState<number>(
    initialData?.totalApplicationsCount ?? stats?.applications?.total ?? 0,
  );
  const [isLoadingApps, setIsLoadingApps] = useState<boolean>(!initialData?.hydratedFromServer);

  const activeTenantsCount = stats?.tenants?.active ?? 0;
  const suspendedTenantsCount = stats?.tenants?.suspended ?? 0;
  const pendingTenantsCount = stats?.tenants?.pending ?? 0;
  const totalUsersCount = stats?.users?.total ?? 0;
  const activeImpersonationsCount = stats?.security?.activeImpersonationSessions ?? 0;

  const [recentApplications, setRecentApplications] = useState<DisplayApplicationRow[]>(
    () => initialData?.recentApplications ?? [],
  );
  const [recentActivities, setRecentActivities] = useState<PlatformActivityItem[]>(
    () => initialData?.recentActivities ?? [],
  );

  const byTypeMap = stats?.tenants?.byInstitutionType ?? {};
  const byPlanMap = stats?.tenants?.byPlan ?? {};
  const typeDistribution = [
    { key: 'SCHOOL', label: 'স্কুল (School)', count: byTypeMap.SCHOOL ?? 0, color: 'bg-blue-600' },
    {
      key: 'MADRASA',
      label: 'মাদ্রাসা (Madrasa)',
      count: byTypeMap.MADRASA ?? 0,
      color: 'bg-emerald-600',
    },
    {
      key: 'COLLEGE',
      label: 'কলেজ (College)',
      count: byTypeMap.COLLEGE ?? 0,
      color: 'bg-indigo-600',
    },
    {
      key: 'POLYTECHNIC',
      label: 'পলিটেকনিক (Polytechnic)',
      count: byTypeMap.POLYTECHNIC ?? 0,
      color: 'bg-purple-600',
    },
    { key: 'KG', label: 'কিন্ডারগার্টেন (KG)', count: byTypeMap.KG ?? 0, color: 'bg-amber-500' },
  ];
  const maxTypeCount = Math.max(1, ...typeDistribution.map((d) => d.count));

  const planBars = [
    { label: 'Basic', count: byPlanMap.BASIC ?? 0, color: 'bg-slate-500' },
    { label: 'Standard', count: byPlanMap.STANDARD ?? 0, color: 'bg-blue-600' },
    { label: 'Premium', count: byPlanMap.PREMIUM ?? 0, color: 'bg-amber-500' },
  ];
  const maxPlanCount = Math.max(1, ...planBars.map((p) => p.count));

  // Fetch live stats, applications, tenants & recent audit activity when NOT hydrated from SSR
  useEffect(() => {
    if (initialData?.hydratedFromServer && initialData?.stats) {
      return;
    }

    let isMounted = true;

    async function loadLiveData() {
      setIsLoadingApps(true);
      try {
        const [appsRes, tenantsRes, statsRes, auditRes] = await Promise.allSettled([
          apiClient.get<{
            items: LiveApplicationItem[];
            pagination: { total: number };
          }>('/api/v1/platform/applications?limit=5', { skipAuthRefresh: true }),
          apiClient.get<{
            items: unknown[];
            pagination: { total: number };
          }>('/api/v1/platform/tenants?limit=1', { skipAuthRefresh: true }),
          apiClient.get<PlatformStatsSummary>('/api/v1/platform/stats', {
            skipAuthRefresh: true,
          }),
          apiClient.get<{
            items?: Array<{
              id: string;
              action: string;
              entityType: string;
              actorRole?: string | null;
              tenant?: { name?: string | null } | null;
              createdAt: string;
            }>;
          }>('/api/v1/platform/audit?limit=5', { skipAuthRefresh: true }),
        ]);

        if (isMounted && statsRes.status === 'fulfilled' && statsRes.value) {
          setStats(statsRes.value);
          if (statsRes.value.tenants?.total !== undefined) {
            setTotalInstitutionsCount(statsRes.value.tenants.total);
          }
          if (statsRes.value.applications?.total !== undefined) {
            setTotalApplicationsCount(statsRes.value.applications.total);
          }
        }
        if (isMounted && appsRes.status === 'fulfilled' && appsRes.value) {
          setRecentApplications(
            appsRes.value.items ? mapApplicationsToDisplayRows(appsRes.value.items) : [],
          );
          if (appsRes.value.pagination?.total !== undefined) {
            setTotalApplicationsCount(appsRes.value.pagination.total);
          }
        }
        if (
          isMounted &&
          tenantsRes.status === 'fulfilled' &&
          tenantsRes.value?.pagination?.total !== undefined
        ) {
          setTotalInstitutionsCount(tenantsRes.value.pagination.total);
        }
        if (isMounted && auditRes.status === 'fulfilled' && auditRes.value?.items) {
          setRecentActivities(mapAuditLogsToActivities(auditRes.value.items));
        }
      } finally {
        if (isMounted) setIsLoadingApps(false);
      }
    }

    void loadLiveData();

    return () => {
      isMounted = false;
    };
  }, [initialData?.hydratedFromServer, initialData?.stats]);

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* 1. TOP 4 METRIC CARDS (Exact Match to Design with Sparklines)  */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Blue - Total Institutions */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-1">
            <div className="w-12 h-1 bg-blue-600 rounded-full mb-3" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Institutions</span>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                +15.9%
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
              {totalInstitutionsCount.toLocaleString('bn-BD')} টি
            </p>
            <p className="text-[10px] text-slate-400 font-medium">
              {activeTenantsCount.toLocaleString('bn-BD')} সক্রিয় &bull;{' '}
              {pendingTenantsCount.toLocaleString('bn-BD')} পেন্ডিং
            </p>
          </div>
          {/* SVG Smooth Sparkline Wave */}
          <div className="mt-4 -mx-5 -mb-5 h-12 overflow-hidden pointer-events-none">
            <svg
              viewBox="0 0 200 45"
              className="w-full h-full preserve-3d"
              preserveAspectRatio="none"
            >
              <path
                d="M0,35 Q30,5 60,25 T120,15 T180,30 T200,8 L200,45 L0,45 Z"
                fill="rgba(37, 99, 235, 0.08)"
              />
              <path
                d="M0,35 Q30,5 60,25 T120,15 T180,30 T200,8"
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Orange - Total Active Users */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-1">
            <div className="w-12 h-1 bg-amber-500 rounded-full mb-3" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Active Users</span>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                +10.1%
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
              {totalUsersCount.toLocaleString('bn-BD')} জন
            </p>
            <p className="text-[10px] text-slate-400 font-medium">শিক্ষার্থী ও শিক্ষক উপস্থিতি</p>
          </div>
          {/* SVG Smooth Sparkline Wave */}
          <div className="mt-4 -mx-5 -mb-5 h-12 overflow-hidden pointer-events-none">
            <svg viewBox="0 0 200 45" className="w-full h-full" preserveAspectRatio="none">
              <path
                d="M0,30 Q25,38 50,18 T100,28 T150,10 T200,22 L200,45 L0,45 Z"
                fill="rgba(245, 158, 11, 0.08)"
              />
              <path
                d="M0,30 Q25,38 50,18 T100,28 T150,10 T200,22"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 3: Red/Rose - Total Product Sell / Revenue */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-1">
            <div className="w-12 h-1 bg-rose-500 rounded-full mb-3" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Revenue (MRR)</span>
              <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                -5.1%
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 tracking-tight pt-1 font-mono">
              ৳ {formattedVolumeBDT}
            </p>
            <p className="text-[10px] text-slate-400 font-medium">স্বয়ংক্রিয় পেমেন্ট গেটওয়ে</p>
          </div>
          {/* SVG Smooth Sparkline Wave */}
          <div className="mt-4 -mx-5 -mb-5 h-12 overflow-hidden pointer-events-none">
            <svg viewBox="0 0 200 45" className="w-full h-full" preserveAspectRatio="none">
              <path
                d="M0,20 Q35,40 70,15 T130,35 T170,12 T200,28 L200,45 L0,45 Z"
                fill="rgba(244, 63, 94, 0.08)"
              />
              <path
                d="M0,20 Q35,40 70,15 T130,35 T170,12 T200,28"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 4: Purple - Total View / Applications */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-1">
            <div className="w-12 h-1 bg-purple-600 rounded-full mb-3" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Applications</span>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                +9.9%
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">
              {totalApplicationsCount.toLocaleString('bn-BD')} টি
            </p>
            <p className="text-[10px] text-slate-400 font-medium">অনবোর্ডিং পর্যালোচনাধীন</p>
          </div>
          {/* SVG Smooth Sparkline Wave */}
          <div className="mt-4 -mx-5 -mb-5 h-12 overflow-hidden pointer-events-none">
            <svg viewBox="0 0 200 45" className="w-full h-full" preserveAspectRatio="none">
              <path
                d="M0,32 Q30,12 60,30 T120,10 T170,25 T200,6 L200,45 L0,45 Z"
                fill="rgba(147, 51, 234, 0.08)"
              />
              <path
                d="M0,32 Q30,12 60,30 T120,10 T170,25 T200,6"
                fill="none"
                stroke="#9333ea"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. MAIN TWO-COLUMN DASHBOARD GRID (Exact Layout from Image)     */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Charts, Performance & Heat Map */}
        <div className="lg:col-span-7 space-y-6">
          {/* Plan Distribution Bar Chart (Live from /api/v1/platform/stats) */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm">
            <div className="flex items-center justify-between pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  প্ল্যানভিত্তিক প্রতিষ্ঠান বিভাজন (Tenants by Plan)
                </h3>
                <p className="text-[11px] text-slate-400">
                  ডাটাবেস থেকে প্রাপ্ত লাইভ প্ল্যান পরিসংখ্যান
                </p>
              </div>
              <Link
                href="/platform/plans"
                className="text-xs text-blue-600 hover:text-blue-700 font-bold"
              >
                প্ল্যান দেখুন &rarr;
              </Link>
            </div>

            <div className="pt-6 pb-2">
              <div className="h-56 flex items-end justify-around gap-6 px-4">
                {planBars.map((p) => {
                  const pct = Math.round((p.count / maxPlanCount) * 100);
                  return (
                    <div key={p.label} className="flex-1 flex flex-col items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-800">
                        {p.count.toLocaleString('bn-BD')} টি
                      </span>
                      <div className="w-full max-w-[44px] h-40 flex flex-col justify-end items-center bg-slate-50 rounded-md overflow-hidden">
                        <div
                          className={`w-full ${p.color} rounded-t-sm transition-all`}
                          style={{ height: `${Math.max(p.count > 0 ? 12 : 2, pct)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">{p.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sub-grid: Security & Status Card + Institution Type Distribution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white rounded-2xl p-6 shadow-md shadow-blue-500/20 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
              <div>
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-semibold text-blue-100 uppercase tracking-wider">
                    Platform Health &amp; Security
                  </span>
                </div>
                <p className="text-3xl font-black tracking-tight font-mono">
                  {activeTenantsCount.toLocaleString('bn-BD')} /{' '}
                  {totalInstitutionsCount.toLocaleString('bn-BD')}
                </p>
                <p className="text-xs text-blue-100 font-medium pt-1">
                  সক্রিয় শিক্ষাপ্রতিষ্ঠান (RLS সক্রিয়)
                </p>
              </div>

              <div className="pt-6 space-y-2 border-t border-white/10 mt-4 text-xs">
                <div className="flex justify-between items-center text-blue-100">
                  <span>স্থগিত প্রতিষ্ঠান:</span>
                  <span className="font-mono font-bold text-white">
                    {suspendedTenantsCount.toLocaleString('bn-BD')} টি
                  </span>
                </div>
                <div className="flex justify-between items-center text-blue-100">
                  <span>সক্রিয় ইম্পারসনেশন:</span>
                  <span className="font-mono font-bold text-white">
                    {activeImpersonationsCount.toLocaleString('bn-BD')} টি
                  </span>
                </div>
                <div className="flex justify-between items-center text-blue-100">
                  <span>বকেয়া ইনভয়েস:</span>
                  <span className="font-mono font-bold text-white">৳ {dueVolumeBDT}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Institution Types
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-4">ধরনভিত্তিক নিবন্ধিত প্রতিষ্ঠান</p>

                <div className="space-y-3 text-xs">
                  {typeDistribution.map((d) => (
                    <div key={d.key} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600">
                        <span>{d.label}</span>
                        <span className="font-mono font-bold text-slate-800">
                          {d.count.toLocaleString('bn-BD')} টি
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${d.color} rounded-full`}
                          style={{
                            width: `${d.count > 0 ? Math.max(8, Math.round((d.count / maxTypeCount) * 100)) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Recent Applications Table & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Recent Applications Table ("Recent Sell Product" Style) */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm">
            <div className="flex items-center justify-between pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Recent Applications</h3>
                <p className="text-[11px] text-slate-400">নতুন শিক্ষাপ্রতিষ্ঠান আবেদন কিউ</p>
              </div>
              <button
                type="button"
                className="w-8 h-8 rounded-lg hover:bg-slate-50 text-slate-400 hover:text-slate-600 flex items-center justify-center font-bold"
              >
                &bull;&bull;&bull;
              </button>
            </div>

            {/* Clean Data Table */}
            <div className="overflow-x-auto -mx-6 px-6">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="pb-3 font-semibold">No</th>
                    <th className="pb-3 font-semibold">Date</th>
                    <th className="pb-3 font-semibold">Institution</th>
                    <th className="pb-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {recentApplications.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                        {isLoadingApps
                          ? 'লাইভ আবেদন লোড হচ্ছে...'
                          : 'কোনো সাম্প্রতিক আবেদন পাওয়া যায়নি।'}
                      </td>
                    </tr>
                  ) : (
                    recentApplications.map((app) => (
                      <tr key={app.no} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 font-mono text-slate-400 text-[11px]">{app.no}</td>
                        <td className="py-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {app.date}
                        </td>
                        <td className="py-3 max-w-[140px] truncate">
                          <span className="font-bold text-slate-900 block truncate">
                            {app.name}
                          </span>
                          <span className="text-[10px] text-slate-400 block">{app.district}</span>
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${app.statusColor}`}
                          >
                            {app.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              {isLoadingApps ? (
                <span className="text-[11px] text-slate-400 font-medium">
                  লাইভ আবেদন লোড হচ্ছে...
                </span>
              ) : (
                <span className="text-[11px] text-slate-400 font-medium">
                  মোট {totalApplicationsCount.toLocaleString('bn-BD')} টি আবেদন তালিকাভুক্ত
                </span>
              )}
              <Link
                href="/platform/onboarding?tab=applications"
                className="text-xs text-blue-600 hover:text-blue-700 font-bold inline-flex items-center space-x-1 rtl:space-x-reverse"
              >
                <span>সব আবেদন ও অনুমোদন</span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>

          {/* Recent Activity Stream ("Recent Activity" in image) */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Recent Activity</h3>
                <p className="text-[11px] text-slate-400">লাইভ প্ল্যাটফর্ম অডিট ও অপারেশনাল লগ</p>
              </div>
              <button
                type="button"
                className="w-8 h-8 rounded-lg hover:bg-slate-50 text-slate-400 hover:text-slate-600 flex items-center justify-center font-bold"
              >
                &bull;&bull;&bull;
              </button>
            </div>

            <div className="space-y-4 pt-2">
              {recentActivities.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  {isLoadingApps
                    ? 'লাইভ অডিট লগ লোড হচ্ছে...'
                    : 'কোনো সাম্প্রতিক অডিট লগ পাওয়া যায়নি।'}
                </p>
              ) : (
                recentActivities.map((ev, i) => (
                  <div key={ev.id} className="flex space-x-3 rtl:space-x-reverse text-xs">
                    <div className="flex flex-col items-center">
                      <span className={`w-2 h-2 rounded-full ${ev.color} mt-1.5`} />
                      {i < recentActivities.length - 1 && (
                        <span className="w-0.5 flex-1 bg-slate-100 my-1" />
                      )}
                    </div>
                    <div className="flex-1 pb-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">{ev.actor}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{ev.time}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {ev.action}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <Link
                href="/platform/audit"
                className="text-xs text-blue-600 hover:text-blue-700 font-bold inline-flex items-center space-x-1 rtl:space-x-reverse"
              >
                <span>সম্পূর্ণ অডিট ট্রেইল দেখুন</span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
