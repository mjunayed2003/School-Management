'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BTN_CLASS,
  type WalletLedgerEntry,
} from './types';

export interface TopupPayload {
  amountBDT: number;
  method: 'BKASH' | 'NAGAD' | 'BANK';
  referenceId?: string;
}

interface WalletTabProps {
  walletBalancePoisha: number;
  ledgerHistory: WalletLedgerEntry[];
  isTopupLoading: boolean;
  numberLocale: string;
  bi: (en: string, bn: string) => string;
  onTopup: (payload: TopupPayload) => Promise<boolean>;
}

export function WalletTab({
  walletBalancePoisha,
  ledgerHistory,
  isTopupLoading,
  numberLocale,
  bi,
  onTopup,
}: WalletTabProps) {
  const [topupAmountBDT, setTopupAmountBDT] = useState('1000');
  const [topupMethod, setTopupMethod] = useState<'BKASH' | 'NAGAD' | 'BANK'>('BKASH');
  const [topupRef, setTopupRef] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number.parseFloat(topupAmountBDT);
    const ok = await onTopup({
      amountBDT: amountNum,
      method: topupMethod,
      ...(topupRef.trim() ? { referenceId: topupRef.trim() } : {}),
    });
    if (ok) {
      setTopupRef('');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Wallet Balance Card */}
      <div className="p-6 bg-[#2E7D32] text-white border border-[#256628] rounded-none space-y-4">
        <span className="text-xs uppercase tracking-wider text-emerald-100 font-semibold block">
          {bi('Institution Prepaid Balance', 'প্রতিষ্ঠান প্রিপেইড ব্যালেন্স')}
        </span>
        <p className="text-3xl font-mono font-bold text-white" data-testid="wallet-balance-value">
          ৳{' '}
          {(walletBalancePoisha / 100).toLocaleString(numberLocale, {
            minimumFractionDigits: 2,
          })}
        </p>
        <div className="pt-3 border-t border-white/20 text-xs text-emerald-50 space-y-1">
          <p>
            {bi('Estimated SMS capacity:', 'আনুমানিক এসএমএস পাঠানো সম্ভব:')}{' '}
            <span className="font-bold text-white font-mono">
              ~{Math.floor(walletBalancePoisha / 35)} {bi('msgs', 'টি')}
            </span>{' '}
            {bi('(0.35 BDT/msg)', '(৩৫ পয়সা/বার্তা)')}
          </p>
          <p className="text-[10px] text-emerald-100/80">
            {bi(
              'Wallet transactions are protected by an immutable ledger',
              'ওয়ালেট লেনদেন অপরিবর্তনীয় লেজার দ্বারা সুরক্ষিত',
            )}
          </p>
        </div>
      </div>

      {/* Topup Form */}
      <div className={`${CARD_CLASS} lg:col-span-2 p-5 space-y-4`}>
        <h2 className="text-sm font-bold text-slate-900">
          {bi('Wallet Top-up (Recharge)', 'ওয়ালেট টপ-আপ (Recharge)')}
        </h2>
        <Can
          permission="wallet.manage"
          fallback={
            <p className="text-xs text-slate-500">
              {bi('You do not have permission to top up.', 'টপ-আপ করার অনুমতি নেই।')}
            </p>
          }
        >
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label htmlFor="topupAmountBDT" className={LABEL_CLASS}>
                {bi('Recharge Amount (BDT)', 'রিচার্জের পরিমাণ (BDT)')}
              </label>
              <input
                id="topupAmountBDT"
                type="number"
                min="1"
                required
                value={topupAmountBDT}
                onChange={(e) => setTopupAmountBDT(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="topupMethod" className={LABEL_CLASS}>
                {bi('Payment Method', 'পেমেন্ট মাধ্যম')}
              </label>
              <select
                id="topupMethod"
                value={topupMethod}
                onChange={(e) => setTopupMethod(e.target.value as typeof topupMethod)}
                className={INPUT_CLASS}
              >
                <option value="BKASH">
                  {bi('bKash Online Payment', 'বিকাশ অনলাইন (bKash Payment)')}
                </option>
                <option value="NAGAD">{bi('Nagad Payment', 'নগদ পেমেন্ট (Nagad Payment)')}</option>
                <option value="BANK">{bi('Bank Fund Transfer', 'ব্যাংক ফান্ড ট্রান্সফার')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="topupRef" className={LABEL_CLASS}>
                {bi('Reference / TrxID (Optional)', 'রেফারেন্স / ট্রানজেকশন আইডি')}
              </label>
              <input
                id="topupRef"
                value={topupRef}
                onChange={(e) => setTopupRef(e.target.value)}
                placeholder="TRX-2026-001"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end pt-1">
              <button
                type="submit"
                disabled={isTopupLoading}
                className={PRIMARY_BTN_CLASS}
                data-testid="wallet-topup-submit-btn"
              >
                {isTopupLoading
                  ? bi('Processing...', 'প্রক্রিয়াধীন...')
                  : bi('Complete Recharge', 'রিচার্জ সম্পন্ন করুন')}
              </button>
            </div>
          </form>
        </Can>
      </div>

      {/* Wallet Ledger History */}
      <div className={`${CARD_CLASS} lg:col-span-3 overflow-hidden`}>
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Recent Wallet Ledger Entries', 'সাম্প্রতিক ওয়ালেট লেজার রেকর্ডসমূহ')}
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {bi(`Total ${ledgerHistory.length}`, `মোট ${ledgerHistory.length}টি`)}
          </span>
        </div>
        <div className="overflow-x-auto">
          {ledgerHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {bi('No wallet transactions recorded yet.', 'এখনো কোনো ওয়ালেট লেনদেন রেকর্ড নেই।')}
            </p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{bi('Date', 'তারিখ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Amount', 'পরিমাণ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Description', 'বিবরণ')}</th>
                  <th className="py-2.5 px-4 font-semibold">{bi('Reference', 'রেফারেন্স')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerHistory.map((t) => (
                  <tr key={t.id} className="hover:bg-[#EDF7EE]/50">
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {new Date(t.createdAt).toLocaleString(numberLocale, {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 border ${
                          t.type === 'CREDIT' || t.type === 'REFUND'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                      ৳{' '}
                      {(t.amountPoisha / 100).toLocaleString(numberLocale, {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{t.description}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{t.referenceId || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
