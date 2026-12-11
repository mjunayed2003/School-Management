'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  computeItemStock,
  formatBdt,
  type InventoryCategoryValue,
  type InventoryItem,
  type InventoryStore,
} from './types';

interface InventoryCatalogTabProps {
  stores: InventoryStore[];
  items: InventoryItem[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  categoryFilter: string;
  onSearchQueryChange: (val: string) => void;
  onCategoryFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateStore: (payload: { code: string; name: string; location?: string }) => Promise<boolean>;
  onCreateItem: (payload: {
    sku: string;
    name: string;
    nameBn?: string;
    category: InventoryCategoryValue;
    unit: string;
    unitCostMinorUnits: number;
    reorderThreshold: number;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function InventoryCatalogTab({
  stores,
  items,
  loading,
  submitting,
  searchQuery,
  categoryFilter,
  onSearchQueryChange,
  onCategoryFilterChange,
  onApplyFilters,
  onCreateStore,
  onCreateItem,
  bi,
}: InventoryCatalogTabProps) {
  const [storeCode, setStoreCode] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeLocation, setStoreLocation] = useState('');

  const [itemSku, setItemSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemNameBn, setItemNameBn] = useState('');
  const [itemCategory, setItemCategory] = useState<InventoryCategoryValue>('OFFICE_SUPPLIES');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemCostBdt, setItemCostBdt] = useState('0');
  const [itemReorder, setItemReorder] = useState('10');

  const submitStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeCode.trim() || !storeName.trim()) return;
    const ok = await onCreateStore({
      code: storeCode.trim().toUpperCase(),
      name: storeName.trim(),
      ...(storeLocation.trim() ? { location: storeLocation.trim() } : {}),
    });
    if (ok) {
      setStoreCode('');
      setStoreName('');
      setStoreLocation('');
    }
  };

  const submitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemSku.trim() || !itemName.trim() || !itemUnit.trim()) return;
    const ok = await onCreateItem({
      sku: itemSku.trim().toUpperCase(),
      name: itemName.trim(),
      ...(itemNameBn.trim() ? { nameBn: itemNameBn.trim() } : {}),
      category: itemCategory,
      unit: itemUnit.trim(),
      unitCostMinorUnits: Math.max(0, Math.round((Number(itemCostBdt) || 0) * 100)),
      reorderThreshold: Math.max(0, Math.round(Number(itemReorder) || 0)),
    });
    if (ok) {
      setItemSku('');
      setItemName('');
      setItemNameBn('');
      setItemCostBdt('0');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['inventory.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Store */}
          <form
            onSubmit={submitStore}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Store / Warehouse', 'নতুন স্টোর যোগ করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi('Register campus store locations.', 'ক্যাম্পাসের স্টোর বা গুদাম নিবন্ধন করুন।')}
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Store Code *', 'স্টোর কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value)}
                  placeholder="STR-MAIN"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Store Name *', 'স্টোরের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder={bi('e.g. Main Stationery Store', 'যেমন: প্রধান স্টেশনারি স্টোর')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Location (Optional)', 'অবস্থান (ঐচ্ছিক)')}
                </label>
                <input
                  type="text"
                  value={storeLocation}
                  onChange={(e) => setStoreLocation(e.target.value)}
                  placeholder={bi('e.g. Ground Floor Room 102', 'যেমন: নিচতলা কক্ষ ১০২')}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Store', 'স্টোর সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Create Inventory Item */}
          <form
            onSubmit={submitItem}
            className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Inventory Item', 'নতুন ইনভেন্টরি আইটেম যোগ করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Define SKU, item category, unit cost, and low-stock alert threshold.',
                  'SKU কোড, ক্যাটাগরি, একক মূল্য এবং লো-স্টক সতর্কতা সীমা নির্ধারণ করুন।',
                )}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('SKU / Item Code *', 'আইটেম কোড (SKU) *')}
                </label>
                <input
                  type="text"
                  required
                  value={itemSku}
                  onChange={(e) => setItemSku(e.target.value)}
                  placeholder="PAP-A4-01"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Item Name (English) *', 'আইটেমের নাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={bi('e.g. A4 Exam Paper Ream', 'যেমন: এ৪ পরীক্ষার কাগজ রিম')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Item Name (Bangla)', 'আইটেমের নাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={itemNameBn}
                  onChange={(e) => setItemNameBn(e.target.value)}
                  placeholder="যেমন: এ৪ কাগজ"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category *', 'ক্যাটাগরি *')}
                </label>
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value as InventoryCategoryValue)}
                  className={INPUT_CLASS}
                >
                  <option value="OFFICE_SUPPLIES">Office Supplies</option>
                  <option value="SCIENCE_LAB">Science Lab</option>
                  <option value="SPORTS">Sports</option>
                  <option value="CANTEEN_RAW">Canteen Raw Materials</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  <option value="UNIFORM">Uniform</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Unit *', 'একক (Unit) *')}
                </label>
                <input
                  type="text"
                  required
                  value={itemUnit}
                  onChange={(e) => setItemUnit(e.target.value)}
                  placeholder="pcs / box / ream / kg"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Unit Cost (BDT)', 'একক মূল্য (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={itemCostBdt}
                  onChange={(e) => setItemCostBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Reorder Threshold', 'সতর্কতা সীমা')}
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemReorder}
                  onChange={(e) => setItemReorder(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Add Item', 'আইটেম যোগ করুন')}
            </button>
          </form>
        </div>
      </Can>

      {/* Registered Stores List */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi(`Campus Stores (${stores.length})`, `ক্যাম্পাস স্টোর তালিকা (${stores.length})`)}
        </h2>
        {stores.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi('No stores registered yet.', 'এখনও কোনো স্টোর নিবন্ধিত হয়নি।')}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {stores.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-none border border-slate-200 bg-slate-50 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#2E7D32]">{s.code}</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-none bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                    {s.isActive === false ? bi('INACTIVE', 'নিষ্ক্রিয়') : bi('ACTIVE', 'সক্রিয়')}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-900">{s.name}</p>
                {s.location && <p className="text-[11px] text-slate-500">{s.location}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Items Catalog Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Inventory Items Catalog (${items.length})`,
              `ইনভেন্টরি আইটেম তালিকা (${items.length})`,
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
              placeholder={bi('Search SKU or item name...', 'SKU বা আইটেম খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Categories', 'সব ক্যাটাগরি')}</option>
              <option value="OFFICE_SUPPLIES">Office Supplies</option>
              <option value="SCIENCE_LAB">Science Lab</option>
              <option value="SPORTS">Sports</option>
              <option value="CANTEEN_RAW">Canteen Raw Materials</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="UNIFORM">Uniform</option>
              <option value="OTHER">Other</option>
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
          <p className="text-xs text-slate-500 py-6">{bi('Loading items...', 'লোড হচ্ছে...')}</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No inventory items recorded yet.', 'এখনও কোনো ইনভেন্টরি আইটেম যোগ হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">SKU</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Category', 'বিভাগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Unit Cost', 'একক মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Stock on Hand', 'বর্তমান স্টক')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reorder At', 'সতর্কতা সীমা')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const stock = computeItemStock(item);
                  const isLow = stock <= (item.reorderThreshold ?? 0);
                  return (
                    <tr key={item.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        {item.nameBn && (
                          <div className="text-[11px] text-slate-500">{item.nameBn}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-[10px] font-semibold">
                          {item.category || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">
                        {formatBdt(item.unitCostMinorUnits)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[11px] font-bold border ${
                            isLow
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          }`}
                        >
                          {stock} {item.unit || ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {item.reorderThreshold ?? 0} {item.unit || ''}
                      </td>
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
