'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDateTime,
  type BiHelper,
  type CertificateRecord,
} from './types';

interface Props {
  issuedList: CertificateRecord[];
  submitting: boolean;
  busyId: string | null;
  onIssueDuplicate: (id: string) => Promise<void>;
  onRevoke: (id: string, reason: string) => Promise<void>;
  bi: BiHelper;
}

export function CertificatesIssuedTab({
  issuedList,
  submitting,
  busyId,
  onIssueDuplicate,
  onRevoke,
  bi,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ISSUED' | 'REVOKED'>('ALL');
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const filtered = issuedList.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [
      c.certificateNumber ?? '',
      c.verificationCode ?? '',
      c.student?.nameEn ?? '',
      c.student?.nameBn ?? '',
      c.typeCode,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const handleConfirmRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget || revokeReason.trim().length < 5) return;
    await onRevoke(revokeTarget.id, revokeReason.trim());
    setRevokeTarget(null);
    setRevokeReason('');
  };

  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ISSUED', 'REVOKED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                statusFilter === status
                  ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {status === 'ALL' ? bi('All Issued/Revoked', 'সকল সনদ') : status}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bi(
            'Search serial, verification code, or student...',
            'ক্রমিক নং বা শিক্ষার্থী খুঁজুন...',
          )}
          className={`${INPUT_CLASS} sm:max-w-xs`}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-slate-500 py-8 text-center border border-slate-200 bg-slate-50">
          {bi('No certificates match the selected filter.', 'কোনো ইস্যুকৃত সার্টিফিকেট পাওয়া যায়নি।')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{bi('Serial No', 'ক্রমিক নং')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Student', 'শিক্ষার্থী')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Issued Date', 'ইস্যু তারিখ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Actions', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                    {c.certificateNumber || c.id.slice(0, 8)}
                    {c.isDuplicate && (
                      <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-slate-100 border border-slate-300 text-slate-700">
                        {bi(`DUP ×${c.duplicateCount || 1}`, `অনুলিপি ×${c.duplicateCount || 1}`)}
                      </span>
                    )}
                    {c.verificationCode && (
                      <div className="text-[10px] font-normal text-slate-500">
                        Verify: {c.verificationCode.slice(0, 12)}...
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {c.student?.nameEn || c.student?.nameBn || c.studentId}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-700">{c.typeCode}</td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">
                    {formatDhakaDateTime(c.issuedAt || c.createdAt)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${
                        c.status === 'ISSUED'
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {c.status}
                    </span>
                    {c.status === 'REVOKED' && c.revocationReason && (
                      <div className="text-[11px] text-rose-700 mt-0.5">{c.revocationReason}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {c.status === 'ISSUED' && (
                        <>
                          <a
                            href={`/api/v1/certificates/${c.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className={PRIMARY_BTN_CLASS}
                          >
                            <FileTextIcon className="w-3.5 h-3.5" />
                            {bi('Download PDF', 'PDF ডাউনলোড')}
                          </a>
                          <Can permission="certificate.issue">
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => void onIssueDuplicate(c.id)}
                              className={OUTLINE_BTN_CLASS}
                            >
                              {busyId === c.id
                                ? bi('Issuing...', 'ইস্যু হচ্ছে...')
                                : bi('Duplicate Copy', 'অনুলিপি ইস্যু')}
                            </button>
                          </Can>
                          <Can permission="certificate.revoke">
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeTarget(c);
                                setRevokeReason('');
                              }}
                              className={DANGER_BTN_CLASS}
                            >
                              {bi('Revoke', 'বাতিল')}
                            </button>
                          </Can>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Revoke Modal */}
      {revokeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={bi('Revoke Issued Certificate', 'ইস্যুকৃত সার্টিফিকেট বাতিল করুন')}
        >
          <form
            onSubmit={(e) => void handleConfirmRevoke(e)}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Revoke Issued Certificate', 'ইস্যুকৃত সার্টিফিকেট বাতিল করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {bi('Serial:', 'ক্রমিক নং:')}{' '}
              <strong className="font-mono">
                {revokeTarget.certificateNumber || revokeTarget.id}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Reason for Revocation *', 'বাতিলের কারণ *')}
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={500}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder={bi('Minimum 5 characters...', 'কমপক্ষে ৫ অক্ষর লিখুন...')}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting || revokeReason.trim().length < 5}
                className={DANGER_BTN_CLASS}
              >
                {submitting
                  ? bi('Revoking...', 'বাতিল হচ্ছে...')
                  : bi('Confirm Revoke', 'বাতিল নিশ্চিত করুন')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
