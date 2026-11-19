'use client';

import React, { useState } from 'react';
import { SafeHtml } from '@/components/ui/safe-html';

interface NoticeItem {
  id: string;
  title: string;
  category: 'EXAM' | 'HOLIDAY' | 'FEE' | 'GENERAL';
  publishedDate: string;
  isImportant?: boolean;
  content: string;
  targetAudience: string;
  isRead: boolean;
}

export default function PortalNoticesPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [notices, setNotices] = useState<NoticeItem[]>([
    {
      id: 'not-01',
      title: 'বার্ষিক পরীক্ষা ২০২৬-এর সময়সূচি ও প্রবেশপত্র সংগ্রহ',
      category: 'EXAM',
      publishedDate: '১৫ নভেম্বর ২০২৬',
      isImportant: true,
      targetAudience: 'সকল শিক্ষার্থী ও অভিভাবক',
      isRead: false,
      content:
        '<p>সকল অভিভাবক ও শিক্ষার্থীদের অবগতির জন্য জানানো যাচ্ছে যে, আগামী <strong>২৫ নভেম্বর</strong> হতে বার্ষিক পরীক্ষা শুরু হবে। পরীক্ষার পূর্বেই যাবতীয় বকেয়া ফি পরিশোধ করে অফিস কক্ষ থেকে প্রবেশপত্র সংগ্রহের জন্য অনুরোধ করা হচ্ছে।</p>',
    },
    {
      id: 'not-02',
      title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস উপলক্ষে ছুটি',
      category: 'HOLIDAY',
      publishedDate: '১৮ ফেব্রুয়ারি ২০২৬',
      isImportant: false,
      targetAudience: 'সকল',
      isRead: true,
      content:
        '<p>আগামী <strong>২১ ফেব্রুয়ারি</strong> আন্তর্জাতিক মাতৃভাষা দিবস উপলক্ষে বিদ্যালয় বন্ধ থাকবে। সকালে জাতীয় পতাকা উত্তোলন ও প্রভাতফেরী অনুষ্ঠিত হবে।</p>',
    },
    {
      id: 'not-03',
      title: 'নভেম্বর মেয়াদের টিউশন ফি অনলাইন পরিশোধ সংক্রান্ত',
      category: 'FEE',
      publishedDate: '১ নভেম্বর ২০২৬',
      isImportant: false,
      targetAudience: 'সকল অভিভাবক',
      isRead: false,
      content:
        '<p>অভিভাবকবৃন্দ এখন ঘরে বসেই <em>বিকাশ, নগদ ও ভিসা/মাস্টারকার্ডের</em> মাধ্যমে কোনো লাইনে না দাঁড়িয়ে পোর্টাল থেকে তাৎক্ষণিক ফি পরিশোধ ও রসিদ ডাউনলোড করতে পারবেন।</p>',
    },
  ]);

  const toggleReadStatus = (id: string) => {
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: !n.isRead } : n)));
  };

  const markAllAsRead = () => {
    setNotices((prev) => prev.map((n) => ({ ...n, isRead: true })));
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
            onClick={markAllAsRead}
            className="text-xs font-semibold text-brand-primary hover:underline self-start sm:self-auto"
          >
            ✓ সবগুলো পঠিত হিসেবে চিহ্নিত করুন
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

      {/* Notices List */}
      <div className="space-y-3">
        {filteredNotices.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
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
                          : 'ফি'}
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
                    onClick={() => toggleReadStatus(notice.id)}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all ${
                      notice.isRead
                        ? 'border-slate-200 text-slate-500 hover:bg-slate-50'
                        : 'border-brand-primary text-brand-primary bg-white hover:bg-brand-primary/10 font-bold'
                    }`}
                  >
                    {notice.isRead ? '✓ পঠিত' : 'পড়ুন ও নিশ্চিত করুন'}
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
