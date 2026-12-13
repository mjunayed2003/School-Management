'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  type GovTemplateOption,
} from './types';

interface GovMappingEditorProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  currentTemplate: GovTemplateOption;
  activeMappings: Record<string, string>;
  previewLoading: boolean;
  savingTemplate: boolean;
  onMappingChange: (colKey: string, sourceProp: string) => void;
  onAddColumn: (colKey: string, sourceProp: string) => void;
  onRemoveColumn: (colKey: string) => void;
  onGeneratePreview: () => Promise<void>;
  onSaveTemplate: (name: string) => Promise<void>;
}

export function GovMappingEditor({
  locale,
  bi,
  currentTemplate,
  activeMappings,
  previewLoading,
  savingTemplate,
  onMappingChange,
  onAddColumn,
  onRemoveColumn,
  onGeneratePreview,
  onSaveTemplate,
}: GovMappingEditorProps) {
  const [newColLabel, setNewColLabel] = useState('');
  const [newSourceProp, setNewSourceProp] = useState(currentTemplate.allowedSourceFields[0] || '');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCol = newColLabel.trim();
    const sourceField = newSourceProp || currentTemplate.allowedSourceFields[0] || '';
    if (!trimmedCol || !sourceField) return;
    onAddColumn(trimmedCol, sourceField);
    setNewColLabel('');
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) return;
    await onSaveTemplate(templateName.trim());
    setShowSaveModal(false);
    setTemplateName('');
  };

  return (
    <div className={CARD_CLASS}>
      <div className={SECTION_HEADER_CLASS}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Column Mapping Editor', 'কলাম ম্যাপিং এডিটর')} (
            {locale === 'bn' ? currentTemplate.nameBn : currentTemplate.nameEn})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Link official template columns to allowlisted institutional database properties.',
              'সরকারি ছকের কলামের সাথে অনুমোদিত ডাটাবেজ প্রোপার্টি লিঙ্ক করুন।',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Can permission="gov.report.generate">
            <button
              type="button"
              disabled={savingTemplate || Object.keys(activeMappings).length === 0}
              onClick={() => {
                setTemplateName(`${currentTemplate.nameEn} Custom`);
                setShowSaveModal(true);
              }}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Save Preset', 'টেমপ্লেট সংরক্ষণ')}
            </button>
          </Can>

          <button
            type="button"
            data-testid="gov-generate-preview-btn"
            disabled={previewLoading}
            onClick={() => void onGeneratePreview()}
            className={PRIMARY_BTN_CLASS}
          >
            <FileTextIcon className="w-3.5 h-3.5" />
            {previewLoading
              ? bi('Calculating preview...', 'প্রিভিউ হিসাব হচ্ছে...')
              : bi('Generate Mapping Preview', 'ম্যাপিং প্রিভিউ তৈরি করুন')}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table
          className="min-w-full divide-y divide-slate-200 text-xs text-left"
          data-testid="gov-mapping-table"
        >
          <thead className="bg-slate-50 text-slate-700 font-semibold uppercase">
            <tr>
              <th className="py-2.5 px-4">
                {bi('Target Column', 'সরকারি ছকের কলাম (Target Column)')}
              </th>
              <th className="py-2.5 px-4">
                {bi('Source Property', 'ডাটাবেজ সোর্স ফিল্ড (Source Property)')}
              </th>
              <th className="py-2.5 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
              <th className="py-2.5 px-4 text-right">{bi('Remove', 'অপসারণ')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {Object.entries(activeMappings).map(([targetCol, sourceProp]) => {
              const isAllowlisted = currentTemplate.allowedSourceFields.includes(sourceProp);
              return (
                <tr key={targetCol} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{targetCol}</td>
                  <td className="py-2.5 px-4">
                    <select
                      aria-label={`${targetCol} source field`}
                      value={isAllowlisted ? sourceProp : ''}
                      onChange={(e) => onMappingChange(targetCol, e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-none text-xs w-60 font-mono bg-white focus:outline-none focus:border-[#2E7D32]"
                    >
                      {!isAllowlisted ? <option value="">{sourceProp}</option> : null}
                      {currentTemplate.allowedSourceFields.map((field) => (
                        <option key={field} value={field}>
                          {field}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="inline-block text-[10px] bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 font-semibold px-2 py-0.5">
                      {bi('Mapped', 'ম্যাপড')}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      disabled={Object.keys(activeMappings).length <= 1}
                      onClick={() => onRemoveColumn(targetCol)}
                      className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                      title={bi('Remove column', 'কলাম বাদ দিন')}
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={handleAddRow}
        className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2"
      >
        <input
          type="text"
          value={newColLabel}
          onChange={(e) => setNewColLabel(e.target.value)}
          placeholder={bi('New header column label...', 'নতুন কলামের নাম লিখুন...')}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none w-56 focus:outline-none focus:border-[#2E7D32]"
        />
        <select
          aria-label={bi('Select source field', 'সোর্স ফিল্ড নির্বাচন')}
          value={newSourceProp || currentTemplate.allowedSourceFields[0] || ''}
          onChange={(e) => setNewSourceProp(e.target.value)}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none font-mono focus:outline-none focus:border-[#2E7D32]"
        >
          {currentTemplate.allowedSourceFields.map((field) => (
            <option key={field} value={field}>
              {field}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!newColLabel.trim()} className={OUTLINE_BTN_CLASS}>
          + {bi('Add Column', 'কলাম যুক্ত করুন')}
        </button>
      </form>

      {showSaveModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Save Custom Mapping Template', 'কাস্টম ম্যাপিং টেমপ্লেট সংরক্ষণ')}
              </h3>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSubmit} className="p-4 space-y-3">
              <div>
                <label
                  htmlFor="gov-tpl-save-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {bi('Template Name', 'টেমপ্লেটের নাম')}
                </label>
                <input
                  id="gov-tpl-save-name"
                  type="text"
                  required
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={!templateName.trim() || savingTemplate}
                  className={PRIMARY_BTN_CLASS}
                >
                  {savingTemplate
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Template', 'সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
