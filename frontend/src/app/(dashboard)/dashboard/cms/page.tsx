'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface CmsPageItem {
  id: string;
  slug: string;
  title: string;
  status?: string;
  isPublished?: boolean;
}

interface CmsNewsItem {
  id: string;
  slug?: string;
  title: string;
  status?: string;
  publishedAt?: string;
}

export default function CmsDashboardPage() {
  const { bi } = useDashboardI18n();
  const [pages, setPages] = useState<CmsPageItem[]>([]);
  const [news, setNews] = useState<CmsNewsItem[]>([]);
  const [albumsCount, setAlbumsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, nRes, gRes] = await Promise.all([
        apiClient.get<CmsPageItem[] | { data?: CmsPageItem[] }>('/api/v1/cms/pages'),
        apiClient.get<CmsNewsItem[] | { data?: CmsNewsItem[] }>('/api/v1/cms/news'),
        apiClient.get<unknown[] | { data?: unknown[] }>('/api/v1/cms/gallery/albums'),
      ]);
      setPages(Array.isArray(pRes) ? pRes : (pRes?.data ?? []));
      setNews(Array.isArray(nRes) ? nRes : (nRes?.data ?? []));
      setAlbumsCount(Array.isArray(gRes) ? gRes.length : (gRes?.data?.length ?? 0));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load Website CMS data.', 'ওয়েবসাইট সিএমএস ডেটা লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/cms/pages', {
        title: title.trim(),
        slug: slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '-'),
        content: content.trim() || title.trim(),
      });
      setTitle('');
      setSlug('');
      setContent('');
      setSuccess(bi('Website page created.', 'ওয়েবসাইট পেজ তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create CMS page.', 'ওয়েবসাইট পেজ তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['cms.read', 'cms.manage', 'branding.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to manage Website CMS.',
            'ওয়েবসাইট সিএমএস পরিচালনার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Public Website CMS', 'পাবলিক ওয়েবসাইট সিএমএস')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage your institution public website pages, news articles, photo gallery, and custom domains.',
                'প্রতিষ্ঠানের পাবলিক ওয়েবসাইট পেজ, সংবাদ, ফটো গ্যালারি এবং কাস্টম ডোমেইন পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Website Pages', 'ওয়েবসাইট পেজ')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : pages.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('News Articles', 'সংবাদ')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : news.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Gallery Albums', 'গ্যালারি অ্যালবাম')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : albumsCount}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreatePage}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Create Public Website Page', 'নতুন পাবলিক পেজ তৈরি করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={bi('Page Title (e.g. About Our School)', 'পেজের শিরোনাম')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={bi('URL Slug (e.g. about-us)', 'ইউআরএল স্লাগ')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={bi('Page content...', 'পেজের বিষয়বস্তু...')}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Create Page', 'পেজ তৈরি করুন')}
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            {bi('Published & Draft Pages', 'ওয়েবসাইট পেজসমূহ')}
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : pages.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No CMS pages created yet.', 'এখনও কোনো সিএমএস পেজ তৈরি হয়নি।')}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pages.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-slate-900">{p.title}</span>
                    <span className="ml-2 font-mono text-slate-400">/pages/{p.slug}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                    {p.status || (p.isPublished ? 'PUBLISHED' : 'DRAFT')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Can>
  );
}
