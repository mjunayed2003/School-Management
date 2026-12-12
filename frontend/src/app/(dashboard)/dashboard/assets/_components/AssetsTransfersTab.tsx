'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type AssetRecord,
  type StaffOption,
  type TimetableRoomOption,
  type TransferRecord,
} from './types';

interface AssetsTransfersTabProps {
  assets: AssetRecord[];
  rooms: TimetableRoomOption[];
  staffList: StaffOption[];
  selectedAssetId: string;
  onSelectAssetId: (id: string) => void;
  transfers: TransferRecord[];
  submitting: boolean;
  onTransferAsset: (
    assetId: string,
    payload: {
      toRoomId?: string;
      toCustodianUserId?: string;
      toLocationDescription?: string;
      reason: string;
    },
  ) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

function getStaffLabel(s: StaffOption): string {
  const name = s.metadata?.fullName || s.fullName || s.name || s.employeeId || 'Staff';
  return s.employeeId ? `${name} (${s.employeeId})` : name;
}

export function AssetsTransfersTab({
  assets,
  rooms,
  staffList,
  selectedAssetId,
  onSelectAssetId,
  transfers,
  submitting,
  onTransferAsset,
  bi,
}: AssetsTransfersTabProps) {
  const [toRoomId, setToRoomId] = useState('');
  const [toCustodianUserId, setToCustodianUserId] = useState('');
  const [toLocationDescription, setToLocationDescription] = useState('');
  const [reason, setReason] = useState('');

  const effectiveAssetId = selectedAssetId || assets[0]?.id || '';
  const custodianOptions = staffList.filter((s) => Boolean(s.userId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAssetId || reason.trim().length < 5) return;
    const ok = await onTransferAsset(effectiveAssetId, {
      ...(toRoomId ? { toRoomId } : {}),
      ...(toCustodianUserId ? { toCustodianUserId } : {}),
      ...(toLocationDescription.trim()
        ? { toLocationDescription: toLocationDescription.trim() }
        : {}),
      reason: reason.trim(),
    });
    if (ok) {
      setToRoomId('');
      setToCustodianUserId('');
      setToLocationDescription('');
      setReason('');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['asset.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Transfer Asset & Reassign Custody', 'সম্পদ হস্তান্তর ও দায়িত্ব পরিবর্তন')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Every transfer is recorded in an immutable append-only custody audit trail.',
                'প্রতিটি হস্তান্তর অপরিবর্তনীয় কাস্টডি অডিট লগে সংরক্ষিত হয়।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Asset *', 'সম্পদ নির্বাচন করুন *')}
              </label>
              <select
                required
                value={effectiveAssetId}
                onChange={(e) => onSelectAssetId(e.target.value)}
                className={INPUT_CLASS}
              >
                {assets.length === 0 ? (
                  <option value="">{bi('No assets available', 'কোনো সম্পদ নেই')}</option>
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
                {bi('New Campus Room', 'নতুন ক্যাম্পাস কক্ষ')}
              </label>
              <select
                value={toRoomId}
                onChange={(e) => setToRoomId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{bi('Keep / unspecified', 'অপরিবর্তিত')}</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('New Custodian (Staff)', 'নতুন দায়িত্বপ্রাপ্ত (স্টাফ)')}
              </label>
              <select
                value={toCustodianUserId}
                onChange={(e) => setToCustodianUserId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{bi('Keep / unspecified', 'অপরিবর্তিত')}</option>
                {custodianOptions.map((s) => (
                  <option key={s.id} value={s.userId!}>
                    {getStaffLabel(s)}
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
                value={toLocationDescription}
                onChange={(e) => setToLocationDescription(e.target.value)}
                placeholder="Physics Lab, 2nd Floor"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Transfer Reason *', 'হস্তান্তরের কারণ *')}
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={bi(
                  'e.g. Relocated workstation to Computer Lab-2 for practical exam',
                  'যেমন: ব্যবহারিক পরীক্ষার জন্য কম্পিউটার ল্যাব-২ এ স্থানান্তর',
                )}
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !effectiveAssetId}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('Record Transfer', 'হস্তান্তর সংরক্ষণ করুন')}
            </button>
          </div>
        </form>
      </Can>

      {/* Custody History List */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Asset Transfer & Custody History', 'সম্পদ হস্তান্তর ও কাস্টডি ইতিহাস')}
            </h2>
            <p className="text-[11px] text-slate-500">
              {bi(
                'Chronological room and custodian movements.',
                'সময়ের ক্রমানুসারে কক্ষ ও দায়িত্ব হস্তান্তরের রেকর্ড।',
              )}
            </p>
          </div>

          {assets.length > 0 && (
            <div className="w-full sm:w-72">
              <select
                value={effectiveAssetId}
                onChange={(e) => onSelectAssetId(e.target.value)}
                className={INPUT_CLASS}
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
          <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
            {bi('No transfer records found for this asset.', 'এই সম্পদের কোনো হস্তান্তর রেকর্ড নেই।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Date', 'তারিখ')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('From Location', 'পূর্বের অবস্থান')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('To Location', 'নতুন অবস্থান')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Custodian', 'দায়িত্বপ্রাপ্ত')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Authorized By', 'অনুমোদনকারী')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((t) => {
                  const fromLoc =
                    t.fromRoomName || t.fromLocationDescription || t.fromLocation || '-';
                  const toLoc = t.toRoomName || t.toLocationDescription || t.toLocation || '-';
                  const dateStr = t.assignedAt || t.createdAt;
                  return (
                    <tr key={t.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {dateStr ? String(dateStr).split('T')[0] : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{fromLoc}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#2E7D32]">{toLoc}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {t.fromCustodianName || '-'} → {t.toCustodianName || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{t.reason || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {t.authorizedByName || t.authorizedById || '-'}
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
