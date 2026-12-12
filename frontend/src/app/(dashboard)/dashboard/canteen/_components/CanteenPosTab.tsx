'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  toMinorUnitsNumber,
  type CanteenSale,
  type DailyRegister,
  type MenuItem,
  type StudentOption,
} from './types';

interface CanteenPosTabProps {
  menu: MenuItem[];
  students: StudentOption[];
  sales: CanteenSale[];
  todayRegister: DailyRegister | null;
  loading: boolean;
  submitting: boolean;
  busySaleId: string | null;
  searchQuery: string;
  statusFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onProcessSale: (payload: {
    paymentMethod: 'CASH' | 'WALLET_QR' | 'WALLET_RFID';
    studentId?: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    dailyRegisterId?: string;
  }) => Promise<boolean>;
  onRefundSale: (saleId: string, reason: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function CanteenPosTab({
  menu,
  students,
  sales,
  todayRegister,
  loading,
  submitting,
  busySaleId,
  searchQuery,
  statusFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onApplyFilters,
  onProcessSale,
  onRefundSale,
  bi,
}: CanteenPosTabProps) {
  const availableItems = menu.filter((m) => m.isAvailable !== false);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [qty, setQty] = useState('1');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'WALLET_QR' | 'WALLET_RFID'>('CASH');
  const [studentId, setStudentId] = useState('');

  const effectiveItemId = selectedItemId || availableItems[0]?.id || '';
  const effectiveStudentId = studentId || students[0]?.id || '';
  const selectedItem = availableItems.find((i) => i.id === effectiveItemId);
  const numericQty = Math.max(1, Math.trunc(Number(qty) || 1));
  const computedTotalMinor = selectedItem
    ? toMinorUnitsNumber(selectedItem.priceMinorUnits) * numericQty
    : 0;

  const submitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveItemId) return;
    const ok = await onProcessSale({
      paymentMethod,
      ...(paymentMethod !== 'CASH' && effectiveStudentId ? { studentId: effectiveStudentId } : {}),
      items: [{ menuItemId: effectiveItemId, quantity: numericQty }],
      ...(todayRegister?.id && todayRegister.status === 'OPEN'
        ? { dailyRegisterId: todayRegister.id }
        : {}),
    });
    if (ok) setQty('1');
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['canteen.manage', 'canteen.pos', 'canteen.sell']}>
        <form
          onSubmit={submitSale}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Quick POS Checkout', 'দ্রুত পিওএস বিক্রয়')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Server computes prices from menu catalog and enforces guardian limits.',
                  'সার্ভার থেকে মূল্য যাচাই এবং অভিভাবকের দৈনিক সীমা অনুসারে বিক্রয় সম্পন্ন হয়।',
                )}
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1 bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 rounded-none">
              {bi('Subtotal:', 'মোট:')} {formatBdt(computedTotalMinor)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Menu Item *', 'খাবার নির্বাচন করুন *')}
              </label>
              <select
                required
                value={effectiveItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className={INPUT_CLASS}
              >
                {availableItems.length === 0 ? (
                  <option value="">{bi('No available items', 'কোনো উপলব্ধ খাবার নেই')}</option>
                ) : (
                  availableItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatBdt(m.priceMinorUnits)})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Quantity *', 'পরিমাণ *')}
              </label>
              <input
                type="number"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Payment Method *', 'পেমেন্ট মাধ্যম *')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                className={INPUT_CLASS}
              >
                <option value="CASH">{bi('Cash', 'নগদ (Cash)')}</option>
                <option value="WALLET_QR">
                  {bi('Student Wallet (QR)', 'শিক্ষার্থী ওয়ালেট (QR)')}
                </option>
                <option value="WALLET_RFID">
                  {bi('Student Wallet (RFID)', 'শিক্ষার্থী ওয়ালেট (RFID)')}
                </option>
              </select>
            </div>
            {paymentMethod !== 'CASH' && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
                </label>
                <select
                  required
                  value={effectiveStudentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !effectiveItemId}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Processing...', 'প্রসেস হচ্ছে...')
              : bi('Complete Sale', 'বিক্রয় সম্পন্ন করুন')}
          </button>
        </form>
      </Can>

      {/* Sales Receipts Ledger */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Recent POS Sales (${sales.length})`, `সাম্প্রতিক পিওএস বিক্রয় (${sales.length})`)}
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
              placeholder={bi('Search receipt no or student...', 'রসিদ বা শিক্ষার্থী খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Statuses', 'সব স্ট্যাটাস')}</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="REFUNDED">REFUNDED</option>
              <option value="VOIDED">VOIDED</option>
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading sales...', 'লোড হচ্ছে...')}</p>
        ) : sales.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No POS sales recorded yet.', 'এখনও কোনো পিওএস বিক্রয় হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Receipt No', 'রসিদ নং')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Items', 'আইটেম')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Customer / Method', 'শিক্ষার্থী / মাধ্যম')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Total', 'মোট')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {sale.receiptNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      {(sale.items ?? []).map((i) => `${i.itemName} × ${i.quantity}`).join(', ') ||
                        '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">
                        {sale.student?.nameEn ||
                          sale.student?.nameBn ||
                          bi('Walk-in', 'ক্যাশ ক্রেতা')}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {sale.paymentMethod}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {formatBdt(sale.totalAmountMinorUnits)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          sale.status === 'COMPLETED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {sale.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['canteen.manage']}>
                        {sale.status === 'COMPLETED' && (
                          <button
                            type="button"
                            disabled={busySaleId === sale.id}
                            onClick={() =>
                              void onRefundSale(sale.id, 'Counter refund requested by supervisor')
                            }
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            {bi('Refund Sale', 'রিফান্ড')}
                          </button>
                        )}
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
