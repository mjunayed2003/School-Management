'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { computeItemStock, type InventoryItem } from './types';

interface InventorySummaryCardsProps {
  loading: boolean;
  totalStores: number;
  totalItems: number;
  items: InventoryItem[];
  totalSuppliers: number;
  pendingPurchasesCount: number;
  lowStockAlertsCount: number;
  bi: (en: string, bn: string) => string;
}

export function InventorySummaryCards({
  loading,
  totalStores,
  totalItems,
  items,
  totalSuppliers,
  pendingPurchasesCount,
  lowStockAlertsCount,
  bi,
}: InventorySummaryCardsProps) {
  const totalStockUnits = items.reduce((sum, item) => sum + computeItemStock(item), 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Stores & Warehouses', 'মোট স্টোর ও গুদাম')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">{loading ? '...' : totalStores}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Active campus storage rooms', 'সক্রিয় ক্যাম্পাস স্টোর')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Catalog Items & Units', 'মোট আইটেম ও স্টক')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : `${totalItems} (${totalStockUnits})`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Total SKUs & units on hand', 'মোট SKU এবং বর্তমান মজুদ')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Suppliers & Requisitions', 'সরবরাহকারী ও ক্রয় অনুরোধ')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : totalSuppliers}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi(
            `${pendingPurchasesCount} pending purchase approvals`,
            `${pendingPurchasesCount}টি অনুমোদনের অপেক্ষায়`,
          )}
        </p>
      </div>

      <div
        className={`border rounded-none p-4 ${
          lowStockAlertsCount > 0 ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{bi('Low Stock Alerts', 'লো-স্টক সতর্কতা')}</span>
          <AlertTriangleIcon
            className={`w-4 h-4 ${lowStockAlertsCount > 0 ? 'text-amber-600' : 'text-[#2E7D32]'}`}
          />
        </div>
        <p
          className={`text-xl font-bold mt-1.5 ${
            lowStockAlertsCount > 0 ? 'text-amber-900' : 'text-[#2E7D32]'
          }`}
        >
          {loading ? '...' : lowStockAlertsCount}
        </p>
        <p className="text-[11px] text-slate-600 mt-1">
          {bi(
            lowStockAlertsCount > 0 ? 'Items at or below reorder limit' : 'All stock healthy',
            lowStockAlertsCount > 0 ? 'পুনরায় অর্ডারের সীমার নিচে আইটেম' : 'সব আইটেমের স্টক স্বাভাবিক',
          )}
        </p>
      </div>
    </div>
  );
}
