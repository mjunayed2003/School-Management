'use client';

import React, { useEffect, useState } from 'react';
import { XIcon } from '@/components/ui/icons';
import {
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BranchItem,
} from './types';

export interface BranchFormPayload {
  nameBn: string;
  nameEn: string;
  code: string;
  city: string;
  status: 'ACTIVE' | 'INACTIVE';
}

interface BranchFormModalProps {
  isOpen: boolean;
  editingBranch: BranchItem | null;
  saving: boolean;
  error: string | null;
  bi: (en: string, bn: string) => string;
  onClose: () => void;
  onSubmit: (payload: BranchFormPayload) => Promise<void>;
}

export function BranchFormModal({
  isOpen,
  editingBranch,
  saving,
  error,
  bi,
  onClose,
  onSubmit,
}: BranchFormModalProps) {
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  useEffect(() => {
    if (!isOpen) return;
    if (editingBranch) {
      setNameBn(editingBranch.nameBn || '');
      setNameEn(editingBranch.nameEn || '');
      setCode(editingBranch.code || '');
      setCity(
        typeof editingBranch.address === 'object' && editingBranch.address?.city
          ? String(editingBranch.address.city)
          : 'Dhaka',
      );
      setStatus(editingBranch.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    } else {
      setNameBn('');
      setNameEn('');
      setCode('');
      setCity(bi('Dhaka', 'ঢাকা'));
      setStatus('ACTIVE');
    }
  }, [bi, editingBranch, isOpen]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      nameBn: nameBn.trim(),
      nameEn: nameEn.trim(),
      code: code.trim().toUpperCase(),
      city: city.trim() || 'Dhaka',
      status,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="fixed inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative bg-white border border-slate-200 rounded-none shadow-xl max-w-md w-full p-5 z-10 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {editingBranch
              ? bi('Edit Campus / Branch', 'ক্যাম্পাস / শাখা সম্পাদনা')
              : bi('Create New Campus / Branch', 'নতুন ক্যাম্পাস / শাখা তৈরি')}
          </h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {error ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
        ) : null}

        <form onSubmit={handleFormSubmit} className="space-y-3" data-testid="create-branch-form">
          <div>
            <label htmlFor="create-branch-name-bn" className={LABEL_CLASS}>
              {bi('Branch Name (Bangla) *', 'শাখার নাম (বাংলা) *')}
            </label>
            <input
              id="create-branch-name-bn"
              type="text"
              required
              data-testid="branch-name-bn-input"
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              placeholder={bi('e.g. Mirpur Campus (Bangla)', 'যেমন: মিরপুর ক্যাম্পাস')}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="create-branch-name-en" className={LABEL_CLASS}>
              {bi('Branch Name (English) *', 'শাখার নাম (ইংরেজি) *')}
            </label>
            <input
              id="create-branch-name-en"
              type="text"
              required
              data-testid="branch-name-en-input"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Mirpur Campus"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-branch-code" className={LABEL_CLASS}>
                {bi('Campus Code *', 'ক্যাম্পাস কোড *')}
              </label>
              <input
                id="create-branch-code"
                type="text"
                required
                data-testid="branch-code-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. MIRPUR"
                className={`${INPUT_CLASS} uppercase font-mono`}
              />
            </div>

            <div>
              <label htmlFor="create-branch-status" className={LABEL_CLASS}>
                {bi('Status', 'অবস্থা')}
              </label>
              <select
                id="create-branch-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className={INPUT_CLASS}
              >
                <option value="ACTIVE">{bi('Active', 'সক্রিয়')}</option>
                <option value="INACTIVE">{bi('Inactive', 'নিষ্ক্রিয়')}</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="create-branch-city" className={LABEL_CLASS}>
              {bi('Location / District', 'অবস্থান / জেলা')}
            </label>
            <input
              id="create-branch-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={bi('Dhaka', 'ঢাকা')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button
              type="submit"
              data-testid="submit-branch-btn"
              disabled={saving}
              className={PRIMARY_BTN_CLASS}
            >
              {saving
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : editingBranch
                  ? bi('Update Branch', 'শাখা হালনাগাদ করুন')
                  : bi('Save Branch', 'শাখা সংরক্ষণ করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
