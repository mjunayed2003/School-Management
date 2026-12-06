'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type AssetTab = 'register' | 'transfers' | 'maintenance' | 'bookings';

interface AssetCategory {
  id: string;
  code: string;
  name: string;
  depreciationMethod?: string;
}

interface AssetRecord {
  id: string;
  assetTag: string;
  name: string;
  nameBn?: string | null;
  category?: { id?: string; name?: string } | null;
  categoryName?: string;
  locationDescription?: string | null;
  department?: string | null;
  purchaseDate?: string;
  purchaseCostMinorUnits?: string | number;
  currentBookValueMinorUnits?: string | number;
  status: string;
}

interface TransferRecord {
  id: string;
  transferredAt?: string;
  createdAt?: string;
  fromLocation?: string | null;
  toLocation?: string | null;
  reason?: string | null;
}

interface MaintenanceReminder {
  id: string;
  title: string;
  nextDueDate?: string;
  frequencyDays?: number;
}

interface RoomBookingRecord {
  id: string;
  roomId?: string;
  room?: { name?: string };
  purpose: string;
  startTime: string;
  endTime: string;
  status: string;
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

function formatBdt(minor: string | number | undefined): string {
  const num = typeof minor === 'string' ? Number(minor) : minor;
  const safe = typeof num === 'number' && Number.isFinite(num) ? num : 0;
  return `৳ ${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function AssetsManagementPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<AssetTab>('register');

  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [reminders, setReminders] = useState<MaintenanceReminder[]>([]);
  const [bookings, setBookings] = useState<RoomBookingRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [qrModalAsset, setQrModalAsset] = useState<AssetRecord | null>(null);

  // Category Form
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catDepMethod, setCatDepMethod] = useState<'STRAIGHT_LINE' | 'REDUCING_BALANCE' | 'NONE'>(
    'STRAIGHT_LINE',
  );

  // Asset Form
  const [assetTag, setAssetTag] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCategoryId, setAssetCategoryId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-01',
  );
  const [purchaseCostBdt, setPurchaseCostBdt] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [department, setDepartment] = useState('');

  // Transfer History selected asset
  const [selectedAssetId, setSelectedAssetId] = useState('');

  // Maintenance Request Form
  const [maintAssetId, setMaintAssetId] = useState('');
  const [maintTitle, setMaintTitle] = useState('');
  const [maintDesc, setMaintDesc] = useState('');
  const [maintPriority, setMaintPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>(
    'MEDIUM',
  );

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
      const [cRes, aRes, rRes, bRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/assets/categories'),
        apiClient.get<unknown>('/api/v1/assets?limit=100'),
        apiClient.get<unknown>('/api/v1/assets/maintenance/preventive-reminders'),
        apiClient.get<unknown>('/api/v1/assets/bookings/calendar'),
      ]);

      if (cRes.status === 'fulfilled') {
        const list = extractArray<AssetCategory>(cRes.value);
        setCategories(list);
        if (list.length > 0 && !assetCategoryId) setAssetCategoryId(list[0]!.id);
      }
      if (aRes.status === 'fulfilled') {
        const list = extractArray<AssetRecord>(aRes.value);
        setAssets(list);
        if (list.length > 0 && !selectedAssetId) setSelectedAssetId(list[0]!.id);
        if (list.length > 0 && !maintAssetId) setMaintAssetId(list[0]!.id);
      }
      if (rRes.status === 'fulfilled') setReminders(extractArray<MaintenanceReminder>(rRes.value));
      if (bRes.status === 'fulfilled') setBookings(extractArray<RoomBookingRecord>(bRes.value));
    } finally {
      setLoading(false);
    }
  }, [assetCategoryId, selectedAssetId, maintAssetId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab !== 'transfers' || !selectedAssetId) return;
    let active = true;
    async function loadTransfers() {
      try {
        const res = await apiClient.get<unknown>(`/api/v1/assets/${selectedAssetId}/transfers`);
        if (active) setTransfers(extractArray<TransferRecord>(res));
      } catch {
        if (active) setTransfers([]);
      }
    }
    void loadTransfers();
    return () => {
      active = false;
    };
  }, [activeTab, selectedAssetId]);

  // 1. Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catCode.trim() || !catName.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/categories', {
        code: catCode.trim().toUpperCase(),
        name: catName.trim(),
        depreciationMethod: catDepMethod,
      });
      setCatCode('');
      setCatName('');
      showMessage('success', bi('Asset category created.', 'অ্যাসেট ক্যাটাগরি তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create category.', 'ক্যাটাগরি তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Register Asset
  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetTag.trim() || !assetName.trim() || !assetCategoryId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets', {
        assetTag: assetTag.trim().toUpperCase(),
        name: assetName.trim(),
        categoryId: assetCategoryId,
        purchaseDate,
        purchaseCostMinorUnits: String(Math.round((Number(purchaseCostBdt) || 0) * 100)),
        ...(locationDesc.trim() ? { locationDescription: locationDesc.trim() } : {}),
        ...(department.trim() ? { department: department.trim() } : {}),
      });
      setAssetTag('');
      setAssetName('');
      setPurchaseCostBdt('');
      setLocationDesc('');
      setDepartment('');
      showMessage('success', bi('Asset registered in database.', 'অ্যাসেট ডাটাবেসে সংরক্ষিত হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to register asset.', 'অ্যাসেট সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Submit Maintenance Request
  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintAssetId || !maintTitle.trim() || !maintDesc.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/maintenance/requests', {
        assetId: maintAssetId,
        title: maintTitle.trim(),
        description: maintDesc.trim(),
        priority: maintPriority,
      });
      setMaintTitle('');
      setMaintDesc('');
      showMessage('success', bi('Maintenance request submitted.', 'রক্ষণাবেক্ষণ অনুরোধ জমা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to submit maintenance request.', 'অনুরোধ জমা ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Review Room Booking
  const handleReviewBooking = async (bookingId: string, status: 'APPROVED' | 'REJECTED') => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/bookings/${bookingId}/review`, { status });
      showMessage(
        'success',
        status === 'APPROVED'
          ? bi('Room booking approved.', 'কক্ষ বুকিং অনুমোদিত হয়েছে।')
          : bi('Room booking rejected.', 'কক্ষ বুকিং বাতিল হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update booking.', 'বুকিং আপডেট ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAssets = assets.filter((a) => {
    const q = searchQuery.toLowerCase();
    return (
      a.assetTag.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      (a.locationDescription ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/assets" label="Fixed Assets Register API" />

      {/* Header & Tabs */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Assets & Facility Management', 'সম্পদ ও ফ্যাসিলিটি ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage fixed asset categories, QR labels, transfers, maintenance work orders, and room bookings.',
                'স্থায়ী সম্পদ রেজিস্টার, কিউআর লেবেল, হস্তান্তর, রক্ষণাবেক্ষণ এবং কক্ষ বুকিং পরিচালনা করুন।',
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

        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
          {(
            [
              { id: 'register', label: bi('1. Asset Register & QR', '১. সম্পদ রেজিস্টার ও QR') },
              { id: 'transfers', label: bi('2. Transfer & Custody Log', '২. হস্তান্তর ও কাস্টডি লগ') },
              { id: 'maintenance', label: bi('3. Maintenance & Work Orders', '৩. রক্ষণাবেক্ষণ') },
              { id: 'bookings', label: bi('4. Room & Facility Bookings', '৪. কক্ষ বুকিং') },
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

      {/* TAB 1: ASSET REGISTER */}
      {activeTab === 'register' && (
        <Can
          permission="asset.read"
          fallback={
            <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
              {bi('You do not have permission to view Assets.', 'সম্পদ দেখার অনুমতি নেই।')}
            </div>
          }
        >
          <div className="space-y-6">
            {/* Step 1: Create Category */}
            <Can permission="asset.manage">
              <form
                onSubmit={handleCreateCategory}
                className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
              >
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Step 1: Create Asset Category', 'ধাপ ১: অ্যাসেট ক্যাটাগরি তৈরি করুন')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Category Code *', 'ক্যাটাগরি কোড *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={catCode}
                      onChange={(e) => setCatCode(e.target.value)}
                      placeholder="IT-EQ"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Category Name *', 'ক্যাটাগরির নাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder={bi(
                        'e.g. IT & Computer Equipment',
                        'যেমন: আইটি ও কম্পিউটার সামগ্রী',
                      )}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Depreciation Method', 'অবচয় পদ্ধতি')}
                    </label>
                    <select
                      value={catDepMethod}
                      onChange={(e) => setCatDepMethod(e.target.value as typeof catDepMethod)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="STRAIGHT_LINE">Straight Line</option>
                      <option value="REDUCING_BALANCE">Reducing Balance</option>
                      <option value="NONE">None</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {bi('+ Save Category', '+ ক্যাটাগরি সংরক্ষণ করুন')}
                </button>
              </form>

              {/* Step 2: Register Asset */}
              <form
                onSubmit={handleCreateAsset}
                className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
              >
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Step 2: Register Fixed Asset', 'ধাপ ২: নতুন স্থায়ী সম্পদ যোগ করুন')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Asset Tag *', 'অ্যাসেট ট্যাগ *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={assetTag}
                      onChange={(e) => setAssetTag(e.target.value)}
                      placeholder="LAB-COMP-001"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Asset Name *', 'সম্পদের নাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={assetName}
                      onChange={(e) => setAssetName(e.target.value)}
                      placeholder={bi(
                        'e.g. Computer Workstation Core i7',
                        'যেমন: কম্পিউটার ওয়ার্কস্টেশন',
                      )}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Category *', 'ক্যাটাগরি *')}
                    </label>
                    <select
                      required
                      value={assetCategoryId}
                      onChange={(e) => setAssetCategoryId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {categories.length === 0 ? (
                        <option value="">
                          {bi('Create category above first', 'আগে ক্যাটাগরি তৈরি করুন')}
                        </option>
                      ) : (
                        categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.code})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Purchase Date *', 'ক্রয়ের তারিখ *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Purchase Cost (BDT) *', 'ক্রয়মূল্য (টাকা) *')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={purchaseCostBdt}
                      onChange={(e) => setPurchaseCostBdt(e.target.value)}
                      placeholder="85000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Location / Room (Optional)', 'অবস্থান / কক্ষ (ঐচ্ছিক)')}
                    </label>
                    <input
                      type="text"
                      value={locationDesc}
                      onChange={(e) => setLocationDesc(e.target.value)}
                      placeholder="Computer Lab-2"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting || !assetCategoryId}
                  className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {bi('+ Register Asset', '+ সম্পদ সংরক্ষণ করুন')}
                </button>
              </form>
            </Can>

            {/* Assets Table */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi(
                    `Registered Assets (${filteredAssets.length})`,
                    `নিবন্ধিত সম্পদ (${filteredAssets.length})`,
                  )}
                </h2>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={bi('Search by tag or name...', 'ট্যাগ বা নাম দিয়ে খুঁজুন...')}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-full sm:w-64"
                />
              </div>

              {loading ? (
                <p className="text-xs text-slate-400">{bi('Loading assets...', 'লোড হচ্ছে...')}</p>
              ) : filteredAssets.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                  {bi(
                    'No fixed assets registered in the database yet.',
                    'ডাটাবেসে এখনো কোনো সম্পদ নিবন্ধিত হয়নি।',
                  )}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Asset Tag', 'ট্যাগ')}</th>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Location', 'অবস্থান')}</th>
                        <th className="py-2.5 px-3">{bi('Purchase Cost', 'ক্রয়মূল্য')}</th>
                        <th className="py-2.5 px-3">{bi('Book Value', 'বর্তমান মূল্য')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('QR Label', 'QR')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAssets.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                            {a.assetTag}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{a.name}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {a.locationDescription || '-'}
                          </td>
                          <td className="py-2.5 px-3">{formatBdt(a.purchaseCostMinorUnits)}</td>
                          <td className="py-2.5 px-3 font-semibold">
                            {formatBdt(a.currentBookValueMinorUnits ?? a.purchaseCostMinorUnits)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {a.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setQrModalAsset(a)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold"
                            >
                              {bi('View QR', 'QR দেখুন')}
                            </button>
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
      )}

      {/* TAB 2: TRANSFERS */}
      {activeTab === 'transfers' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Asset Transfer & Custody History', 'সম্পদ হস্তান্তর ও কাস্টডি ইতিহাস')}
            </h2>
            {assets.length > 0 && (
              <div className="w-full sm:w-72">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Asset', 'সম্পদ নির্বাচন করুন')}
                </label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {transfers.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No transfer records found for this asset.', 'এই সম্পদের কোনো হস্তান্তর রেকর্ড নেই।')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {transfers.map((t) => (
                <div key={t.id} className="py-3 flex justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.fromLocation || '-'} → {t.toLocation || '-'}
                    </p>
                    {t.reason && <p className="text-slate-500 mt-0.5">{t.reason}</p>}
                  </div>
                  <span className="text-slate-400">
                    {t.createdAt ? String(t.createdAt).split('T')[0] : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MAINTENANCE */}
      {activeTab === 'maintenance' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateMaintenance}
            className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Submit Maintenance / Repair Request', 'রক্ষণাবেক্ষণ / মেরামত অনুরোধ জমা দিন')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Asset *', 'সম্পদ নির্বাচন করুন *')}
                </label>
                <select
                  required
                  value={maintAssetId}
                  onChange={(e) => setMaintAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {assets.length === 0 ? (
                    <option value="">{bi('Register an asset first', 'আগে সম্পদ যোগ করুন')}</option>
                  ) : (
                    assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.assetTag} — {a.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Issue Title *', 'সমস্যার শিরোনাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={maintTitle}
                  onChange={(e) => setMaintTitle(e.target.value)}
                  placeholder={bi('e.g. Projector lamp flickering', 'যেমন: প্রজেক্টর ল্যাম্প সমস্যা')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Priority *', 'অগ্রাধিকার *')}
                </label>
                <select
                  value={maintPriority}
                  onChange={(e) => setMaintPriority(e.target.value as typeof maintPriority)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Description *', 'বিস্তারিত বিবরণ *')}
              </label>
              <textarea
                rows={3}
                required
                value={maintDesc}
                onChange={(e) => setMaintDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !maintAssetId}
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {bi('Submit Request', 'অনুরোধ জমা দিন')}
            </button>
          </form>

          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              {bi('Upcoming Preventive Maintenance', 'আসন্ন রক্ষণাবেক্ষণ তালিকা')}
            </h2>
            {reminders.length === 0 ? (
              <p className="text-xs text-slate-500">
                {bi('No upcoming preventive maintenance scheduled.', 'কোনো আসন্ন রক্ষণাবেক্ষণ নেই।')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {reminders.map((r) => (
                  <div key={r.id} className="py-2.5 flex justify-between">
                    <span className="font-semibold text-slate-900">{r.title}</span>
                    <span className="text-slate-500">
                      {r.nextDueDate ? String(r.nextDueDate).split('T')[0] : '-'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ROOM BOOKINGS */}
      {activeTab === 'bookings' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Room & Facility Bookings', 'কক্ষ ও হল বুকিং তালিকা')}
          </h2>
          {bookings.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No room bookings found in the database.', 'ডাটাবেসে কোনো কক্ষ বুকিং নেই।')}
            </p>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{b.purpose}</p>
                    <p className="text-xs text-slate-500">
                      {b.room?.name || b.roomId} • {String(b.startTime).slice(0, 16)} →{' '}
                      {String(b.endTime).slice(0, 16)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                      {b.status}
                    </span>
                    {b.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReviewBooking(b.id, 'APPROVED')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          {bi('Approve', 'অনুমোদন')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewBooking(b.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                        >
                          {bi('Reject', 'বাতিল')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* QR LABEL MODAL */}
      {qrModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center space-y-3">
            <h3 className="text-base font-bold text-slate-900">{qrModalAsset.name}</h3>
            <p className="font-mono text-sm font-bold text-emerald-700">{qrModalAsset.assetTag}</p>
            <p className="text-xs text-slate-500">{qrModalAsset.locationDescription || '-'}</p>
            <div className="flex justify-center gap-2 pt-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold"
              >
                {bi('Print Label', 'প্রিন্ট করুন')}
              </button>
              <button
                type="button"
                onClick={() => setQrModalAsset(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                {bi('Close', 'বন্ধ করুন')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
