'use client';

import React from 'react';
import { CheckCircleIcon, FileTextIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { formatBdt, toMinorUnitsNumber, type DailyRegister, type MenuItem } from './types';

interface CanteenSummaryCardsProps {
  loading: boolean;
  totalMenuItems: number;
  menu: MenuItem[];
  todayRegister: DailyRegister | null;
  totalSalesCount: number;
  bi: (en: string, bn: string) => string;
}

export function CanteenSummaryCards({
  loading,
  totalMenuItems,
  menu,
  todayRegister,
  totalSalesCount,
  bi,
}: CanteenSummaryCardsProps) {
  const availableCount = menu.filter((m) => m.isAvailable !== false).length;
  const totalSalesMinor =
    toMinorUnitsNumber(todayRegister?.totalCashSalesMinorUnits) +
    toMinorUnitsNumber(todayRegister?.totalWalletSalesMinorUnits);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Menu Items (Available)', 'মেনু আইটেম (উপলব্ধ)')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${availableCount} / ${totalMenuItems}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Active cafeteria menu items', 'সক্রিয় ক্যান্টিন খাবারের তালিকা')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi("Today's Register Status", 'আজকের ক্যাশ রেজিস্টার')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : (todayRegister?.status ?? bi('NOT OPENED', 'খোলা হয়নি'))}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {todayRegister
            ? `${bi('Opening:', 'শুরু:')} ${formatBdt(todayRegister.openingCashMinorUnits)}`
            : bi('Open register to track daily cash', 'দৈনিক ক্যাশ হিসাব করতে খুলুন')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi("Today's Register Sales", 'আজকের রেজিস্টার বিক্রয়')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : formatBdt(totalSalesMinor)}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(
            `Cash: ${formatBdt(todayRegister?.totalCashSalesMinorUnits)} • Wallet: ${formatBdt(todayRegister?.totalWalletSalesMinorUnits)}`,
            `নগদ: ${formatBdt(todayRegister?.totalCashSalesMinorUnits)} • ওয়ালেট: ${formatBdt(todayRegister?.totalWalletSalesMinorUnits)}`,
          )}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Total POS Receipts', 'মোট পিওএস রসিদ')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : totalSalesCount}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Recorded cafeteria transactions', 'নিবন্ধিত ক্যান্টিন লেনদেন')}
        </p>
      </div>
    </div>
  );
}
