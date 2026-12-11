'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import type { InventoryItem, InventoryStore, StockTransaction } from './types';

interface InventoryStockTabProps {
  stores: InventoryStore[];
  items: InventoryItem[];
  transactions: StockTransaction[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  storeFilter: string;
  typeFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStoreFilterChange: (val: string) => void;
  onTypeFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onRecordStock: (payload: {
    mode: 'in' | 'out' | 'adjust';
    storeId: string;
    itemId: string;
    quantity: number;
    unitCostMinorUnits?: number;
    reason: string;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function InventoryStockTab({
  stores,
  items,
  transactions,
  loading,
  submitting,
  searchQuery,
  storeFilter,
  typeFilter,
  onSearchQueryChange,
  onStoreFilterChange,
  onTypeFilterChange,
  onApplyFilters,
  onRecordStock,
  bi,
}: InventoryStockTabProps) {
  const [mode, setMode] = useState<'in' | 'out' | 'adjust'>('in');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [qty, setQty] = useState('10');
  const [costBdt, setCostBdt] = useState('');
  const [reason, setReason] = useState('');

  const effectiveStoreId = selectedStoreId || stores[0]?.id || '';
  const effectiveItemId = selectedItemId || items[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveStoreId || !effectiveItemId || !reason.trim()) return;
    const numericQty = Number(qty) || 0;
    const ok = await onRecordStock({
      mode,
      storeId: effectiveStoreId,
      itemId: effectiveItemId,
      quantity: mode === 'adjust' ? Math.trunc(numericQty) : Math.max(1, Math.trunc(numericQty)),
      ...(mode === 'in' && costBdt
        ? { unitCostMinorUnits: Math.round(Number(costBdt) * 100) }
        : {}),
      reason: reason.trim(),
    });
    if (ok) {
      setReason('');
      setCostBdt('');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['inventory.manage', 'inventory.approve']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Record Stock Movement', 'স্টক ইন / আউট / সমন্বয় এন্ট্রি করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Atomic concurrency-safe stock updates prevent negative inventory.',
                  'নিরাপদ স্টক ইন, স্টক আউট এবং অডিট সমন্বয় রেকর্ড করুন।',
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode('in');
                  if (Number(qty) <= 0) setQty('10');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-none border cursor-pointer ${
                  mode === 'in'
                    ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {bi('Stock IN (+)', 'স্টক ইন (+)')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('out');
                  if (Number(qty) <= 0) setQty('5');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-none border cursor-pointer ${
                  mode === 'out'
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {bi('Stock OUT (-)', 'স্টক আউট (-)')}
              </button>
              <Can anyPermissions={['inventory.approve']}>
                <button
                  type="button"
                  onClick={() => setMode('adjust')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-none border cursor-pointer ${
                    mode === 'adjust'
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {bi('Audit Adjustment (+/-)', 'অডিট সমন্বয় (+/-)')}
                </button>
              </Can>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Store *', 'স্টোর নির্বাচন করুন *')}
              </label>
              <select
                required
                value={effectiveStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className={INPUT_CLASS}
              >
                {stores.length === 0 ? (
                  <option value="">{bi('Create a store first', 'আগে স্টোর তৈরি করুন')}</option>
                ) : (
                  stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Item *', 'আইটেম নির্বাচন করুন *')}
              </label>
              <select
                required
                value={effectiveItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className={INPUT_CLASS}
              >
                {items.length === 0 ? (
                  <option value="">{bi('Add an item first', 'আগে আইটেম যোগ করুন')}</option>
                ) : (
                  items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.sku})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {mode === 'adjust'
                  ? bi('Quantity Delta (+/-) *', 'সমন্বয় পরিমাণ (+/-) *')
                  : bi('Quantity *', 'পরিমাণ *')}
              </label>
              <input
                type="number"
                min={mode === 'adjust' ? undefined : '1'}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            {mode === 'in' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Unit Cost (BDT, Optional)', 'একক মূল্য (টাকা, ঐচ্ছিক)')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={costBdt}
                  onChange={(e) => setCostBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            )}
            <div className={mode === 'in' ? 'sm:col-span-2' : 'sm:col-span-3'}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Reason / Reference *', 'কারণ / রেফারেন্স *')}
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={bi(
                  'e.g. Monthly purchase / Exam paper issuance / Cycle count discrepancy',
                  'যেমন: মাসিক ক্রয় / পরীক্ষার কাগজ ইস্যু / অডিট সমন্বয়',
                )}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !effectiveStoreId || !effectiveItemId}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {mode === 'in'
              ? bi('Record Stock IN', 'স্টক ইন সংরক্ষণ করুন')
              : mode === 'out'
                ? bi('Record Stock OUT', 'স্টক আউট সংরক্ষণ করুন')
                : bi('Apply Adjustment', 'সমন্বয় সংরক্ষণ করুন')}
          </button>
        </form>
      </Can>

      {/* Immutable Stock Transactions Ledger */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Stock Transaction Ledger (${transactions.length})`,
              `স্টক লেনদেনের ইতিহাস (${transactions.length})`,
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search item, SKU, or reason...', 'আইটেম, SKU বা কারণ খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-48 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={storeFilter}
              onChange={(e) => onStoreFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Stores', 'সব স্টোর')}</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => onTypeFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Types', 'সব ধরন')}</option>
              <option value="STOCK_IN">STOCK_IN</option>
              <option value="STOCK_OUT">STOCK_OUT</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
              <option value="ISSUE_DEPARTMENT">ISSUE_DEPARTMENT</option>
              <option value="CANTEEN_CONSUMPTION">CANTEEN_CONSUMPTION</option>
            </select>
            <button
              type="button"
              onClick={onApplyFilters}
              className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer"
            >
              {bi('Search', 'খুঁজুন')}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('Loading transactions...', 'লোড হচ্ছে...')}
          </p>
        ) : transactions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No stock transactions recorded yet.', 'এখনও কোনো স্টক লেনদেন হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Date', 'তারিখ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Item', 'আইটেম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Store', 'স্টোর')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Qty Change', 'পরিবর্তন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Balance', 'ব্যালেন্স')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const txType = tx.type || tx.transactionType || '-';
                  return (
                    <tr key={tx.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {tx.createdAt ? String(tx.createdAt).split('T')[0] : '-'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                            txType === 'STOCK_IN'
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : txType === 'ADJUSTMENT'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {txType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {tx.item?.name || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{tx.store?.name || '-'}</td>
                      <td
                        className={`py-2.5 px-3 font-mono font-bold ${
                          tx.quantity >= 0 ? 'text-[#2E7D32]' : 'text-rose-700'
                        }`}
                      >
                        {tx.quantity >= 0 ? `+${tx.quantity}` : tx.quantity}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">
                        {tx.balanceAfter ?? '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{tx.reason || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
