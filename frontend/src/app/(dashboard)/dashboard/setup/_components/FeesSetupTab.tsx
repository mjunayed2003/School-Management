'use client';

import React, { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/index';
import { EditIcon, FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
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
  levels: Level[];
  dbFeeHeads: DbFeeHead[];
  dbFeePlans: DbFeePlan[];
  isInitializingFees: boolean;
  onInitializeDefaultFees: () => Promise<void>;
  onOpenEditClassFees: (level: Level) => void;
  onOpenAddFeeHead: () => void;
  onOpenEditFeeHead: (head: DbFeeHead) => void;
  onDeleteFeeHead: (id: string) => Promise<void>;
  onAddPresetFeeHead: (preset: {
    nameBn: string;
    nameEn: string;
    code: string;
    type: string;
    frequency: string;
    isRefundable?: boolean;
  }) => Promise<void>;
  bi: BiHelper;
}

const PRESET_RECEIPT_HEADS = [
  {
    nameBn: 'বনভোজন ও শিক্ষা সফর ফি',
    nameEn: 'Picnic & Study Tour Fee',
    code: 'PICNIC_TOUR',
    type: 'CUSTOM',
    frequency: 'YEARLY',
  },
  {
    nameBn: 'মিলাদ ও ধর্মীয় অনুষ্ঠান ফি',
    nameEn: 'Religious & Milad Fee',
    code: 'RELIGIOUS_EVENT',
    type: 'CUSTOM',
    frequency: 'YEARLY',
  },
  {
    nameBn: 'নিরাপত্তা জামানত ফি (ফেরতযোগ্য)',
    nameEn: 'Security Deposit',
    code: 'SECURITY_DEPOSIT',
    type: 'CUSTOM',
    frequency: 'ONE_TIME',
    isRefundable: true,
  },
  {
    nameBn: 'পোশাক ও ইউনিফর্ম ফি',
    nameEn: 'School Uniform Fee',
    code: 'UNIFORM_FEE',
    type: 'CUSTOM',
    frequency: 'ONE_TIME',
  },
  {
    nameBn: 'ডিজিটাল হাজিরা ও SMS চার্জ',
    nameEn: 'Digital Attendance & SMS Fee',
    code: 'SMS_ATTENDANCE',
    type: 'CUSTOM',
    frequency: 'MONTHLY',
  },
];

export function FeesSetupTab({
  locale,
  levels,
  dbFeeHeads,
  dbFeePlans,
  isInitializingFees,
  onInitializeDefaultFees,
  onOpenEditClassFees,
  onOpenAddFeeHead,
  onOpenEditFeeHead,
  onDeleteFeeHead,
  onAddPresetFeeHead,
  bi,
}: Props) {
  const [subTab, setSubTab] = useState<'class_wise' | 'heads'>('class_wise');
  const [freqFilter, setFreqFilter] = useState('ALL');
  const [deleteTarget, setDeleteTarget] = useState<DbFeeHead | null>(null);

  const defaultPlan = dbFeePlans.find((p) => p.isDefault) ?? dbFeePlans[0];

  const getAmountTaka = (levelId: string, headCode: string): number => {
    if (!defaultPlan?.items) return 0;
    const head = dbFeeHeads.find((h) => h.code === headCode);
    if (!head) return 0;
    const item = defaultPlan.items.find((i) => i.levelId === levelId && i.feeHeadId === head.id);
    if (!item) return 0;
    return Number(item.amount || 0) / 100;
  };

  const getOtherAnnualTaka = (levelId: string): number => {
    if (!defaultPlan?.items) return 0;
    let sum = 0;
    for (const item of defaultPlan.items) {
      if (item.levelId !== levelId) continue;
      const head = dbFeeHeads.find((h) => h.id === item.feeHeadId);
      if (head && !['TUITION', 'ADMISSION', 'SESSION', 'EXAM'].includes(head.code)) {
        sum += Number(item.amount || 0) / 100;
      }
    }
    return sum;
  };

  const visibleHeads = dbFeeHeads.filter((h) => freqFilter === 'ALL' || h.frequency === freqFilter);

  return (
    <div className={`${CARD_CLASS} p-6 space-y-6`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {bi('Fee Structure & Class-wise Tuition List', 'ফি কাঠামো ও শ্রেণিভিত্তিক বেতন তালিকা')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Amounts are stored in PostgreSQL in minor units (poisha) per academic class and fee plan.',
              'সকল বেতন ও ফি শ্রেণিভিত্তিকভাবে ডেটাবেসে সংরক্ষিত হয়।',
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex border border-slate-300 bg-slate-50">
            <button
              type="button"
              onClick={() => setSubTab('class_wise')}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === 'class_wise'
                  ? 'bg-[#EDF7EE] text-[#2E7D32] border-r border-slate-300'
                  : 'text-slate-600 hover:bg-white border-r border-slate-300'
              }`}
            >
              {bi('Class-wise Tuition', 'শ্রেণিভিত্তিক বেতন')}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('heads')}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === 'heads' ? 'bg-[#EDF7EE] text-[#2E7D32]' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {bi('Fee Heads', 'ফি খাতসমূহ')}
            </button>
          </div>

          {subTab === 'heads' ? (
            <button type="button" onClick={onOpenAddFeeHead} className={PRIMARY_BTN_CLASS}>
              {bi('+ New Fee Head', '+ নতুন ফি খাত')}
            </button>
          ) : (
            dbFeePlans.length === 0 && (
              <button
                type="button"
                disabled={isInitializingFees}
                onClick={() => void onInitializeDefaultFees()}
                className={PRIMARY_BTN_CLASS}
              >
                {isInitializingFees
                  ? bi('Initializing...', 'প্রস্তুত হচ্ছে...')
                  : bi('+ Initialize Standard Fees', '+ প্রমিত ফি চালু করুন')}
              </button>
            )
          )}
        </div>
      </div>

      {defaultPlan && (
        <div className="bg-[#EDF7EE] border border-[#2E7D32]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
            <span>
              {bi('Active Plan:', 'সক্রিয় প্ল্যান:')}{' '}
              <strong className="text-slate-900">{defaultPlan.name}</strong> ({defaultPlan.code})
            </span>
          </div>
          <span className="px-2 py-0.5 bg-white border border-[#2E7D32]/20 text-[#2E7D32] font-semibold text-[11px]">
            {defaultPlan.isLocked
              ? bi('Locked', 'লককৃত')
              : bi('Active & Editable', 'সক্রিয় ও সম্পাদনাযোগ্য')}
          </span>
        </div>
      )}

      {subTab === 'class_wise' ? (
        levels.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs border border-slate-200 bg-slate-50">
            {bi(
              'No classes found. Create classes in the Academic tab or apply a curriculum template first.',
              'কোনো শ্রেণি পাওয়া যায়নি। প্রথমে অ্যাকাডেমিক ট্যাবে শ্রেণি তৈরি করুন।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200">
            <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">{bi('Class / Level', 'শ্রেণি')}</th>
                  <th className="py-3 px-4 font-bold text-center">
                    {bi('Monthly Tuition', 'মাসিক বেতন')}
                  </th>
                  <th className="py-3 px-4 font-bold text-center">
                    {bi('Admission Fee', 'ভর্তি ফি')}
                  </th>
                  <th className="py-3 px-4 font-bold text-center">
                    {bi('Session Fee', 'সেশন ফি')}
                  </th>
                  <th className="py-3 px-4 font-bold text-center">
                    {bi('Exam Fee', 'পরীক্ষার ফি')}
                  </th>
                  <th className="py-3 px-4 font-bold text-center">
                    {bi('Other Annual', 'অন্যান্য')}
                  </th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {levels.map((lvl) => (
                  <tr key={lvl.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {getLevelDisplayName(lvl, locale)}{' '}
                      <span className="font-mono text-[11px] text-slate-500">({lvl.code})</span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-800">
                      ৳{getAmountTaka(lvl.id, 'TUITION').toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-800">
                      ৳{getAmountTaka(lvl.id, 'ADMISSION').toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-800">
                      ৳{getAmountTaka(lvl.id, 'SESSION').toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-800">
                      ৳{getAmountTaka(lvl.id, 'EXAM').toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-800">
                      ৳{getOtherAnnualTaka(lvl.id).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={!defaultPlan}
                        onClick={() => onOpenEditClassFees(lvl)}
                        className={OUTLINE_BTN_CLASS}
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                        {bi('Set Fees', 'ফি নির্ধারণ')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 border border-slate-200">
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'MONTHLY', 'ONE_TIME', 'YEARLY'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFreqFilter(f)}
                  className={`px-3 py-1 text-xs font-semibold border cursor-pointer ${
                    freqFilter === f
                      ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f === 'ALL' ? bi('All Frequencies', 'সকল ধরন') : f}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              {visibleHeads.length} {bi('head(s)', 'টি খাত')}
            </span>
          </div>

          {/* Preset Fee Heads Quick Add */}
          {PRESET_RECEIPT_HEADS.some((p) => !dbFeeHeads.some((h) => h.code === p.code)) && (
            <div className="p-4 bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="text-xs font-bold text-slate-700">
                {bi('Quick-Add Standard Receipt Heads:', 'দ্রুত প্রমিত ফি খাত যুক্ত করুন:')}
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESET_RECEIPT_HEADS.map((preset) => {
                  if (dbFeeHeads.some((h) => h.code === preset.code)) return null;
                  return (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => void onAddPresetFeeHead(preset)}
                      className={OUTLINE_BTN_CLASS}
                    >
                      + {locale === 'bn' ? preset.nameBn : preset.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {visibleHeads.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs border border-slate-200 space-y-3">
              <p>{bi('No fee heads found.', 'কোনো ফি খাত পাওয়া যায়নি।')}</p>
              {dbFeeHeads.length === 0 && (
                <button
                  type="button"
                  disabled={isInitializingFees}
                  onClick={() => void onInitializeDefaultFees()}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('+ Initialize Standard Fee Heads', '+ প্রমিত ফি খাতসমূহ প্রস্তুত করুন')}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200">
              {visibleHeads.map((head) => (
                <div
                  key={head.id}
                  className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">
                        {locale === 'bn' ? head.nameBn || head.name : head.nameEn || head.name}
                      </span>
                      <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5">
                        {head.code}
                      </span>
                      <span className="text-[10px] bg-[#EDF7EE] border border-[#2E7D32]/20 text-[#2E7D32] px-1.5 py-0.5 font-semibold">
                        {head.frequency}
                      </span>
                      {head.isRefundable && (
                        <span className="text-[10px] bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 font-semibold">
                          {bi('Refundable', 'ফেরতযোগ্য')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenEditFeeHead(head)}
                      className={OUTLINE_BTN_CLASS}
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                      {bi('Edit', 'সম্পাদনা')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(head)}
                      aria-label={bi('Delete fee head', 'ফি খাত মুছুন')}
                      className={DANGER_BTN_CLASS}
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={bi('Delete Fee Head', 'ফি খাত মুছুন')}
        message={bi(
          `Delete fee head "${deleteTarget?.name ?? ''}"?`,
          `আপনি কি "${deleteTarget?.name ?? ''}" ফি খাতটি মুছে ফেলতে চান?`,
        )}
        confirmLabel={bi('Delete', 'মুছুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          void onDeleteFeeHead(id);
        }}
      />
    </div>
  );
}
