'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type AssetDisposalRecord,
  type AssetRecord,
  type DepreciationEntryRecord,
  type DepreciationRunSummary,
  type DisposalMethodValue,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface AssetsGovernanceTabProps {
  assets: AssetRecord[];
  disposals: AssetDisposalRecord[];
  selectedDepAssetId: string;
  onSelectDepAssetId: (id: string) => void;
  depreciationHistory: DepreciationEntryRecord[];
  lastDepRun: DepreciationRunSummary | null;
  currentUserId?: string | undefined;
  submitting: boolean;
  onRunDepreciation: (payload: {
    periodDate: string;
    postToAccounting: boolean;
  }) => Promise<boolean>;
  onRequestDisposal: (
    assetId: string,
    payload: {
      disposalMethod: DisposalMethodValue;
      proceedsMinorUnits: string;
      reason: string;
    },
  ) => Promise<boolean>;
  onReviewDisposal: (
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function AssetsGovernanceTab({
  assets,
  disposals,
  selectedDepAssetId,
  onSelectDepAssetId,
  depreciationHistory,
  lastDepRun,
  currentUserId,
  submitting,
  onRunDepreciation,
  onRequestDisposal,
  onReviewDisposal,
  bi,
}: AssetsGovernanceTabProps) {
  const [periodDate, setPeriodDate] = useState(getDhakaDateIso());
  const [postToAccounting, setPostToAccounting] = useState(true);

  const [dispAssetId, setDispAssetId] = useState('');
  const [dispMethod, setDispMethod] = useState<DisposalMethodValue>('SCRAP');
  const [dispProceedsBdt, setDispProceedsBdt] = useState('0');
  const [dispReason, setDispReason] = useState('');

  const activeAssets = assets.filter((a) => a.status !== 'DISPOSED' && a.status !== 'WRITTEN_OFF');
  const effectiveDispAssetId = dispAssetId || activeAssets[0]?.id || '';
  const effectiveDepAssetId = selectedDepAssetId || assets[0]?.id || '';

  const handleRunDep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodDate) return;
    await onRunDepreciation({ periodDate, postToAccounting });
  };

  const handleRequestDisposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveDispAssetId || dispReason.trim().length < 5) return;
    const ok = await onRequestDisposal(effectiveDispAssetId, {
      disposalMethod: dispMethod,
      proceedsMinorUnits: String(Math.max(0, Math.round((Number(dispProceedsBdt) || 0) * 100))),
      reason: dispReason.trim(),
    });
    if (ok) {
      setDispProceedsBdt('0');
      setDispReason('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Run Monthly Depreciation */}
        <Can anyPermissions={['asset.manage']}>
          <form
            onSubmit={handleRunDep}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Run Periodic Depreciation', 'মাসিক অবচয় হিসাব চালান')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Idempotent straight-line & reducing-balance run with optional GL posting.',
                  'একই তারিখে পুনরায় চালালেও ডুপ্লিকেট অবচয় হবে না।',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Period Date *', 'অবচয় তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={periodDate}
                  onChange={(e) => setPeriodDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postToAccounting}
                  onChange={(e) => setPostToAccounting(e.target.checked)}
                  className="accent-[#2E7D32]"
                />
                <span>
                  {bi('Post journal entry to Accounting GL', 'হিসাববিজ্ঞানে জার্নাল পোস্ট করুন')}
                </span>
              </label>
            </div>

            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {bi('Execute Depreciation Job', 'অবচয় রান চালান')}
            </button>

            {lastDepRun && (
              <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 p-3 text-xs text-[#2E7D32]">
                <p className="font-semibold">
                  {bi('Last Run:', 'সর্বশেষ রান:')} {lastDepRun.periodDate} —{' '}
                  {lastDepRun.totalAssetsProcessed} {bi('assets processed', 'টি সম্পদ প্রক্রিয়াকৃত')}
                </p>
                <p className="text-[11px] mt-0.5">
                  {bi('Total Depreciation:', 'মোট অবচয়:')}{' '}
                  {formatBdt(lastDepRun.totalDepreciationAmountMinorUnits)}
                </p>
              </div>
            )}
          </form>
        </Can>

        {/* Request Disposal */}
        <Can anyPermissions={['asset.manage']}>
          <form
            onSubmit={handleRequestDisposal}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Request Asset Disposal / Write-Off', 'সম্পদ নিষ্পত্তি / রাইট-অফ অনুরোধ')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Requires maker-checker approval by Principal / Headmaster.',
                  'অধ্যক্ষ / প্রধান শিক্ষকের অনুমোদন প্রয়োজন (স্ব-অনুমোদন নিষিদ্ধ)।',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Asset *', 'সম্পদ *')}
                </label>
                <select
                  required
                  value={effectiveDispAssetId}
                  onChange={(e) => setDispAssetId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {activeAssets.length === 0 ? (
                    <option value="">{bi('No active assets', 'কোনো সক্রিয় সম্পদ নেই')}</option>
                  ) : (
                    activeAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.assetTag} — {a.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Method *', 'পদ্ধতি *')}
                </label>
                <select
                  value={dispMethod}
                  onChange={(e) => setDispMethod(e.target.value as DisposalMethodValue)}
                  className={INPUT_CLASS}
                >
                  <option value="SCRAP">SCRAP</option>
                  <option value="SALE">SALE</option>
                  <option value="DONATION">DONATION</option>
                  <option value="WRITE_OFF">WRITE_OFF</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Proceeds (BDT)', 'বিক্রয়মূল্য (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={dispProceedsBdt}
                  onChange={(e) => setDispProceedsBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Reason *', 'কারণ *')}
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={dispReason}
                onChange={(e) => setDispReason(e.target.value)}
                placeholder={bi(
                  'e.g. Damaged beyond economical repair',
                  'যেমন: মেরামতের অযোগ্য এবং অকেজো',
                )}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !effectiveDispAssetId}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('Submit Disposal Request', 'নিষ্পত্তি অনুরোধ পাঠান')}
            </button>
          </form>
        </Can>
      </div>

      {/* Disposal Approval Queue */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Disposal Requests Queue (${disposals.length})`,
              `নিষ্পত্তি অনুমোদন তালিকা (${disposals.length})`,
            )}
          </h2>
        </div>

        {disposals.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi('No disposal requests found in database.', 'ডাটাবেসে কোনো নিষ্পত্তি অনুরোধ নেই।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Asset', 'সম্পদ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Method', 'পদ্ধতি')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Proceeds', 'মূল্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Review', 'পর্যালোচনা')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disposals.map((d) => {
                  const isSelf = Boolean(currentUserId && d.requestedById === currentUserId);
                  return (
                    <tr key={d.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-bold text-[#2E7D32]">{d.assetTag}</span> —{' '}
                        {d.assetName}
                      </td>
                      <td className="py-2.5 px-3">{d.disposalMethod}</td>
                      <td className="py-2.5 px-3">{formatBdt(d.proceedsMinorUnits)}</td>
                      <td className="py-2.5 px-3 text-slate-600">{d.reason}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                            d.status === 'APPROVED'
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : d.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {d.status === 'PENDING' && (
                          <Can anyPermissions={['asset.dispose']}>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={submitting || isSelf}
                                title={
                                  isSelf
                                    ? bi(
                                        'Maker-checker: cannot approve own request',
                                        'নিজের অনুরোধ অনুমোদন করা যাবে না',
                                      )
                                    : undefined
                                }
                                onClick={() => void onReviewDisposal(d.id, 'APPROVED')}
                                className="px-2.5 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                              >
                                {isSelf
                                  ? bi('Self Blocked', 'স্ব-অনুমোদন নিষিদ্ধ')
                                  : bi('Approve', 'অনুমোদন')}
                              </button>
                              <button
                                type="button"
                                disabled={submitting || isSelf}
                                onClick={() =>
                                  void onReviewDisposal(d.id, 'REJECTED', 'Rejected by approver')
                                }
                                className="px-2.5 py-1 rounded-none bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                              >
                                {bi('Reject', 'বাতিল')}
                              </button>
                            </div>
                          </Can>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Asset Depreciation History */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Asset Depreciation Ledger', 'সম্পদভিত্তিক অবচয় খতিয়ান')}
          </h2>
          {assets.length > 0 && (
            <div className="w-full sm:w-72">
              <select
                value={effectiveDepAssetId}
                onChange={(e) => onSelectDepAssetId(e.target.value)}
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

        {depreciationHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi(
              'No depreciation entries recorded for the selected asset yet.',
              'নির্বাচিত সম্পদের জন্য এখনো কোনো অবচয় এন্ট্রি নেই।',
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">{bi('Period Date', 'তারিখ')}</th>
                  <th className="py-2 px-3 font-semibold">{bi('Depreciation Amount', 'অবচয়')}</th>
                  <th className="py-2 px-3 font-semibold">
                    {bi('Book Value After', 'পরবর্তী মূল্য')}
                  </th>
                  <th className="py-2 px-3 font-semibold">{bi('GL Journal', 'জার্নাল')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {depreciationHistory.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2 px-3">{entry.periodDate}</td>
                    <td className="py-2 px-3 text-rose-700 font-semibold">
                      -{formatBdt(entry.depreciationAmountMinorUnits)}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#2E7D32]">
                      {formatBdt(entry.bookValueAfterMinorUnits)}
                    </td>
                    <td className="py-2 px-3 text-slate-500 font-mono">
                      {entry.journalEntryId ? entry.journalEntryId.slice(0, 8) : '-'}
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
