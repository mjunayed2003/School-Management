'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type CmsTab = 'pages' | 'news' | 'gallery' | 'settings';

interface CmsPageItem {
  id: string;
  slug: string;
  title: string;
  titleBn?: string | null;
  status?: string;
}

interface CmsNewsItem {
  id: string;
  slug?: string;
  title: string;
  summary?: string;
  category?: string;
  status?: string;
}

interface CmsAlbumItem {
  id: string;
  title: string;
  description?: string | null;
  status?: string;
}

interface CmsDomainItem {
  id: string;
  domain: string;
  status?: string;
  verificationToken?: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function toSlug(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function CmsDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<CmsTab>('pages');

  const [pages, setPages] = useState<CmsPageItem[]>([]);
  const [news, setNews] = useState<CmsNewsItem[]>([]);
  const [albums, setAlbums] = useState<CmsAlbumItem[]>([]);
  const [domains, setDomains] = useState<CmsDomainItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Page Form
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageContent, setPageContent] = useState('');

  // News Form
  const [newsTitle, setNewsTitle] = useState('');
  const [newsSlug, setNewsSlug] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsCategory, setNewsCategory] = useState('GENERAL');

  // Gallery Album Form
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');

  // Contact Info & Domain Form
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [officeHours, setOfficeHours] = useState('Sun - Thu, 8:00 AM - 4:00 PM');
  const [customDomain, setCustomDomain] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, nRes, gRes, cRes, dRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/cms/pages'),
        apiClient.get<unknown>('/api/v1/cms/news'),
        apiClient.get<unknown>('/api/v1/cms/gallery/albums'),
        apiClient.get<Record<string, unknown>>('/api/v1/cms/contact-info'),
        apiClient.get<unknown>('/api/v1/cms/domains'),
      ]);

      if (pRes.status === 'fulfilled') setPages(extractArray<CmsPageItem>(pRes.value));
      if (nRes.status === 'fulfilled') setNews(extractArray<CmsNewsItem>(nRes.value));
      if (gRes.status === 'fulfilled') setAlbums(extractArray<CmsAlbumItem>(gRes.value));
      if (dRes.status === 'fulfilled') setDomains(extractArray<CmsDomainItem>(dRes.value));
      if (cRes.status === 'fulfilled' && cRes.value) {
        const c = cRes.value;
        if (typeof c.phone === 'string') setContactPhone(c.phone);
        if (typeof c.email === 'string') setContactEmail(c.email);
        if (typeof c.address === 'string') setContactAddress(c.address);
        if (typeof c.officeHours === 'string') setOfficeHours(c.officeHours);
      }

      if (pRes.status === 'rejected') {
        const err = pRes.reason;
        setError(
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to load Website CMS data.', 'ওয়েবসাইট সিএমএস ডেটা লোড করা যায়নি।'),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 1. Create Page
  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = toSlug(pageSlug || pageTitle);
    if (!pageTitle.trim() || !cleanSlug || !pageContent.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/pages', {
        title: pageTitle.trim(),
        slug: cleanSlug,
        content: pageContent.trim(),
      });
      setPageTitle('');
      setPageSlug('');
      setPageContent('');
      showMessage(
        'success',
        bi('Website page created (Draft).', 'ওয়েবসাইট পেজ (ড্রাফট) তৈরি হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create page.', 'পেজ তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishPage = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/cms/pages/${id}/publish`, {});
      showMessage('success', bi('Page published live!', 'পেজটি লাইভ প্রকাশিত হয়েছে!'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to publish page.', 'পেজ প্রকাশ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Create News
  const handleCreateNews = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = toSlug(newsSlug || newsTitle);
    if (!newsTitle.trim() || !cleanSlug || !newsSummary.trim() || !newsContent.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/news', {
        title: newsTitle.trim(),
        slug: cleanSlug,
        summary: newsSummary.trim(),
        content: newsContent.trim(),
        category: newsCategory,
      });
      setNewsTitle('');
      setNewsSlug('');
      setNewsSummary('');
      setNewsContent('');
      showMessage('success', bi('News article created (Draft).', 'নিউজ আর্টিকেল তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create news.', 'নিউজ তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishNews = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/cms/news/${id}/publish`, {});
      showMessage('success', bi('News published live!', 'নিউজটি প্রকাশিত হয়েছে!'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to publish news.', 'নিউজ প্রকাশ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Create Album
  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumTitle.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/gallery/albums', {
        title: albumTitle.trim(),
        ...(albumDesc.trim() ? { description: albumDesc.trim() } : {}),
      });
      setAlbumTitle('');
      setAlbumDesc('');
      showMessage('success', bi('Gallery album created.', 'গ্যালারি অ্যালবাম তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create album.', 'অ্যালবাম তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Save Contact Info
  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactPhone.trim() || !contactEmail.trim() || !contactAddress.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.put('/api/v1/cms/contact-info', {
        phone: contactPhone.trim(),
        email: contactEmail.trim(),
        address: contactAddress.trim(),
        ...(officeHours.trim() ? { officeHours: officeHours.trim() } : {}),
      });
      showMessage('success', bi('Public contact info saved.', 'যোগাযোগের তথ্য সংরক্ষিত হয়েছে।'));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save contact info.', 'যোগাযোগের তথ্য সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Register Custom Domain
  const handleRegisterDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDomain.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/domains', { domain: customDomain.trim().toLowerCase() });
      setCustomDomain('');
      showMessage('success', bi('Custom domain added.', 'কাস্টম ডোমেইন যুক্ত হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add domain.', 'ডোমেইন যুক্ত ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['cms.read', 'cms.manage', 'cms.publish']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to view Website CMS.',
            'ওয়েবসাইট সিএমএস দেখার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header & KPIs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Public Website CMS', 'পাবলিক ওয়েবসাইট সিএমএস')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage your institution public website pages, news articles, photo gallery, contact info, and custom domains.',
                  'প্রতিষ্ঠানের পাবলিক ওয়েবসাইট পেজ, সংবাদ, ফটো গ্যালারি, যোগাযোগের তথ্য ও কাস্টম ডোমেইন পরিচালনা করুন।',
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Website Pages', 'ওয়েবসাইট পেজ')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : pages.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('News Articles', 'সংবাদ ও নোটিশ')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : news.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Gallery Albums', 'গ্যালারি অ্যালবাম')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : albums.length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'pages', label: bi('1. Website Pages', '১. ওয়েবসাইট পেজ') },
                { id: 'news', label: bi('2. News & Notices', '২. সংবাদ ও নোটিশ') },
                { id: 'gallery', label: bi('3. Photo Gallery', '৩. ফটো গ্যালারি') },
                { id: 'settings', label: bi('4. Contact & Domains', '৪. যোগাযোগ ও ডোমেইন') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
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

        {/* TAB 1: PAGES */}
        {activeTab === 'pages' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreatePage}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Public Website Page', 'নতুন ওয়েবসাইট পেজ তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Page Title *', 'পেজের শিরোনাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={pageTitle}
                    onChange={(e) => {
                      setPageTitle(e.target.value);
                      if (!pageSlug) setPageSlug(toSlug(e.target.value));
                    }}
                    placeholder={bi('e.g. About Our School', 'যেমন: আমাদের বিদ্যালয় সম্পর্কে')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('URL Slug *', 'ইউআরএল স্লাগ (lowercase) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={pageSlug}
                    onChange={(e) => setPageSlug(e.target.value)}
                    placeholder="about-us"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Page Content *', 'পেজের বিবরণ *')}
                </label>
                <textarea
                  rows={4}
                  required
                  value={pageContent}
                  onChange={(e) => setPageContent(e.target.value)}
                  placeholder={bi('Write page content here...', 'এখানে পেজের বিবরণ লিখুন...')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Create Page', 'পেজ তৈরি করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Published & Draft Pages', 'প্রকাশিত ও ড্রাফট পেজসমূহ')}
              </h2>
              {pages.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No CMS pages created yet.', 'এখনও কোনো পেজ তৈরি হয়নি।')}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pages.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                        <p className="text-xs font-mono text-slate-500">/{p.slug}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {p.status ?? 'DRAFT'}
                        </span>
                        {p.status !== 'PUBLISHED' && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handlePublishPage(p.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            {bi('Publish', 'প্রকাশ করুন')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: NEWS */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateNews}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create News Article', 'নতুন সংবাদ / ঘোষণা তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Headline *', 'শিরোনাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newsTitle}
                    onChange={(e) => {
                      setNewsTitle(e.target.value);
                      if (!newsSlug) setNewsSlug(toSlug(e.target.value));
                    }}
                    placeholder={bi(
                      'e.g. Annual Sports Day 2026',
                      'যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
                    )}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('URL Slug *', 'স্লাগ *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newsSlug}
                    onChange={(e) => setNewsSlug(e.target.value)}
                    placeholder="annual-sports-2026"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category', 'বিভাগ')}
                  </label>
                  <input
                    type="text"
                    value={newsCategory}
                    onChange={(e) => setNewsCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Short Summary *', 'সংক্ষিপ্ত সারসংক্ষেপ *')}
                </label>
                <input
                  type="text"
                  required
                  value={newsSummary}
                  onChange={(e) => setNewsSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Full Article Content *', 'বিস্তারিত বিবরণ *')}
                </label>
                <textarea
                  rows={4}
                  required
                  value={newsContent}
                  onChange={(e) => setNewsContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Create News', 'সংবাদ তৈরি করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('News Articles List', 'সংবাদ তালিকা')}
              </h2>
              {news.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No news articles created yet.', 'এখনও কোনো সংবাদ তৈরি হয়নি।')}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {news.map((n) => (
                    <div key={n.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                        <p className="text-xs text-slate-500">{n.summary}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {n.status ?? 'DRAFT'}
                        </span>
                        {n.status !== 'PUBLISHED' && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handlePublishNews(n.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            {bi('Publish', 'প্রকাশ করুন')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PHOTO GALLERY */}
        {activeTab === 'gallery' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateAlbum}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Photo Gallery Album', 'নতুন ফটো গ্যালারি অ্যালবাম তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Album Title *', 'অ্যালবামের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={albumTitle}
                    onChange={(e) => setAlbumTitle(e.target.value)}
                    placeholder={bi('e.g. Science Fair 2026', 'যেমন: বিজ্ঞান মেলা ২০২৬')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={albumDesc}
                    onChange={(e) => setAlbumDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Create Album', '+ অ্যালবাম তৈরি করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Gallery Albums', 'গ্যালারি অ্যালবামসমূহ')}
              </h2>
              {albums.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No gallery albums created yet.', 'এখনও কোনো গ্যালারি অ্যালবাম তৈরি হয়নি।')}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {albums.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl border border-slate-200">
                      <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                      {a.description && (
                        <p className="text-xs text-slate-500 mt-1">{a.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CONTACT INFO & CUSTOM DOMAINS */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveContact}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Public Website Contact Information', 'ওয়েবসাইটের যোগাযোগের তথ্য')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Phone Number *', 'ফোন নম্বর *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Email Address *', 'ইমেইল ঠিকানা *')}
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="info@school.edu.bd"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Campus Address *', 'প্রতিষ্ঠানের ঠিকানা *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactAddress}
                    onChange={(e) => setContactAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Office Hours', 'অফিস সময়')}
                  </label>
                  <input
                    type="text"
                    value={officeHours}
                    onChange={(e) => setOfficeHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Save Contact Info', 'তথ্য সংরক্ষণ করুন')}
              </button>
            </form>

            <form
              onSubmit={handleRegisterDomain}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Custom Domain', 'কাস্টম ডোমেইন')}
              </h2>
              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Domain Name *', 'ডোমেইন নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    placeholder="www.myschool.edu.bd"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {bi('+ Add Domain', '+ ডোমেইন যোগ করুন')}
                </button>
              </div>
              {domains.length > 0 && (
                <div className="divide-y divide-slate-100 pt-2">
                  {domains.map((d) => (
                    <div key={d.id} className="py-2 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold">{d.domain}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {d.status ?? 'PENDING'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </Can>
  );
}
