'use client';

import React, { useEffect, useState } from 'react';
import { TenantHome } from '@/app/components/tenant-home';
import {
  CMS_TEMPLATE_CATALOG,
  DEFAULT_SECTION_VISIBILITY,
  getDefaultCmsSiteConfig,
  getTemplateMeta,
  type CmsHeroSlide,
  type CmsSectionVisibility,
  type CmsSiteConfig,
  type CmsStatItem,
  type CmsTemplateKey,
} from '@/lib/cms-templates';
import type { TenantPublicHomeData } from '@/lib/tenant-public-server';
import {
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type CmsContactInfo,
  type CmsNewsItem,
  type CmsStaffProfileItem,
} from './types';

interface CmsTemplatesTabProps {
  siteConfig: CmsSiteConfig | null;
  contactInfo: CmsContactInfo | null;
  news: CmsNewsItem[];
  staffProfiles: CmsStaffProfileItem[];
  submitting: boolean;
  onSaveSiteConfig: (config: CmsSiteConfig) => Promise<boolean>;
  onUploadImageFile: (
    file: File,
    category?: string,
  ) => Promise<{ large?: string; medium?: string; thumbnail?: string } | null>;
  bi: (en: string, bn: string) => string;
}

const SECTION_TOGGLES: Array<{
  key: keyof CmsSectionVisibility;
  labelEn: string;
  labelBn: string;
}> = [
  {
    key: 'principalMessage',
    labelEn: 'Chairman & Principal Messages',
    labelBn: 'সভাপতি ও অধ্যক্ষের বাণী',
  },
  { key: 'stats', labelEn: 'Campus Statistics', labelBn: 'প্রতিষ্ঠানের পরিসংখ্যান' },
  { key: 'notices', labelEn: 'Notice Board & Ticker', labelBn: 'নোটিশ বোর্ড ও টিকার' },
  { key: 'news', labelEn: 'News & Events', labelBn: 'সংবাদ ও কার্যক্রম' },
  { key: 'gallery', labelEn: 'Photo Gallery', labelBn: 'ফটোগ্যালারি' },
  { key: 'staff', labelEn: 'Teachers & Staff', labelBn: 'শিক্ষকমণ্ডলী' },
  { key: 'admissions', labelEn: 'Admissions Banner', labelBn: 'ভর্তি ব্যানার ও তথ্য' },
  { key: 'portals', labelEn: 'Digital Portals & Links', labelBn: 'ডিজিটাল পোর্টাল ও লিঙ্ক' },
];

type UploadTarget = 'slide' | 'chairman' | 'principal' | 'about';

export function CmsTemplatesTab({
  siteConfig,
  contactInfo,
  news,
  staffProfiles,
  submitting,
  onSaveSiteConfig,
  onUploadImageFile,
  bi,
}: CmsTemplatesTabProps) {
  const [form, setForm] = useState<CmsSiteConfig>(() => siteConfig ?? getDefaultCmsSiteConfig());
  const [previewKey, setPreviewKey] = useState<CmsTemplateKey | null>(null);
  const [uploadingField, setUploadingField] = useState<UploadTarget | null>(null);

  useEffect(() => {
    if (siteConfig) {
      setForm({
        ...getDefaultCmsSiteConfig(siteConfig.templateKey),
        ...siteConfig,
        heroSlides: Array.isArray(siteConfig.heroSlides) ? siteConfig.heroSlides : [],
        sectionVisibility: {
          ...DEFAULT_SECTION_VISIBILITY,
          ...siteConfig.sectionVisibility,
        },
        stats: Array.isArray(siteConfig.stats) ? siteConfig.stats : [],
      });
    }
  }, [siteConfig]);

  const handleSelectTemplate = (key: CmsTemplateKey) => {
    const meta = getTemplateMeta(key);
    setForm((prev) => ({
      ...prev,
      templateKey: key,
      primaryColor: meta.defaultPrimaryColor,
      accentColor: meta.defaultAccentColor,
    }));
  };

  const handleStatChange = (index: number, field: keyof CmsStatItem, value: string) => {
    setForm((prev) => {
      const next = [...prev.stats];
      const current = next[index] ?? { labelEn: '', labelBn: '', value: '' };
      next[index] = { ...current, [field]: value };
      return { ...prev, stats: next };
    });
  };

  const handleAddStat = () => {
    setForm((prev) => {
      if (prev.stats.length >= 4) return prev;
      return {
        ...prev,
        stats: [...prev.stats, { labelEn: 'Students', labelBn: 'শিক্ষার্থী', value: '1,200+' }],
      };
    });
  };

  const handleRemoveStat = (index: number) => {
    setForm((prev) => ({
      ...prev,
      stats: prev.stats.filter((_, i) => i !== index),
    }));
  };

  const handleSlideChange = (index: number, field: keyof CmsHeroSlide, value: string) => {
    setForm((prev) => {
      const next = [...prev.heroSlides];
      const current = next[index];
      if (!current) return prev;
      next[index] = { ...current, [field]: value };
      return { ...prev, heroSlides: next };
    });
  };

  const handleRemoveSlide = (index: number) => {
    setForm((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.filter((_, i) => i !== index),
    }));
  };

  const handleToggleSection = (key: keyof CmsSectionVisibility) => {
    setForm((prev) => ({
      ...prev,
      sectionVisibility: {
        ...prev.sectionVisibility,
        [key]: !prev.sectionVisibility[key],
      },
    }));
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    target: UploadTarget,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingField(target);
    try {
      const res = await onUploadImageFile(file, 'site');
      const uploadedUrl = res?.large || res?.medium || res?.thumbnail;
      if (uploadedUrl) {
        setForm((prev) => {
          if (target === 'slide') {
            if (prev.heroSlides.length >= 5) return prev;
            return {
              ...prev,
              heroBannerUrl: prev.heroBannerUrl || uploadedUrl,
              heroSlides: [
                ...prev.heroSlides,
                { imageUrl: uploadedUrl, captionEn: '', captionBn: '' },
              ],
            };
          }
          if (target === 'chairman') return { ...prev, chairmanPhotoUrl: uploadedUrl };
          if (target === 'principal') return { ...prev, principalPhotoUrl: uploadedUrl };
          return { ...prev, aboutImageUrl: uploadedUrl };
        });
      }
    } finally {
      setUploadingField(null);
      event.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSiteConfig(form);
  };

  const previewData: TenantPublicHomeData = {
    hydratedFromServer: true,
    site: {
      tenantId: 'preview',
      name: form.heroTitleEn || 'Smart Campus Institution',
      nameEn: form.heroTitleEn || 'Smart Campus Institution',
      nameBn: form.heroTitleBn || 'স্মার্ট ক্যাম্পাস শিক্ষাপ্রতিষ্ঠান',
      nameAr: null,
      subdomain: 'preview',
      institutionType: 'SCHOOL',
      logoUrl: null,
      primaryColor: form.primaryColor,
      siteConfig: form,
      isAdmissionOpen: true,
      contact: contactInfo
        ? {
            phone: contactInfo.phone,
            email: contactInfo.email,
            address: contactInfo.address,
            addressBn: contactInfo.addressBn ?? null,
            officeHours: contactInfo.officeHours ?? null,
          }
        : null,
      navigationPages: [],
    },
    notices: [
      {
        id: 'preview-notice-1',
        title: bi(
          'Annual Examination Schedule 2026 Published',
          'বার্ষিক পরীক্ষার সময়সূচি ২০২৬ প্রকাশিত',
        ),
        body: bi(
          'Students are requested to collect admit cards.',
          'শিক্ষার্থীদের প্রবেশপত্র সংগ্রহের অনুরোধ করা হলো।',
        ),
        publishedAt: new Date().toISOString(),
        isPinned: true,
      },
      {
        id: 'preview-notice-2',
        title: bi('Online Admission Form Submission Open', 'নতুন শিক্ষাবর্ষে অনলাইন ভর্তি আবেদন চলছে'),
        body: '',
        publishedAt: new Date().toISOString(),
        isPinned: false,
      },
    ],
    news: news.slice(0, 4).map((n) => ({
      id: n.id,
      slug: n.slug || n.id,
      title: n.title,
      titleBn: n.titleBn ?? null,
      summary: n.summary ?? '',
      category: n.category ?? 'GENERAL',
      publishedAt: n.publishedAt ?? null,
    })),
    galleryPhotos: [],
    staffCount: staffProfiles.length,
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Demo Website Template Gallery */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi(
                'Choose Website Template (5 BD School & College Styles)',
                'ওয়েবসাইট টেমপ্লেট নির্বাচন করুন (৫টি ডিজাইন)',
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Switch your public website layout anytime without losing any photos or data. Preview any template live before saving.',
                'কোনো ছবি বা ডাটা না হারিয়েই যেকোনো সময় ওয়েবসাইটের ডিজাইন পরিবর্তন করুন। সেভ করার আগে লাইভ প্রিভিউ দেখে নিন।',
              )}
            </p>
          </div>
          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save & Publish Design', 'ডিজাইন ও তথ্য সংরক্ষণ করুন')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {CMS_TEMPLATE_CATALOG.map((tpl) => {
            const isSelected = form.templateKey === tpl.key;
            return (
              <div
                key={tpl.key}
                data-testid={`template-card-${tpl.key}`}
                className={`border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#2E7D32] ring-2 ring-[#2E7D32]/20 bg-[#EDF7EE]/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="p-3 border-b border-slate-100 bg-slate-50">
                    <div
                      className="h-20 w-full p-2.5 flex flex-col justify-between text-white overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${tpl.defaultPrimaryColor} 0%, ${tpl.defaultAccentColor} 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5">
                          {bi(tpl.badgeEn, tpl.badgeBn)}
                        </span>
                        {isSelected ? (
                          <span className="text-[10px] font-bold bg-white text-slate-900 px-2 py-0.5">
                            {bi('Selected', 'নির্বাচিত')}
                          </span>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-2/3 bg-white/90" />
                        <div className="h-1.5 w-1/2 bg-white/60" />
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {bi(tpl.nameEn, tpl.nameBn)}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-3.5 h-3.5 border border-slate-300"
                          style={{ backgroundColor: tpl.defaultPrimaryColor }}
                        />
                        <span
                          className="w-3.5 h-3.5 border border-slate-300"
                          style={{ backgroundColor: tpl.defaultAccentColor }}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {bi(tpl.descriptionEn, tpl.descriptionBn)}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(bi('en', 'bn') === 'bn' ? tpl.highlightsBn : tpl.highlightsEn).map((hl) => (
                        <span
                          key={hl}
                          className="px-2 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          {hl}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.key)}
                    className={
                      isSelected
                        ? 'flex-1 px-3 py-1.5 bg-[#2E7D32] text-white text-xs font-semibold cursor-pointer'
                        : 'flex-1 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer'
                    }
                  >
                    {isSelected
                      ? bi('Selected Template', 'নির্বাচিত টেমপ্লেট')
                      : bi('Select Template', 'এই টেমপ্লেট নিন')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewKey(tpl.key)}
                    className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {bi('Preview', 'প্রিভিউ')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Hero Photo Slider Manager (Up to 5 Campus Photos with Live Previews) */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Homepage Photo Slider (Up to 5 Images)', 'হোমপেজ ফটো স্লাইডার (সর্বোচ্চ ৫টি ছবি)')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Upload campus, assembly, award ceremony, or classroom photos. They auto-play in the hero carousel on your website.',
                'ক্যাম্পাস, অ্যাসেম্বলি, পুরস্কার বিতরণী বা শ্রেণিকক্ষের ছবি আপলোড করুন—হোমপেজে সুন্দর স্লাইডার হিসেবে চলবে।',
              )}
            </p>
          </div>
          <label
            className={`${PRIMARY_BTN_CLASS} inline-flex items-center gap-2 ${
              form.heroSlides.length >= 5 ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <span>
              {uploadingField === 'slide'
                ? bi('Uploading Photo...', 'ছবি আপলোড হচ্ছে...')
                : bi('+ Upload Slider Photo', '+ স্লাইডার ছবি আপলোড করুন')}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileUpload(e, 'slide')}
              className="hidden"
            />
          </label>
        </div>

        {form.heroSlides.length === 0 ? (
          <div className="border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-center space-y-1">
            <p className="text-xs font-semibold text-slate-700">
              {bi('No slider photos uploaded yet.', 'এখনো কোনো স্লাইডার ছবি আপলোড করা হয়নি।')}
            </p>
            <p className="text-[11px] text-slate-500">
              {bi(
                'Click "+ Upload Slider Photo" to add up to 5 high-resolution campus images (PNG, JPG, WebP).',
                'ক্যাম্পাসের ৫টি পর্যন্ত ছবি (PNG, JPG, WebP) যুক্ত করতে উপরের বাটনে ক্লিক করুন।',
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {form.heroSlides.map((slide, idx) => (
              <div key={idx} className="border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
                <div className="relative aspect-[16/9] bg-slate-200 overflow-hidden border border-slate-200">
                  <img
                    src={slide.imageUrl}
                    alt={`Slide ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSlide(idx)}
                    className="absolute top-2 right-2 px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {bi('Remove', 'সরান')}
                  </button>
                </div>
                <input
                  type="text"
                  value={slide.captionBn ?? ''}
                  onChange={(e) => handleSlideChange(idx, 'captionBn', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder={bi('Caption (Bangla)', 'ছবির ক্যাপশন (বাংলা)')}
                />
                <input
                  type="text"
                  value={slide.captionEn ?? ''}
                  onChange={(e) => handleSlideChange(idx, 'captionEn', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder={bi('Caption (English)', 'ছবির ক্যাপশন (ইংরেজি)')}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Institution Identity, Codes & Colors */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          {bi('Institution Identity, EIIN/Codes & Theme Colors', 'প্রতিষ্ঠানের পরিচিতি, কোড ও কালার')}
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Primary Color', 'প্রাইমারি কালার')}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm((p) => ({ ...p, primaryColor: e.target.value }))}
                className="w-9 h-9 border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <input
                type="text"
                value={form.primaryColor}
                onChange={(e) => setForm((p) => ({ ...p, primaryColor: e.target.value }))}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Accent Color', 'অ্যাকসেন্ট কালার')}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={form.accentColor}
                onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-9 h-9 border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <input
                type="text"
                value={form.accentColor}
                onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value }))}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Established', 'প্রতিষ্ঠাকাল')}
            </label>
            <input
              type="text"
              value={form.establishedYear ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, establishedYear: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="1985"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">EIIN</label>
            <input
              type="text"
              value={form.eiinNumber ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, eiinNumber: e.target.value }))}
              className={`${INPUT_CLASS} font-mono`}
              placeholder="127500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('School Code', 'স্কুল কোড')}
            </label>
            <input
              type="text"
              value={form.schoolCode ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, schoolCode: e.target.value }))}
              className={`${INPUT_CLASS} font-mono`}
              placeholder="5350"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('College Code', 'কলেজ কোড')}
            </label>
            <input
              type="text"
              value={form.collegeCode ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, collegeCode: e.target.value }))}
              className={`${INPUT_CLASS} font-mono`}
              placeholder="5375"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Institution Title (English)', 'প্রতিষ্ঠানের শিরোনাম (ইংরেজি)')}
            </label>
            <input
              type="text"
              value={form.heroTitleEn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, heroTitleEn: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Institution Title (Bangla)', 'প্রতিষ্ঠানের শিরোনাম (বাংলা)')}
            </label>
            <input
              type="text"
              value={form.heroTitleBn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, heroTitleBn: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Motto / Tagline (English)', 'মূলমন্ত্র / স্লোগান (ইংরেজি)')}
            </label>
            <input
              type="text"
              value={form.taglineEn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, taglineEn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="Education | Morality | Discipline"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Motto / Tagline (Bangla)', 'মূলমন্ত্র / স্লোগান (বাংলা)')}
            </label>
            <input
              type="text"
              value={form.taglineBn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, taglineBn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="শিক্ষা | নৈতিকতা | শৃঙ্খলা"
            />
          </div>
        </div>
      </section>

      {/* 4. Chairman & Principal Portraits + Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chairman Card */}
        <section className="bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Chairman / President Message & Photo', 'সভাপতি / চেয়ারম্যানের ছবি ও বাণী')}
            </h2>
            <label className={`${OUTLINE_BTN_CLASS} inline-block`}>
              {uploadingField === 'chairman'
                ? bi('Uploading...', 'আপলোড হচ্ছে...')
                : bi('Upload Photo', 'ছবি আপলোড')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileUpload(e, 'chairman')}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center gap-4">
            {form.chairmanPhotoUrl ? (
              <img
                src={form.chairmanPhotoUrl}
                alt="Chairman"
                className="w-20 h-24 object-cover border border-slate-300 shrink-0"
              />
            ) : (
              <div className="w-20 h-24 bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 text-center p-1 shrink-0">
                {bi('No Photo', 'ছবি নেই')}
              </div>
            )}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={form.chairmanNameBn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, chairmanNameBn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Chairman Name (Bangla)', 'সভাপতির নাম (বাংলা)')}
              />
              <input
                type="text"
                value={form.chairmanNameEn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, chairmanNameEn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Chairman Name (English)', 'সভাপতির নাম (ইংরেজি)')}
              />
              <input
                type="text"
                value={form.chairmanTitleBn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, chairmanTitleBn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Designation (Bangla)', 'পদবি (বাংলা)')}
              />
              <input
                type="text"
                value={form.chairmanTitleEn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, chairmanTitleEn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Designation (English)', 'পদবি (ইংরেজি)')}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={form.chairmanMessageBn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, chairmanMessageBn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi('Chairman Message (Bangla)', 'সভাপতির বাণী (বাংলা)')}
            />
            <textarea
              rows={2}
              value={form.chairmanMessageEn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, chairmanMessageEn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi('Chairman Message (English)', 'সভাপতির বাণী (ইংরেজি)')}
            />
          </div>
        </section>

        {/* Principal Card */}
        <section className="bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Principal / Headmaster Message & Photo', 'অধ্যক্ষ / প্রধান শিক্ষকের ছবি ও বাণী')}
            </h2>
            <label className={`${OUTLINE_BTN_CLASS} inline-block`}>
              {uploadingField === 'principal'
                ? bi('Uploading...', 'আপলোড হচ্ছে...')
                : bi('Upload Photo', 'ছবি আপলোড')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileUpload(e, 'principal')}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center gap-4">
            {form.principalPhotoUrl ? (
              <img
                src={form.principalPhotoUrl}
                alt="Principal"
                className="w-20 h-24 object-cover border border-slate-300 shrink-0"
              />
            ) : (
              <div className="w-20 h-24 bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 text-center p-1 shrink-0">
                {bi('No Photo', 'ছবি নেই')}
              </div>
            )}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={form.principalNameBn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, principalNameBn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Principal Name (Bangla)', 'অধ্যক্ষের নাম (বাংলা)')}
              />
              <input
                type="text"
                value={form.principalNameEn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, principalNameEn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Principal Name (English)', 'অধ্যক্ষের নাম (ইংরেজি)')}
              />
              <input
                type="text"
                value={form.principalTitleBn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, principalTitleBn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Designation (Bangla)', 'পদবি (বাংলা)')}
              />
              <input
                type="text"
                value={form.principalTitleEn ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, principalTitleEn: e.target.value }))}
                className={INPUT_CLASS}
                placeholder={bi('Designation (English)', 'পদবি (ইংরেজি)')}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={form.principalMessageBn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, principalMessageBn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi('Principal Message (Bangla)', 'অধ্যক্ষের বাণী (বাংলা)')}
            />
            <textarea
              rows={2}
              value={form.principalMessageEn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, principalMessageEn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi('Principal Message (English)', 'অধ্যক্ষের বাণী (ইংরেজি)')}
            />
          </div>
        </section>
      </div>

      {/* 5. Institution History / About Us + Campus Building Photo */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi(
                'Institution History / About & Campus Photo',
                'প্রতিষ্ঠানের ইতিহাস, পরিচিতি ও ক্যাম্পাস ছবি',
              )}
            </h2>
          </div>
          <label className={`${OUTLINE_BTN_CLASS} inline-block`}>
            {uploadingField === 'about'
              ? bi('Uploading...', 'আপলোড হচ্ছে...')
              : bi('Upload Campus Photo', 'ক্যাম্পাস ছবি আপলোড')}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileUpload(e, 'about')}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4">
            {form.aboutImageUrl ? (
              <div className="relative border border-slate-200">
                <img src={form.aboutImageUrl} alt="Campus" className="w-full h-40 object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, aboutImageUrl: null }))}
                  className="absolute top-2 right-2 px-2 py-0.5 bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                >
                  {bi('Remove', 'সরান')}
                </button>
              </div>
            ) : (
              <div className="h-40 bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 text-center p-4">
                {bi(
                  'Upload a campus building photo to display beside your institution history.',
                  'প্রতিষ্ঠানের ইতিহাসের পাশে দেখানোর জন্য ক্যাম্পাসের ছবি আপলোড করুন।',
                )}
              </div>
            )}
          </div>
          <div className="lg:col-span-8 space-y-3">
            <textarea
              rows={3}
              value={form.aboutBodyBn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, aboutBodyBn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi(
                'Institution History / Welcome (Bangla)',
                'প্রতিষ্ঠানের ইতিহাস ও পরিচিতি (বাংলা)',
              )}
            />
            <textarea
              rows={3}
              value={form.aboutBodyEn ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, aboutBodyEn: e.target.value }))}
              className={INPUT_CLASS}
              placeholder={bi(
                'Institution History / Welcome (English)',
                'প্রতিষ্ঠানের ইতিহাস ও পরিচিতি (ইংরেজি)',
              )}
            />
          </div>
        </div>
      </section>

      {/* 6. Campus Stats & Section Visibility */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Campus Highlights / Stats (Max 4)', 'প্রতিষ্ঠানের পরিসংখ্যান (সর্বোচ্চ ৪টি)')}
            </h2>
            <button
              type="button"
              onClick={handleAddStat}
              disabled={form.stats.length >= 4}
              className={OUTLINE_BTN_CLASS}
            >
              + {bi('Add Stat', 'যোগ করুন')}
            </button>
          </div>
          {form.stats.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200">
              {bi(
                'Using default campus stats. Click "Add Stat" to customize.',
                'ডিফল্ট পরিসংখ্যান ব্যবহৃত হচ্ছে। কাস্টমাইজ করতে "যোগ করুন" ক্লিক করুন।',
              )}
            </p>
          ) : (
            <div className="space-y-2.5">
              {form.stats.map((st, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center border border-slate-200 p-2 bg-slate-50/50"
                >
                  <input
                    type="text"
                    value={st.value}
                    onChange={(e) => handleStatChange(idx, 'value', e.target.value)}
                    className={`${INPUT_CLASS} col-span-3 font-bold`}
                    placeholder="1,200+"
                  />
                  <input
                    type="text"
                    value={st.labelEn}
                    onChange={(e) => handleStatChange(idx, 'labelEn', e.target.value)}
                    className={`${INPUT_CLASS} col-span-4`}
                    placeholder="Students"
                  />
                  <input
                    type="text"
                    value={st.labelBn ?? ''}
                    onChange={(e) => handleStatChange(idx, 'labelBn', e.target.value)}
                    className={`${INPUT_CLASS} col-span-4`}
                    placeholder="শিক্ষার্থী"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveStat(idx)}
                    className="col-span-1 text-rose-600 hover:text-rose-800 text-xs font-bold cursor-pointer"
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Visible Website Sections', 'ওয়েবসাইটের দৃশ্যমান সেকশন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SECTION_TOGGLES.map((sec) => (
              <label
                key={sec.key}
                className="flex items-center gap-2.5 p-2.5 border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs font-medium text-slate-800"
              >
                <input
                  type="checkbox"
                  checked={Boolean(form.sectionVisibility[sec.key])}
                  onChange={() => handleToggleSection(sec.key)}
                  className="accent-[#2E7D32] w-4 h-4"
                />
                <span>{bi(sec.labelEn, sec.labelBn)}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Save Bar */}
      <div className="bg-white border border-slate-200 p-4 flex items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          {bi(
            'Changes are published immediately to your institution public website.',
            'সংরক্ষণ করার সাথে সাথেই আপনার প্রতিষ্ঠানের পাবলিক ওয়েবসাইটে পরিবর্তনগুলো লাইভ হবে।',
          )}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewKey(form.templateKey)}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Live Preview', 'লাইভ প্রিভিউ')}
          </button>
          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save & Publish Design', 'ডিজাইন ও তথ্য সংরক্ষণ করুন')}
          </button>
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewKey ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/75 flex flex-col p-3 sm:p-6"
        >
          <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-slate-900">
                {bi('Live Preview', 'লাইভ প্রিভিউ')}:{' '}
                {bi(getTemplateMeta(previewKey).nameEn, getTemplateMeta(previewKey).nameBn)}
              </span>
              <div className="hidden md:flex items-center gap-1">
                {CMS_TEMPLATE_CATALOG.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setPreviewKey(t.key)}
                    className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      previewKey === t.key
                        ? 'bg-[#2E7D32] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {bi(t.nameEn, t.nameBn)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleSelectTemplate(previewKey);
                  setPreviewKey(null);
                }}
                className={PRIMARY_BTN_CLASS}
              >
                {bi('Use This Template', 'এই টেমপ্লেট ব্যবহার করুন')}
              </button>
              <button
                type="button"
                onClick={() => setPreviewKey(null)}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Close', 'বন্ধ করুন')}
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-100">
            <TenantHome
              data={previewData}
              previewTemplateKey={previewKey}
              overrideSiteConfig={form}
              isPreview
            />
          </div>
        </div>
      ) : null}
    </form>
  );
}
