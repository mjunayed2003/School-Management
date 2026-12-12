'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import type { DeviceAnomaly } from './types';

interface DevicesSummaryCardsProps {
  loading: boolean;
  totalDevices: number;
  totalCards: number;
  totalMappings: number;
  anomalies: DeviceAnomaly[];
  totalAnomalies: number;
  bi: (en: string, bn: string) => string;
}

export function DevicesSummaryCards({
  loading,
  totalDevices,
  totalCards,
  totalMappings,
  anomalies,
  totalAnomalies,
  bi,
}: DevicesSummaryCardsProps) {
  const pendingCount = anomalies.filter((a) => !a.status || a.status === 'PENDING_REVIEW').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Registered Terminals', 'নিবন্ধিত টার্মিনাল')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalDevices}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Biometric & RFID gateways', 'বায়োমেট্রিক ও আরএফআইডি গেটওয়ে')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Enrolled RFID Cards', 'নিবন্ধিত আরএফআইডি কার্ড')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalCards}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Keyed-hash smart cards', 'হ্যাশ-সুরক্ষিত স্মার্ট কার্ড')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Biometric PIN Mappings', 'বায়োমেট্রিক পিন ম্যাপিং')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalMappings}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Terminal IDs linked to users', 'ডিভাইস আইডি ও ইউজার লিংক')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Pending Anomalies', 'পর্যালোচনাধীন অ্যানোমালি')}</span>
          <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
        </div>
        <p className="text-xl font-bold text-amber-700 mt-1.5">
          {loading ? '...' : `${pendingCount} / ${totalAnomalies}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Alerts needing staff review', 'অস্বাভাবিক পাঞ্চ সতর্কতা')}
        </p>
      </div>
    </div>
  );
}
