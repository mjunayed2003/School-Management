'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { formatBdt, toMinorUnitsNumber, type AssetRecord, type RoomBookingRecord } from './types';

interface AssetsSummaryCardsProps {
  loading: boolean;
  totalAssets: number;
  assets: AssetRecord[];
  categoriesCount: number;
  openMaintenanceCount: number;
  remindersCount: number;
  bookings: RoomBookingRecord[];
  expiringAlertsCount: number;
  bi: (en: string, bn: string) => string;
}

export function AssetsSummaryCards({
  loading,
  totalAssets,
  assets,
  categoriesCount,
  openMaintenanceCount,
  remindersCount,
  bookings,
  expiringAlertsCount,
  bi,
}: AssetsSummaryCardsProps) {
  const totalBookValueMinor = assets.reduce(
    (sum, a) => sum + toMinorUnitsNumber(a.currentBookValueMinorUnits ?? a.purchaseCostMinorUnits),
    0,
  );
  const inUseCount = assets.filter((a) => a.status === 'IN_USE').length;
  const underMaintCount = assets.filter((a) => a.status === 'UNDER_MAINTENANCE').length;
  const pendingBookingsCount = bookings.filter((b) => b.status === 'PENDING').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Fixed Assets & Book Value', 'স্থায়ী সম্পদ ও বর্তমান মূল্য')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : formatBdt(totalBookValueMinor)}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {loading
            ? '...'
            : bi(
                `${totalAssets} registered across ${categoriesCount} categories`,
                `${categoriesCount}টি ক্যাটাগরিতে মোট ${totalAssets}টি সম্পদ`,
              )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Active vs Maintenance', 'সক্রিয় ও মেরামতাধীন')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${inUseCount} / ${underMaintCount}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('In active use vs under repair', 'ব্যবহৃত বনাম মেরামতাধীন সম্পদ')}
        </p>
      </div>

      <div
        className={`border rounded-none p-4 ${
          openMaintenanceCount > 0 || expiringAlertsCount > 0
            ? 'bg-amber-50 border-amber-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{bi('Maintenance & Alerts', 'রক্ষণাবেক্ষণ ও সতর্কতা')}</span>
          <AlertTriangleIcon
            className={`w-4 h-4 ${
              openMaintenanceCount > 0 || expiringAlertsCount > 0
                ? 'text-amber-600'
                : 'text-[#2E7D32]'
            }`}
          />
        </div>
        <p
          className={`text-xl font-bold mt-1.5 ${
            openMaintenanceCount > 0 || expiringAlertsCount > 0
              ? 'text-amber-900'
              : 'text-[#2E7D32]'
          }`}
        >
          {loading ? '...' : openMaintenanceCount}
        </p>
        <p className="text-[11px] text-slate-600 mt-1">
          {bi(
            `${remindersCount} due tasks • ${expiringAlertsCount} expiring warranties`,
            `${remindersCount}টি নির্ধারিত কাজ • ${expiringAlertsCount}টি ওয়ারেন্টি মেয়াদ`,
          )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Facility Bookings', 'কক্ষ ও হল বুকিং')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : bookings.length}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(
            `${pendingBookingsCount} pending approval`,
            `${pendingBookingsCount}টি অনুমোদনের অপেক্ষায়`,
          )}
        </p>
      </div>
    </div>
  );
}
