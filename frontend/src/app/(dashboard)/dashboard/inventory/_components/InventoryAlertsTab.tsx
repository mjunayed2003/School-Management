'use client';

import React from 'react';
import { CheckCircleIcon } from '@/components/ui/icons';
import type { LowStockAlert } from './types';

interface InventoryAlertsTabProps {
  alerts: LowStockAlert[];
  bi: (en: string, bn: string) => string;
}

export function InventoryAlertsTab({ alerts, bi }: InventoryAlertsTabProps) {
  return (
    <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
      <div className="border-b border-slate-100 pb-2">
        <h2 className="text-sm font-bold text-slate-900">
          {bi(`Low Stock Alerts (${alerts.length})`, `লো-স্টক সতর্কতা তালিকা (${alerts.length})`)}
        </h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          {bi(
            'Active items whose aggregate quantity across stores is at or below reorder threshold.',
            'যেসব আইটেমের মোট মজুদ পুনঃঅর্ডার সীমার সমান বা নিচে রয়েছে।',
          )}
        </p>
      </div>

      {alerts.length === 0 ? (
        <div className="p-4 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/30 text-xs text-[#2E7D32] flex items-center gap-2 font-medium">
          <CheckCircleIcon className="w-4 h-4 shrink-0" />
          {bi(
            'All inventory items are above reorder thresholds.',
            'সব আইটেমের স্টক স্বাভাবিক রয়েছে।',
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a, idx) => {
            const onHand = a.totalQuantityOnHand ?? a.currentStock ?? 0;
            return (
              <div
                key={a.itemId || a.id || idx}
                className="p-4 rounded-none bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-amber-950">
                    {a.name || a.itemName || a.sku}
                    {a.sku ? (
                      <span className="ml-2 font-mono text-[11px] text-amber-800">({a.sku})</span>
                    ) : null}
                  </div>
                  {Array.isArray(a.storesWithStock) && a.storesWithStock.length > 0 && (
                    <div className="text-[11px] text-amber-800 mt-1">
                      {a.storesWithStock
                        .map((st) => `${st.storeName}: ${st.quantityOnHand}`)
                        .join(' • ')}
                    </div>
                  )}
                </div>
                <span className="font-mono font-bold text-rose-700 whitespace-nowrap">
                  {bi('On Hand', 'মজুদ')}: {onHand} {a.unit || ''} / {bi('Threshold', 'সীমা')}:{' '}
                  {a.reorderThreshold ?? 0}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
