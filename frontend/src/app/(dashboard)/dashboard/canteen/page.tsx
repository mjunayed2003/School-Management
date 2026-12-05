'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface CanteenMenuItem {
  id: string;
  name: string;
  category?: string;
  pricePoisha?: number;
  sellingPricePoisha?: number;
  isAvailable?: boolean;
}

export default function CanteenDashboardPage() {
  const { bi } = useDashboardI18n();
  const [menu, setMenu] = useState<CanteenMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [itemName, setItemName] = useState('');
  const [priceBdt, setPriceBdt] = useState('');
  const [category, setCategory] = useState('SNACK');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<CanteenMenuItem[] | { data?: CanteenMenuItem[] }>(
        '/api/v1/canteen/menu',
      );
      setMenu(Array.isArray(res) ? res : (res?.data ?? []));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load canteen menu.', 'ক্যান্টিন মেনু লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/canteen/menu', {
        name: itemName.trim(),
        category,
        pricePoisha: Math.round((Number(priceBdt) || 0) * 100),
      });
      setItemName('');
      setPriceBdt('');
      setSuccess(bi('Menu item added.', 'মেনু আইটেম যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Could not add menu item.', 'মেনু আইটেম যোগ করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['canteen.read', 'canteen.manage', 'canteen.pos']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to view Canteen POS.',
            'ক্যান্টিন পিওএস দেখার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Canteen POS & Cashless Wallets', 'ক্যান্টিন পিওএস ও ক্যাশলেস ওয়ালেট')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage cafeteria items, student RFID wallets, daily spending limits, and POS registers.',
                'ক্যান্টিন মেনু, স্টুডেন্ট আরএফআইডি ওয়ালেট এবং দৈনিক ব্যয়ের সীমা পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        <form
          onSubmit={handleAddItem}
          className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder={bi('Item Name (e.g. Singara, Khichuri)', 'আইটেমের নাম')}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="SNACK">{bi('Snack', 'নাস্তা')}</option>
            <option value="MEAL">{bi('Meal', 'খাবার')}</option>
            <option value="BEVERAGE">{bi('Beverage', 'পানীয়')}</option>
          </select>
          <input
            type="number"
            min="0"
            value={priceBdt}
            onChange={(e) => setPriceBdt(e.target.value)}
            placeholder={bi('Price (BDT)', 'দাম (টাকা)')}
            className="w-full sm:w-36 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Add Item', 'আইটেম যোগ করুন')}
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            {bi('Canteen Menu', 'ক্যান্টিন মেনু')} ({loading ? '...' : menu.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : menu.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No canteen menu items configured yet.', 'এখনও কোনো মেনু আইটেম যোগ করা হয়নি।')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="py-2.5 px-3">{bi('Item', 'আইটেম')}</th>
                    <th className="py-2.5 px-3">{bi('Category', 'বিভাগ')}</th>
                    <th className="py-2.5 px-3">{bi('Price', 'দাম')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {menu.map((m) => {
                    const poisha = m.pricePoisha ?? m.sellingPricePoisha ?? 0;
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{m.name}</td>
                        <td className="py-2.5 px-3 text-slate-500">{m.category || '-'}</td>
                        <td className="py-2.5 px-3">
                          ৳ {Math.floor(poisha / 100)}.
                          {String(Math.abs(poisha % 100)).padStart(2, '0')}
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
    </Can>
  );
}
