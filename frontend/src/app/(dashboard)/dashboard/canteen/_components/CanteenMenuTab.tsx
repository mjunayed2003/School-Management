'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { formatBdt, type CanteenCategoryValue, type MenuItem } from './types';

interface CanteenMenuTabProps {
  menu: MenuItem[];
  loading: boolean;
  submitting: boolean;
  busyMenuId: string | null;
  searchQuery: string;
  categoryFilter: string;
  onSearchQueryChange: (val: string) => void;
  onCategoryFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateMenuItem: (payload: {
    code: string;
    name: string;
    nameBn?: string;
    category: CanteenCategoryValue;
    priceMinorUnits: number;
    costMinorUnits?: number;
    isAvailable: boolean;
  }) => Promise<boolean>;
  onToggleAvailability: (item: MenuItem) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function CanteenMenuTab({
  menu,
  loading,
  submitting,
  busyMenuId,
  searchQuery,
  categoryFilter,
  onSearchQueryChange,
  onCategoryFilterChange,
  onApplyFilters,
  onCreateMenuItem,
  onToggleAvailability,
  bi,
}: CanteenMenuTabProps) {
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemNameBn, setItemNameBn] = useState('');
  const [itemCategory, setItemCategory] = useState<CanteenCategoryValue>('SNACK');
  const [itemPriceBdt, setItemPriceBdt] = useState('');
  const [itemCostBdt, setItemCostBdt] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemCode.trim() || !itemName.trim()) return;
    const ok = await onCreateMenuItem({
      code: itemCode.trim().toUpperCase(),
      name: itemName.trim(),
      ...(itemNameBn.trim() ? { nameBn: itemNameBn.trim() } : {}),
      category: itemCategory,
      priceMinorUnits: Math.max(0, Math.round((Number(itemPriceBdt) || 0) * 100)),
      ...(itemCostBdt
        ? { costMinorUnits: Math.max(0, Math.round(Number(itemCostBdt) * 100)) }
        : {}),
      isAvailable: true,
    });
    if (ok) {
      setItemCode('');
      setItemName('');
      setItemNameBn('');
      setItemPriceBdt('');
      setItemCostBdt('');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['canteen.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Add Canteen Menu Item', 'নতুন খাবারের আইটেম যোগ করুন')}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Item Code *', 'আইটেম কোড *')}
              </label>
              <input
                type="text"
                required
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="SNK-01"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Item Name (English) *', 'খাবারের নাম (ইংরেজি) *')}
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={bi('e.g. Singara, Khichuri', 'যেমন: Singara, Khichuri')}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Item Name (Bangla)', 'খাবারের নাম (বাংলা)')}
              </label>
              <input
                type="text"
                value={itemNameBn}
                onChange={(e) => setItemNameBn(e.target.value)}
                placeholder="যেমন: সিঙ্গারা"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Category *', 'ক্যাটাগরি *')}
              </label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value as CanteenCategoryValue)}
                className={INPUT_CLASS}
              >
                <option value="SNACK">Snack</option>
                <option value="MEAL">Meal</option>
                <option value="BEVERAGE">Beverage</option>
                <option value="BAKERY">Bakery</option>
                <option value="FRUIT">Fruit</option>
                <option value="DESSERT">Dessert</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Selling Price (BDT) *', 'বিক্রয় মূল্য (টাকা) *')}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={itemPriceBdt}
                onChange={(e) => setItemPriceBdt(e.target.value)}
                placeholder="20"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Cost Price (BDT, Optional)', 'খরচ (টাকা, ঐচ্ছিক)')}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={itemCostBdt}
                onChange={(e) => setItemCostBdt(e.target.value)}
                placeholder="12"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {bi('Save Menu Item', 'মেনু আইটেম যোগ করুন')}
          </button>
        </form>
      </Can>

      {/* Menu Catalog Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Canteen Menu (${menu.length})`, `ক্যান্টিন মেনু (${menu.length})`)}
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
              placeholder={bi('Search code or item...', 'কোড বা খাবার খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-48 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Categories', 'সব ধরন')}</option>
              <option value="SNACK">Snack</option>
              <option value="MEAL">Meal</option>
              <option value="BEVERAGE">Beverage</option>
              <option value="BAKERY">Bakery</option>
              <option value="FRUIT">Fruit</option>
              <option value="DESSERT">Dessert</option>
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
          <p className="text-xs text-slate-500 py-6">{bi('Loading menu...', 'লোড হচ্ছে...')}</p>
        ) : menu.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No canteen menu items configured yet.', 'এখনও কোনো মেনু আইটেম যোগ হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Code', 'কোড')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Item', 'খাবার')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Category', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Price', 'বিক্রয় মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {menu.map((item) => {
                  const avail = item.isAvailable !== false;
                  return (
                    <tr key={item.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {item.code}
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
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#2E7D32]">
                        {formatBdt(item.priceMinorUnits)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                            avail
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {avail ? bi('AVAILABLE', 'উপলব্ধ') : bi('OUT OF STOCK', 'স্টক শেষ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Can anyPermissions={['canteen.manage']}>
                          <button
                            type="button"
                            disabled={busyMenuId === item.id}
                            onClick={() => void onToggleAvailability(item)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            {avail
                              ? bi('Mark Out of Stock', 'স্টক শেষ চিহ্নিত')
                              : bi('Mark Available', 'উপলব্ধ করুন')}
                          </button>
                        </Can>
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
