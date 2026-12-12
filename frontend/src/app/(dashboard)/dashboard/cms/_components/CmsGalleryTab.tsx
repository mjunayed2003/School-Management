'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { DANGER_BTN_CLASS, INPUT_CLASS, PRIMARY_BTN_CLASS, type CmsAlbumItem } from './types';

interface CmsGalleryTabProps {
  albums: CmsAlbumItem[];
  submitting: boolean;
  onCreateAlbum: (payload: {
    title: string;
    titleBn?: string;
    description?: string;
  }) => Promise<boolean>;
  onAddGalleryItem: (payload: {
    albumId: string;
    caption?: string;
    mediaUrl: string;
    thumbnailUrl?: string;
  }) => Promise<boolean>;
  onUploadImageFile: (
    file: File,
  ) => Promise<{ large?: string; medium?: string; thumbnail?: string } | null>;
  onDeleteAlbum: (id: string) => Promise<void>;
  onDeleteGalleryItem: (id: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function CmsGalleryTab({
  albums,
  submitting,
  onCreateAlbum,
  onAddGalleryItem,
  onUploadImageFile,
  onDeleteAlbum,
  onDeleteGalleryItem,
  bi,
}: CmsGalleryTabProps) {
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumTitleBn, setAlbumTitleBn] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');

  const [itemAlbumId, setItemAlbumId] = useState('');
  const [itemCaption, setItemCaption] = useState('');
  const [itemMediaUrl, setItemMediaUrl] = useState('');
  const [itemThumbUrl, setItemThumbUrl] = useState('');

  const effectiveAlbumId = itemAlbumId || albums[0]?.id || '';

  const handleAlbumSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumTitle.trim()) return;
    const ok = await onCreateAlbum({
      title: albumTitle.trim(),
      ...(albumTitleBn.trim() ? { titleBn: albumTitleBn.trim() } : {}),
      ...(albumDesc.trim() ? { description: albumDesc.trim() } : {}),
    });
    if (ok) {
      setAlbumTitle('');
      setAlbumTitleBn('');
      setAlbumDesc('');
    }
  };

  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAlbumId || !itemMediaUrl.trim()) return;
    const ok = await onAddGalleryItem({
      albumId: effectiveAlbumId,
      ...(itemCaption.trim() ? { caption: itemCaption.trim() } : {}),
      mediaUrl: itemMediaUrl.trim(),
      ...(itemThumbUrl.trim() ? { thumbnailUrl: itemThumbUrl.trim() } : {}),
    });
    if (ok) {
      setItemCaption('');
      setItemMediaUrl('');
      setItemThumbUrl('');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await onUploadImageFile(file);
    if (uploaded?.large || uploaded?.medium) {
      setItemMediaUrl(uploaded.large || uploaded.medium || '');
      if (uploaded.thumbnail) setItemThumbUrl(uploaded.thumbnail);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Can anyPermissions={['cms.edit', 'cms.manage']}>
          <form
            onSubmit={(e) => void handleAlbumSubmit(e)}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Create Photo Gallery Album', 'নতুন ফটো গ্যালারি অ্যালবাম তৈরি করুন')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Album Title *', 'অ্যালবামের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  placeholder={bi('e.g. Science Fair 2026', 'যেমন: বিজ্ঞান মেলা ২০২৬')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Title (Bangla)', 'অ্যালবামের নাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={albumTitleBn}
                  onChange={(e) => setAlbumTitleBn(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={albumDesc}
                onChange={(e) => setAlbumDesc(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {bi('Create Album', 'অ্যালবাম তৈরি করুন')}
            </button>
          </form>

          <form
            onSubmit={(e) => void handleItemSubmit(e)}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Upload / Add Photo to Album', 'অ্যালবামে ছবি যোগ করুন')}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {bi(
                  'Raster images (PNG/JPEG/WebP) are re-encoded securely via sharp.',
                  'ছবি নিরাপদভাবে WebP ফরম্যাটে প্রসেস হয়ে সংরক্ষিত হয়।',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Album *', 'অ্যালবাম নির্বাচন *')}
                </label>
                <select
                  required
                  value={effectiveAlbumId}
                  onChange={(e) => setItemAlbumId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {albums.length === 0 ? (
                    <option value="">{bi('Create album first', 'আগে অ্যালবাম তৈরি করুন')}</option>
                  ) : (
                    albums.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Upload Image File', 'ছবি আপলোড করুন')}
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Media URL *', 'ছবির ইউআরএল *')}
                </label>
                <input
                  type="text"
                  required
                  value={itemMediaUrl}
                  onChange={(e) => setItemMediaUrl(e.target.value)}
                  placeholder="/uploads/..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Caption', 'ক্যাপশন')}
                </label>
                <input
                  type="text"
                  value={itemCaption}
                  onChange={(e) => setItemCaption(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !effectiveAlbumId}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('Add Photo to Album', 'অ্যালবামে যোগ করুন')}
            </button>
          </form>
        </Can>
      </div>

      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          {bi(`Gallery Albums (${albums.length})`, `গ্যালারি অ্যালবামসমূহ (${albums.length})`)}
        </h2>
        {albums.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200">
            {bi('No gallery albums created yet.', 'এখনও কোনো গ্যালারি অ্যালবাম তৈরি হয়নি।')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {albums.map((a) => (
              <div key={a.id} className="p-4 rounded-none border border-slate-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                    {a.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{a.description}</p>
                    )}
                  </div>
                  <Can anyPermissions={['cms.edit', 'cms.manage']}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void onDeleteAlbum(a.id)}
                      className={DANGER_BTN_CLASS}
                    >
                      {bi('Delete', 'মুছুন')}
                    </button>
                  </Can>
                </div>

                <p className="text-[11px] text-[#2E7D32] font-semibold">
                  {a.items?.length ?? 0} {bi('photos', 'টি ছবি')}
                </p>

                {a.items && a.items.length > 0 && (
                  <div className="space-y-1 border-t border-slate-100 pt-2">
                    {a.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-600"
                      >
                        <span className="truncate">{item.caption || item.mediaUrl}</span>
                        <Can anyPermissions={['cms.edit', 'cms.manage']}>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void onDeleteGalleryItem(item.id)}
                            className="text-rose-600 hover:underline shrink-0 cursor-pointer"
                          >
                            {bi('Remove', 'সরান')}
                          </button>
                        </Can>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
