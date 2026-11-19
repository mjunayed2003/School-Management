'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

interface GalleryItem {
  id: string;
  caption: string | null;
  captionBn: string | null;
  mediaUrl: string;
  thumbnailUrl: string | null;
  mediaType: string;
}

interface GalleryAlbum {
  id: string;
  title: string;
  titleBn: string | null;
  description: string | null;
  coverImage: string | null;
  itemsCount: number;
  items?: GalleryItem[];
}

export default function PublicGalleryPage() {
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAlbum, setActiveAlbum] = useState<GalleryAlbum | null>(null);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<GalleryAlbum[]>('/api/cms/public/gallery')
      .then((res) => {
        setAlbums(res || []);
        if (res && res.length > 0 && res[0]) {
          setActiveAlbum(res[0]);
        }
      })
      .catch(() => setAlbums([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-3">ছবি ও ভিডিও গ্যালারি</h1>
        <p className="text-slate-600 text-sm">
          প্রতিষ্ঠানের বর্ণাঢ্য অনুষ্ঠান, ক্রীড়া প্রতিযোগিতা ও সাংস্কৃতিক মুহূর্তগুলো।
        </p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-3" />
          <p className="text-sm">গ্যালারি লোড হচ্ছে...</p>
        </div>
      ) : albums.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100 p-8 max-w-md mx-auto">
          <div className="text-4xl mb-2">🖼️</div>
          <h3 className="font-bold text-slate-700">কোনো ছবি পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400 mt-1">গ্যালারিতে এখনো কোনো অ্যালবাম যুক্ত করা হয়নি।</p>
        </div>
      ) : (
        <div>
          {/* Albums Tabs */}
          <div className="flex flex-wrap gap-2 justify-center mb-8">
            {albums.map((album) => {
              const isSelected = activeAlbum?.id === album.id;
              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => setActiveAlbum(album)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {album.titleBn || album.title} ({album.itemsCount})
                </button>
              );
            })}
          </div>

          {/* Active Album Description */}
          {activeAlbum && (
            <div className="mb-8 text-center max-w-xl mx-auto">
              <h2 className="text-xl font-bold text-slate-800 mb-1">
                {activeAlbum.titleBn || activeAlbum.title}
              </h2>
              {activeAlbum.description && (
                <p className="text-xs text-slate-500">{activeAlbum.description}</p>
              )}
            </div>
          )}

          {/* Photos Grid */}
          {activeAlbum && activeAlbum.items && activeAlbum.items.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {activeAlbum.items.map((item) => (
                <div
                  key={item.id}
                  className="group relative rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-xs aspect-4/3"
                >
                  <img
                    src={item.thumbnailUrl || item.mediaUrl}
                    alt={item.caption || 'গ্যালারি ছবি'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {(item.caption || item.captionBn) && (
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex items-end">
                      <p className="text-white text-xs font-medium line-clamp-2">
                        {item.captionBn || item.caption}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-xs">
              এই অ্যালবামে এখনো কোনো মিডিয়া ফাইল আপলোড করা হয়নি।
            </div>
          )}
        </div>
      )}
    </div>
  );
}
