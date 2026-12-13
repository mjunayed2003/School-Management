'use client';

import React from 'react';
import { CheckIcon } from '@/components/ui/icons';
import {
  GOV_TEMPLATES,
  type GovTemplateOption,
  type GovTemplateType,
  type SavedGovTemplate,
} from './types';

interface GovTemplateSelectorProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  selectedType: GovTemplateType;
  savedTemplates: SavedGovTemplate[];
  selectedSavedId: string;
  onSelectType: (type: GovTemplateType) => void;
  onSelectSavedTemplate: (templateId: string) => void;
}

export function GovTemplateSelector({
  locale,
  bi,
  selectedType,
  savedTemplates,
  selectedSavedId,
  onSelectType,
  onSelectSavedTemplate,
}: GovTemplateSelectorProps) {
  return (
    <div className="space-y-4">
      {savedTemplates.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-none p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900">
              {bi('Saved Custom Institution Templates', 'সংরক্ষিত কাস্টম সরকারি টেমপ্লেট')}
            </div>
            <div className="text-[11px] text-slate-500">
              {bi(
                'Load a saved column mapping preset from PostgreSQL or customize baseline circulars below.',
                'ডাটাবেজে সংরক্ষিত কাস্টম কলাম ম্যাপিং লোড করুন অথবা নিচের আদর্শ ছক নির্বাচন করুন।',
              )}
            </div>
          </div>
          <select
            aria-label={bi('Select saved template', 'সংরক্ষিত টেমপ্লেট নির্বাচন')}
            value={selectedSavedId}
            onChange={(e) => onSelectSavedTemplate(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">
              {bi('-- Use Baseline Circular Preset --', '-- আদর্শ সরকারি ছক ব্যবহার করুন --')}
            </option>
            {savedTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.targetAuthority} • v{tpl.version})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {GOV_TEMPLATES.map((tpl: GovTemplateOption) => {
          const isSelected = selectedType === tpl.type && !selectedSavedId;
          return (
            <button
              key={tpl.type}
              type="button"
              data-testid={`gov-tpl-card-${tpl.type}`}
              onClick={() => onSelectType(tpl.type)}
              className={`p-4 rounded-none border text-left transition-colors flex flex-col justify-between ${
                selectedType === tpl.type
                  ? 'border-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#2E7D32] mb-1">
                  {tpl.authority}
                </div>
                <h3 className="font-bold text-xs text-slate-900 leading-snug">
                  {locale === 'bn' ? tpl.nameBn : tpl.nameEn}
                </h3>
                <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-2">
                  {locale === 'bn' ? tpl.descriptionBn : tpl.descriptionEn}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
                <span>{locale === 'bn' ? tpl.nameEn : tpl.type}</span>
                {selectedType === tpl.type ? (
                  <span className="inline-flex items-center gap-1 text-[#2E7D32] font-bold">
                    <CheckIcon className="w-3 h-3" />
                    {isSelected ? bi('Active', 'সক্রিয়') : bi('Custom', 'কাস্টম')}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
