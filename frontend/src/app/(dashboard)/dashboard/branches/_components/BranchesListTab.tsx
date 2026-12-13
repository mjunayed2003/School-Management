'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, EditIcon, PinIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  OUTLINE_BTN_CLASS,
  SECTION_HEADER_CLASS,
  type BranchItem,
} from './types';

interface BranchesListTabProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  loading: boolean;
  error: string | null;
  branches: BranchItem[];
  onEditBranch: (branch: BranchItem) => void;
  onArchiveBranch: (branchId: string) => Promise<void>;
}

export function BranchesListTab({
  locale,
  bi,
  loading,
  error,
  branches,
  onEditBranch,
  onArchiveBranch,
}: BranchesListTabProps) {
  const [archiveTarget, setArchiveTarget] = useState<BranchItem | null>(null);
  const [archiving, setArchiving] = useState(false);

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await onArchiveBranch(archiveTarget.id);
      setArchiveTarget(null);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-4">
      {error ? (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <div className={`${CARD_CLASS} p-8 text-center text-slate-500 text-sm`}>
          {bi('Loading branch list...', 'শাখা তালিকা লোড হচ্ছে...')}
        </div>
      ) : branches.length === 0 ? (
        <div className={`${CARD_CLASS} p-8 text-center text-slate-500 text-sm`}>
          {bi('No branches found.', 'কোনো শাখা পাওয়া যায়নি।')}
        </div>
      ) : (
        <div className={CARD_CLASS}>
          <div className={SECTION_HEADER_CLASS}>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Registered Campus Directory', 'নিবন্ধিত ক্যাম্পাস ও শাখা তালিকা')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'All active campuses enforcing two-tier tenant and branch row-level isolation.',
                  'সকল শাখায় টেন্যান্ট ও ব্রাঞ্চ পর্যায়ের ডেটা আইসোলেশন সক্রিয় রয়েছে।',
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table
              className="min-w-full divide-y divide-slate-200 text-left text-xs"
              data-testid="branches-table"
            >
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">{bi('Campus / Branch', 'ক্যাম্পাস / শাখা')}</th>
                  <th className="py-3 px-4">{bi('Code', 'কোড')}</th>
                  <th className="py-3 px-4">{bi('Type / Designation', 'ধরন / স্থিতি')}</th>
                  <th className="py-3 px-4">{bi('Location', 'অবস্থান')}</th>
                  <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                  <Can permission="branch.manage">
                    <th className="py-3 px-4 text-right">{bi('Actions', 'কার্যক্রম')}</th>
                  </Can>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                {branches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {locale === 'bn' ? b.nameBn : b.nameEn || b.nameBn}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {locale === 'bn' ? b.nameEn : b.nameBn}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 font-bold">
                      {b.code}
                    </td>
                    <td className="py-3 px-4">
                      {b.isDefault ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                          <PinIcon className="w-3 h-3" />
                          {bi('Main Campus (Default)', 'মূল ক্যাম্পাস (Default)')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {bi('Branch Campus', 'শাখা ক্যাম্পাস')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {typeof b.address === 'object' && b.address?.city
                        ? String(b.address.city)
                        : bi('Dhaka', 'ঢাকা')}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 text-[11px] font-semibold border ${
                          b.status === 'ACTIVE'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {b.status === 'ACTIVE' ? bi('Active', 'সক্রিয়') : bi('Inactive', 'নিষ্ক্রিয়')}
                      </span>
                    </td>
                    <Can permission="branch.manage">
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditBranch(b)}
                            className={OUTLINE_BTN_CLASS}
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                            {bi('Edit', 'সম্পাদনা')}
                          </button>
                          {!b.isDefault ? (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(b)}
                              className={DANGER_BTN_CLASS}
                            >
                              {bi('Archive', 'আর্কাইভ')}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </Can>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {archiveTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Archive Branch Campus', 'শাখা আর্কাইভ নিশ্চিতকরণ')}
              </h3>
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-700">
              <p>
                {bi(
                  `Archive campus "${archiveTarget.nameEn}" (${archiveTarget.code})? Active students and sections must be transferred out before archiving.`,
                  `"${archiveTarget.nameBn}" (${archiveTarget.code}) শাখাটি আর্কাইভ করতে চান? আর্কাইভের আগে সক্রিয় শিক্ষার্থী ও সেকশন স্থানান্তর করতে হবে।`,
                )}
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setArchiveTarget(null)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="button"
                  disabled={archiving}
                  onClick={() => void handleConfirmArchive()}
                  className={DANGER_BTN_CLASS}
                >
                  {archiving
                    ? bi('Archiving...', 'আর্কাইভ হচ্ছে...')
                    : bi('Confirm Archive', 'আর্কাইভ করুন')}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
