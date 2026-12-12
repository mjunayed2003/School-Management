'use client';

import React from 'react';
import { XIcon } from '@/components/ui/icons';
import { formatBdt, OUTLINE_BTN_CLASS, PRIMARY_BTN_CLASS, type AssetRecord } from './types';

interface AssetQrModalProps {
  asset: AssetRecord | null;
  onClose: () => void;
  bi: (en: string, bn: string) => string;
}

export function AssetQrModal({ asset, onClose, bi }: AssetQrModalProps) {
  if (!asset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-sm w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Asset Tag & QR Label', 'অ্যাসেট ট্যাগ ও QR লেবেল')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label={bi('Close', 'বন্ধ করুন')}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="border border-dashed border-slate-300 bg-[#EDF7EE]/50 p-4 text-center space-y-1.5">
          <p className="font-mono text-base font-bold text-[#2E7D32] tracking-wide">
            {asset.assetTag}
          </p>
          <p className="text-sm font-bold text-slate-900">{asset.name}</p>
          {asset.nameBn && <p className="text-xs text-slate-600">{asset.nameBn}</p>}
          <p className="text-xs text-slate-500">
            {asset.locationRoomName || asset.locationDescription || '-'}
          </p>
          <p className="text-[11px] text-slate-500 pt-1">
            {bi('Book Value:', 'বর্তমান মূল্য:')}{' '}
            <span className="font-semibold text-slate-800">
              {formatBdt(asset.currentBookValueMinorUnits ?? asset.purchaseCostMinorUnits)}
            </span>
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Close', 'বন্ধ করুন')}
          </button>
          <button type="button" onClick={() => window.print()} className={PRIMARY_BTN_CLASS}>
            {bi('Print Label', 'প্রিন্ট করুন')}
          </button>
        </div>
      </div>
    </div>
  );
}
