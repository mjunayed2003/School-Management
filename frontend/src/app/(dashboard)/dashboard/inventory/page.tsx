'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface InventoryItem {
  id: string;
  name: string;
  sku?: string;
  unit?: string;
  currentQuantity?: number;
  reorderLevel?: number;
}

interface InventoryStore {
  id: string;
  name: string;
}

export default function InventoryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [stores, setStores] = useState<InventoryStore[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [lowStock, setLowStock] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [storeName, setStoreName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, iRes, lRes] = await Promise.all([
        apiClient.get<InventoryStore[] | { data?: InventoryStore[] }>('/api/v1/inventory/stores'),
        apiClient.get<InventoryItem[] | { data?: InventoryItem[] }>('/api/v1/inventory/items'),
        apiClient
          .get<InventoryItem[] | { data?: InventoryItem[] }>(
            '/api/v1/inventory/items/alerts/low-stock',
          )
          .catch(() => []),
      ]);
      setStores(Array.isArray(sRes) ? sRes : (sRes?.data ?? []));
      setItems(Array.isArray(iRes) ? iRes : (iRes?.data ?? []));
      setLowStock(Array.isArray(lRes) ? lRes : (lRes?.data ?? []));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load inventory data.', 'ইনভেন্টরি ডেটা লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/inventory/stores', { name: storeName.trim() });
      setStoreName('');
      setSuccess(bi('Store created successfully.', 'স্টোর সফলভাবে তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create store.', 'স্টোর তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['inventory.read', 'inventory.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Inventory.', 'ইনভেন্টরি দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Inventory & Store Management', 'ইনভেন্টরি ও স্টোর ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Track stationery, examination papers, lab supplies, and low-stock alerts.',
                'স্টেশনারি, পরীক্ষার কাগজ, ল্যাব সামগ্রী এবং লো-স্টক অ্যালার্ট পরিচালনা করুন।',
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">{bi('Stores', 'স্টোর')}</span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : stores.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Catalog Items', 'মোট আইটেম')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : items.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-amber-200 bg-amber-50/40">
            <span className="text-xs text-amber-800 font-semibold">
              {bi('Low Stock Alerts', 'লো-স্টক সতর্কতা')}
            </span>
            <p className="text-2xl font-bold text-amber-900 mt-2">
              {loading ? '...' : lowStock.length}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddStore}
          className="bg-white p-6 rounded-2xl border border-slate-200 flex gap-3"
        >
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder={bi('New Store Name (e.g. Main Stationery Store)', 'নতুন স্টোরের নাম')}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Add Store', 'স্টোর যোগ করুন')}
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            {bi('Inventory Items', 'ইনভেন্টরি আইটেমসমূহ')}
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No inventory items recorded yet.', 'এখনও কোনো ইনভেন্টরি আইটেম যোগ করা হয়নি।')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="py-2.5 px-3">{bi('Item', 'আইটেম')}</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">{bi('Quantity', 'পরিমাণ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{item.sku || '-'}</td>
                      <td className="py-2.5 px-3">
                        {item.currentQuantity ?? 0} {item.unit || ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Can>
  );
}
