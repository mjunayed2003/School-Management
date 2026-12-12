'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface TransportSummaryCardsProps {
  loading: boolean;
  totalRoutes: number;
  totalVehicles: number;
  totalStaff: number;
  totalAssignments: number;
  activeTripsCount: number;
  documentAlertsCount: number;
  bi: (en: string, bn: string) => string;
}

export function TransportSummaryCards({
  loading,
  totalRoutes,
  totalVehicles,
  totalStaff,
  totalAssignments,
  activeTripsCount,
  documentAlertsCount,
  bi,
}: TransportSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Routes & Student Riders', 'রুট ও শিক্ষার্থী রাইডার')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalRoutes}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(`${totalAssignments} assigned students`, `${totalAssignments} জন অ্যাসাইনকৃত শিক্ষার্থী`)}
        </p>
      </div>

      <div
        className={`border rounded-none p-4 ${
          documentAlertsCount > 0 ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{bi('Fleet Vehicles & Compliance', 'গাড়ি ও কাগজপত্রের সতর্কতা')}</span>
          {documentAlertsCount > 0 ? (
            <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
          ) : (
            <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
          )}
        </div>
        <p
          className={`text-xl font-bold mt-1.5 ${
            documentAlertsCount > 0 ? 'text-amber-900' : 'text-[#2E7D32]'
          }`}
        >
          {loading ? '...' : totalVehicles}
        </p>
        <p className="text-[11px] text-slate-600 mt-1">
          {bi(
            documentAlertsCount > 0
              ? `${documentAlertsCount} expiry alerts`
              : 'All documents compliant',
            documentAlertsCount > 0
              ? `${documentAlertsCount}টি মেয়াদোত্তীর্ণ সতর্কতা`
              : 'সব গাড়ির কাগজপত্র হালনাগাদ',
          )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Drivers & Helpers', 'ড্রাইভার ও হেল্পার')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalStaff}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Verified transport staff', 'নিবন্ধিত পরিবহন কর্মী')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Live Trips In Progress', 'চলমান ট্রিপ')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : activeTripsCount}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Active campus bus runs', 'বর্তমানে চলমান বাস ট্রিপ')}
        </p>
      </div>
    </div>
  );
}
