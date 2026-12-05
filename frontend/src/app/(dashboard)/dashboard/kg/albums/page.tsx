'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import {
  KgAlbumUploadModal,
  UploadAlbumData,
  ChildWithConsent,
} from '@/components/kg/kg-album-upload-modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface AlbumItem {
  id: string;
  title: string;
  titleBn?: string;
  caption?: string | undefined;
  captionBn?: string | undefined;
  mediaDate: string;
  taggedStudentIds?: string[];
  taggedStudentNames: string[];
  photoCount: number;
  signedThumbnailUrl: string;
}

export default function KgAlbumsPage() {
  const { locale, bi } = useDashboardI18n();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const studentsList: ChildWithConsent[] = [
    {
      id: 'stu-1',
      name: bi('Afrin Jahan Mehjabin', 'আফরিন জাহান মেহজাবিন'),
      roll: 1,
      hasConsent: true,
      consentDate: '2025-01-10',
    },
    {
      id: 'stu-2',
      name: bi('Tahmid Hasan Arham', 'তাহমিদ হাসান আরহাম'),
      roll: 2,
      hasConsent: false,
    }, // BLOCKED
    {
      id: 'stu-3',
      name: bi('Sumaiya Akter', 'সুমাইয়া আক্তার'),
      roll: 3,
      hasConsent: true,
      consentDate: '2025-01-12',
    },
    {
      id: 'stu-4',
      name: bi('Junaid Islam Siam', 'জুনাইদ ইসলাম সিয়াম'),
      roll: 4,
      hasConsent: false,
    }, // BLOCKED
  ];

  const [albums, setAlbums] = useState<AlbumItem[]>([
    {
      id: 'alb-1',
      title: 'Playgroup Colorful Spring & Fruit Festival',
      titleBn: 'প্লে-গ্রুপের রঙিন বসন্ত ও ফল উৎসব',
      caption:
        'Children are learning the names and nutritional value of different fruits and drawing freely.',
      captionBn: 'শিশুরা বিভিন্ন ফলের নাম ও পুষ্টিমান শিখছে এবং মুক্তহস্তে ছবি আঁকছে।',
      mediaDate: '2025-01-15',
      taggedStudentIds: ['stu-1', 'stu-3'],
      taggedStudentNames: ['Afrin Jahan Mehjabin', 'Sumaiya Akter'],
      photoCount: 4,
      signedThumbnailUrl: '/icons/icon-192x192.png',
    },
    {
      id: 'alb-2',
      title: 'Science & Alphabet Fun Day',
      titleBn: 'বিজ্ঞান ও বর্ণমালার মেলা (Alphabet Fun Day)',
      caption: 'Paper-cut alphabet crafting and block word-building activity.',
      captionBn: 'কাগজ কেটে বর্ণমালা তৈরি ও ব্লকের মাধ্যমে শব্দ গঠন প্রতিযোগিতা।',
      mediaDate: '2025-01-12',
      taggedStudentIds: ['stu-1'],
      taggedStudentNames: ['Afrin Jahan Mehjabin'],
      photoCount: 2,
      signedThumbnailUrl: '/icons/icon-192x192.png',
    },
  ]);

  const handleUploadSubmit = async (data: UploadAlbumData) => {
    const taggedNames = data.taggedStudentIds
      .map((id) => studentsList.find((s) => s.id === id)?.name)
      .filter((n): n is string => Boolean(n));

    const newAlbum: AlbumItem = {
      id: `alb-${Date.now()}`,
      title: data.title,
      caption: data.caption,
      mediaDate: data.mediaDate,
      taggedStudentIds: data.taggedStudentIds,
      taggedStudentNames: taggedNames,
      photoCount: 1,
      signedThumbnailUrl: '/icons/icon-192x192.png',
    };

    setAlbums((prev) => [newAlbum, ...prev]);
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG Media Albums API" />
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/kg" className="text-slate-400 hover:text-slate-600 text-sm">
              {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {bi('Class Albums & Photo Sharing', 'ক্লাস অ্যালবাম ও ফটো শেয়ারিং (Photo Albums)')}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Children photos are shared only with consented guardians. Tagging without consent is strictly prohibited.',
              'শিশুদের ছবি কেবল সম্মতিপ্রাপ্ত অভিভাবকদের সাথেই শেয়ার করা হয়। সম্মতিহীন ছবি ট্যাগিং নিষিদ্ধ।',
            )}
          </p>
        </div>

        <Can permission="kg.media.upload">
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsUploadModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {bi('+ Upload New Album / Photo', '+ নতুন অ্যালবাম / ছবি আপলোড')}
          </Button>
        </Can>
      </div>

      {/* Security Privacy Notice */}
      <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-xl text-xs space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <span>🔒</span>{' '}
          {bi(
            'Media Security & Consent Enforcement Protocol:',
            'মিডিয়া সুরক্ষা ও সম্মতি প্রয়োগ নীতি (Media Security Protocol):',
          )}
        </p>
        <p className="text-blue-800">
          {bi(
            '1. Every photo is stored encrypted in cloud storage.',
            '১. প্রতিটি ছবি ক্লাউড স্টোরেজে এনক্রিপ্টেড সংরক্ষিত হয়।',
          )}
          <br />
          {bi(
            '2. Guardians can only view tagged photos of their own child via short-lived HMAC Signed URLs.',
            '২. অভিভাবক শুধুমাত্র নিজের সন্তানের ট্যাগকৃত ছবি স্বল্পমেয়াদী স্বাক্ষরিত ইউআরএল (HMAC Signed URL) দিয়ে দেখতে পারেন।',
          )}
          <br />
          {bi(
            '3. Students whose guardians withdrew consent are automatically blocked from tagging in the system.',
            '৩. যে সকল শিক্ষার্থীর অভিভাবক সম্মতি প্রত্যাহার করেছেন, সিস্টেমে তাদের ট্যাগ করা স্বয়ংক্রিয়ভাবে ব্লক করা রয়েছে।',
          )}
        </p>
      </div>

      {/* Albums Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {albums.map((album) => {
          const displayTitle = locale === 'bn' ? (album.titleBn ?? album.title) : album.title;
          const displayCaption =
            locale === 'bn' ? (album.captionBn ?? album.caption) : album.caption;
          const displayTaggedNames = album.taggedStudentIds
            ? album.taggedStudentIds
                .map((id) => studentsList.find((s) => s.id === id)?.name)
                .filter((n): n is string => Boolean(n))
            : album.taggedStudentNames;

          return (
            <div
              key={album.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden hover:border-blue-300 transition flex flex-col justify-between"
            >
              <div>
                {/* Photo representation with right-click disabled */}
                <div
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-44 bg-slate-100 flex items-center justify-center relative select-none"
                >
                  <span className="text-4xl text-slate-300">🖼️</span>
                  <span className="absolute bottom-2 right-2 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    {bi(`${album.photoCount} Photos`, `${album.photoCount} টি ছবি`)}
                  </span>
                  <span className="absolute top-2 left-2 bg-blue-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    {album.mediaDate}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{displayTitle}</h3>
                  {displayCaption && (
                    <p className="text-xs text-slate-600 line-clamp-2">{displayCaption}</p>
                  )}

                  <div>
                    <span className="text-[11px] text-slate-500 font-semibold block mb-1">
                      {bi(
                        'Tagged Students (With Consent):',
                        'ট্যাগকৃত শিক্ষার্থী (যাদের সম্মতি রয়েছে):',
                      )}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {displayTaggedNames.map((name, i) => (
                        <span
                          key={i}
                          className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded"
                        >
                          ✓ {name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-xs">
                <span className="text-slate-500 font-mono text-[10px]">
                  {bi('Audit Protected', 'অডিট সুরক্ষিত')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    alert(
                      bi(
                        `Showing details and audit log for album "${displayTitle}"`,
                        `অ্যালবাম "${displayTitle}" বিস্তারিত ও অডিট লগ প্রদর্শিত হচ্ছে`,
                      ),
                    )
                  }
                  className="text-blue-600 hover:underline font-semibold"
                >
                  {bi('View Details →', 'বিস্তারিত দেখুন →')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <KgAlbumUploadModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadSubmit}
          students={studentsList}
        />
      )}
    </div>
  );
}
