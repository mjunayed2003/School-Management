'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type AssetCategory,
  type AssetRecord,
  type MaintenancePriorityValue,
  type MaintenanceRequest,
  type MaintenanceStatusValue,
  type PreventiveSchedule,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface AssetsMaintenanceTabProps {
  assets: AssetRecord[];
  categories: AssetCategory[];
  requests: MaintenanceRequest[];
  schedules: PreventiveSchedule[];
  reminders: PreventiveSchedule[];
  submitting: boolean;
  onCreateRequest: (payload: {
    assetId: string;
    title: string;
    description: string;
    priority: MaintenancePriorityValue;
  }) => Promise<boolean>;
  onUpdateWorkOrder: (
    id: string,
    payload: {
      status: MaintenanceStatusValue;
      assignedTechnician?: string;
      costPartsMinorUnits?: string;
      costLaborMinorUnits?: string;
      resolutionNotes?: string;
    },
  ) => Promise<boolean>;
  onCreateSchedule: (payload: {
    assetId?: string;
    categoryId?: string;
    title: string;
    frequencyDays: number;
    nextDueDate: string;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

export function AssetsMaintenanceTab({
  assets,
  categories,
  requests,
  schedules,
  reminders,
  submitting,
  onCreateRequest,
  onUpdateWorkOrder,
  onCreateSchedule,
  bi,
}: AssetsMaintenanceTabProps) {
  const [maintAssetId, setMaintAssetId] = useState('');
  const [maintTitle, setMaintTitle] = useState('');
  const [maintDesc, setMaintDesc] = useState('');
  const [maintPriority, setMaintPriority] = useState<MaintenancePriorityValue>('MEDIUM');

  // Work order quick edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<MaintenanceStatusValue>('IN_PROGRESS');
  const [editTech, setEditTech] = useState('');
  const [editPartsBdt, setEditPartsBdt] = useState('0');
  const [editLaborBdt, setEditLaborBdt] = useState('0');
  const [editNotes, setEditNotes] = useState('');

  // Preventive schedule form
  const [schedTitle, setSchedTitle] = useState('');
  const [schedAssetId, setSchedAssetId] = useState('');
  const [schedCategoryId, setSchedCategoryId] = useState('');
  const [schedFreqDays, setSchedFreqDays] = useState('90');
  const [schedNextDueDate, setSchedNextDueDate] = useState(getDhakaDateIso());

  const effectiveAssetId = maintAssetId || assets[0]?.id || '';

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAssetId || !maintTitle.trim() || !maintDesc.trim()) return;
    const ok = await onCreateRequest({
      assetId: effectiveAssetId,
      title: maintTitle.trim(),
      description: maintDesc.trim(),
      priority: maintPriority,
    });
    if (ok) {
      setMaintTitle('');
      setMaintDesc('');
    }
  };

  const startEditWorkOrder = (req: MaintenanceRequest) => {
    setEditingId(req.id);
    setEditStatus(req.status);
    setEditTech(req.assignedTechnician || '');
    setEditPartsBdt(String(Number(req.costPartsMinorUnits || 0) / 100));
    setEditLaborBdt(String(Number(req.costLaborMinorUnits || 0) / 100));
    setEditNotes(req.resolutionNotes || '');
  };

  const handleSaveWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const ok = await onUpdateWorkOrder(editingId, {
      status: editStatus,
      ...(editTech.trim() ? { assignedTechnician: editTech.trim() } : {}),
      costPartsMinorUnits: String(Math.max(0, Math.round((Number(editPartsBdt) || 0) * 100))),
      costLaborMinorUnits: String(Math.max(0, Math.round((Number(editLaborBdt) || 0) * 100))),
      ...(editNotes.trim() ? { resolutionNotes: editNotes.trim() } : {}),
    });
    if (ok) setEditingId(null);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim()) return;
    const ok = await onCreateSchedule({
      ...(schedAssetId ? { assetId: schedAssetId } : {}),
      ...(schedCategoryId ? { categoryId: schedCategoryId } : {}),
      title: schedTitle.trim(),
      frequencyDays: Math.max(1, Math.round(Number(schedFreqDays) || 90)),
      nextDueDate: schedNextDueDate,
    });
    if (ok) {
      setSchedTitle('');
      setSchedAssetId('');
      setSchedCategoryId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Submit Maintenance Request */}
        <Can anyPermissions={['maintenance.request', 'maintenance.manage']}>
          <form
            onSubmit={handleRequestSubmit}
            className="lg:col-span-2 bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Submit Maintenance / Repair Request', 'রক্ষণাবেক্ষণ / মেরামত অনুরোধ জমা দিন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Faulty assets automatically transition to UNDER_MAINTENANCE until resolved.',
                  'ত্রুটিপূর্ণ সম্পদ সমাধান না হওয়া পর্যন্ত মেরামতাধীন অবস্থায় থাকবে।',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Asset *', 'সম্পদ নির্বাচন করুন *')}
                </label>
                <select
                  required
                  value={effectiveAssetId}
                  onChange={(e) => setMaintAssetId(e.target.value)}
                  className={INPUT_CLASS}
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
                  minLength={3}
                  value={maintTitle}
                  onChange={(e) => setMaintTitle(e.target.value)}
                  placeholder={bi('e.g. Projector lamp flickering', 'যেমন: প্রজেক্টর ল্যাম্প সমস্যা')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Priority *', 'অগ্রাধিকার *')}
                </label>
                <select
                  value={maintPriority}
                  onChange={(e) => setMaintPriority(e.target.value as MaintenancePriorityValue)}
                  className={INPUT_CLASS}
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Description *', 'বিস্তারিত বিবরণ *')}
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={maintDesc}
                onChange={(e) => setMaintDesc(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !effectiveAssetId}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('Submit Request', 'অনুরোধ জমা দিন')}
            </button>
          </form>
        </Can>

        {/* Preventive Schedule Creation */}
        <Can anyPermissions={['maintenance.manage']}>
          <form
            onSubmit={handleScheduleSubmit}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-3"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Preventive Schedule', 'নিয়মিত রক্ষণাবেক্ষণ সময়সূচি')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi('Recurring servicing reminders.', 'পুনরাবৃত্ত সার্ভিসিং রিমাইন্ডার।')}
              </p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Schedule Title *', 'কাজের শিরোনাম *')}
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder={bi('e.g. AC Filter Servicing', 'যেমন: এসি ফিল্টার সার্ভিসিং')}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Asset (Optional)', 'সম্পদ (ঐচ্ছিক)')}
                </label>
                <select
                  value={schedAssetId}
                  onChange={(e) => setSchedAssetId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Any', 'যেকোনো')}</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Category (Optional)', 'ক্যাটাগরি (ঐচ্ছিক)')}
                </label>
                <select
                  value={schedCategoryId}
                  onChange={(e) => setSchedCategoryId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Any', 'যেকোনো')}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Every (Days) *', 'বিরতি (দিন) *')}
                </label>
                <input
                  type="number"
                  min="1"
                  max="1825"
                  required
                  value={schedFreqDays}
                  onChange={(e) => setSchedFreqDays(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Next Due Date *', 'পরবর্তী তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={schedNextDueDate}
                  onChange={(e) => setSchedNextDueDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button type="submit" disabled={submitting} className={`w-full ${PRIMARY_BTN_CLASS}`}>
              {bi('Save Schedule', 'সময়সূচি সংরক্ষণ করুন')}
            </button>
          </form>
        </Can>
      </div>

      {/* Work Orders Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Maintenance Work Orders (${requests.length})`,
              `রক্ষণাবেক্ষণ ও মেরামত তালিকা (${requests.length})`,
            )}
          </h2>
        </div>

        {editingId && (
          <form
            onSubmit={handleSaveWorkOrder}
            className="bg-[#EDF7EE]/60 border border-[#2E7D32]/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#2E7D32]">
                {bi('Update Work Order', 'ওয়ার্ক অর্ডার আপডেট করুন')}
              </p>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                {bi('Cancel', 'বাতিল')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Status', 'স্ট্যাটাস')}
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as MaintenanceStatusValue)}
                  className={INPUT_CLASS}
                >
                  <option value="REQUESTED">REQUESTED</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Technician', 'টেকনিশিয়ান')}
                </label>
                <input
                  type="text"
                  value={editTech}
                  onChange={(e) => setEditTech(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Parts Cost (BDT)', 'যন্ত্রাংশ খরচ')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPartsBdt}
                  onChange={(e) => setEditPartsBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Labor Cost (BDT)', 'মজুরি খরচ')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editLaborBdt}
                  onChange={(e) => setEditLaborBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Resolution Notes', 'সমাধান নোট')}
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {bi('Save Work Order', 'আপডেট সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        )}

        {requests.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi(
              'No maintenance requests recorded in the database.',
              'ডাটাবেসে কোনো রক্ষণাবেক্ষণ অনুরোধ নেই।',
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Req #', 'নম্বর')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Asset', 'সম্পদ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Issue', 'সমস্যা')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Priority', 'অগ্রাধিকার')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Total Cost', 'মোট খরচ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#2E7D32]">
                      {r.requestNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold">{r.assetTag}</span> — {r.assetName}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-900">{r.title}</p>
                      {r.assignedTechnician && (
                        <p className="text-[11px] text-slate-500">Tech: {r.assignedTechnician}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{r.priority}</td>
                    <td className="py-2.5 px-3">{formatBdt(r.totalCostMinorUnits)}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                          r.status === 'COMPLETED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : r.status === 'CANCELLED'
                              ? 'bg-slate-100 text-slate-600 border-slate-300'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['maintenance.manage']}>
                        <button
                          type="button"
                          onClick={() => startEditWorkOrder(r)}
                          className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          {bi('Update', 'আপডেট')}
                        </button>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preventive Schedules & Upcoming Reminders */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi('Preventive Maintenance Schedules & Reminders', 'নিয়মিত রক্ষণাবেক্ষণ সময়সূচি')}
        </h2>
        {schedules.length === 0 && reminders.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi('No preventive maintenance scheduled.', 'কোনো নিয়মিত রক্ষণাবেক্ষণ সময়সূচি নেই।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {(schedules.length > 0 ? schedules : reminders).map((s) => (
              <div key={s.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-900">{s.title}</span>
                  {(s.assetTag || s.categoryName) && (
                    <span className="text-slate-500 ml-2">
                      ({s.assetTag ? `${s.assetTag} — ${s.assetName}` : s.categoryName})
                    </span>
                  )}
                </div>
                <span className="text-[#2E7D32] font-semibold">
                  {bi('Due:', 'তারিখ:')} {s.nextDueDate ? String(s.nextDueDate).split('T')[0] : '-'}{' '}
                  • {bi(`Every ${s.frequencyDays}d`, `প্রতি ${s.frequencyDays} দিন`)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
