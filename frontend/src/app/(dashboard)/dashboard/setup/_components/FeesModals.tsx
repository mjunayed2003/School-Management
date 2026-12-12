'use client';

import React, { useEffect, useState } from 'react';
import { XIcon } from '@/components/ui/icons';
import {
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  getLevelDisplayName,
  type BiHelper,
  type DbFeeHead,
  type DbFeePlan,
  type Level,
} from './types';

interface Props {
  locale: string;
  dbFeeHeads: DbFeeHead[];
  defaultPlan: DbFeePlan | undefined;
  editingClassFeeLevel: Level | null;
  onCloseClassFee: () => void;
  onSaveClassFees: (levelId: string, amountsTaka: Record<string, string>) => Promise<void>;
  editingFeeHead: DbFeeHead | null;
  onCloseEditFeeHead: () => void;
  onSaveFeeHead: (head: DbFeeHead) => Promise<void>;
  showAddFeeHeadModal: boolean;
  onCloseAddFeeHead: () => void;
  onCreateFeeHead: (payload: {
    nameBn: string;
    nameEn: string;
    code: string;
    type: string;
    frequency: string;
  }) => Promise<void>;
  submitting: boolean;
  bi: BiHelper;
}

export function FeesModals({
  locale,
  dbFeeHeads,
  defaultPlan,
  editingClassFeeLevel,
  onCloseClassFee,
  onSaveClassFees,
  editingFeeHead,
  onCloseEditFeeHead,
  onSaveFeeHead,
  showAddFeeHeadModal,
  onCloseAddFeeHead,
  onCreateFeeHead,
  submitting,
  bi,
}: Props) {
  const [classAmounts, setClassAmounts] = useState<Record<string, string>>({});
  const [editHead, setEditHead] = useState<DbFeeHead | null>(null);
  const [newHead, setNewHead] = useState({
    nameBn: '',
    nameEn: '',
    code: '',
    type: 'CUSTOM',
    frequency: 'MONTHLY',
  });

  useEffect(() => {
    if (!editingClassFeeLevel) return;
    const initial: Record<string, string> = {};
    for (const head of dbFeeHeads) {
      const match = defaultPlan?.items?.find(
        (i) => i.levelId === editingClassFeeLevel.id && i.feeHeadId === head.id,
      );
      initial[head.id] = match ? String(Number(match.amount || 0) / 100) : '';
    }
    setClassAmounts(initial);
  }, [dbFeeHeads, defaultPlan, editingClassFeeLevel]);

  useEffect(() => {
    setEditHead(editingFeeHead);
  }, [editingFeeHead]);

  return (
    <>
      {/* Class Fee Amounts Modal */}
      {editingClassFeeLevel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSaveClassFees(editingClassFeeLevel.id, classAmounts);
            }}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-none p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Set Fees for', 'ফি নির্ধারণ:')}{' '}
                {getLevelDisplayName(editingClassFeeLevel, locale)}
              </h3>
              <button
                type="button"
                onClick={onCloseClassFee}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {dbFeeHeads.map((head) => (
                <div key={head.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <label className="text-xs font-semibold text-slate-700">
                    {locale === 'bn' ? head.nameBn || head.name : head.nameEn || head.name}{' '}
                    <span className="text-slate-400">({head.frequency})</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={classAmounts[head.id] ?? ''}
                    onChange={(e) =>
                      setClassAmounts((prev) => ({ ...prev, [head.id]: e.target.value }))
                    }
                    placeholder="৳ 0"
                    className={INPUT_CLASS}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onClick={onCloseClassFee} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Class Fees', 'ফি সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Fee Head Modal */}
      {editHead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSaveFeeHead(editHead);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Edit Fee Head', 'ফি খাত সম্পাদনা')} ({editHead.code})
              </h3>
              <button
                type="button"
                onClick={onCloseEditFeeHead}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (Bangla)', 'বাংলা নাম')}
                </label>
                <input
                  type="text"
                  required
                  value={editHead.nameBn || editHead.name}
                  onChange={(e) =>
                    setEditHead({ ...editHead, nameBn: e.target.value, name: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (English)', 'ইংরেজি নাম')}
                </label>
                <input
                  type="text"
                  required
                  value={editHead.nameEn || editHead.name}
                  onChange={(e) => setEditHead({ ...editHead, nameEn: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Frequency', 'সময়কাল')}
                </label>
                <select
                  value={editHead.frequency}
                  onChange={(e) => setEditHead({ ...editHead, frequency: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="MONTHLY">MONTHLY</option>
                  <option value="ONE_TIME">ONE_TIME</option>
                  <option value="YEARLY">YEARLY</option>
                  <option value="TERM_WISE">TERM_WISE</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseEditFeeHead} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save', 'সংরক্ষণ')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Fee Head Modal */}
      {showAddFeeHeadModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onCreateFeeHead(newHead).then(() =>
                setNewHead({
                  nameBn: '',
                  nameEn: '',
                  code: '',
                  type: 'CUSTOM',
                  frequency: 'MONTHLY',
                }),
              );
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-none p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Create Fee Head', 'নতুন ফি খাত তৈরি করুন')}
              </h3>
              <button
                type="button"
                onClick={onCloseAddFeeHead}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Code *', 'কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={newHead.code}
                  onChange={(e) => setNewHead({ ...newHead, code: e.target.value })}
                  placeholder="LAB_FEE"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (Bangla) *', 'বাংলা নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={newHead.nameBn}
                  onChange={(e) => setNewHead({ ...newHead, nameBn: e.target.value })}
                  placeholder="ল্যাব ফি"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Name (English) *', 'ইংরেজি নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={newHead.nameEn}
                  onChange={(e) => setNewHead({ ...newHead, nameEn: e.target.value })}
                  placeholder="Lab Fee"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Frequency', 'সময়কাল')}
                </label>
                <select
                  value={newHead.frequency}
                  onChange={(e) => setNewHead({ ...newHead, frequency: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="MONTHLY">MONTHLY</option>
                  <option value="ONE_TIME">ONE_TIME</option>
                  <option value="YEARLY">YEARLY</option>
                  <option value="TERM_WISE">TERM_WISE</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseAddFeeHead} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Create Head', 'তৈরি করুন')}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
