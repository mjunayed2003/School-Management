'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { formatBdt, type DailyRegister } from './types';

interface CanteenRegisterTabProps {
  todayRegister: DailyRegister | null;
  submitting: boolean;
  onOpenRegister: (openingCashMinorUnits: number, notes?: string) => Promise<boolean>;
  onCloseRegister: (
    registerId: string,
    closingCashActualMinorUnits: number,
    notes?: string,
  ) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function CanteenRegisterTab({
  todayRegister,
  submitting,
  onOpenRegister,
  onCloseRegister,
  bi,
}: CanteenRegisterTabProps) {
  const [openingCashBdt, setOpeningCashBdt] = useState('1000');
  const [closingCashBdt, setClosingCashBdt] = useState('');
  const [notes, setNotes] = useState('');

  const submitOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onOpenRegister(
      Math.max(0, Math.round((Number(openingCashBdt) || 0) * 100)),
      notes.trim() || undefined,
    );
    if (ok) setNotes('');
  };

  const submitClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayRegister?.id) return;
    const ok = await onCloseRegister(
      todayRegister.id,
      Math.max(0, Math.round((Number(closingCashBdt) || 0) * 100)),
      notes.trim() || undefined,
    );
    if (ok) {
      setClosingCashBdt('');
      setNotes('');
    }
  };

  return (
    <div className="bg-white p-5 rounded-none border border-slate-200 space-y-5">
      <div className="border-b border-slate-100 pb-2">
        <h2 className="text-sm font-bold text-slate-900">
          {bi("Today's Daily Cash Register", 'আজকের দৈনিক ক্যাশ রেজিস্টার')}
        </h2>
      </div>

      {!todayRegister ? (
        <Can anyPermissions={['canteen.manage', 'canteen.pos', 'canteen.sell']}>
          <form onSubmit={submitOpen} className="space-y-3 max-w-md">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Opening Cash Balance (BDT) *', 'শুরুর নগদ টাকা (BDT) *')}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={openingCashBdt}
                onChange={(e) => setOpeningCashBdt(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Opening Notes (Optional)', 'নোট (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Open Today Register', 'আজকের রেজিস্টার খুলুন')}
            </button>
          </form>
        </Can>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Status', 'স্ট্যাটাস')}
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">{todayRegister.status}</p>
            </div>
            <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Opening Cash', 'শুরুর নগদ')}
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {formatBdt(todayRegister.openingCashMinorUnits)}
              </p>
            </div>
            <div className="p-4 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/30">
              <span className="text-xs text-[#2E7D32] font-semibold">
                {bi('Cash Sales', 'নগদ বিক্রয়')}
              </span>
              <p className="text-lg font-bold text-[#2E7D32] mt-1">
                {formatBdt(todayRegister.totalCashSalesMinorUnits)}
              </p>
            </div>
            <div className="p-4 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/30">
              <span className="text-xs text-[#2E7D32] font-semibold">
                {bi('Wallet Sales', 'ওয়ালেট বিক্রয়')}
              </span>
              <p className="text-lg font-bold text-[#2E7D32] mt-1">
                {formatBdt(todayRegister.totalWalletSalesMinorUnits)}
              </p>
            </div>
          </div>

          {todayRegister.status === 'CLOSED' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 font-semibold">
                  {bi('Actual Closing Cash', 'হাতে থাকা নগদ')}
                </span>
                <p className="text-base font-bold text-slate-900 mt-1">
                  {formatBdt(todayRegister.closingCashActualMinorUnits)}
                </p>
              </div>
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 font-semibold">
                  {bi('Net Revenue', 'নিট আয়')}
                </span>
                <p className="text-base font-bold text-[#2E7D32] mt-1">
                  {formatBdt(todayRegister.netRevenueMinorUnits)}
                </p>
              </div>
              <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 font-semibold">
                  {bi('Cash Discrepancy', 'নগদ পার্থক্য')}
                </span>
                <p className="text-base font-bold text-slate-900 mt-1">
                  {formatBdt(todayRegister.cashDiscrepancyMinorUnits)}
                </p>
              </div>
            </div>
          )}

          {todayRegister.status === 'OPEN' && (
            <Can anyPermissions={['canteen.manage']}>
              <form onSubmit={submitClose} className="space-y-3 max-w-md pt-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Actual Closing Cash Counted (BDT) *', 'হাতে থাকা নগদ টাকা (BDT) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={closingCashBdt}
                    onChange={(e) => setClosingCashBdt(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Closing Notes (Optional)', 'ক্লোজিং নোট (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-none bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Close Daily Register', 'রেজিস্টার বন্ধ করুন')}
                </button>
              </form>
            </Can>
          )}
        </div>
      )}
    </div>
  );
}
