'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  toSlug,
  type CmsContentStatusValue,
  type CmsPageItem,
  type CmsPageVersionItem,
} from './types';

interface CmsPagesTabProps {
  pages: CmsPageItem[];
  submitting: boolean;
  onCreatePage: (payload: {
    title: string;
    titleBn?: string;
    slug: string;
    excerpt?: string;
    content: string;
    isNavMenu: boolean;
  }) => Promise<boolean>;
  onUpdatePage: (
    id: string,
    payload: {
      title: string;
      titleBn?: string;
      excerpt?: string;
      content: string;
      isNavMenu: boolean;
      changeSummary?: string;
    },
  ) => Promise<boolean>;
  onPublishPage: (id: string, status: CmsContentStatusValue) => Promise<void>;
  onDeletePage: (id: string) => Promise<void>;
  onLoadVersions: (id: string) => Promise<CmsPageVersionItem[]>;
  bi: (en: string, bn: string) => string;
}

export function CmsPagesTab({
  pages,
  submitting,
  onCreatePage,
  onUpdatePage,
  onPublishPage,
  onDeletePage,
  onLoadVersions,
  bi,
}: CmsPagesTabProps) {
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [isNavMenu, setIsNavMenu] = useState(true);

  const [versionsPageId, setVersionsPageId] = useState<string | null>(null);
  const [versions, setVersions] = useState<CmsPageVersionItem[]>([]);

  const resetForm = () => {
    setEditingPageId(null);
    setTitle('');
    setTitleBn('');
    setSlug('');
    setExcerpt('');
    setContent('');
    setIsNavMenu(true);
  };

  const startEdit = (p: CmsPageItem) => {
    setEditingPageId(p.id);
    setTitle(p.title);
    setTitleBn(p.titleBn || '');
    setSlug(p.slug);
    setExcerpt(p.excerpt || '');
    setContent(p.content || '');
    setIsNavMenu(p.isNavMenu !== false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (editingPageId) {
      const ok = await onUpdatePage(editingPageId, {
        title: title.trim(),
        ...(titleBn.trim() ? { titleBn: titleBn.trim() } : {}),
        ...(excerpt.trim() ? { excerpt: excerpt.trim() } : {}),
        content: content.trim(),
        isNavMenu,
        changeSummary: 'Updated via CMS dashboard',
      });
      if (ok) resetForm();
      return;
    }

    const cleanSlug = toSlug(slug || title);
    if (!cleanSlug) return;
    const ok = await onCreatePage({
      title: title.trim(),
      ...(titleBn.trim() ? { titleBn: titleBn.trim() } : {}),
      slug: cleanSlug,
      ...(excerpt.trim() ? { excerpt: excerpt.trim() } : {}),
      content: content.trim(),
      isNavMenu,
    });
    if (ok) resetForm();
  };

  const handleToggleVersions = async (pageId: string) => {
    if (versionsPageId === pageId) {
      setVersionsPageId(null);
      setVersions([]);
      return;
    }
    const list = await onLoadVersions(pageId);
    setVersionsPageId(pageId);
    setVersions(list);
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['cms.edit', 'cms.manage', 'cms.publish']}>
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {editingPageId
                  ? bi('Edit Website Page', 'ওয়েবসাইট পেজ সম্পাদনা করুন')
                  : bi('Create Public Website Page', 'নতুন ওয়েবসাইট পেজ তৈরি করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'HTML rich text is sanitized against allowlist rules; every edit saves a version snapshot.',
                  'প্রতিটি পরিবর্তনে স্বয়ংক্রিয়ভাবে ভার্সন হিস্ট্রি সংরক্ষিত হয়।',
                )}
              </p>
            </div>
            {editingPageId && (
              <button type="button" onClick={resetForm} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel Edit', 'বাতিল')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Page Title *', 'পেজের শিরোনাম *')}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!editingPageId && !slug) setSlug(toSlug(e.target.value));
                }}
                placeholder={bi('e.g. About Our School', 'যেমন: আমাদের বিদ্যালয় সম্পর্কে')}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Title (Bangla)', 'শিরোনাম (বাংলা)')}
              </label>
              <input
                type="text"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="আমাদের বিদ্যালয়"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('URL Slug *', 'ইউআরএল স্লাগ (lowercase) *')}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingPageId)}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="about-us"
                className={`${INPUT_CLASS} disabled:bg-slate-100`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Excerpt (Optional)', 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isNavMenu}
                onChange={(e) => setIsNavMenu(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              <span>{bi('Show in top navigation menu', 'নেভিগেশন মেনুতে দেখান')}</span>
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Page Content *', 'পেজের বিবরণ *')}
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={bi('Write page content here...', 'এখানে পেজের বিবরণ লিখুন...')}
              className={INPUT_CLASS}
            />
          </div>

          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : editingPageId
                ? bi('Update Page', 'পেজ আপডেট করুন')
                : bi('Create Page', 'পেজ তৈরি করুন')}
          </button>
        </form>
      </Can>

      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Published & Draft Pages (${pages.length})`,
              `প্রকাশিত ও ড্রাফট পেজসমূহ (${pages.length})`,
            )}
          </h2>
        </div>

        {pages.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi('No CMS pages created yet.', 'এখনও কোনো পেজ তৈরি হয়নি।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pages.map((p) => (
              <div key={p.id} className="py-3 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {p.title}
                      {p.titleBn ? ` (${p.titleBn})` : ''}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      /{p.slug} • v{p.version ?? 1}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                        p.status === 'PUBLISHED'
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          : p.status === 'ARCHIVED'
                            ? 'bg-slate-100 text-slate-500 border-slate-300'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {p.status ?? 'DRAFT'}
                    </span>
                    <Can anyPermissions={['cms.edit', 'cms.manage']}>
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {bi('Edit', 'সম্পাদনা')}
                      </button>
                    </Can>
                    <button
                      type="button"
                      onClick={() => void handleToggleVersions(p.id)}
                      className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                    >
                      {bi('Versions', 'ভার্সন')}
                    </button>
                    <Can anyPermissions={['cms.publish', 'cms.manage']}>
                      {p.status !== 'PUBLISHED' ? (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void onPublishPage(p.id, 'PUBLISHED')}
                          className="px-2.5 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {bi('Publish', 'প্রকাশ করুন')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void onPublishPage(p.id, 'ARCHIVED')}
                          className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                        >
                          {bi('Archive', 'আর্কাইভ')}
                        </button>
                      )}
                    </Can>
                    <Can anyPermissions={['cms.edit', 'cms.manage']}>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onDeletePage(p.id)}
                        className={DANGER_BTN_CLASS}
                      >
                        {bi('Delete', 'মুছুন')}
                      </button>
                    </Can>
                  </div>
                </div>

                {versionsPageId === p.id && (
                  <div className="bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                    <p className="font-semibold text-slate-700">
                      {bi('Version History', 'ভার্সন ইতিহাস')}
                    </p>
                    {versions.length === 0 ? (
                      <p className="text-slate-500">{bi('No snapshots.', 'কোনো ইতিহাস নেই।')}</p>
                    ) : (
                      versions.map((v) => (
                        <div key={v.id} className="flex justify-between text-[11px] text-slate-600">
                          <span>
                            v{v.versionNumber}: {v.title} — {v.changeSummary || 'Saved'}
                          </span>
                          <span>{String(v.createdAt).slice(0, 10)}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
