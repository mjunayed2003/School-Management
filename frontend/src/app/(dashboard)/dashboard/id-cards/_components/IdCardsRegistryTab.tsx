'use client';

import React, { useState } from 'react';
import { FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  type BiHelper,
  type CardsPaginationMeta,
  type IssuedIdCardRecord,
} from './types';

interface Props {
  cards: IssuedIdCardRecord[];
  meta: CardsPaginationMeta;
  loading: boolean;
  submitting: boolean;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onPageChange: (page: number) => void;
  onReissue: (cardId: string, reason: string) => Promise<void>;
  onDeactivate: (cardId: string, reason: string) => Promise<void>;
  bi: BiHelper;
}

export function IdCardsRegistryTab({
  cards,
  meta,
  loading,
  submitting,
  statusFilter,
  onStatusFilterChange,
  onPageChange,
  onReissue,
  onDeactivate,
  bi,
}: Props) {
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState<'reissue' | 'deactivate' | null>(null);
  const [targetCard, setTargetCard] = useState<IssuedIdCardRecord | null>(null);
  const [reasonInput, setReasonInput] = useState('');

  const visibleCards = cards.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [
      c.cardNumber,
      c.student?.nameEn ?? '',
      c.student?.nameBn ?? '',
      c.student?.studentCode ?? '',
      c.user?.fullName ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const openModal = (mode: 'reissue' | 'deactivate', card: IssuedIdCardRecord) => {
    setModalMode(mode);
    setTargetCard(card);
    setReasonInput(mode === 'reissue' ? 'Lost / damaged card replacement' : '');
  };

  const handleConfirmModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCard || !modalMode || reasonInput.trim().length < 5) return;
    if (modalMode === 'reissue') {
      await onReissue(targetCard.id, reasonInput.trim());
    } else {
      await onDeactivate(targetCard.id, reasonInput.trim());
    }
    setModalMode(null);
    setTargetCard(null);
    setReasonInput('');
  };

  const statusBadgeClass = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25';
      case 'DEACTIVATED':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'ACTIVE', 'DEACTIVATED', 'REPLACED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onStatusFilterChange(st)}
              className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                statusFilter === st
                  ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st === 'ALL' ? bi('All Cards', 'সকল কার্ড') : st}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bi('Search card number or holder...', 'কার্ড নম্বর বা নাম খুঁজুন...')}
          className={`${INPUT_CLASS} sm:max-w-xs`}
        />
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-8 text-center">
          {bi('Loading ID card registry...', 'আইডি কার্ড তালিকা লোড হচ্ছে...')}
        </p>
      ) : visibleCards.length === 0 ? (
        <div className="text-xs text-slate-500 py-8 text-center border border-slate-200 bg-slate-50">
          {bi('No ID cards found for this filter.', 'কোনো আইডি কার্ড পাওয়া যায়নি।')}
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{bi('Card Number', 'কার্ড নং')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Holder', 'কার্ডধারী')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Expiry Date', 'মেয়াদ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Actions', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {visibleCards.map((c) => {
                const holderName =
                  c.student?.nameEn ||
                  c.student?.nameBn ||
                  c.user?.fullName ||
                  c.studentId ||
                  c.userId ||
                  '—';
                const holderType = c.cardHolderType || c.holderType || 'STUDENT';
                return (
                  <tr
                    key={c.id}
                    data-testid={`registry-card-${c.id}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {c.cardNumber}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {holderName}
                      {c.student?.studentCode && (
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                          ({c.student.studentCode})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{holderType}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">
                      {formatDhakaDate(c.expiryDate)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold border rounded-none ${statusBadgeClass(c.status)}`}
                      >
                        {c.status}
                      </span>
                      {c.deactivationReason && (
                        <div className="text-[11px] text-rose-700 mt-0.5">
                          {c.deactivationReason}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {c.status === 'ACTIVE' && (
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`/api/v1/id-cards/${c.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className={PRIMARY_BTN_CLASS}
                          >
                            <FileTextIcon className="w-3.5 h-3.5" />
                            {bi('PDF', 'PDF')}
                          </a>
                          <button
                            type="button"
                            onClick={() => openModal('reissue', c)}
                            className={OUTLINE_BTN_CLASS}
                          >
                            {bi('Reissue', 'পুনঃইস্যু')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal('deactivate', c)}
                            className={DANGER_BTN_CLASS}
                          >
                            {bi('Deactivate', 'নিষ্ক্রিয়')}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="pt-2 flex items-center justify-between text-xs text-slate-600">
          <span>
            {bi('Page', 'পৃষ্ঠা')} {meta.page} / {meta.totalPages} ({meta.totalItems}{' '}
            {bi('total', 'টি মোট')})
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.page <= 1 || loading}
              onClick={() => onPageChange(meta.page - 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Previous', 'পূর্ববর্তী')}
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => onPageChange(meta.page + 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Next', 'পরবর্তী')}
            </button>
          </div>
        </div>
      )}

      {/* Reissue / Deactivate Modal */}
      {modalMode && targetCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            modalMode === 'reissue'
              ? bi('Reissue ID Card', 'আইডি কার্ড পুনঃইস্যু')
              : bi('Deactivate ID Card', 'আইডি কার্ড নিষ্ক্রিয় করুন')
          }
        >
          <form
            onSubmit={(e) => void handleConfirmModal(e)}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {modalMode === 'reissue'
                  ? bi('Reissue ID Card', 'আইডি কার্ড পুনঃইস্যু করুন')
                  : bi('Deactivate Lost / Damaged ID Card', 'হারানো বা নষ্ট কার্ড নিষ্ক্রিয় করুন')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalMode(null);
                  setTargetCard(null);
                }}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {bi('Card Number:', 'কার্ড নং:')}{' '}
              <strong className="font-mono">{targetCard.cardNumber}</strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Reason (min 5 characters) *', 'কারণ (কমপক্ষে ৫ অক্ষর) *')}
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={500}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalMode(null);
                  setTargetCard(null);
                }}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Cancel', 'বাতিল')}
              </button>
              <button
                type="submit"
                disabled={submitting || reasonInput.trim().length < 5}
                className={modalMode === 'deactivate' ? DANGER_BTN_CLASS : PRIMARY_BTN_CLASS}
              >
                {submitting
                  ? bi('Processing...', 'সম্পন্ন হচ্ছে...')
                  : modalMode === 'reissue'
                    ? bi('Confirm Reissue', 'পুনঃইস্যু নিশ্চিত করুন')
                    : bi('Confirm Deactivate', 'নিষ্ক্রিয় নিশ্চিত করুন')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
