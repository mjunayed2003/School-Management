'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui/safe-html';

interface PublicPageData {
  slug: string;
  title: string;
  titleBn: string | null;
  content: string;
  excerpt: string | null;
  featuredImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
}

export default function DynamicCmsPageView() {
  const params = useParams();
  const slug = params?.slug as string;

  const [page, setPage] = useState<PublicPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiClient
      .get<PublicPageData>(`/api/cms/public/pages/${slug}`)
      .then((data) => {
        setPage(data);
        setError(null);
      })
      .catch((err) => {
        setError(err.message || 'পৃষ্ঠাটি খুঁজে পাওয়া যায়নি');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-4" />
        <p>পৃষ্ঠা লোড হচ্ছে...</p>
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="text-4xl mb-3">📄</div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">পৃষ্ঠাটি পাওয়া যায়নি</h2>
        <p className="text-slate-500 mb-6">{error || 'অনুরোধকৃত পেজটি উপলব্ধ নয়।'}</p>
        <Link
          href="/"
          className="px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-brand-primary/90"
        >
          মূলপাতায় ফিরে যান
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
        <span className="text-slate-600 font-medium">{page.titleBn || page.title}</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
          {page.titleBn || page.title}
        </h1>
        {page.excerpt && (
          <p className="text-lg text-slate-600 font-medium leading-relaxed border-l-4 border-brand-primary pl-4 py-1">
            {page.excerpt}
          </p>
        )}
      </header>

      {page.featuredImage && (
        <div className="mb-8 rounded-2xl overflow-hidden shadow-sm border border-slate-100 max-h-96">
          <img src={page.featuredImage} alt={page.title} className="w-full h-full object-cover" />
        </div>
      )}

      {/* Sanitized Rich Text Content */}
      <SafeHtml
        className="prose prose-slate max-w-none text-slate-700 leading-relaxed space-y-4"
        html={page.content}
      />
    </article>
  );
}
