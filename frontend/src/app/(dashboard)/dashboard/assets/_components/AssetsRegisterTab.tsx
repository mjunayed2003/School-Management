'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon } from '@/components/ui/icons';
import {
  formatBdt,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type AssetCategory,
  type AssetRecord,
  type AssetStatusValue,
  type DepreciationMethodValue,
  type ExpiringAlerts,
  type TimetableRoomOption,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface AssetsRegisterTabProps {
  categories: AssetCategory[];
  assets: AssetRecord[];
  rooms: TimetableRoomOption[];
  expiringAlerts: ExpiringAlerts;
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  categoryFilter: string;
  statusFilter: string;
  onSearchQueryChange: (val: string) => void;
  onCategoryFilterChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateCategory: (payload: {
    code: string;
    name: string;
    nameBn?: string;
    depreciationMethod: DepreciationMethodValue;
    defaultUsefulLifeMonths: number;
    depreciationRateBasisPoints: number;
  }) => Promise<boolean>;
  onCreateAsset: (payload: {
    assetTag: string;
    name: string;
    nameBn?: string;
    categoryId: string;
    purchaseDate: string;
    purchaseCostMinorUnits: string;
    salvageValueMinorUnits: string;
    locationRoomId?: string;
    locationDescription?: string;
    department?: string;
    serialNumber?: string;
    supplier?: string;
  }) => Promise<boolean>;
  onUpdateAssetStatus: (id: string, status: AssetStatusValue) => Promise<void>;
  onOpenQr: (asset: AssetRecord) => void;
  bi: (en: string, bn: string) => string;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'IN_USE':
      return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30';
    case 'IN_STORE':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'UNDER_MAINTENANCE':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'DISPOSED':
    case 'WRITTEN_OFF':
    case 'LOST':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function AssetsRegisterTab({
  categories,
  assets,
  rooms,
  expiringAlerts,
  loading,
  submitting,
  searchQuery,
  categoryFilter,
  statusFilter,
  onSearchQueryChange,
  onCategoryFilterChange,
  onStatusFilterChange,
  onApplyFilters,
  onCreateCategory,
  onCreateAsset,
  onUpdateAssetStatus,
  onOpenQr,
  bi,
}: AssetsRegisterTabProps) {
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catNameBn, setCatNameBn] = useState('');
  const [catDepMethod, setCatDepMethod] = useState<DepreciationMethodValue>('STRAIGHT_LINE');
  const [catLifeMonths, setCatLifeMonths] = useState('60');
  const [catRatePercent, setCatRatePercent] = useState('20');

  const [assetTag, setAssetTag] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetNameBn, setAssetNameBn] = useState('');
  const [assetCategoryId, setAssetCategoryId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getDhakaDateIso());
  const [purchaseCostBdt, setPurchaseCostBdt] = useState('');
  const [salvageBdt, setSalvageBdt] = useState('0');
  const [locationRoomId, setLocationRoomId] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [department, setDepartment] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [supplier, setSupplier] = useState('');

  const effectiveCategoryId = assetCategoryId || categories[0]?.id || '';

  const handleCatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catCode.trim() || !catName.trim()) return;
    const ratePct = Math.max(0, Math.min(100, Number(catRatePercent) || 20));
    const life = Math.max(1, Math.min(600, Math.round(Number(catLifeMonths) || 60)));
    const ok = await onCreateCategory({
      code: catCode.trim().toUpperCase(),
      name: catName.trim(),
      ...(catNameBn.trim() ? { nameBn: catNameBn.trim() } : {}),
      depreciationMethod: catDepMethod,
      defaultUsefulLifeMonths: life,
      depreciationRateBasisPoints: Math.round(ratePct * 100),
    });
    if (ok) {
      setCatCode('');
      setCatName('');
      setCatNameBn('');
    }
  };

  const handleAssetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetTag.trim() || !assetName.trim() || !effectiveCategoryId) return;
    const ok = await onCreateAsset({
      assetTag: assetTag.trim().toUpperCase(),
      name: assetName.trim(),
      ...(assetNameBn.trim() ? { nameBn: assetNameBn.trim() } : {}),
      categoryId: effectiveCategoryId,
      purchaseDate,
      purchaseCostMinorUnits: String(Math.max(0, Math.round((Number(purchaseCostBdt) || 0) * 100))),
      salvageValueMinorUnits: String(Math.max(0, Math.round((Number(salvageBdt) || 0) * 100))),
      ...(locationRoomId ? { locationRoomId } : {}),
      ...(locationDesc.trim() ? { locationDescription: locationDesc.trim() } : {}),
      ...(department.trim() ? { department: department.trim() } : {}),
      ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
      ...(supplier.trim() ? { supplier: supplier.trim() } : {}),
    });
    if (ok) {
      setAssetTag('');
      setAssetName('');
      setAssetNameBn('');
      setPurchaseCostBdt('');
      setSalvageBdt('0');
      setLocationRoomId('');
      setLocationDesc('');
      setDepartment('');
      setSerialNumber('');
      setSupplier('');
    }
  };

  const expiringCount =
    expiringAlerts.warrantyExpiring.length + expiringAlerts.insuranceExpiring.length;

  return (
    <div className="space-y-6">
      {expiringCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-none p-3.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              {bi(
                `${expiringCount} warranty/insurance expirations within 30 days`,
                `আগামী ৩০ দিনের মধ্যে ${expiringCount}টি সম্পদের ওয়ারেন্টি/ইন্স্যুরেন্স মেয়াদ শেষ হবে`,
              )}
            </p>
            <p className="text-[11px] text-amber-800 mt-0.5">
              {[...expiringAlerts.warrantyExpiring, ...expiringAlerts.insuranceExpiring]
                .slice(0, 4)
                .map((a) => `${a.assetTag} (${a.name})`)
                .join(' • ')}
            </p>
          </div>
        </div>
      )}

      <Can anyPermissions={['asset.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Step 1: Create Category */}
          <form
            onSubmit={handleCatSubmit}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 1: Asset Category', 'ধাপ ১: অ্যাসেট ক্যাটাগরি')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Configure depreciation rules & taxonomy.',
                  'অবচয় পদ্ধতি এবং ক্যাটাগরি নির্ধারণ করুন।',
                )}
              </p>
            </div>

            <div className="space-y-3">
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category Name (English) *', 'ক্যাটাগরির নাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={bi('e.g. IT & Computer Equipment', 'যেমন: আইটি ও কম্পিউটার সামগ্রী')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category Name (Bangla)', 'ক্যাটাগরির নাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={catNameBn}
                  onChange={(e) => setCatNameBn(e.target.value)}
                  placeholder="যেমন: আইটি সরঞ্জাম"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Depreciation Method', 'অবচয় পদ্ধতি')}
                </label>
                <select
                  value={catDepMethod}
                  onChange={(e) => setCatDepMethod(e.target.value as DepreciationMethodValue)}
                  className={INPUT_CLASS}
                >
                  <option value="STRAIGHT_LINE">Straight Line</option>
                  <option value="REDUCING_BALANCE">Reducing Balance</option>
                  <option value="NONE">None</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Life (Months)', 'মেয়াদ (মাস)')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    value={catLifeMonths}
                    onChange={(e) => setCatLifeMonths(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Annual Rate (%)', 'বার্ষিক হার (%)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={catRatePercent}
                    onChange={(e) => setCatRatePercent(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <button type="submit" disabled={submitting} className={`w-full ${PRIMARY_BTN_CLASS}`}>
              {bi('Save Category', 'ক্যাটাগরি সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Step 2: Register Fixed Asset */}
          <form
            onSubmit={handleAssetSubmit}
            className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 2: Register Fixed Asset', 'ধাপ ২: নতুন স্থায়ী সম্পদ নিবন্ধন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Record asset tag, category, valuation, and room/custody placement.',
                  'সম্পদের ট্যাগ, ক্যাটাগরি, ক্রয়মূল্য এবং অবস্থান সংরক্ষণ করুন।',
                )}
              </p>
            </div>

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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Asset Name (English) *', 'সম্পদের নাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder={bi('e.g. Computer Workstation Core i7', 'যেমন: কম্পিউটার ওয়ার্কস্টেশন')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Asset Name (Bangla)', 'সম্পদের নাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={assetNameBn}
                  onChange={(e) => setAssetNameBn(e.target.value)}
                  placeholder="যেমন: ল্যাব কম্পিউটার"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category *', 'ক্যাটাগরি *')}
                </label>
                <select
                  required
                  value={effectiveCategoryId}
                  onChange={(e) => setAssetCategoryId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {categories.length === 0 ? (
                    <option value="">{bi('Create category first', 'আগে ক্যাটাগরি তৈরি করুন')}</option>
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Purchase Cost (BDT) *', 'ক্রয়মূল্য (টাকা) *')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={purchaseCostBdt}
                  onChange={(e) => setPurchaseCostBdt(e.target.value)}
                  placeholder="85000"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Salvage Value (BDT)', 'ভগ্নাবশেষ মূল্য (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={salvageBdt}
                  onChange={(e) => setSalvageBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Campus Room', 'ক্যাম্পাস কক্ষ')}
                </label>
                <select
                  value={locationRoomId}
                  onChange={(e) => setLocationRoomId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Select room (optional)', 'কক্ষ নির্বাচন (ঐচ্ছিক)')}</option>
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.name} ({rm.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Location Description', 'অবস্থানের বিবরণ')}
                </label>
                <input
                  type="text"
                  value={locationDesc}
                  onChange={(e) => setLocationDesc(e.target.value)}
                  placeholder="Computer Lab-2"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Department', 'বিভাগ')}
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Science & IT"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Serial Number', 'সিরিয়াল নম্বর')}
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="SN-992817"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Supplier', 'সরবরাহকারী')}
                </label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Star Tech Ltd."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !effectiveCategoryId}
                className={PRIMARY_BTN_CLASS}
              >
                {bi('Register Asset', 'সম্পদ সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        </div>
      </Can>

      {/* Registered Assets Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi(`Registered Assets (${assets.length})`, `নিবন্ধিত সম্পদ (${assets.length})`)}
            </h2>
            <p className="text-[11px] text-slate-500">
              {bi(
                'Live fixed asset ledger with current depreciated book value.',
                'ডাটাবেসে সংরক্ষিত স্থায়ী সম্পদের তালিকা ও বর্তমান মূল্য।',
              )}
            </p>
          </div>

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
              placeholder={bi('Search tag, name, location...', 'ট্যাগ বা নাম দিয়ে খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Categories', 'সকল ক্যাটাগরি')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Status', 'সকল স্ট্যাটাস')}</option>
              <option value="IN_USE">IN_USE</option>
              <option value="IN_STORE">IN_STORE</option>
              <option value="UNDER_MAINTENANCE">UNDER_MAINTENANCE</option>
              <option value="DISPOSED">DISPOSED</option>
              <option value="WRITTEN_OFF">WRITTEN_OFF</option>
              <option value="LOST">LOST</option>
            </select>
            <button type="button" onClick={onApplyFilters} className={PRIMARY_BTN_CLASS}>
              {bi('Filter', 'খুঁজুন')}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            {bi('Loading assets from database...', 'ডাটাবেস থেকে সম্পদ লোড হচ্ছে...')}
          </p>
        ) : assets.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
            {bi(
              'No fixed assets found in the database.',
              'ডাটাবেসে এখনো কোনো স্থায়ী সম্পদ পাওয়া যায়নি।',
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Asset Tag', 'ট্যাগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Category', 'ক্যাটাগরি')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Location', 'অবস্থান')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Purchase Cost', 'ক্রয়মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Book Value', 'বর্তমান মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">{a.assetTag}</td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-900">{a.name}</p>
                      {a.nameBn && <p className="text-[11px] text-slate-500">{a.nameBn}</p>}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {a.categoryName || a.category?.name || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {a.locationRoomName || a.locationDescription || '-'}
                    </td>
                    <td className="py-2.5 px-3">{formatBdt(a.purchaseCostMinorUnits)}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {formatBdt(a.currentBookValueMinorUnits ?? a.purchaseCostMinorUnits)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 border text-[10px] font-semibold rounded-none ${getStatusBadgeClass(
                          a.status,
                        )}`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Can anyPermissions={['asset.manage']}>
                          {a.status !== 'DISPOSED' && a.status !== 'WRITTEN_OFF' && (
                            <select
                              aria-label={bi(`Status for ${a.assetTag}`, `${a.assetTag} স্ট্যাটাস`)}
                              value={a.status}
                              disabled={submitting}
                              onChange={(e) =>
                                void onUpdateAssetStatus(a.id, e.target.value as AssetStatusValue)
                              }
                              className="px-2 py-1 rounded-none border border-slate-300 bg-white text-[11px] text-slate-700 focus:outline-none focus:border-[#2E7D32]"
                            >
                              <option value="IN_USE">IN_USE</option>
                              <option value="IN_STORE">IN_STORE</option>
                              <option value="UNDER_MAINTENANCE">UNDER_MAINTENANCE</option>
                              <option value="LOST">LOST</option>
                            </select>
                          )}
                        </Can>
                        <button
                          type="button"
                          onClick={() => onOpenQr(a)}
                          className={`${OUTLINE_BTN_CLASS} px-2.5 py-1 text-[11px]`}
                        >
                          {bi('View QR', 'QR দেখুন')}
                        </button>
                      </div>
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
