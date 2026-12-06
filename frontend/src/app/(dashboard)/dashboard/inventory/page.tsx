'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type InventoryTab = 'catalog' | 'stock' | 'suppliers' | 'alerts';

interface InventoryStore {
  id: string;
  code: string;
  name: string;
  location?: string | null;
  isActive?: boolean;
}

interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category?: string;
  unit?: string;
  unitCostMinorUnits?: number;
  reorderThreshold?: number;
  currentStock?: number;
}

interface InventorySupplier {
  id: string;
  code: string;
  name: string;
  contactPerson?: string | null;
  phone?: string;
  email?: string | null;
  address?: string | null;
}

interface StockTransaction {
  id: string;
  type?: string;
  transactionType?: string;
  quantity: number;
  reason?: string | null;
  createdAt?: string;
  store?: { name?: string };
  item?: { name?: string; sku?: string };
}

interface LowStockAlert {
  itemId?: string;
  id?: string;
  sku?: string;
  name?: string;
  itemName?: string;
  currentStock?: number;
  reorderThreshold?: number;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function formatBdt(poisha: number | undefined): string {
  const safe = typeof poisha === 'number' && Number.isFinite(poisha) ? poisha : 0;
  return `৳ ${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function InventoryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<InventoryTab>('catalog');

  const [stores, setStores] = useState<InventoryStore[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<InventorySupplier[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Store Form (CreateStoreDto: code, name, location?)
  const [storeCode, setStoreCode] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeLocation, setStoreLocation] = useState('');

  // Item Form (CreateInventoryItemDto: sku, name, category, unit, unitCostMinorUnits, reorderThreshold)
  const [itemSku, setItemSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<
    | 'OFFICE_SUPPLIES'
    | 'SCIENCE_LAB'
    | 'SPORTS'
    | 'CANTEEN_RAW'
    | 'MAINTENANCE'
    | 'UNIFORM'
    | 'OTHER'
  >('OFFICE_SUPPLIES');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemCostBdt, setItemCostBdt] = useState('0');
  const [itemReorder, setItemReorder] = useState('10');

  // Stock In/Out Form
  const [stockMode, setStockMode] = useState<'in' | 'out'>('in');
  const [txStoreId, setTxStoreId] = useState('');
  const [txItemId, setTxItemId] = useState('');
  const [txQty, setTxQty] = useState('10');
  const [txCostBdt, setTxCostBdt] = useState('');
  const [txReason, setTxReason] = useState('');

  // Supplier Form (CreateSupplierDto: code, name, contactPerson?, phone, email?, address?)
  const [supCode, setSupCode] = useState('');
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, iRes, aRes, supRes, txRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/inventory/stores'),
        apiClient.get<unknown>('/api/v1/inventory/items'),
        apiClient.get<unknown>('/api/v1/inventory/items/alerts/low-stock'),
        apiClient.get<unknown>('/api/v1/inventory/suppliers'),
        apiClient.get<unknown>('/api/v1/inventory/stock/transactions'),
      ]);

      if (sRes.status === 'fulfilled') {
        const list = extractArray<InventoryStore>(sRes.value);
        setStores(list);
        if (list.length > 0 && !txStoreId) setTxStoreId(list[0]!.id);
      }
      if (iRes.status === 'fulfilled') {
        const list = extractArray<InventoryItem>(iRes.value);
        setItems(list);
        if (list.length > 0 && !txItemId) setTxItemId(list[0]!.id);
      }
      if (aRes.status === 'fulfilled') setLowStockAlerts(extractArray<LowStockAlert>(aRes.value));
      if (supRes.status === 'fulfilled')
        setSuppliers(extractArray<InventorySupplier>(supRes.value));
      if (txRes.status === 'fulfilled')
        setTransactions(extractArray<StockTransaction>(txRes.value));
    } finally {
      setLoading(false);
    }
  }, [txStoreId, txItemId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 1. Create Store
  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeCode.trim() || !storeName.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/stores', {
        code: storeCode.trim().toUpperCase(),
        name: storeName.trim(),
        ...(storeLocation.trim() ? { location: storeLocation.trim() } : {}),
      });
      setStoreCode('');
      setStoreName('');
      setStoreLocation('');
      showMessage('success', bi('Store created successfully.', 'স্টোর সফলভাবে তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create store.', 'স্টোর তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Create Inventory Item
  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemSku.trim() || !itemName.trim() || !itemUnit.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/items', {
        sku: itemSku.trim().toUpperCase(),
        name: itemName.trim(),
        category: itemCategory,
        unit: itemUnit.trim(),
        unitCostMinorUnits: Math.round((Number(itemCostBdt) || 0) * 100),
        reorderThreshold: Math.max(0, Number(itemReorder) || 0),
      });
      setItemSku('');
      setItemName('');
      setItemCostBdt('0');
      showMessage('success', bi('Inventory item added.', 'ইনভেন্টরি আইটেম যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add item.', 'আইটেম যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Record Stock In / Out
  const handleRecordStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txStoreId || !txItemId || !txReason.trim()) return;
    setSubmitting(true);
    try {
      const endpoint =
        stockMode === 'in' ? '/api/v1/inventory/stock/in' : '/api/v1/inventory/stock/out';
      await apiClient.post(endpoint, {
        storeId: txStoreId,
        itemId: txItemId,
        quantity: Math.max(1, Number(txQty) || 1),
        reason: txReason.trim(),
        ...(stockMode === 'in' && txCostBdt
          ? { unitCostMinorUnits: Math.round(Number(txCostBdt) * 100) }
          : {}),
      });
      setTxReason('');
      setTxCostBdt('');
      showMessage(
        'success',
        stockMode === 'in'
          ? bi('Stock IN recorded successfully.', 'স্টক ইন (যোগ) সফলভাবে সংরক্ষিত হয়েছে।')
          : bi('Stock OUT recorded successfully.', 'স্টক আউট (ব্যয়) সফলভাবে সংরক্ষিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to record stock transaction.', 'স্টক লেনদেন সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Create Supplier
  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supCode.trim() || !supName.trim() || !supPhone.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/suppliers', {
        code: supCode.trim().toUpperCase(),
        name: supName.trim(),
        phone: supPhone.trim(),
        ...(supContact.trim() ? { contactPerson: supContact.trim() } : {}),
        ...(supEmail.trim() ? { email: supEmail.trim() } : {}),
        ...(supAddress.trim() ? { address: supAddress.trim() } : {}),
      });
      setSupCode('');
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupEmail('');
      setSupAddress('');
      showMessage('success', bi('Supplier added successfully.', 'সরবরাহকারী সফলভাবে যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add supplier.', 'সরবরাহকারী যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['inventory.read', 'inventory.manage', 'inventory.stock']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Inventory.', 'ইনভেন্টরি দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header & KPIs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Inventory & Store Management', 'ইনভেন্টরি ও স্টোর ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Track stationery, examination papers, lab supplies, stock in/out, suppliers, and low-stock alerts.',
                  'স্টেশনারি, পরীক্ষার কাগজ, ল্যাব সামগ্রী, স্টক ইন/আউট, সরবরাহকারী এবং লো-স্টক অ্যালার্ট পরিচালনা করুন।',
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">{bi('Stores', 'স্টোর')}</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : stores.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Catalog Items', 'আইটেম')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : items.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Suppliers', 'সরবরাহকারী')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : suppliers.length}
              </p>
            </div>
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs text-amber-800 font-semibold">
                {bi('Low Stock Alerts', 'লো-স্টক অ্যালার্ট')}
              </span>
              <p className="text-2xl font-bold text-amber-900 mt-1">
                {loading ? '...' : lowStockAlerts.length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'catalog', label: bi('1. Stores & Items', '১. স্টোর ও আইটেম') },
                { id: 'stock', label: bi('2. Stock In / Out', '২. স্টক ইন / আউট') },
                { id: 'suppliers', label: bi('3. Suppliers', '৩. সরবরাহকারী') },
                { id: 'alerts', label: bi('4. Low Stock Alerts', '৪. লো-স্টক অ্যালার্ট') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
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

        {/* TAB 1: STORES & ITEMS */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {/* Create Store */}
            <form
              onSubmit={handleCreateStore}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 1: Add Store / Warehouse', 'ধাপ ১: নতুন স্টোর যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Add Store', '+ স্টোর যোগ করুন')}
              </button>
            </form>

            {/* Create Inventory Item */}
            <form
              onSubmit={handleCreateItem}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 2: Add Inventory Item', 'ধাপ ২: নতুন ইনভেন্টরি আইটেম যোগ করুন')}
              </h2>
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Item Name *', 'আইটেমের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={bi('e.g. A4 Exam Paper Ream', 'যেমন: এ৪ পরীক্ষার কাগজ রিম')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category *', 'ক্যাটাগরি *')}
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as typeof itemCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Unit Cost (BDT)', 'একক মূল্য (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemCostBdt}
                    onChange={(e) => setItemCostBdt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Low-Stock Alert Threshold', 'লো-স্টক সতর্কতা সীমা')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemReorder}
                    onChange={(e) => setItemReorder(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Add Item', '+ আইটেম যোগ করুন')}
              </button>
            </form>

            {/* Items Table */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Inventory Items Catalog', 'ইনভেন্টরি আইটেম তালিকা')}
              </h2>
              {items.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No inventory items recorded yet.', 'এখনও কোনো ইনভেন্টরি আইটেম যোগ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Category', 'বিভাগ')}</th>
                        <th className="py-2.5 px-3">{bi('Unit Cost', 'একক মূল্য')}</th>
                        <th className="py-2.5 px-3">{bi('Reorder At', 'সতর্কতা সীমা')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                            {item.sku}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                          <td className="py-2.5 px-3">{item.category || '-'}</td>
                          <td className="py-2.5 px-3">{formatBdt(item.unitCostMinorUnits)}</td>
                          <td className="py-2.5 px-3">
                            {item.reorderThreshold ?? 0} {item.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STOCK IN / OUT */}
        {activeTab === 'stock' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRecordStock}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Record Stock Movement', 'স্টক ইন / আউট এন্ট্রি করুন')}
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStockMode('in')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                      stockMode === 'in'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {bi('Stock IN (+)', 'স্টক ইন (+)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockMode('out')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                      stockMode === 'out' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {bi('Stock OUT (-)', 'স্টক আউট (-)')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Store *', 'স্টোর নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={txStoreId}
                    onChange={(e) => setTxStoreId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                    value={txItemId}
                    onChange={(e) => setTxItemId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                    {bi('Quantity *', 'পরিমাণ *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={txQty}
                    onChange={(e) => setTxQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                {stockMode === 'in' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Unit Cost (BDT, Optional)', 'একক মূল্য (টাকা, ঐচ্ছিক)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={txCostBdt}
                      onChange={(e) => setTxCostBdt(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                )}
                <div className={stockMode === 'in' ? 'sm:col-span-2' : 'sm:col-span-3'}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Reason / Reference *', 'কারণ / রেফারেন্স *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={txReason}
                    onChange={(e) => setTxReason(e.target.value)}
                    placeholder={bi(
                      'e.g. Monthly purchase / Issued for half-yearly exam',
                      'যেমন: মাসিক ক্রয় / অর্ধবার্ষিক পরীক্ষার জন্য ইস্যু',
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !txStoreId || !txItemId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {stockMode === 'in'
                  ? bi('Record Stock IN', 'স্টক ইন সংরক্ষণ করুন')
                  : bi('Record Stock OUT', 'স্টক আউট সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Recent Stock Transactions', 'সাম্প্রতিক স্টক লেনদেন')}
              </h2>
              {transactions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No stock transactions recorded yet.', 'এখনও কোনো স্টক লেনদেন হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Date', 'তারিখ')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Item', 'আইটেম')}</th>
                        <th className="py-2.5 px-3">{bi('Store', 'স্টোর')}</th>
                        <th className="py-2.5 px-3">{bi('Qty', 'পরিমাণ')}</th>
                        <th className="py-2.5 px-3">{bi('Reason', 'কারণ')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3">
                            {tx.createdAt ? String(tx.createdAt).split('T')[0] : '-'}
                          </td>
                          <td className="py-2.5 px-3 font-semibold">
                            {tx.type || tx.transactionType || '-'}
                          </td>
                          <td className="py-2.5 px-3">{tx.item?.name || '-'}</td>
                          <td className="py-2.5 px-3">{tx.store?.name || '-'}</td>
                          <td className="py-2.5 px-3 font-mono">{tx.quantity}</td>
                          <td className="py-2.5 px-3 text-slate-600">{tx.reason || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SUPPLIERS */}
        {activeTab === 'suppliers' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateSupplier}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add New Supplier', 'নতুন সরবরাহকারী যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Contact Person (Optional)', 'যোগাযোগের ব্যক্তি (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Save Supplier', '+ সরবরাহকারী সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Registered Suppliers', 'নিবন্ধিত সরবরাহকারী তালিকা')}
              </h2>
              {suppliers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No suppliers registered yet.', 'এখনও কোনো সরবরাহকারী যোগ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Code', 'কোড')}</th>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Contact', 'যোগাযোগ')}</th>
                        <th className="py-2.5 px-3">{bi('Phone', 'ফোন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {suppliers.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{s.code}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{s.name}</td>
                          <td className="py-2.5 px-3">{s.contactPerson || '-'}</td>
                          <td className="py-2.5 px-3">{s.phone || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: LOW STOCK ALERTS */}
        {activeTab === 'alerts' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              {bi('Low Stock Alerts', 'লো-স্টক সতর্কতা তালিকা')}
            </h2>
            {lowStockAlerts.length === 0 ? (
              <p className="text-xs text-emerald-700">
                {bi(
                  'All inventory items are above reorder thresholds.',
                  'সব আইটেমের স্টক স্বাভাবিক রয়েছে।',
                )}
              </p>
            ) : (
              <div className="space-y-2">
                {lowStockAlerts.map((a, idx) => (
                  <div
                    key={a.itemId || a.id || idx}
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-amber-900">
                        {a.name || a.itemName || a.sku}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-rose-700">
                      {bi('Stock', 'স্টক')}: {a.currentStock ?? 0} / {bi('Threshold', 'সীমা')}:{' '}
                      {a.reorderThreshold ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Can>
  );
}
