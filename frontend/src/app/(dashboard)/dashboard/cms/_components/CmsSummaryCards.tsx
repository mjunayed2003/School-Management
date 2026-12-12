'use client';

import React from 'react';
import { CheckCircleIcon, FileTextIcon, PinIcon, ShieldCheckIcon } from '@/components/ui/icons';
import type {
  CmsAlbumItem,
  CmsDomainItem,
  CmsNewsItem,
  CmsPageItem,
  CmsStaffProfileItem,
} from './types';

interface CmsSummaryCardsProps {
  loading: boolean;
  pages: CmsPageItem[];
  news: CmsNewsItem[];
  albums: CmsAlbumItem[];
  staffProfiles: CmsStaffProfileItem[];
  domains: CmsDomainItem[];
  bi: (en: string, bn: string) => string;
}

export function CmsSummaryCards({
  loading,
  pages,
  news,
  albums,
  staffProfiles,
  domains,
  bi,
}: CmsSummaryCardsProps) {
  const publishedPages = pages.filter((p) => p.status === 'PUBLISHED').length;
  const publishedNews = news.filter((n) => n.status === 'PUBLISHED').length;
  const publicStaff = staffProfiles.filter((s) => s.isPublic).length;
  const verifiedDomains = domains.filter(
    (d) => d.verificationStatus === 'VERIFIED' || d.status === 'VERIFIED',
  ).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Website Pages', 'ওয়েবসাইট পেজ')}</span>
          <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-[#2E7D32] mt-1.5">
          {loading ? '...' : `${publishedPages} / ${pages.length}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Published vs total pages', 'প্রকাশিত বনাম মোট পেজ')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('News & Notices', 'সংবাদ ও নোটিশ')}</span>
          <PinIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${publishedNews} / ${news.length}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Published articles on portal', 'পোর্টালে প্রকাশিত সংবাদ')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Gallery & Directory', 'গ্যালারি ও ডিরেক্টরি')}</span>
          <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${albums.length} / ${publicStaff}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('Albums & public staff profiles', 'অ্যালবাম ও পাবলিক স্টাফ প্রোফাইল')}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{bi('Custom Domains', 'কাস্টম ডোমেইন')}</span>
          <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32]" />
        </div>
        <p className="text-xl font-bold text-slate-900 mt-1.5">
          {loading ? '...' : `${verifiedDomains} / ${domains.length}`}
        </p>
        <p className="text-[11px] text-slate-500 mt-1">
          {bi('DNS TXT verified active hosts', 'ভেরিফায়েড সক্রিয় ডোমেইন')}
        </p>
      </div>
    </div>
  );
}
