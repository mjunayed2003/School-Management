'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui/safe-html';

type NoticeCategory = 'EXAM' | 'HOLIDAY' | 'FEE' | 'GENERAL';

interface RawNoticeSummary {
  id: string;
  title: string;
  body: string;
  isRichText?: boolean;
  targetType: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';
  targetRoles?: string[];
  isPinned?: boolean;
  publishedAt?: string | null;
  createdAt: string;
  hasRead?: boolean;
}

interface NoticeItem {
  id: string;
  title: string;
  category: NoticeCategory;
  publishedDate: string;
  isImportant: boolean;
  content: string;
  targetAudience: string;
  isRead: boolean;
}

function inferNoticeCategory(title: string, body: string): NoticeCategory {
  const combined = `${title} ${body}`.toLowerCase();
  if (/(পরীক্ষা|exam|test|মূল্যায়ন|প্রবেশপত্র|রুটিন)/i.test(combined)) {
    return 'EXAM';
  }
  if (/(ছুটি|holiday|দিবস|বন্ধ|vacation)/i.test(combined)) {
    return 'HOLIDAY';
  }
  if (/(ফি|fee|টিউশন|বেতন|বকেয়া|পেমেন্ট|payment)/i.test(combined)) {
    return 'FEE';
  }
  return 'GENERAL';
}

function formatAudienceBn(notice: RawNoticeSummary): string {
  switch (notice.targetType) {
    case 'ALL':
      return 'সকল';
    case 'ROLE':
      return notice.targetRoles && notice.targetRoles.length > 0
        ? notice.targetRoles.join(', ')
        : 'নির্দিষ্ট ভূমিকা';
    case 'LEVEL':
      return 'নির্দিষ্ট শ্রেণি';
    case 'SECTION':
      return 'নির্দিষ্ট শাখা';
    case 'INDIVIDUAL':
      return 'ব্যক্তিগত';
    default:
      return 'সকল';
  }
}

function formatDhakaDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function mapNotice(raw: RawNoticeSummary): NoticeItem {
  return {
    id: raw.id,
    title: raw.title,
    category: inferNoticeCategory(raw.title, raw.body),
    publishedDate: formatDhakaDate(raw.publishedAt || raw.createdAt),
    isImportant: Boolean(raw.isPinned),
    content: raw.body,
    targetAudience: formatAudienceBn(raw),
    isRead: Boolean(raw.hasRead),
  };
}

export default function PortalNoticesPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [markingIds, setMarkingIds] = useState<Record<string, boolean>>({});
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);

  const loadNotices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data?: RawNoticeSummary[] } | RawNoticeSummary[]>(
        '/api/v1/notices?limit=50',
      );
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setNotices(list.map(mapNotice));
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'নোটিশ তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);

  const markAsRead = async (id: string) => {
    const target = notices.find((n) => n.id === id);
    if (!target || target.isRead || markingIds[id]) return;

    setMarkingIds((prev) => ({ ...prev, [id]: true }));
    try {
      await apiClient.post(`/api/v1/notices/${encodeURIComponent(id)}/read`, {});
      setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'পঠিত হিসেবে চিহ্নিত করা যায়নি।';
      setError(message);
    } finally {
      setMarkingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const markAllAsRead = async () => {
    const unread = notices.filter((n) => !n.isRead);
    if (unread.length === 0 || isMarkingAll) return;

    setIsMarkingAll(true);
    setError(null);
    try {
      const results = await Promise.allSettled(
        unread.map((n) => apiClient.post(`/api/v1/notices/${encodeURIComponent(n.id)}/read`, {})),
      );
      const succeededIds = new Set<string>();
      results.forEach((result, index) => {
        const notice = unread[index];
        if (result.status === 'fulfilled' && notice) {
          succeededIds.add(notice.id);
        }
      });
      if (succeededIds.size > 0) {
        setNotices((prev) =>
          prev.map((n) => (succeededIds.has(n.id) ? { ...n, isRead: true } : n)),
        );
      }
      if (succeededIds.size < unread.length) {
        setError('কিছু নোটিশ পঠিত হিসেবে চিহ্নিত করা যায়নি।');
      }
    } finally {
      setIsMarkingAll(false);
    }
  };

  const filteredNotices = notices.filter(
    (n) => selectedCategory === 'ALL' || n.category === selectedCategory,
  );

  const unreadCount = notices.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            স্কুল নোটিশ বোর্ড ও ঘোষণা
            {unreadCount > 0 && (
              <span className="text-xs bg-red-500 text-white font-bold px-2 py-0.5 rounded-full">
                {unreadCount} নতুন
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            পরীক্ষা, ছুটির ক্যালেন্ডার এবং প্রাতিষ্ঠানিক নির্দেশনাবলি
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            disabled={isMarkingAll}
            onClick={() => void markAllAsRead()}
            className="text-xs font-semibold text-brand-primary hover:underline self-start sm:self-auto disabled:opacity-50"
          >
            {isMarkingAll ? 'আপডেট হচ্ছে...' : '✓ সবগুলো পঠিত হিসেবে চিহ্নিত করুন'}
          </button>
        )}
      </div>

      {/* Filter Chips */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'ALL', label: 'সকল নোটিশ' },
          { id: 'EXAM', label: 'পরীক্ষা' },
          { id: 'HOLIDAY', label: 'ছুটি' },
          { id: 'FEE', label: 'ফি সংক্রান্ত' },
          { id: 'GENERAL', label: 'সাধারণ' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedCategory(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all min-h-[38px] ${
              selectedCategory === tab.id
                ? 'bg-brand-primary text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadNotices()}
            className="px-3 py-1.5 bg-white border border-red-300 text-red-700 rounded-lg font-semibold hover:bg-red-50 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Notices List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
            নোটিশ লোড হচ্ছে...
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
            এই ক্যাটাগরিতে কোনো নোটিশ নেই।
          </div>
        ) : (
          filteredNotices.map((notice) => (
            <div
              key={notice.id}
              className={`bg-white p-5 rounded-2xl border transition-all shadow-2xs space-y-3 ${
                !notice.isRead ? 'border-brand-primary/40 bg-brand-primary/5' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                      {notice.category === 'EXAM'
                        ? 'পরীক্ষা'
                        : notice.category === 'HOLIDAY'
                          ? 'ছুটি'
                          : notice.category === 'FEE'
                            ? 'ফি'
                            : 'সাধারণ'}
                    </span>
                    {notice.isImportant && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">
                        জরুরি
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      লক্ষ্য: {notice.targetAudience}
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {notice.title}
                  </h2>
                  <span className="text-[11px] text-slate-500">{notice.publishedDate}</span>
                </div>
                <div>
                  <button
                    type="button"
                    disabled={notice.isRead || Boolean(markingIds[notice.id])}
                    onClick={() => void markAsRead(notice.id)}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all disabled:opacity-70 ${
                      notice.isRead
                        ? 'border-slate-200 text-slate-500'
                        : 'border-brand-primary text-brand-primary bg-white hover:bg-brand-primary/10 font-bold'
                    }`}
                  >
                    {markingIds[notice.id]
                      ? 'সংরক্ষণ হচ্ছে...'
                      : notice.isRead
                        ? '✓ পঠিত'
                        : 'পড়ুন ও নিশ্চিত করুন'}
                  </button>
                </div>
              </div>

              {/* Rich text rendered strictly with SafeHtml without dangerouslySetInnerHTML */}
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-3">
                <SafeHtml html={notice.content} />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
