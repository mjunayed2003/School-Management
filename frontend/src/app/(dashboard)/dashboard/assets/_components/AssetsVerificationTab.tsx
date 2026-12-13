'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type DiscrepancyReport,
  type TimetableRoomOption,
  type VerificationConditionValue,
  type VerificationSessionRecord,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface AssetsVerificationTabProps {
  sessions: VerificationSessionRecord[];
  rooms: TimetableRoomOption[];
  selectedSessionId: string;
  onSelectSessionId: (id: string) => void;
  discrepancyReport: DiscrepancyReport | null;
  submitting: boolean;
  onCreateSession: (payload: {
    sessionCode: string;
    title: string;
    startDate: string;
    notes?: string;
  }) => Promise<boolean>;
  onScanAsset: (
    sessionId: string,
    payload: {
      assetTag: string;
      scannedLocationRoomId?: string;
      condition: VerificationConditionValue;
      notes?: string;
    },
  ) => Promise<boolean>;
  onCompleteSession: (sessionId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function AssetsVerificationTab({
  sessions,
  rooms,
  selectedSessionId,
  onSelectSessionId,
  discrepancyReport,
  submitting,
  onCreateSession,
  onScanAsset,
  onCompleteSession,
  bi,
}: AssetsVerificationTabProps) {
  const [sessionCode, setSessionCode] = useState('');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getDhakaDateIso());
  const [notes, setNotes] = useState('');

  const [scanTag, setScanTag] = useState('');
  const [scanRoomId, setScanRoomId] = useState('');
  const [scanCondition, setScanCondition] = useState<VerificationConditionValue>('GOOD');
  const [scanNotes, setScanNotes] = useState('');

  const effectiveSessionId = selectedSessionId || sessions[0]?.id || '';
  const activeSession = sessions.find((s) => s.id === effectiveSessionId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionCode.trim() || !title.trim()) return;
    const ok = await onCreateSession({
      sessionCode: sessionCode.trim().toUpperCase(),
      title: title.trim(),
      startDate,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
    if (ok) {
      setSessionCode('');
      setTitle('');
      setNotes('');
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSessionId || !scanTag.trim()) return;
    const ok = await onScanAsset(effectiveSessionId, {
      assetTag: scanTag.trim().toUpperCase(),
      ...(scanRoomId ? { scannedLocationRoomId: scanRoomId } : {}),
      condition: scanCondition,
      ...(scanNotes.trim() ? { notes: scanNotes.trim() } : {}),
    });
    if (ok) {
      setScanTag('');
      setScanNotes('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Start Verification Session */}
        <Can anyPermissions={['asset.manage']}>
          <form
            onSubmit={handleCreate}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Start Physical Stock-Take Session', 'নতুন স্টক-টেক যাচাই সেশন শুরু')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Create an audit cycle to scan asset tags and reconcile missing items.',
                  'অ্যাসেট ট্যাগ স্ক্যান ও অমিল শনাক্ত করতে অডিট সেশন তৈরি করুন।',
                )}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Session Code *', 'সেশন কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={sessionCode}
                  onChange={(e) => setSessionCode(e.target.value)}
                  placeholder="AUDIT-2026-Q4"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Title *', 'শিরোনাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={bi('Annual Asset Audit', 'বার্ষিক সম্পদ নিরীক্ষা')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Start Date *', 'শুরুর তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Notes', 'নোট')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {bi('Create Session', 'সেশন তৈরি করুন')}
            </button>
          </form>
        </Can>

        {/* Scan Asset Tag */}
        <Can anyPermissions={['asset.manage']}>
          <form
            onSubmit={handleScan}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Scan / Verify Asset Tag', 'অ্যাসেট ট্যাগ স্ক্যান ও যাচাই')}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {bi(
                    'Enter barcode/QR asset tag and observed condition.',
                    'ট্যাগ লিখে বা স্ক্যান করে বর্তমান অবস্থা সংরক্ষণ করুন।',
                  )}
                </p>
              </div>
              {activeSession?.status === 'IN_PROGRESS' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void onCompleteSession(activeSession.id)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Complete Session', 'সেশন সম্পন্ন করুন')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Session *', 'সেশন *')}
                </label>
                <select
                  value={effectiveSessionId}
                  onChange={(e) => onSelectSessionId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {sessions.length === 0 ? (
                    <option value="">{bi('Create a session first', 'আগে সেশন তৈরি করুন')}</option>
                  ) : (
                    sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.sessionCode} — {s.title} ({s.status})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Asset Tag *', 'অ্যাসেট ট্যাগ *')}
                </label>
                <input
                  type="text"
                  required
                  value={scanTag}
                  onChange={(e) => setScanTag(e.target.value)}
                  placeholder="LAB-COMP-001"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Observed Room', 'পর্যবেক্ষিত কক্ষ')}
                </label>
                <select
                  value={scanRoomId}
                  onChange={(e) => setScanRoomId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('Match default / skip', 'স্বাভাবিক')}</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Condition', 'অবস্থা')}
                </label>
                <select
                  value={scanCondition}
                  onChange={(e) => setScanCondition(e.target.value as VerificationConditionValue)}
                  className={INPUT_CLASS}
                >
                  <option value="GOOD">GOOD</option>
                  <option value="NEEDS_REPAIR">NEEDS_REPAIR</option>
                  <option value="DAMAGED">DAMAGED</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Scan Notes', 'মন্তব্য')}
                </label>
                <input
                  type="text"
                  value={scanNotes}
                  onChange={(e) => setScanNotes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <button
                type="submit"
                disabled={
                  submitting || !effectiveSessionId || activeSession?.status !== 'IN_PROGRESS'
                }
                className={PRIMARY_BTN_CLASS}
              >
                {bi('Record Scan', 'স্ক্যান সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        </Can>
      </div>

      {/* Sessions & Discrepancy Report */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Verification Sessions & Discrepancy Report (${sessions.length})`,
              `যাচাই সেশন ও অমিল প্রতিবেদন (${sessions.length})`,
            )}
          </h2>
          {sessions.length > 0 && (
            <div className="w-full sm:w-72">
              <select
                value={effectiveSessionId}
                onChange={(e) => onSelectSessionId(e.target.value)}
                className={INPUT_CLASS}
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sessionCode} — {s.status}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi('No verification sessions created yet.', 'এখনো কোনো যাচাই সেশন তৈরি হয়নি।')}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="border border-slate-200 p-3 bg-slate-50">
                <p className="text-[11px] text-slate-500">{bi('Scanned', 'স্ক্যান হয়েছে')}</p>
                <p className="text-lg font-bold text-slate-900">
                  {discrepancyReport?.session.totalScanned ?? activeSession?.totalScanned ?? 0}
                </p>
              </div>
              <div className="border border-[#2E7D32]/30 p-3 bg-[#EDF7EE]">
                <p className="text-[11px] text-[#2E7D32]">{bi('Matched', 'সঠিক পাওয়া গেছে')}</p>
                <p className="text-lg font-bold text-[#2E7D32]">
                  {discrepancyReport?.session.matchedCount ?? activeSession?.matchedCount ?? 0}
                </p>
              </div>
              <div className="border border-rose-200 p-3 bg-rose-50">
                <p className="text-[11px] text-rose-700">{bi('Missing', 'নিখোঁজ')}</p>
                <p className="text-lg font-bold text-rose-800">
                  {discrepancyReport?.missingAssets.length ?? 0}
                </p>
              </div>
              <div className="border border-amber-200 p-3 bg-amber-50">
                <p className="text-[11px] text-amber-800">
                  {bi('Misplaced / Damaged', 'স্থানচ্যুত / ক্ষতিগ্রস্ত')}
                </p>
                <p className="text-lg font-bold text-amber-900">
                  {(discrepancyReport?.misplacedAssets.length ?? 0) +
                    (discrepancyReport?.damagedAssets.length ?? 0)}
                </p>
              </div>
            </div>

            {discrepancyReport &&
              (discrepancyReport.missingAssets.length > 0 ||
                discrepancyReport.misplacedAssets.length > 0 ||
                discrepancyReport.damagedAssets.length > 0) && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">{bi('Asset Tag', 'ট্যাগ')}</th>
                        <th className="py-2 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                        <th className="py-2 px-3 font-semibold">{bi('Condition', 'অবস্থা')}</th>
                        <th className="py-2 px-3 font-semibold">{bi('Discrepancy', 'অমিল')}</th>
                        <th className="py-2 px-3 font-semibold">{bi('Notes', 'মন্তব্য')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        ...discrepancyReport.missingAssets,
                        ...discrepancyReport.misplacedAssets,
                        ...discrepancyReport.damagedAssets,
                      ].map((item) => (
                        <tr key={item.id} className="hover:bg-[#EDF7EE]/40">
                          <td className="py-2 px-3 font-mono font-bold text-[#2E7D32]">
                            {item.assetTag}
                          </td>
                          <td className="py-2 px-3">{item.assetName}</td>
                          <td className="py-2 px-3">{item.condition}</td>
                          <td className="py-2 px-3 font-semibold text-rose-700">
                            {item.discrepancyStatus}
                          </td>
                          <td className="py-2 px-3 text-slate-500">{item.notes || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
