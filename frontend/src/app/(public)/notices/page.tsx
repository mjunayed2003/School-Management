'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui/safe-html';

interface PublicNoticeItem {
  id: string;
  title: string;
  body: string;
  isRichText: boolean;
  publishedAt: string | null;
  isPinned: boolean;
  attachments: Array<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    storageKey: string;
  }>;
}

export default function PublicNoticesPage() {
  const [notices, setNotices] = useState<PublicNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNotice, setSelectedNotice] = useState<PublicNoticeItem | null>(null);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<PublicNoticeItem[]>('/api/cms/public/notices')
      .then((res) => {
        setNotices(res || []);
        if (res && res.length > 0 && res[0]) {
          setSelectedNotice(res[0]);
        }
      })
      .catch(() => setNotices([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-3">অনলাইন নোটিশ বোর্ড</h1>
        <p className="text-slate-600 text-sm">প্রতিষ্ঠান সম্পর্কিত সকল প্রাতিষ্ঠানিক ও সাধারণ বিজ্ঞপ্তি।</p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-3" />
          <p className="text-sm">বিজ্ঞপ্তি লোড হচ্ছে...</p>
        </div>
      ) : notices.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100 p-8 max-w-md mx-auto">
          <div className="text-4xl mb-2">📌</div>
          <h3 className="font-bold text-slate-700">কোনো নোটিশ পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400 mt-1">বর্তমানে কোনো উন্মুক্ত নোটিশ নেই।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Notices List */}
          <div className="lg:col-span-1 space-y-3">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              সকল বিজ্ঞপ্তি ({notices.length})
            </h2>
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {notices.map((n) => {
                const isSelected = selectedNotice?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNotice(n)}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${
                      isSelected
                        ? 'border-brand-primary bg-brand-primary/5 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>
                        {n.publishedAt ? new Date(n.publishedAt).toLocaleDateString('bn-BD') : ''}
                      </span>
                      {n.isPinned && (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          📌 পিন করা
                        </span>
                      )}
                    </div>
                    <h3
                      className={`font-semibold text-sm leading-snug line-clamp-2 ${isSelected ? 'text-brand-primary' : 'text-slate-900'}`}
                    >
                      {n.title}
                    </h3>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notice Detail View */}
          <div className="lg:col-span-2">
            {selectedNotice ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                  <div>
                    <span className="text-xs text-slate-400">
                      প্রকাশের তারিখ:{' '}
                      {selectedNotice.publishedAt
                        ? new Date(selectedNotice.publishedAt).toLocaleDateString('bn-BD')
                        : ''}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                      {selectedNotice.title}
                    </h2>
                  </div>
                  {selectedNotice.isPinned && (
                    <span className="bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold px-3 py-1 rounded-full">
                      জরুরি নোটিশ
                    </span>
                  )}
                </div>

                <SafeHtml
                  className="prose prose-slate max-w-none text-slate-700 text-sm leading-relaxed mb-6"
                  html={selectedNotice.body}
                />

                {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
                  <div className="border-t border-slate-100 pt-4 mt-6">
                    <h4 className="text-xs font-bold text-slate-700 mb-2">সংযুক্ত ফাইলসমূহ:</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedNotice.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={`/api/notices/attachments/${encodeURIComponent(att.storageKey)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center space-x-2 rtl:space-x-reverse px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          <span>📎 {att.fileName}</span>
                          <span className="text-slate-400 text-[10px]">
                            ({Math.round(att.fileSize / 1024)} KB)
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
                নোটিশ দেখতে বাঁদিকের তালিকা থেকে নির্বাচন করুন।
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
