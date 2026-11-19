'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui/safe-html';

interface PublicNewsDetail {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  summary: string;
  content: string;
  featuredImage: string | null;
  category: string;
  publishedAt: string | null;
  viewCount: number;
}

export default function PublicNewsDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [news, setNews] = useState<PublicNewsDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiClient
      .get<PublicNewsDetail>(`/api/cms/public/news/${slug}`)
      .then((data) => {
        setNews(data);
        setError(null);
      })
      .catch((err) => {
        setError(err.message || 'সংবাদটি খুঁজে পাওয়া যায়নি');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-4" />
        <p>সংবাদ লোড হচ্ছে...</p>
      </div>
    );
  }

  if (error || !news) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="text-4xl mb-3">📰</div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">সংবাদটি পাওয়া যায়নি</h2>
        <p className="text-slate-500 mb-6">{error || 'অনুরোধকৃত সংবাদটি উপলব্ধ নয়।'}</p>
        <Link
          href="/news"
          className="px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-brand-primary/90"
        >
          সকল সংবাদ দেখুন
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-400 mb-6 flex items-center space-x-2 rtl:space-x-reverse">
        <Link href="/" className="hover:text-brand-primary">
          মূলপাতা
        </Link>
        <span>&rsaquo;</span>
        <Link href="/news" className="hover:text-brand-primary">
          সংবাদ
        </Link>
        <span>&rsaquo;</span>
        <span className="text-slate-600 font-medium truncate max-w-xs">
          {news.titleBn || news.title}
        </span>
      </nav>

      <header className="mb-8">
        <div className="flex items-center space-x-3 rtl:space-x-reverse text-xs text-slate-500 mb-3">
          <span className="px-2.5 py-0.5 rounded-full bg-brand-primary/10 text-brand-primary font-semibold">
            {news.category}
          </span>
          <span>•</span>
          <span>
            {news.publishedAt ? new Date(news.publishedAt).toLocaleDateString('bn-BD') : ''}
          </span>
          <span>•</span>
          <span>👁️ {news.viewCount} বার পঠিত</span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
          {news.titleBn || news.title}
        </h1>

        <p className="text-base sm:text-lg text-slate-600 font-medium leading-relaxed border-l-4 border-brand-primary pl-4 py-1">
          {news.summary}
        </p>
      </header>

      {news.featuredImage && (
        <div className="mb-8 rounded-2xl overflow-hidden shadow-xs border border-slate-100 max-h-96">
          <img src={news.featuredImage} alt={news.title} className="w-full h-full object-cover" />
        </div>
      )}

      {/* Sanitized Rich Text Content */}
      <SafeHtml
        className="prose prose-slate max-w-none text-slate-700 leading-relaxed space-y-4"
        html={news.content}
      />
    </article>
  );
}
