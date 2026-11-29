'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';

interface LiveApplicationItem {
  id: string;
  nameBn: string;
  nameEn: string;
  institutionType: string;
  district: string;
  studentCountEstimate?: number;
  contactName?: string;
  contactRole?: string;
  preferredPlan?: string;
  status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'REJECTED' | 'SPAM';
  createdAt: string;
}

interface DisplayApplicationRow {
  no: string;
  date: string;
  name: string;
  type: string;
  district: string;
  status: string;
  statusColor: string;
}

export default function PlatformOverviewPage() {
  // Integer poisha for payment volume to guarantee no float arithmetic
  const totalVolumePoisha = 1450000000n; // 14,500,000.00 BDT
  const formattedVolumeBDT = (Number(totalVolumePoisha) / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const [totalInstitutionsCount, setTotalInstitutionsCount] = useState<number>(42);
  const [totalApplicationsCount, setTotalApplicationsCount] = useState<number>(128);
  const [isLoadingApps, setIsLoadingApps] = useState<boolean>(false);

  // Monthly stacked activity data for the chart (Jan through Sep as shown in the design image)
  const monthlyData = [
    { month: 'Jan', bluePct: 45, orangePct: 25 },
    { month: 'Feb', bluePct: 60, orangePct: 30 },
    { month: 'Mar', bluePct: 75, orangePct: 35 },
    { month: 'Apr', bluePct: 50, orangePct: 20 },
    { month: 'May', bluePct: 65, orangePct: 40 },
    { month: 'Jun', bluePct: 80, orangePct: 45 },
    { month: 'Jul', bluePct: 55, orangePct: 30 },
    { month: 'Aug', bluePct: 70, orangePct: 35 },
    { month: 'Sep', bluePct: 90, orangePct: 50 },
  ];

  // Fallback initial applications matching the "Recent Sell Product" table in design
  const [recentApplications, setRecentApplications] = useState<DisplayApplicationRow[]>([
    {
      no: '1',
      date: '28 Nov, 2026',
      name: 'রংপুর ক্যাডেট একাডেমি',
      type: 'SCHOOL',
      district: 'রংপুর',
      status: 'Ready',
      statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    },
    {
      no: '2',
      date: '27 Nov, 2026',
      name: 'দারুল উলুম কামিল মাদ্রাসা',
      type: 'MADRASA',
      district: 'সিলেট',
      status: 'Pending',
      statusColor: 'bg-amber-50 text-amber-600 border-amber-200',
    },
    {
      no: '3',
      date: '26 Nov, 2026',
      name: 'আইডিয়াল কলেজিয়েট স্কুল',
      type: 'COLLEGE',
      district: 'ঢাকা',
      status: 'Ready',
      statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    },
    {
      no: '4',
      date: '25 Nov, 2026',
      name: 'শাহ মখদুম পলিটেকনিক',
      type: 'POLYTECHNIC',
      district: 'রাজশাহী',
      status: 'Contacted',
      statusColor: 'bg-blue-50 text-blue-600 border-blue-200',
    },
    {
      no: '5',
      date: '24 Nov, 2026',
      name: 'লিটল স্টার কিন্ডারগার্টেন',
      type: 'KG',
      district: 'চট্টগ্রাম',
      status: 'Ready',
      statusColor: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    },
  ]);

  // Fetch live applications & tenants dynamically
  useEffect(() => {
    let isMounted = true;

    async function loadLiveData() {
      setIsLoadingApps(true);
      try {
        // 1. Fetch live prospective applications (skipAuthRefresh prevents redirect loop if not yet logged into backend)
        const appsRes = await apiClient.get<{
          items: LiveApplicationItem[];
          pagination: { total: number };
        }>('/api/v1/platform/applications?limit=5', { skipAuthRefresh: true });

        if (isMounted && appsRes?.items && appsRes.items.length > 0) {
          const mappedRows: DisplayApplicationRow[] = appsRes.items.map((app, index) => {
            let statusLabel = 'Pending';
            let statusColor = 'bg-amber-50 text-amber-600 border-amber-200';

            if (app.status === 'APPROVED') {
              statusLabel = 'Approved';
              statusColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
            } else if (app.status === 'CONTACTED') {
              statusLabel = 'Contacted';
              statusColor = 'bg-blue-50 text-blue-600 border-blue-200';
            } else if (app.status === 'REJECTED') {
              statusLabel = 'Rejected';
              statusColor = 'bg-rose-50 text-rose-600 border-rose-200';
            } else if (app.status === 'SPAM') {
              statusLabel = 'Spam';
              statusColor = 'bg-slate-100 text-slate-600 border-slate-200';
            }

            const formattedDate = new Date(app.createdAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'Asia/Dhaka',
            });

            return {
              no: String(index + 1),
              date: formattedDate,
              name: app.nameBn || app.nameEn,
              type: app.institutionType,
              district: app.district || 'ঢাকা',
              status: statusLabel,
              statusColor,
            };
          });

          setRecentApplications(mappedRows);
          if (appsRes.pagination?.total) {
            setTotalApplicationsCount(appsRes.pagination.total);
          }
        }
      } catch (err) {
        // Fallback gracefully if offline / unauthenticated
        console.warn('[Platform Dashboard] Could not load live applications:', err);
      } finally {
        if (isMounted) setIsLoadingApps(false);
      }

      // 2. Fetch live tenant counts
      try {
        const tenantsRes = await apiClient.get<{
          items: unknown[];
          pagination: { total: number };
        }>('/api/v1/platform/tenants?limit=1', { skipAuthRefresh: true });

        if (isMounted && tenantsRes?.pagination?.total) {
          setTotalInstitutionsCount(tenantsRes.pagination.total);
        }
      } catch {
        // Keep fallback count
      }
    }

    loadLiveData();

    return () => {
      isMounted = false;
    };
  }, []);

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
            <p className="text-[10px] text-slate-400 font-medium">৪০ সক্রিয় &bull; ২ অনবোর্ডিং</p>
          </div>
          {/* SVG Smooth Sparkline Wave */}
          <div className="mt-4 -mx-5 -mb-5 h-12 overflow-hidden pointer-events-none">
            <svg viewBox="0 0 200 45" className="w-full h-full preserve-3d" preserveAspectRatio="none">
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
            <p className="text-2xl font-black text-slate-900 tracking-tight pt-1">১৮,৫৪০ জন</p>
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
          {/* Monthly User Active Card (Stacked Bar Chart) */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm">
            <div className="flex items-center justify-between pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Monthly User Active</h3>
                <p className="text-[11px] text-slate-400">প্রতিষ্ঠান ও শিক্ষার্থী বৃদ্ধির মাসিক অনুপাত</p>
              </div>
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                {/* Chart Legend matching image */}
                <div className="flex items-center space-x-3 text-xs font-semibold text-slate-500">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                    <span>মাদ্রাসা ও কেজি</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                    <span>স্কুল ও কলেজ</span>
                  </span>
                </div>
                <button
                  type="button"
                  className="w-8 h-8 rounded-lg hover:bg-slate-50 text-slate-400 hover:text-slate-600 flex items-center justify-center font-bold"
                >
                  &bull;&bull;&bull;
                </button>
              </div>
            </div>

            {/* Visual Stacked Bar Chart */}
            <div className="pt-6 pb-2">
              <div className="h-56 flex items-end justify-between gap-3 px-2">
                {monthlyData.map((d) => (
                  <div key={d.month} className="flex-1 flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="w-full max-w-[28px] h-44 flex flex-col justify-end items-center bg-slate-50 rounded-md overflow-hidden relative transition-all group-hover:bg-slate-100">
                      {/* Top Orange Segment */}
                      <div
                        className="w-full bg-amber-500 rounded-t-sm transition-all"
                        style={{ height: `${d.orangePct}%` }}
                      />
                      {/* Bottom Blue Segment */}
                      <div
                        className="w-full bg-blue-600 transition-all"
                        style={{ height: `${d.bluePct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-800 transition-colors">
                      {d.month}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sub-grid: Performance Card & Heat Map */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Performance Card (Royal Blue Styled Card from Design) */}
            <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white rounded-2xl p-6 shadow-md shadow-blue-500/20 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
              <div>
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Performance</span>
                  <button type="button" className="text-blue-200 hover:text-white font-bold">
                    &bull;&bull;&bull;
                  </button>
                </div>
                <p className="text-3xl font-black tracking-tight font-mono">৯৯.৯৮%</p>
                <p className="text-xs text-blue-100 font-medium pt-1">সিস্টেম আপটাইম ও আরএলএস নিরাপত্তা</p>
              </div>

              <div className="pt-6 space-y-2 border-t border-white/10 mt-4 text-xs">
                <div className="flex justify-between items-center text-blue-100">
                  <span>গড় লেটেন্সি:</span>
                  <span className="font-mono font-bold text-white">৪২ মি.সে.</span>
                </div>
                <div className="flex justify-between items-center text-blue-100">
                  <span>ডাটাবেজ কানেকশন পুল:</span>
                  <span className="font-mono font-bold text-white">১৮ / ৬০ ক্যাপাসিটি</span>
                </div>
              </div>
            </div>

            {/* Heat Map Card (District / Division Distribution) */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Heat Map</span>
                  <button type="button" className="text-slate-400 hover:text-slate-600 font-bold">
                    &bull;&bull;&bull;
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mb-4">বিভাগভিত্তিক টেন্যান্ট ঘনত্ব</p>

                {/* Density Bar Rows */}
                <div className="space-y-3 text-xs">
                  {[
                    { name: 'ঢাকা বিভাগ', pct: 85, count: '১৮ টি', color: 'bg-blue-600' },
                    { name: 'চট্টগ্রাম বিভাগ', pct: 60, count: '১০ টি', color: 'bg-blue-500' },
                    { name: 'রাজশাহী বিভাগ', pct: 40, count: '৬ টি', color: 'bg-blue-400' },
                    { name: 'সিলেট ও রংপুর', pct: 30, count: '৮ টি', color: 'bg-blue-300' },
                  ].map((d) => (
                    <div key={d.name} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600">
                        <span>{d.name}</span>
                        <span className="font-mono font-bold text-slate-800">{d.count}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${d.color} rounded-full`} style={{ width: `${d.pct}%` }} />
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
                  {recentApplications.map((app) => (
                    <tr key={app.no} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 font-mono text-slate-400 text-[11px]">{app.no}</td>
                      <td className="py-3 text-[11px] text-slate-500 whitespace-nowrap">{app.date}</td>
                      <td className="py-3 max-w-[140px] truncate">
                        <span className="font-bold text-slate-900 block truncate">{app.name}</span>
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
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              {isLoadingApps ? (
                <span className="text-[11px] text-slate-400 font-medium">লাইভ আবেদন লোড হচ্ছে...</span>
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
              {[
                {
                  time: '10:00 PM',
                  actor: 'Super Admin',
                  action: 'রংপুর ক্যাডেট একাডেমি আবেদন অনুমোদন ও টেন্যান্ট প্রোভিশন করেছেন।',
                  type: 'PROVISION',
                  color: 'bg-emerald-500',
                },
                {
                  time: '08:45 PM',
                  actor: 'Billing Gateway',
                  action: 'ঢাকা আইডিয়াল স্কুলের মাসিক ফি ইনভয়েস সফলভাবে রিকনসাইল হয়েছে।',
                  type: 'BILLING',
                  color: 'bg-blue-500',
                },
                {
                  time: '06:15 PM',
                  actor: 'System Bot',
                  action: 'দারুল উলুম কামিল মাদ্রাসার কারিকুলাম ও হিফজ মডিউল টেমপ্লেট বাইন্ড সম্পন্ন।',
                  type: 'SYSTEM',
                  color: 'bg-purple-500',
                },
                {
                  time: '04:30 PM',
                  actor: 'IoT Push',
                  action: 'বায়োমেট্রিক উপস্থিতি গেটওয়ে ইভেন্ট পুশ সিঙ্ক সফল (১০৪টি রেকর্ড)।',
                  type: 'DEVICE',
                  color: 'bg-amber-500',
                },
              ].map((ev, i) => (
                <div key={i} className="flex space-x-3 rtl:space-x-reverse text-xs">
                  <div className="flex flex-col items-center">
                    <span className={`w-2 h-2 rounded-full ${ev.color} mt-1.5`} />
                    {i < 3 && <span className="w-0.5 flex-1 bg-slate-100 my-1" />}
                  </div>
                  <div className="flex-1 pb-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{ev.actor}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{ev.time}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{ev.action}</p>
                  </div>
                </div>
              ))}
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
