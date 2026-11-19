'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';

interface PublicNewsItem {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  summary: string;
  featuredImage: string | null;
  category: string;
  publishedAt: string | null;
  viewCount: number;
}

export default function PublicNewsListPage() {
  const [newsList, setNewsList] = useState<PublicNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  useEffect(() => {
    setLoading(true);
    const query = selectedCategory !== 'ALL' ? `?category=${selectedCategory}` : '';
    apiClient
      .get<PublicNewsItem[]>(`/api/cms/public/news${query}`)
      .then((res) => setNewsList(res || []))
      .catch(() => setNewsList([]))
      .finally(() => setLoading(false));
  }, [selectedCategory]);

  const categories = ['ALL', 'GENERAL', 'ACADEMIC', 'SPORTS', 'CULTURAL', 'ACHIEVEMENT'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-3">সংবাদ ও সাম্প্রতিক কার্যক্রম</h1>
        <p className="text-slate-600 text-sm">
          শিক্ষাপ্রতিষ্ঠানের সকল অর্জন, অনুষ্ঠান ও সাম্প্রতিক খবরাখবর।
        </p>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              selectedCategory === cat
                ? 'bg-brand-primary text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {cat === 'ALL' ? 'সকল' : cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-3" />
          <p className="text-sm">সংবাদ লোড হচ্ছে...</p>
        </div>
      ) : newsList.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100 p-8 max-w-md mx-auto">
          <div className="text-4xl mb-2">📰</div>
          <h3 className="font-bold text-slate-700">কোনো সংবাদ পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400 mt-1">এই ক্যাটাগরিতে এখনো কোনো খবর প্রকাশিত হয়নি।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {newsList.map((item) => (
            <Link
              key={item.id}
              href={`/news/${item.slug}`}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col group"
            >
              <div className="h-48 bg-slate-100 overflow-hidden relative">
                {item.featuredImage ? (
                  <img
                    src={item.featuredImage}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl text-slate-300">
                    📰
                  </div>
                )}
                <span className="absolute top-3 left-3 bg-slate-900/75 backdrop-blur-xs text-white text-[11px] font-semibold px-2.5 py-1 rounded-md">
                  {item.category}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-400 mb-2 flex items-center justify-between">
                    <span>
                      {item.publishedAt
                        ? new Date(item.publishedAt).toLocaleDateString('bn-BD')
                        : ''}
                    </span>
                    <span>👁️ {item.viewCount} বার পঠিত</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-lg group-hover:text-brand-primary transition-colors leading-snug mb-2 line-clamp-2">
                    {item.titleBn || item.title}
                  </h3>
                  <p className="text-slate-600 text-xs line-clamp-3 leading-relaxed">
                    {item.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-brand-primary flex items-center">
                  বিস্তারিত পড়ুন &rarr;
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
