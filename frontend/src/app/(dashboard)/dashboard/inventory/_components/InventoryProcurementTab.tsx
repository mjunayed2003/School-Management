'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  toMinorUnitsNumber,
  type InventoryItem,
  type InventorySupplier,
  type PurchaseRequest,
} from './types';

interface InventoryProcurementTabProps {
  suppliers: InventorySupplier[];
  items: InventoryItem[];
  purchases: PurchaseRequest[];
  loading: boolean;
  submitting: boolean;
  busyPurchaseId: string | null;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateSupplier: (payload: {
    code: string;
    name: string;
    phone: string;
    contactPerson?: string;
    email?: string;
    address?: string;
  }) => Promise<boolean>;
  onCreatePurchaseRequest: (payload: {
    supplierId?: string;
    items: Array<{ itemId: string; quantity: number; estimatedUnitCostMinorUnits: number }>;
  }) => Promise<boolean>;
  onApprovePurchase: (id: string, status: 'APPROVED' | 'REJECTED') => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function InventoryProcurementTab({
  suppliers,
  items,
  purchases,
  loading,
  submitting,
  busyPurchaseId,
  searchQuery,
  onSearchQueryChange,
  onApplyFilters,
  onCreateSupplier,
  onCreatePurchaseRequest,
  onApprovePurchase,
  bi,
}: InventoryProcurementTabProps) {
  const [supCode, setSupCode] = useState('');
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');

  // Purchase Requisition Form
  const [prSupplierId, setPrSupplierId] = useState('');
  const [prItemId, setPrItemId] = useState('');
  const [prQty, setPrQty] = useState('10');
  const [prUnitCostBdt, setPrUnitCostBdt] = useState('100');

  const effectiveItemId = prItemId || items[0]?.id || '';

  const submitSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supCode.trim() || !supName.trim() || !supPhone.trim()) return;
    const ok = await onCreateSupplier({
      code: supCode.trim().toUpperCase(),
      name: supName.trim(),
      phone: supPhone.trim(),
      ...(supContact.trim() ? { contactPerson: supContact.trim() } : {}),
      ...(supEmail.trim() ? { email: supEmail.trim() } : {}),
      ...(supAddress.trim() ? { address: supAddress.trim() } : {}),
    });
    if (ok) {
      setSupCode('');
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupEmail('');
      setSupAddress('');
    }
  };

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveItemId) return;
    await onCreatePurchaseRequest({
      ...(prSupplierId ? { supplierId: prSupplierId } : {}),
      items: [
        {
          itemId: effectiveItemId,
          quantity: Math.max(1, Math.round(Number(prQty) || 1)),
          estimatedUnitCostMinorUnits: Math.max(0, Math.round((Number(prUnitCostBdt) || 0) * 100)),
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['inventory.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Supplier */}
          <form
            onSubmit={submitSupplier}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add New Supplier', 'নতুন সরবরাহকারী যোগ করুন')}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Supplier Code *', 'সরবরাহকারী কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={supCode}
                  onChange={(e) => setSupCode(e.target.value)}
                  placeholder="SUP-001"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Supplier Name *', 'সরবরাহকারীর নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder={bi('e.g. Dhaka Paper House', 'যেমন: ঢাকা পেপার হাউস')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Phone Number *', 'ফোন নম্বর *')}
                </label>
                <input
                  type="text"
                  required
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Contact Person', 'যোগাযোগের ব্যক্তি')}
                </label>
                <input
                  type="text"
                  value={supContact}
                  onChange={(e) => setSupContact(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Email (Optional)', 'ইমেইল (ঐচ্ছিক)')}
                </label>
                <input
                  type="email"
                  value={supEmail}
                  onChange={(e) => setSupEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Address (Optional)', 'ঠিকানা (ঐচ্ছিক)')}
                </label>
                <input
                  type="text"
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Supplier', 'সরবরাহকারী সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Create Purchase Requisition */}
          <form
            onSubmit={submitPurchase}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Purchase Request', 'ক্রয় অনুরোধ তৈরি করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Requires independent supervisor approval (two-person rule).',
                  'দ্বিতীয় তত্ত্বাবধায়কের অনুমোদন প্রয়োজন।',
                )}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Supplier (Optional)', 'সরবরাহকারী (ঐচ্ছিক)')}
                </label>
                <select
                  value={prSupplierId}
                  onChange={(e) => setPrSupplierId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Select later / Any', 'পরে নির্বাচন করুন')}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Item *', 'আইটেম *')}
                </label>
                <select
                  required
                  value={effectiveItemId}
                  onChange={(e) => {
                    setPrItemId(e.target.value);
                    const found = items.find((i) => i.id === e.target.value);
                    if (found?.unitCostMinorUnits !== undefined) {
                      setPrUnitCostBdt(
                        String(Math.round(toMinorUnitsNumber(found.unitCostMinorUnits) / 100)),
                      );
                    }
                  }}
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
                  {bi('Requested Quantity *', 'অনুরোধকৃত পরিমাণ *')}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={prQty}
                  onChange={(e) => setPrQty(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Est. Unit Cost (BDT) *', 'আনুমানিক একক মূল্য (টাকা) *')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={prUnitCostBdt}
                  onChange={(e) => setPrUnitCostBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !effectiveItemId}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Submit Purchase Request', 'ক্রয় অনুরোধ পাঠান')}
            </button>
          </form>
        </div>
      </Can>

      {/* Purchase Requisitions Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi(
            `Purchase Requisitions (${purchases.length})`,
            `ক্রয় অনুরোধের তালিকা (${purchases.length})`,
          )}
        </h2>
        {purchases.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No purchase requisitions submitted yet.', 'এখনও কোনো ক্রয় অনুরোধ নেই।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Req No', 'অনুরোধ নং')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Supplier', 'সরবরাহকারী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Items', 'আইটেমসমূহ')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Est. Total', 'মোট আনুমানিক ব্যয়')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Review', 'অনুমোদন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((pr) => (
                  <tr key={pr.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {pr.requestNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{pr.supplier?.name || '-'}</td>
                    <td className="py-2.5 px-3">
                      {(pr.items ?? [])
                        .map((line) => `${line.item?.name ?? 'Item'} × ${line.quantity}`)
                        .join(', ') || '-'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-900">
                      {formatBdt(pr.totalEstimatedCostMinorUnits)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          pr.status === 'APPROVED' || pr.status === 'RECEIVED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : pr.status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {pr.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['inventory.approve']}>
                        {pr.status === 'PENDING_APPROVAL' && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              disabled={busyPurchaseId === pr.id}
                              onClick={() => void onApprovePurchase(pr.id, 'APPROVED')}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white disabled:opacity-50 cursor-pointer"
                            >
                              {bi('Approve', 'অনুমোদন')}
                            </button>
                            <button
                              type="button"
                              disabled={busyPurchaseId === pr.id}
                              onClick={() => void onApprovePurchase(pr.id, 'REJECTED')}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                            >
                              {bi('Reject', 'বাতিল')}
                            </button>
                          </div>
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

      {/* Suppliers Directory */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Registered Suppliers (${suppliers.length})`,
              `নিবন্ধিত সরবরাহকারী তালিকা (${suppliers.length})`,
            )}
          </h2>
          <div className="flex items-center gap-2">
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
              placeholder={bi('Search supplier code, name, phone...', 'সরবরাহকারী খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-56 focus:outline-none focus:border-[#2E7D32]"
            />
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading suppliers...', 'লোড হচ্ছে...')}</p>
        ) : suppliers.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No suppliers registered yet.', 'এখনও কোনো সরবরাহকারী যোগ হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Code', 'কোড')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Contact', 'যোগাযোগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Phone', 'ফোন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Email', 'ইমেইল')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">{s.code}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-3 text-slate-700">{s.contactPerson || '-'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{s.phone || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{s.email || '-'}</td>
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
