'use client';

import React, { useEffect, useState } from 'react';
import { CheckIcon, SettingsIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  CERTIFICATE_TYPE_LABELS,
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type CertificateTemplateData,
  type CertificateTypeCode,
} from './types';

interface Props {
  selectedType: CertificateTypeCode;
  onSelectType: (code: CertificateTypeCode) => void;
  templateData: CertificateTemplateData | null;
  loading: boolean;
  submitting: boolean;
  onSaveTemplate: (payload: CertificateTemplateData) => Promise<void>;
  bi: BiHelper;
}

export function CertificateTemplatesTab({
  selectedType,
  onSelectType,
  templateData,
  loading,
  submitting,
  onSaveTemplate,
  bi,
}: Props) {
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [bodyTemplateBn, setBodyTemplateBn] = useState('');
  const [bodyTemplateEn, setBodyTemplateEn] = useState('');
  const [requireDuesCleared, setRequireDuesCleared] = useState(true);

  useEffect(() => {
    if (!templateData) {
      setTitleBn('');
      setTitleEn('');
      setBodyTemplateBn('');
      setBodyTemplateEn('');
      setRequireDuesCleared(selectedType === 'TRANSFER_CERTIFICATE');
      return;
    }
    setTitleBn(templateData.titleBn || '');
    setTitleEn(templateData.titleEn || '');
    setBodyTemplateBn(templateData.bodyTemplateBn || '');
    setBodyTemplateEn(templateData.bodyTemplateEn || '');
    setRequireDuesCleared(Boolean(templateData.requireDuesCleared));
  }, [selectedType, templateData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveTemplate({
      typeCode: selectedType,
      titleBn: titleBn.trim(),
      titleEn: titleEn.trim(),
      bodyTemplateBn: bodyTemplateBn.trim(),
      bodyTemplateEn: bodyTemplateEn.trim(),
      requireDuesCleared,
      isDefault: true,
    });
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={`${CARD_CLASS} p-6 space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32] shrink-0">
            <SettingsIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Certificate Bilingual Template Editor', 'সার্টিফিকেট দ্বিভাষিক টেমপ্লেট')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Customize institutional Bangla and English certificate wording persisted in PostgreSQL.',
                'প্রতিষ্ঠানের সার্টিফিকেটের বাংলা ও ইংরেজি বয়ান ডেটাবেসে সংরক্ষণ করুন।',
              )}
            </p>
          </div>
        </div>

        <select
          value={selectedType}
          onChange={(e) => onSelectType(e.target.value as CertificateTypeCode)}
          className={`${INPUT_CLASS} sm:w-64`}
        >
          {CERTIFICATE_TYPE_LABELS.map((item) => (
            <option key={item.code} value={item.code}>
              {bi(item.en, item.bn)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          {bi('Loading certificate template...', 'টেমপ্লেট লোড হচ্ছে...')}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Title (Bangla) *', 'শিরোনাম (বাংলা) *')}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={255}
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="প্রত্যয়ন পত্র"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Title (English) *', 'শিরোনাম (ইংরেজি) *')}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={255}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Certificate of Transfer"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Body Template (Bangla) *', 'বয়ান (বাংলা) *')}
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={bodyTemplateBn}
              onChange={(e) => setBodyTemplateBn(e.target.value)}
              placeholder="অত্র প্রতিষ্ঠানের একজন নিয়মিত শিক্ষার্থী ছিলেন..."
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Body Template (English) *', 'বয়ান (ইংরেজি) *')}
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={bodyTemplateEn}
              onChange={(e) => setBodyTemplateEn(e.target.value)}
              placeholder="This is to certify that the student was enrolled in good standing..."
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={requireDuesCleared}
              onChange={(e) => setRequireDuesCleared(e.target.checked)}
              className="w-4 h-4 accent-[#2E7D32]"
            />
            {bi(
              'Require all outstanding student fee dues cleared before issuance',
              'ইস্যু করার পূর্বে শিক্ষার্থীর সকল বকেয়া ফি পরিশোধ বাধ্যতামূলক',
            )}
          </label>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 flex justify-end">
        <button type="submit" disabled={submitting || loading} className={PRIMARY_BTN_CLASS}>
          <CheckIcon className="w-4 h-4" />
          {submitting
            ? bi('Saving Template...', 'সংরক্ষণ হচ্ছে...')
            : bi('Save Template', 'টেমপ্লেট সংরক্ষণ করুন')}
        </button>
      </div>
    </form>
  );
}
