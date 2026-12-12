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
  type CmsNewsItem,
} from './types';

interface CmsNewsTabProps {
  news: CmsNewsItem[];
  submitting: boolean;
  onCreateNews: (payload: {
    title: string;
    titleBn?: string;
    slug: string;
    summary: string;
    content: string;
    category: string;
  }) => Promise<boolean>;
  onUpdateNews: (
    id: string,
    payload: {
      title: string;
      titleBn?: string;
      summary: string;
      content: string;
      category: string;
    },
  ) => Promise<boolean>;
  onPublishNews: (id: string, status: CmsContentStatusValue) => Promise<void>;
  onDeleteNews: (id: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function CmsNewsTab({
  news,
  submitting,
  onCreateNews,
  onUpdateNews,
  onPublishNews,
  onDeleteNews,
  bi,
}: CmsNewsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setTitleBn('');
    setSlug('');
    setCategory('GENERAL');
    setSummary('');
    setContent('');
  };

  const startEdit = (n: CmsNewsItem) => {
    setEditingId(n.id);
    setTitle(n.title);
    setTitleBn(n.titleBn || '');
    setSlug(n.slug || '');
    setCategory(n.category || 'GENERAL');
    setSummary(n.summary || '');
    setContent(n.content || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim() || !content.trim()) return;
    if (editingId) {
      const ok = await onUpdateNews(editingId, {
        title: title.trim(),
        ...(titleBn.trim() ? { titleBn: titleBn.trim() } : {}),
        summary: summary.trim(),
        content: content.trim(),
        category,
      });
      if (ok) resetForm();
      return;
    }

    const cleanSlug = toSlug(slug || title);
    if (!cleanSlug) return;
    const ok = await onCreateNews({
      title: title.trim(),
      ...(titleBn.trim() ? { titleBn: titleBn.trim() } : {}),
      slug: cleanSlug,
      summary: summary.trim(),
      content: content.trim(),
      category,
    });
    if (ok) resetForm();
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['cms.edit', 'cms.manage', 'cms.publish']}>
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId
                ? bi('Edit News Article', 'সংবাদ সম্পাদনা করুন')
                : bi('Create News Article', 'নতুন সংবাদ / ঘোষণা তৈরি করুন')}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel Edit', 'বাতিল')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Headline *', 'শিরোনাম *')}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!editingId && !slug) setSlug(toSlug(e.target.value));
                }}
                placeholder={bi(
                  'e.g. Annual Sports Day 2026',
                  'যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
                )}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Headline (Bangla)', 'শিরোনাম (বাংলা)')}
              </label>
              <input
                type="text"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('URL Slug *', 'স্লাগ *')}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingId)}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="annual-sports-2026"
                className={`${INPUT_CLASS} disabled:bg-slate-100`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Category', 'বিভাগ')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="GENERAL">GENERAL</option>
                <option value="ACADEMIC">ACADEMIC</option>
                <option value="SPORTS">SPORTS</option>
                <option value="CULTURAL">CULTURAL</option>
                <option value="ACHIEVEMENT">ACHIEVEMENT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Short Summary *', 'সংক্ষিপ্ত সারসংক্ষেপ *')}
            </label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Full Article Content *', 'বিস্তারিত বিবরণ *')}
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {editingId ? bi('Update News', 'আপডেট করুন') : bi('Create News', 'সংবাদ তৈরি করুন')}
          </button>
        </form>
      </Can>

      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-3">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`News Articles List (${news.length})`, `সংবাদ তালিকা (${news.length})`)}
          </h2>
        </div>

        {news.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi('No news articles created yet.', 'এখনও কোনো সংবাদ তৈরি হয়নি।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {news.map((n) => (
              <div
                key={n.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {n.title}
                    {n.category && (
                      <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600">
                        {n.category}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{n.summary}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                      n.status === 'PUBLISHED'
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {n.status ?? 'DRAFT'}
                  </span>
                  <Can anyPermissions={['cms.edit', 'cms.manage']}>
                    <button
                      type="button"
                      onClick={() => startEdit(n)}
                      className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                    >
                      {bi('Edit', 'সম্পাদনা')}
                    </button>
                  </Can>
                  <Can anyPermissions={['cms.publish', 'cms.manage']}>
                    {n.status !== 'PUBLISHED' ? (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onPublishNews(n.id, 'PUBLISHED')}
                        className="px-2.5 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {bi('Publish', 'প্রকাশ করুন')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onPublishNews(n.id, 'ARCHIVED')}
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
                      onClick={() => void onDeleteNews(n.id)}
                      className={DANGER_BTN_CLASS}
                    >
                      {bi('Delete', 'মুছুন')}
                    </button>
                  </Can>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
