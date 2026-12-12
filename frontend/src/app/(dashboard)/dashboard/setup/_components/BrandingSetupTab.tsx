'use client';

import React, { useRef } from 'react';
import { CheckIcon, SettingsIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type BrandingFormState,
} from './types';

interface Props {
  brandingForm: BrandingFormState;
  onChangeBranding: (next: BrandingFormState) => void;
  isSaving: boolean;
  isUploadingLogo: boolean;
  onSaveBranding: (e: React.FormEvent) => Promise<void>;
  onUploadLogo: (file: File) => Promise<void>;
  bi: BiHelper;
}

export function BrandingSetupTab({
  brandingForm,
  onChangeBranding,
  isSaving,
  isUploadingLogo,
  onSaveBranding,
  onUploadLogo,
  bi,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const colorPresets = [
    { name: bi('PeopleDesk Green', 'পিপলসডেস্ক গ্রিন'), primary: '#2E7D32', accent: '#43A047' },
    { name: bi('Royal Navy', 'রয়্যাল নেভি'), primary: '#1E40AF', accent: '#0F766E' },
    { name: bi('Deep Emerald', 'গাঢ় পান্না সবুজ'), primary: '#047857', accent: '#0284C7' },
    { name: bi('Maroon & Crimson', 'মারুন'), primary: '#831843', accent: '#059669' },
    { name: bi('Classic Slate', 'ক্লাসিক স্লেট'), primary: '#0F172A', accent: '#2563EB' },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void onUploadLogo(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className={`${CARD_CLASS} p-6 max-w-4xl space-y-6`}>
      <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
        <div className="w-8 h-8 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32] shrink-0">
          <SettingsIcon className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {bi('Institution Profile, Branding & Theme', 'প্রতিষ্ঠানের পরিচয়, ব্র্যান্ডিং ও থিম')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Details saved here appear on money receipts, student ID cards, admit cards, and the institutional CMS portal.',
              'এখানে সংরক্ষিত তথ্য ফি রসিদ, আইডি কার্ড, প্রবেশপত্র ও পোর্টালে প্রদর্শিত হবে।',
            )}
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void onSaveBranding(e)} className="space-y-6">
        {/* Institution Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Institution Name (Bangla) *', 'প্রতিষ্ঠানের নাম (বাংলা) *')}
            </label>
            <input
              type="text"
              required
              value={brandingForm.institutionNameBn}
              onChange={(e) =>
                onChangeBranding({ ...brandingForm, institutionNameBn: e.target.value })
              }
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Institution Name (English) *', 'প্রতিষ্ঠানের নাম (ইংরেজি) *')}
            </label>
            <input
              type="text"
              required
              value={brandingForm.institutionNameEn}
              onChange={(e) =>
                onChangeBranding({ ...brandingForm, institutionNameEn: e.target.value })
              }
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('EIIN Code', 'EIIN কোড')}
            </label>
            <input
              type="text"
              value={brandingForm.eiin}
              onChange={(e) => onChangeBranding({ ...brandingForm, eiin: e.target.value })}
              placeholder="e.g. 108234"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Official Phone', 'অফিসিয়াল ফোন')}
            </label>
            <input
              type="text"
              value={brandingForm.phone}
              onChange={(e) => onChangeBranding({ ...brandingForm, phone: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Official Email', 'অফিসিয়াল ইমেইল')}
            </label>
            <input
              type="email"
              value={brandingForm.email}
              onChange={(e) => onChangeBranding({ ...brandingForm, email: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Website URL', 'ওয়েবসাইট')}
            </label>
            <input
              type="text"
              value={brandingForm.website}
              onChange={(e) => onChangeBranding({ ...brandingForm, website: e.target.value })}
              placeholder="https://"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Campus Address', 'প্রতিষ্ঠানের ঠিকানা')}
            </label>
            <input
              type="text"
              value={brandingForm.address}
              onChange={(e) => onChangeBranding({ ...brandingForm, address: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Logo Upload */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-800">
            {bi('Institution Logo', 'প্রতিষ্ঠানের লোগো')}
          </h3>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border border-slate-200 bg-slate-50">
            {brandingForm.logoUrl ? (
              <img
                src={brandingForm.logoUrl}
                alt={bi('Institution Logo', 'প্রতিষ্ঠানের লোগো')}
                className="w-20 h-20 object-contain border border-slate-300 bg-white p-1"
              />
            ) : (
              <div
                className="w-20 h-20 flex items-center justify-center text-white text-xl font-bold select-none"
                style={{ backgroundColor: brandingForm.primaryColor || '#2E7D32' }}
              >
                {(brandingForm.institutionNameEn || 'SC').slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="space-y-2 flex-1">
              <p className="text-xs font-semibold text-slate-800">
                {brandingForm.logoUrl
                  ? bi('Logo active in storage', 'লোগো সংরক্ষিত রয়েছে')
                  : bi('No logo uploaded yet', 'কোনো লোগো আপলোড করা হয়নি')}
              </p>
              <p className="text-xs text-slate-500">
                {bi('PNG, JPEG, or WebP (max 2MB).', 'PNG, JPEG বা WebP (সর্বোচ্চ ২ মেগাবাইট)।')}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingLogo || isSaving}
                onClick={() => fileInputRef.current?.click()}
                className={OUTLINE_BTN_CLASS}
              >
                {isUploadingLogo
                  ? bi('Uploading...', 'আপলোড হচ্ছে...')
                  : brandingForm.logoUrl
                    ? bi('Change Logo', 'লোগো পরিবর্তন করুন')
                    : bi('Upload Logo', 'লোগো আপলোড করুন')}
              </button>
            </div>
          </div>
        </div>

        {/* Theme Colors */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <h3 className="text-sm font-bold text-slate-800">
            {bi('Brand Theme Colors', 'ব্র্যান্ড থিম রঙ')}
          </h3>

          <div className="flex flex-wrap gap-2">
            {colorPresets.map((preset) => (
              <button
                key={preset.primary + preset.accent}
                type="button"
                onClick={() =>
                  onChangeBranding({
                    ...brandingForm,
                    primaryColor: preset.primary,
                    accentColor: preset.accent,
                  })
                }
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 border border-slate-300"
                  style={{ backgroundColor: preset.primary }}
                />
                <span
                  className="w-3.5 h-3.5 border border-slate-300"
                  style={{ backgroundColor: preset.accent }}
                />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Primary Color (Hex)', 'প্রাথমিক রঙ (Hex)')}
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={brandingForm.primaryColor || '#2E7D32'}
                  onChange={(e) =>
                    onChangeBranding({ ...brandingForm, primaryColor: e.target.value })
                  }
                  className="h-9 w-12 border border-slate-300 bg-white cursor-pointer"
                />
                <input
                  type="text"
                  value={brandingForm.primaryColor}
                  onChange={(e) =>
                    onChangeBranding({ ...brandingForm, primaryColor: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Accent Color (Hex)', 'অ্যাকসেন্ট রঙ (Hex)')}
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={brandingForm.accentColor || '#43A047'}
                  onChange={(e) =>
                    onChangeBranding({ ...brandingForm, accentColor: e.target.value })
                  }
                  className="h-9 w-12 border border-slate-300 bg-white cursor-pointer"
                />
                <input
                  type="text"
                  value={brandingForm.accentColor}
                  onChange={(e) =>
                    onChangeBranding({ ...brandingForm, accentColor: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button type="submit" disabled={isSaving} className={PRIMARY_BTN_CLASS}>
            <CheckIcon className="w-4 h-4" />
            {isSaving
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Branding', 'ব্র্যান্ডিং সংরক্ষণ করুন')}
          </button>
        </div>
      </form>
    </div>
  );
}
