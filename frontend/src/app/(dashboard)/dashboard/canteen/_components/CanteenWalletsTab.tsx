'use client';

import React, { useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  resolveWalletId,
  toMinorUnitsNumber,
  type StudentOption,
  type WalletSummary,
} from './types';

interface CanteenWalletsTabProps {
  students: StudentOption[];
  selectedStudentId: string;
  onSelectStudentId: (id: string) => void;
  studentWallet: WalletSummary | null;
  loadingWallet: boolean;
  submitting: boolean;
  onCreateWallet: (studentId: string) => Promise<boolean>;
  onTopupWallet: (walletId: string, amountMinorUnits: number, reason: string) => Promise<boolean>;
  onUpdateLimit: (walletId: string, dailyLimitMinorUnits: number) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function CanteenWalletsTab({
  students,
  selectedStudentId,
  onSelectStudentId,
  studentWallet,
  loadingWallet,
  submitting,
  onCreateWallet,
  onTopupWallet,
  onUpdateLimit,
  bi,
}: CanteenWalletsTabProps) {
  const [topupBdt, setTopupBdt] = useState('500');
  const [topupReason, setTopupReason] = useState('Cash counter recharge');
  const [dailyLimitBdt, setDailyLimitBdt] = useState('200');

  useEffect(() => {
    if (studentWallet?.dailySpendingLimitMinorUnits !== undefined) {
      if (studentWallet.dailySpendingLimitMinorUnits === null) {
        setDailyLimitBdt('0');
      } else {
        setDailyLimitBdt(
          String(toMinorUnitsNumber(studentWallet.dailySpendingLimitMinorUnits) / 100),
        );
      }
    }
  }, [studentWallet]);

  const walletId = resolveWalletId(studentWallet);
  const currentBalance =
    studentWallet?.currentBalanceMinorUnits ?? studentWallet?.balanceMinorUnits ?? 0;

  const submitTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletId) return;
    await onTopupWallet(
      walletId,
      Math.max(100, Math.round((Number(topupBdt) || 0) * 100)),
      topupReason.trim() || 'Counter recharge',
    );
  };

  const submitLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletId) return;
    await onUpdateLimit(walletId, Math.max(0, Math.round((Number(dailyLimitBdt) || 0) * 100)));
  };

  return (
    <div className="bg-white p-5 rounded-none border border-slate-200 space-y-5">
      <div className="max-w-md">
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          {bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
        </label>
        <select
          value={selectedStudentId}
          onChange={(e) => onSelectStudentId(e.target.value)}
          className={INPUT_CLASS}
        >
          {students.length === 0 ? (
            <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
          ) : (
            students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
              </option>
            ))
          )}
        </select>
      </div>

      {loadingWallet ? (
        <p className="text-xs text-slate-500">{bi('Checking wallet...', 'ওয়ালেট চেক হচ্ছে...')}</p>
      ) : !studentWallet ? (
        <div className="p-4 rounded-none bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            {bi(
              'This student does not have a canteen prepaid wallet yet.',
              'এই শিক্ষার্থীর এখনও কোনো ক্যান্টিন ওয়ালেট নেই।',
            )}
          </p>
          <Can anyPermissions={['canteen.manage']}>
            <button
              type="button"
              disabled={submitting || !selectedStudentId}
              onClick={() => void onCreateWallet(selectedStudentId)}
              className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer self-start sm:self-auto"
            >
              {bi('Create Wallet', 'ওয়ালেট তৈরি করুন')}
            </button>
          </Can>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Wallet Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/30">
              <span className="text-xs text-[#2E7D32] font-semibold">
                {bi('Current Wallet Balance', 'বর্তমান ব্যালেন্স')}
              </span>
              <p className="text-xl font-bold text-[#2E7D32] mt-1">{formatBdt(currentBalance)}</p>
            </div>
            <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-semibold">
                {bi('Daily Spending Limit', 'দৈনিক খরচের সীমা')}
              </span>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {studentWallet.dailySpendingLimitMinorUnits !== null &&
                studentWallet.dailySpendingLimitMinorUnits !== undefined
                  ? formatBdt(studentWallet.dailySpendingLimitMinorUnits)
                  : bi('Unlimited', 'সীমাহীন')}
              </p>
            </div>
            <div className="p-4 rounded-none bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-semibold">
                {bi('Spent Today', 'আজকের খরচ')}
              </span>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatBdt(studentWallet.todaySpentMinorUnits ?? 0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Can anyPermissions={['canteen.manage', 'wallet.topup']}>
              <form
                onSubmit={submitTopup}
                className="p-4 rounded-none border border-slate-200 space-y-3"
              >
                <h3 className="text-xs font-bold text-slate-900">
                  {bi('Recharge / Top-up Wallet', 'ওয়ালেট রিচার্জ করুন')}
                </h3>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Amount (BDT) *', 'টাকার পরিমাণ (BDT) *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={topupBdt}
                    onChange={(e) => setTopupBdt(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Note / Reference', 'নোট / রেফারেন্স')}
                  </label>
                  <input
                    type="text"
                    value={topupReason}
                    onChange={(e) => setTopupReason(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || !walletId}
                  className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Recharge Wallet', 'রিচার্জ করুন')}
                </button>
              </form>
            </Can>

            <Can anyPermissions={['canteen.manage', 'wallet.limits']}>
              <form
                onSubmit={submitLimit}
                className="p-4 rounded-none border border-slate-200 space-y-3"
              >
                <h3 className="text-xs font-bold text-slate-900">
                  {bi('Set Daily Spending Limit', 'দৈনিক খরচের সীমা সেট করুন')}
                </h3>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Daily Limit (BDT)', 'দৈনিক সীমা (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={dailyLimitBdt}
                    onChange={(e) => setDailyLimitBdt(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || !walletId}
                  className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Update Limit', 'সীমা আপডেট করুন')}
                </button>
              </form>
            </Can>
          </div>
        </div>
      )}
    </div>
  );
}
