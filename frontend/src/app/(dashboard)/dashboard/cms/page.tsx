'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { CmsSiteConfig } from '@/lib/cms-templates';
import { CmsDirectoryAdmissionsTab } from './_components/CmsDirectoryAdmissionsTab';
import { CmsGalleryTab } from './_components/CmsGalleryTab';
import { CmsNewsTab } from './_components/CmsNewsTab';
import { CmsPagesTab } from './_components/CmsPagesTab';
import { CmsSettingsTab } from './_components/CmsSettingsTab';
import { CmsSummaryCards } from './_components/CmsSummaryCards';
import { CmsTemplatesTab } from './_components/CmsTemplatesTab';
import {
  extractArray,
  OUTLINE_BTN_CLASS,
  type CmsAdmissionInfo,
  type CmsAlbumItem,
  type CmsContactInfo,
  type CmsContentStatusValue,
  type CmsDomainItem,
  type CmsNewsItem,
  type CmsPageItem,
  type CmsPageVersionItem,
  type CmsStaffProfileItem,
  type CmsTab,
} from './_components/types';

export default function CmsDashboardPage() {
  const { bi } = useDashboardI18n();
  const { hasAnyPermission } = useAuth();
  const canViewCms = hasAnyPermission(['cms.read', 'cms.manage', 'cms.publish', 'branding.manage']);

  const [activeTab, setActiveTab] = useState<CmsTab>('templates');

  const [siteConfig, setSiteConfig] = useState<CmsSiteConfig | null>(null);
  const [pages, setPages] = useState<CmsPageItem[]>([]);
  const [news, setNews] = useState<CmsNewsItem[]>([]);
  const [albums, setAlbums] = useState<CmsAlbumItem[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<CmsStaffProfileItem[]>([]);
  const [admissionInfo, setAdmissionInfo] = useState<CmsAdmissionInfo | null>(null);
  const [contactInfo, setContactInfo] = useState<CmsContactInfo | null>(null);
  const [domains, setDomains] = useState<CmsDomainItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, nRes, gRes, sRes, aRes, cRes, dRes, cfgRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/cms/pages'),
        apiClient.get<unknown>('/api/v1/cms/news'),
        apiClient.get<unknown>('/api/v1/cms/gallery/albums'),
        apiClient.get<unknown>('/api/v1/cms/staff'),
        apiClient.get<CmsAdmissionInfo | null>('/api/v1/cms/admission-info'),
        apiClient.get<CmsContactInfo | null>('/api/v1/cms/contact-info'),
        apiClient.get<unknown>('/api/v1/cms/domains'),
        apiClient.get<CmsSiteConfig | null>('/api/v1/cms/site-config'),
      ]);

      if (pRes.status === 'fulfilled') setPages(extractArray<CmsPageItem>(pRes.value));
      if (nRes.status === 'fulfilled') setNews(extractArray<CmsNewsItem>(nRes.value));
      if (gRes.status === 'fulfilled') setAlbums(extractArray<CmsAlbumItem>(gRes.value));
      if (sRes.status === 'fulfilled') {
        setStaffProfiles(extractArray<CmsStaffProfileItem>(sRes.value));
      }
      if (aRes.status === 'fulfilled') setAdmissionInfo(aRes.value ?? null);
      if (cRes.status === 'fulfilled') setContactInfo(cRes.value ?? null);
      if (dRes.status === 'fulfilled') setDomains(extractArray<CmsDomainItem>(dRes.value));
      if (cfgRes.status === 'fulfilled') setSiteConfig(cfgRes.value ?? null);

      if (pRes.status === 'rejected') {
        setError(
          errMsg(
            pRes.reason,
            bi('Failed to load Website CMS data.', 'ওয়েবসাইট সিএমএস ডেটা লোড করা যায়নি।'),
          ),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [bi, errMsg]);

  useEffect(() => {
    if (!canViewCms) {
      setLoading(false);
      return;
    }
    void loadData();
  }, [canViewCms, loadData]);

  // Pages handlers
  const handleCreatePage = async (payload: {
    title: string;
    titleBn?: string;
    slug: string;
    excerpt?: string;
    content: string;
    isNavMenu: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/pages', payload);
      showMessage(
        'success',
        bi('Website page created (Draft).', 'ওয়েবসাইট পেজ (ড্রাফট) তৈরি হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create page.', 'পেজ তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePage = async (
    id: string,
    payload: {
      title: string;
      titleBn?: string;
      excerpt?: string;
      content: string;
      isNavMenu: boolean;
      changeSummary?: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/cms/pages/${id}`, payload);
      showMessage('success', bi('Website page updated.', 'ওয়েবসাইট পেজ আপডেট হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to update page.', 'পেজ আপডেট ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishPage = async (id: string, status: CmsContentStatusValue) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/cms/pages/${id}/publish`, { status });
      showMessage(
        'success',
        status === 'PUBLISHED'
          ? bi('Page published live!', 'পেজটি লাইভ প্রকাশিত হয়েছে!')
          : bi('Page archived.', 'পেজটি আর্কাইভ হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update page status.', 'পেজ স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePage = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/pages/${id}`);
      showMessage('success', bi('Page removed.', 'পেজটি মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to delete page.', 'পেজ মুছতে ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadVersions = async (id: string): Promise<CmsPageVersionItem[]> => {
    try {
      const res = await apiClient.get<unknown>(`/api/v1/cms/pages/${id}/versions`);
      return extractArray<CmsPageVersionItem>(res);
    } catch {
      return [];
    }
  };

  // News handlers
  const handleCreateNews = async (payload: {
    title: string;
    titleBn?: string;
    slug: string;
    summary: string;
    content: string;
    category: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/news', payload);
      showMessage('success', bi('News article created (Draft).', 'নিউজ আর্টিকেল তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create news.', 'নিউজ তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateNews = async (
    id: string,
    payload: {
      title: string;
      titleBn?: string;
      summary: string;
      content: string;
      category: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/cms/news/${id}`, payload);
      showMessage('success', bi('News article updated.', 'সংবাদ আপডেট হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to update news.', 'সংবাদ আপডেট ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishNews = async (id: string, status: CmsContentStatusValue) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/cms/news/${id}/publish`, { status });
      showMessage(
        'success',
        status === 'PUBLISHED'
          ? bi('News published live!', 'নিউজটি প্রকাশিত হয়েছে!')
          : bi('News archived.', 'নিউজ আর্কাইভ হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update news status.', 'নিউজ স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNews = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/news/${id}`);
      showMessage('success', bi('News article removed.', 'সংবাদ মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to delete news.', 'সংবাদ মুছতে ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  // Gallery handlers
  const handleCreateAlbum = async (payload: {
    title: string;
    titleBn?: string;
    description?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/gallery/albums', payload);
      showMessage('success', bi('Gallery album created.', 'গ্যালারি অ্যালবাম তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create album.', 'অ্যালবাম তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddGalleryItem = async (payload: {
    albumId: string;
    caption?: string;
    mediaUrl: string;
    thumbnailUrl?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/gallery/items', payload);
      showMessage('success', bi('Photo added to gallery album.', 'অ্যালবামে ছবি যুক্ত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to add gallery item.', 'ছবি যুক্ত করা ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadImageFile = async (file: File, category = 'gallery') => {
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiClient.post<{ large?: string; medium?: string; thumbnail?: string }>(
        `/api/v1/cms/media/upload?category=${encodeURIComponent(category)}`,
        formData,
      );
      showMessage('success', bi('Image uploaded and optimized.', 'ছবি আপলোড সম্পন্ন হয়েছে।'));
      return res;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Image upload failed.', 'ছবি আপলোড ব্যর্থ হয়েছে।')));
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSiteConfig = async (payload: CmsSiteConfig) => {
    setSubmitting(true);
    try {
      const updated = await apiClient.put<CmsSiteConfig>('/api/v1/cms/site-config', payload);
      setSiteConfig(updated);
      clearApiCache('/api/v1/cms');
      showMessage(
        'success',
        bi(
          'Website template & homepage data saved live!',
          'ওয়েবসাইটের টেমপ্লেট ও তথ্য সফলভাবে সংরক্ষিত হয়েছে!',
        ),
      );
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save website design.', 'ওয়েবসাইট ডিজাইন সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAlbum = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/gallery/albums/${id}`);
      showMessage('success', bi('Gallery album removed.', 'অ্যালবাম মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to delete album.', 'অ্যালবাম মুছতে ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGalleryItem = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/gallery/items/${id}`);
      showMessage('success', bi('Photo removed from album.', 'ছবি সরানো হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to delete gallery item.', 'ছবি সরাতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Directory & Admissions handlers
  const handleCreateStaffProfile = async (payload: {
    name: string;
    nameBn?: string;
    designation: string;
    designationBn?: string;
    department?: string;
    bio?: string;
    isPublic: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/staff', payload);
      showMessage('success', bi('Public staff profile saved.', 'স্টাফ প্রোফাইল সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to create staff profile.', 'প্রোফাইল তৈরি ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStaffProfile = async (
    id: string,
    payload: {
      name: string;
      nameBn?: string;
      designation: string;
      designationBn?: string;
      department?: string;
      bio?: string;
      isPublic: boolean;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/cms/staff/${id}`, payload);
      showMessage('success', bi('Staff profile updated.', 'স্টাফ প্রোফাইল আপডেট হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update staff profile.', 'প্রোফাইল আপডেট ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStaffProfile = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/staff/${id}`);
      showMessage('success', bi('Staff profile removed.', 'স্টাফ প্রোফাইল মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to delete staff profile.', 'প্রোফাইল মুছতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAdmissionInfo = async (payload: {
    academicSession: string;
    headline: string;
    headlineBn?: string;
    guidelines: string;
    eligibilityCriteria: string;
    feeStructureOverview?: string;
    applyUrl: string;
    isAdmissionOpen: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.put('/api/v1/cms/admission-info', payload);
      showMessage('success', bi('Admission info saved.', 'ভর্তি তথ্য সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save admission info.', 'ভর্তি তথ্য সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  // Settings handlers
  const handleSaveContact = async (payload: {
    phone: string;
    alternatePhone?: string;
    email: string;
    address: string;
    addressBn?: string;
    officeHours?: string;
    mapEmbedUrl?: string;
    socialLinks?: {
      facebook?: string;
      whatsapp?: string;
      youtube?: string;
    };
  }) => {
    setSubmitting(true);
    try {
      await apiClient.put('/api/v1/cms/contact-info', payload);
      showMessage('success', bi('Public contact info saved.', 'যোগাযোগের তথ্য সংরক্ষিত হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save contact info.', 'যোগাযোগের তথ্য সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterDomain = async (domain: string) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/cms/domains', { domain });
      showMessage('success', bi('Custom domain added.', 'কাস্টম ডোমেইন যুক্ত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add domain.', 'ডোমেইন যুক্ত ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyDomain = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/cms/domains/${id}/verify`, {});
      showMessage('success', bi('Domain verified via DNS TXT!', 'ডোমেইন DNS TXT যাচাই সফল হয়েছে!'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('DNS TXT verification failed.', 'DNS TXT যাচাই ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDomain = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/cms/domains/${id}`);
      showMessage('success', bi('Custom domain removed.', 'ডোমেইন সরানো হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to delete domain.', 'ডোমেইন সরাতে ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['cms.read', 'cms.manage', 'cms.publish', 'branding.manage']}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to view Website CMS.',
            'ওয়েবসাইট সিএমএস দেখার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Public Website CMS', 'পাবলিক ওয়েবসাইট সিএমএস')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage your institution public website pages, news articles, photo gallery, staff directory, admissions, contact info, and custom domains.',
                'প্রতিষ্ঠানের পাবলিক ওয়েবসাইট পেজ, সংবাদ, ফটো গ্যালারি, স্টাফ ডিরেক্টরি, ভর্তি তথ্য, যোগাযোগ ও কাস্টম ডোমেইন পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              clearApiCache('/api/v1/cms');
              void loadData();
            }}
            className={`${OUTLINE_BTN_CLASS} self-start sm:self-auto`}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <CmsSummaryCards
          loading={loading}
          pages={pages}
          news={news}
          albums={albums}
          staffProfiles={staffProfiles}
          domains={domains}
          bi={bi}
        />

        {/* Notifications */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-rose-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {success}
            </span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'templates', label: bi('Design & Templates', 'ডিজাইন ও টেমপ্লেট') },
              { id: 'pages', label: bi('Website Pages', 'ওয়েবসাইট পেজ') },
              { id: 'news', label: bi('News & Notices', 'সংবাদ ও নোটিশ') },
              { id: 'gallery', label: bi('Photo Gallery', 'ফটো গ্যালারি') },
              { id: 'directory', label: bi('Directory & Admissions', 'ডিরেক্টরি ও ভর্তি') },
              { id: 'settings', label: bi('Contact & Domains', 'যোগাযোগ ও ডোমেইন') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 rounded-none transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'templates' && (
          <CmsTemplatesTab
            siteConfig={siteConfig}
            contactInfo={contactInfo}
            news={news}
            staffProfiles={staffProfiles}
            submitting={submitting}
            onSaveSiteConfig={handleSaveSiteConfig}
            onUploadImageFile={handleUploadImageFile}
            bi={bi}
          />
        )}

        {activeTab === 'pages' && (
          <CmsPagesTab
            pages={pages}
            submitting={submitting}
            onCreatePage={handleCreatePage}
            onUpdatePage={handleUpdatePage}
            onPublishPage={handlePublishPage}
            onDeletePage={handleDeletePage}
            onLoadVersions={handleLoadVersions}
            bi={bi}
          />
        )}

        {activeTab === 'news' && (
          <CmsNewsTab
            news={news}
            submitting={submitting}
            onCreateNews={handleCreateNews}
            onUpdateNews={handleUpdateNews}
            onPublishNews={handlePublishNews}
            onDeleteNews={handleDeleteNews}
            bi={bi}
          />
        )}

        {activeTab === 'gallery' && (
          <CmsGalleryTab
            albums={albums}
            submitting={submitting}
            onCreateAlbum={handleCreateAlbum}
            onAddGalleryItem={handleAddGalleryItem}
            onUploadImageFile={handleUploadImageFile}
            onDeleteAlbum={handleDeleteAlbum}
            onDeleteGalleryItem={handleDeleteGalleryItem}
            bi={bi}
          />
        )}

        {activeTab === 'directory' && (
          <CmsDirectoryAdmissionsTab
            staffProfiles={staffProfiles}
            admissionInfo={admissionInfo}
            submitting={submitting}
            onCreateStaffProfile={handleCreateStaffProfile}
            onUpdateStaffProfile={handleUpdateStaffProfile}
            onDeleteStaffProfile={handleDeleteStaffProfile}
            onSaveAdmissionInfo={handleSaveAdmissionInfo}
            bi={bi}
          />
        )}

        {activeTab === 'settings' && (
          <CmsSettingsTab
            contactInfo={contactInfo}
            domains={domains}
            submitting={submitting}
            onSaveContact={handleSaveContact}
            onRegisterDomain={handleRegisterDomain}
            onVerifyDomain={handleVerifyDomain}
            onDeleteDomain={handleDeleteDomain}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}
