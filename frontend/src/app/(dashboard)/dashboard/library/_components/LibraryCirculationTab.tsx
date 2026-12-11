'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  getMemberDisplayName,
  toMinorUnitsNumber,
  type LibraryBook,
  type LibraryCopy,
  type LibraryIssue,
  type LibraryMember,
} from './types';

interface LibraryCirculationTabProps {
  books: LibraryBook[];
  members: LibraryMember[];
  issues: LibraryIssue[];
  availableCopies: LibraryCopy[];
  selectedBookId: string;
  onSelectBookId: (id: string) => void;
  searchQuery: string;
  statusFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  loading: boolean;
  submitting: boolean;
  busyIssueId: string | null;
  onIssueBook: (payload: { memberId: string; copyId: string }) => Promise<boolean>;
  onReturnBook: (issueId: string) => Promise<void>;
  onRenewBook: (issueId: string) => Promise<void>;
  onReportLost: (issueId: string) => Promise<void>;
  onSettleFine: (issueId: string, action: 'PAY' | 'WAIVE') => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function LibraryCirculationTab({
  books,
  members,
  issues,
  availableCopies,
  selectedBookId,
  onSelectBookId,
  searchQuery,
  statusFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onApplyFilters,
  loading,
  submitting,
  busyIssueId,
  onIssueBook,
  onReturnBook,
  onRenewBook,
  onReportLost,
  onSettleFine,
  bi,
}: LibraryCirculationTabProps) {
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedCopyId, setSelectedCopyId] = useState('');

  const effectiveMemberId = selectedMemberId || members[0]?.id || '';
  const effectiveCopyId = availableCopies.some((c) => c.id === selectedCopyId)
    ? selectedCopyId
    : (availableCopies[0]?.id ?? '');

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMemberId || !effectiveCopyId) return;
    await onIssueBook({ memberId: effectiveMemberId, copyId: effectiveCopyId });
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['library.manage', 'library.circulate']}>
        <form
          onSubmit={handleSubmitIssue}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Issue Book to Member', 'সদস্যকে বই ইস্যু করুন')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Select an active member and an available physical copy barcode.',
                'সক্রিয় সদস্য ও উপলব্ধ কপি বারকোড নির্বাচন করে বই ইস্যু করুন।',
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Member *', 'সদস্য নির্বাচন করুন *')}
              </label>
              <select
                required
                value={effectiveMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className={INPUT_CLASS}
              >
                {members.length === 0 ? (
                  <option value="">{bi('Register a member first', 'আগে সদস্য নিবন্ধন করুন')}</option>
                ) : (
                  members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.cardNumber || m.id.slice(0, 8)} — {getMemberDisplayName(m)}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Book *', 'বই নির্বাচন করুন *')}
              </label>
              <select
                required
                value={selectedBookId}
                onChange={(e) => onSelectBookId(e.target.value)}
                className={INPUT_CLASS}
              >
                {books.length === 0 ? (
                  <option value="">{bi('Add a book first', 'আগে বই যোগ করুন')}</option>
                ) : (
                  books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Available Copy Barcode *', 'উপলব্ধ কপি বারকোড *')}
              </label>
              <select
                required
                value={effectiveCopyId}
                onChange={(e) => setSelectedCopyId(e.target.value)}
                className={INPUT_CLASS}
              >
                {availableCopies.length === 0 ? (
                  <option value="">
                    {bi(
                      'No available copies (add copies in Catalog)',
                      'কোনো কপি নেই (ক্যাটালগে কপি যোগ করুন)',
                    )}
                  </option>
                ) : (
                  availableCopies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.barcode || c.id.slice(0, 8)} ({c.condition || 'GOOD'})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !effectiveMemberId || !effectiveCopyId}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? bi('Issuing...', 'ইস্যু হচ্ছে...') : bi('Issue Book', 'বই ইস্যু করুন')}
          </button>
        </form>
      </Can>

      {/* Circulation Ledger */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Book Circulation History (${issues.length})`,
              `বই ইস্যু ও ফেরতের তালিকা (${issues.length})`,
            )}
          </h2>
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
              placeholder={bi('Search book, barcode, card no...', 'বই, বারকোড বা কার্ড নং খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-56 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Statuses', 'সব স্ট্যাটাস')}</option>
              <option value="ISSUED">ISSUED</option>
              <option value="RETURNED">RETURNED</option>
              <option value="OVERDUE">OVERDUE</option>
              <option value="LOST">LOST</option>
            </select>
            <button
              type="button"
              onClick={onApplyFilters}
              className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer"
            >
              {bi('Search', 'খুঁজুন')}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('Loading circulation history...', 'লোড হচ্ছে...')}
          </p>
        ) : issues.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No book issues found.', 'কোনো ইস্যু রেকর্ড পাওয়া যায়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Book & Barcode', 'বই ও বারকোড')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Member', 'সদস্য')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Due Date', 'ফেরতের তারিখ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Fine / Charge', 'জরিমানা')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((iss) => {
                  const bookTitle = iss.book?.title || iss.copy?.book?.title || '-';
                  const fineVal =
                    toMinorUnitsNumber(iss.fineMinorUnits ?? iss.fineAmount) +
                    toMinorUnitsNumber(iss.lostDamageChargeMinorUnits ?? iss.lostDamageCharge);
                  const canReturn = iss.status === 'ISSUED' || iss.status === 'OVERDUE';
                  const hasUnsettledFine = fineVal > 0 && !iss.finePaid && !iss.fineWaived;

                  return (
                    <tr key={iss.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{bookTitle}</div>
                        {iss.copy?.barcode && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {iss.copy.barcode}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">
                          {getMemberDisplayName(iss.member)}
                        </div>
                        {iss.member?.cardNumber && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {iss.member.cardNumber}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {iss.dueDate ? String(iss.dueDate).split('T')[0] : '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {fineVal > 0 ? (
                          <div>
                            <span className="font-semibold text-slate-900">
                              {formatBdt(fineVal)}
                            </span>
                            <div className="text-[10px] text-slate-500">
                              {iss.finePaid
                                ? bi('PAID', 'পরিশোধিত')
                                : iss.fineWaived
                                  ? bi('WAIVED', 'মওকুফ')
                                  : bi('PENDING', 'বকেয়া')}
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                            iss.status === 'RETURNED'
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : iss.status === 'LOST' || iss.status === 'OVERDUE'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {iss.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Can anyPermissions={['library.manage', 'library.circulate']}>
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {canReturn && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void onReturnBook(iss.id)}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Return', 'ফেরত নিন')}
                                </button>
                                {iss.status === 'ISSUED' && (iss.renewalCount ?? 0) < 2 && (
                                  <button
                                    type="button"
                                    disabled={busyIssueId === iss.id}
                                    onClick={() => void onRenewBook(iss.id)}
                                    className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                                  >
                                    {bi('Renew', 'নবায়ন')}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void onReportLost(iss.id)}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Report Lost', 'হারানো ঘোষণা')}
                                </button>
                              </>
                            )}
                            {hasUnsettledFine && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void onSettleFine(iss.id, 'PAY')}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Collect Fine', 'জরিমানা আদায়')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyIssueId === iss.id}
                                  onClick={() => void onSettleFine(iss.id, 'WAIVE')}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Waive', 'মওকুফ')}
                                </button>
                              </>
                            )}
                          </div>
                        </Can>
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
