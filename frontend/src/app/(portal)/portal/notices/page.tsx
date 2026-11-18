'use client';

import React, { useState } from 'react';

interface NoticeItem {
  id: string;
  title: string;
  category: 'EXAM' | 'HOLIDAY' | 'FEE' | 'GENERAL';
  publishedDate: string;
  isImportant?: boolean;
  content: string;
}

export default function PortalNoticesPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const notices: NoticeItem[] = [
    {
      id: 'not-01',
      title: 'বার্ষিক পরীক্ষা ২০২৬-এর সময়সূচি ও প্রবেশপত্র সংগ্রহ',
      category: 'EXAM',
      publishedDate: '১৫ নভেম্বর ২০২৬',
      isImportant: true,
      content:
        'সকল অভিভাবক ও শিক্ষার্থীদের অবগতির জন্য জানানো যাচ্ছে যে, আগামী ২৫ নভেম্বর হতে বার্ষিক পরীক্ষা শুরু হবে। পরীক্ষার পূর্বেই যাবতীয় বকেয়া ফি পরিশোধ করে অফিস কক্ষ থেকে প্রবেশপত্র সংগ্রহের জন্য অনুরোধ করা হচ্ছে।',
    },
    {
      id: 'not-02',
      title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস উপলক্ষে ছুটি',
      category: 'HOLIDAY',
      publishedDate: '১৮ ফেব্রুয়ারি ২০২৬',
      isImportant: false,
      content:
        'আগামী ২১ ফেব্রুয়ারি আন্তর্জাতিক মাতৃভাষা দিবস উপলক্ষে বিদ্যালয় বন্ধ থাকবে। সকালে জাতীয় পতাকা উত্তোলন ও প্রভাতফেরী অনুষ্ঠিত হবে।',
    },
    {
      id: 'not-03',
      title: 'নভেম্বর মেয়াদের টিউশন ফি অনলাইন পরিশোধ সংক্রান্ত',
      category: 'FEE',
      publishedDate: '১ নভেম্বর ২০২৬',
      isImportant: false,
      content:
        'অভিভাবকবৃন্দ এখন ঘরে বসেই বিকাশ, নগদ ও ভিসা/মাস্টারকার্ডের মাধ্যমে কোনো লাইনে না দাঁড়িয়ে পোর্টাল থেকে তাৎক্ষণিক ফি পরিশোধ ও রসিদ ডাউনলোড করতে পারবেন।',
    },
  ];

  const filteredNotices = notices.filter(
    (n) => selectedCategory === 'ALL' || n.category === selectedCategory,
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
          স্কুল নোটিশ বোর্ড ও ঘোষণা
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          পরীক্ষা, ছুটির ক্যালেন্ডার এবং প্রাতিষ্ঠানিক নির্দেশনাবলি
        </p>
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
        {filteredNotices.map((notice) => (
          <div
            key={notice.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3"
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
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                      জরুরি
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-bold text-slate-900 leading-snug">{notice.title}</h2>
              </div>
              <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                {notice.publishedDate}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{notice.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
