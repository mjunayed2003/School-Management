'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { InventoryAlertsTab } from './_components/InventoryAlertsTab';
import { InventoryCatalogTab } from './_components/InventoryCatalogTab';
import { InventoryProcurementTab } from './_components/InventoryProcurementTab';
import { InventoryStockTab } from './_components/InventoryStockTab';
import { InventorySummaryCards } from './_components/InventorySummaryCards';
import {
  extractArray,
  extractPaginated,
  type InventoryCategoryValue,
  type InventoryItem,
  type InventoryStore,
  type InventorySupplier,
  type InventoryTab,
  type LowStockAlert,
  type PurchaseRequest,
  type StockTransaction,
} from './_components/types';

export default function InventoryDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<InventoryTab>('catalog');

  const [stores, setStores] = useState<InventoryStore[]>([]);
  const [totalStores, setTotalStores] = useState(0);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [suppliers, setSuppliers] = useState<InventorySupplier[]>([]);
  const [totalSuppliers, setTotalSuppliers] = useState(0);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyPurchaseId, setBusyPurchaseId] = useState<string | null>(null);

  // Filters
  const [itemSearchInput, setItemSearchInput] = useState('');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('');
  const [appliedItemQuery, setAppliedItemQuery] = useState('');

  const [txSearchInput, setTxSearchInput] = useState('');
  const [txStoreFilter, setTxStoreFilter] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('');
  const [appliedTxQuery, setAppliedTxQuery] = useState('');

  const [supplierSearchInput, setSupplierSearchInput] = useState('');
  const [appliedSupplierQuery, setAppliedSupplierQuery] = useState('');

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError ? err.userMessage : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const itemParams = new URLSearchParams({ limit: '50' });
    if (appliedItemQuery.trim()) itemParams.set('q', appliedItemQuery.trim());
    if (itemCategoryFilter) itemParams.set('category', itemCategoryFilter);

    const txParams = new URLSearchParams({ limit: '50' });
    if (appliedTxQuery.trim()) txParams.set('q', appliedTxQuery.trim());
    if (txStoreFilter) txParams.set('storeId', txStoreFilter);
    if (txTypeFilter) txParams.set('type', txTypeFilter);

    const supParams = new URLSearchParams({ limit: '50' });
    if (appliedSupplierQuery.trim()) supParams.set('q', appliedSupplierQuery.trim());

    try {
      const [sRes, iRes, aRes, supRes, txRes, prRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/inventory/stores?limit=50'),
        apiClient.get<unknown>(`/api/v1/inventory/items?${itemParams.toString()}`),
        apiClient.get<unknown>('/api/v1/inventory/items/alerts/low-stock'),
        apiClient.get<unknown>(`/api/v1/inventory/suppliers?${supParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/inventory/stock/transactions?${txParams.toString()}`),
        apiClient.get<unknown>('/api/v1/inventory/purchases?limit=50'),
      ]);

      if (sRes.status === 'fulfilled') {
        const parsed = extractPaginated<InventoryStore>(sRes.value);
        setStores(parsed.items);
        setTotalStores(parsed.total);
      }

      if (iRes.status === 'fulfilled') {
        const parsed = extractPaginated<InventoryItem>(iRes.value);
        setItems(parsed.items);
        setTotalItems(parsed.total);
      }

      if (aRes.status === 'fulfilled') {
        setLowStockAlerts(extractArray<LowStockAlert>(aRes.value));
      }

      if (supRes.status === 'fulfilled') {
        const parsed = extractPaginated<InventorySupplier>(supRes.value);
        setSuppliers(parsed.items);
        setTotalSuppliers(parsed.total);
      }

      if (txRes.status === 'fulfilled') {
        setTransactions(extractArray<StockTransaction>(txRes.value));
      }

      if (prRes.status === 'fulfilled') {
        setPurchases(extractArray<PurchaseRequest>(prRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [
    appliedItemQuery,
    appliedSupplierQuery,
    appliedTxQuery,
    itemCategoryFilter,
    txStoreFilter,
    txTypeFilter,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateStore = async (payload: { code: string; name: string; location?: string }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/stores', payload);
      showMessage('success', bi('Store created successfully.', 'স্টোর সফলভাবে তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create store.', 'স্টোর তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateItem = async (payload: {
    sku: string;
    name: string;
    nameBn?: string;
    category: InventoryCategoryValue;
    unit: string;
    unitCostMinorUnits: number;
    reorderThreshold: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/items', payload);
      showMessage('success', bi('Inventory item added.', 'ইনভেন্টরি আইটেম যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add item.', 'আইটেম যোগ ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordStock = async (payload: {
    mode: 'in' | 'out' | 'adjust';
    storeId: string;
    itemId: string;
    quantity: number;
    unitCostMinorUnits?: number;
    reason: string;
  }) => {
    setSubmitting(true);
    try {
      if (payload.mode === 'in') {
        await apiClient.post('/api/v1/inventory/stock/in', {
          storeId: payload.storeId,
          itemId: payload.itemId,
          quantity: payload.quantity,
          reason: payload.reason,
          ...(payload.unitCostMinorUnits !== undefined
            ? { unitCostMinorUnits: payload.unitCostMinorUnits }
            : {}),
        });
        showMessage(
          'success',
          bi('Stock IN recorded successfully.', 'স্টক ইন সফলভাবে সংরক্ষিত হয়েছে।'),
        );
      } else if (payload.mode === 'out') {
        await apiClient.post('/api/v1/inventory/stock/out', {
          storeId: payload.storeId,
          itemId: payload.itemId,
          quantity: payload.quantity,
          reason: payload.reason,
        });
        showMessage(
          'success',
          bi('Stock OUT recorded successfully.', 'স্টক আউট সফলভাবে সংরক্ষিত হয়েছে।'),
        );
      } else {
        await apiClient.post('/api/v1/inventory/stock/adjust', {
          storeId: payload.storeId,
          itemId: payload.itemId,
          quantityDelta: payload.quantity,
          reason: payload.reason,
        });
        showMessage(
          'success',
          bi('Stock adjustment applied successfully.', 'স্টক সমন্বয় সফলভাবে সম্পন্ন হয়েছে।'),
        );
      }
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to record stock transaction.', 'স্টক লেনদেন সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSupplier = async (payload: {
    code: string;
    name: string;
    phone: string;
    contactPerson?: string;
    email?: string;
    address?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/suppliers', payload);
      showMessage('success', bi('Supplier added successfully.', 'সরবরাহকারী সফলভাবে যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to add supplier.', 'সরবরাহকারী যোগ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePurchaseRequest = async (payload: {
    supplierId?: string;
    items: Array<{ itemId: string; quantity: number; estimatedUnitCostMinorUnits: number }>;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/inventory/purchases', payload);
      showMessage(
        'success',
        bi('Purchase requisition submitted for approval.', 'ক্রয় অনুরোধ অনুমোদনের জন্য পাঠানো হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to create purchase request.', 'ক্রয় অনুরোধ তৈরি ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprovePurchase = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setBusyPurchaseId(id);
    try {
      await apiClient.post(`/api/v1/inventory/purchases/${id}/approve`, {
        status,
        ...(status === 'REJECTED' ? { rejectionReason: 'Rejected via inventory console' } : {}),
      });
      showMessage(
        'success',
        status === 'APPROVED'
          ? bi('Purchase request approved.', 'ক্রয় অনুরোধ অনুমোদিত হয়েছে।')
          : bi('Purchase request rejected.', 'ক্রয় অনুরোধ বাতিল করা হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to review purchase request.', 'ক্রয় অনুরোধ পর্যালোচনা ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyPurchaseId(null);
    }
  };

  const pendingPurchasesCount = purchases.filter((p) => p.status === 'PENDING_APPROVAL').length;

  return (
    <Can
      anyPermissions={[
        'inventory.read',
        'inventory.manage',
        'inventory.approve',
        'inventory.stock',
      ]}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Inventory.', 'ইনভেন্টরি দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Inventory & Store Management', 'ইনভেন্টরি ও স্টোর ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Track stores, catalog items, stock movements, suppliers, purchase approvals, and low-stock alerts.',
                'স্টোর, আইটেম তালিকা, স্টক লেনদেন, সরবরাহকারী, ক্রয় অনুমোদন ও লো-স্টক সতর্কতা পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <InventorySummaryCards
          loading={loading}
          totalStores={totalStores}
          totalItems={totalItems}
          items={items}
          totalSuppliers={totalSuppliers}
          pendingPurchasesCount={pendingPurchasesCount}
          lowStockAlertsCount={lowStockAlerts.length}
          bi={bi}
        />

        {/* Notifications */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-rose-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {success}
            </span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'catalog', label: bi('Stores & Catalog', 'স্টোর ও আইটেম') },
              { id: 'stock', label: bi('Stock In / Out & Adjustments', 'স্টক ইন / আউট ও সমন্বয়') },
              {
                id: 'procurement',
                label: bi('Suppliers & Purchase Requests', 'সরবরাহকারী ও ক্রয় অনুরোধ'),
              },
              {
                id: 'alerts',
                label: bi(
                  `Low Stock Alerts (${lowStockAlerts.length})`,
                  `লো-স্টক সতর্কতা (${lowStockAlerts.length})`,
                ),
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 rounded-none transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'catalog' && (
          <InventoryCatalogTab
            stores={stores}
            items={items}
            loading={loading}
            submitting={submitting}
            searchQuery={itemSearchInput}
            categoryFilter={itemCategoryFilter}
            onSearchQueryChange={setItemSearchInput}
            onCategoryFilterChange={(val) => setItemCategoryFilter(val)}
            onApplyFilters={() => setAppliedItemQuery(itemSearchInput)}
            onCreateStore={handleCreateStore}
            onCreateItem={handleCreateItem}
            bi={bi}
          />
        )}

        {activeTab === 'stock' && (
          <InventoryStockTab
            stores={stores}
            items={items}
            transactions={transactions}
            loading={loading}
            submitting={submitting}
            searchQuery={txSearchInput}
            storeFilter={txStoreFilter}
            typeFilter={txTypeFilter}
            onSearchQueryChange={setTxSearchInput}
            onStoreFilterChange={(val) => setTxStoreFilter(val)}
            onTypeFilterChange={(val) => setTxTypeFilter(val)}
            onApplyFilters={() => setAppliedTxQuery(txSearchInput)}
            onRecordStock={handleRecordStock}
            bi={bi}
          />
        )}

        {activeTab === 'procurement' && (
          <InventoryProcurementTab
            suppliers={suppliers}
            items={items}
            purchases={purchases}
            loading={loading}
            submitting={submitting}
            busyPurchaseId={busyPurchaseId}
            searchQuery={supplierSearchInput}
            onSearchQueryChange={setSupplierSearchInput}
            onApplyFilters={() => setAppliedSupplierQuery(supplierSearchInput)}
            onCreateSupplier={handleCreateSupplier}
            onCreatePurchaseRequest={handleCreatePurchaseRequest}
            onApprovePurchase={handleApprovePurchase}
            bi={bi}
          />
        )}

        {activeTab === 'alerts' && <InventoryAlertsTab alerts={lowStockAlerts} bi={bi} />}
      </div>
    </Can>
  );
}
