'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { KgDailyDiaryModal, DiaryEntryData } from '@/components/kg/kg-daily-diary-modal';

export default function KgDiaryPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntryData | null>(null);
  const today = new Date().toISOString().split('T')[0] ?? '';
  const [selectedDate, setSelectedDate] = useState(today);

  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryData[]>([
    {
      id: 'entry-1',
      studentId: 'stu-1',
      studentName: 'আফরিন জাহান মেহজাবিন',
      entryDate: today,
      meals: 'FINISHED_ALL',
      mealNotes: 'টিফিনে পুরো ফল ও বিস্কুট শেষ করেছে।',
      nap: 'SLEPT_WELL',
      napMinutes: 50,
      mood: 'HAPPY',
      toilet: 'স্বাভাবিক, ২ বার ওয়াশরুম গিয়েছে।',
      activities: 'রং তুলি দিয়ে প্রজাপতি আঁকা ও বাংলা ছড়া আবৃত্তি।',
      noteToParents: 'আজ সারা ক্লাসে চমৎকার সক্রিয় ছিল।',
      itemsNeeded: 'কাল ১টি অতিরিক্ত রঙিন ড্রয়িং খাতা লাগবে।',
    },
    {
      id: 'entry-2',
      studentId: 'stu-2',
      studentName: 'তাহমিদ হাসান আরহাম',
      entryDate: today,
      meals: 'FINISHED_HALF',
      mealNotes: 'পানি নিয়মিত খেয়েছে, খাবারে কিছুটা অরুচি ছিল।',
      nap: 'SLEPT_WELL',
      napMinutes: 40,
      mood: 'CALM',
      toilet: '১ বার ওয়াশরুমে গিয়েছে।',
      activities: 'পাজল সমাধান ও ব্লক দিয়ে ঘর তৈরি।',
      noteToParents: 'আজ কিছুটা শান্ত ছিল।',
    },
  ]);

  const handleSaveDiary = async (data: DiaryEntryData) => {
    if (data.id) {
      setDiaryEntries((prev) => prev.map((item) => (item.id === data.id ? data : item)));
    } else {
      const newEntry: DiaryEntryData = {
        ...data,
        id: `entry-${Date.now()}`,
      };
      setDiaryEntries((prev) => [newEntry, ...prev]);
    }
  };

  const getMoodBadge = (mood: DiaryEntryData['mood']) => {
    switch (mood) {
      case 'HAPPY':
        return (
          <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded font-bold">
            😊 আনন্দিত
          </span>
        );
      case 'ACTIVE':
        return (
          <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded font-bold">
            ⚡ সক্রিয়
          </span>
        );
      case 'CALM':
        return (
          <span className="bg-slate-100 text-slate-800 text-xs px-2 py-0.5 rounded font-bold">
            🧘 শান্ত
          </span>
        );
      case 'CRYING':
        return (
          <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded font-bold">
            😢 কান্নাকাটি
          </span>
        );
      case 'TIRED':
        return (
          <span className="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded font-bold">
            😴 ক্লান্ত
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/kg" className="text-slate-400 hover:text-slate-600 text-sm">
              কেজি ড্যাশবোর্ড
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              শিক্ষক দৈনিক ডায়েরি এন্ট্রি
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            প্রাক-প্রাথমিক শিক্ষার্থীদের দৈনিক যত্ন, আহার, ঘুম ও কার্যক্রম তাৎক্ষণিক লিপিবদ্ধ করুন।
          </p>
        </div>

        <Can permission="kg.diary.write">
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setEditingEntry(null);
              setIsModalOpen(true);
            }}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            + নতুন ডায়েরি এন্ট্রি
          </Button>
        </Can>
      </div>

      {/* Date Filter & Fast Selector */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">তারিখ অনুযায়ী ফিল্টার:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs border border-slate-300 rounded px-2.5 py-1 text-slate-700"
          />
        </div>
        <span className="text-xs text-slate-500">মোট এন্ট্রি: {diaryEntries.length} টি</span>
      </div>

      {/* Diary Entries Feed / Table */}
      <div className="space-y-3">
        {diaryEntries.map((entry) => (
          <div
            key={entry.id}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition space-y-3"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {entry.studentName || 'শাখা-ভিত্তিক সাধারণ এন্ট্রি'}
                </h3>
                <p className="text-xs text-slate-500">তারিখ: {entry.entryDate}</p>
              </div>

              <div className="flex items-center gap-2">
                {getMoodBadge(entry.mood)}
                <Can permission="kg.diary.write">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEntry(entry);
                      setIsModalOpen(true);
                    }}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    সম্পাদন (Edit)
                  </button>
                </Can>
              </div>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <div>
                <span className="text-slate-500 font-medium">খাবার:</span>
                <p className="font-bold text-slate-800 mt-0.5">{entry.meals}</p>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ঘুম:</span>
                <p className="font-bold text-slate-800 mt-0.5">
                  {entry.nap} ({entry.napMinutes} মি.)
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 font-medium">টয়লেট / পরিচ্ছন্নতা:</span>
                <p className="font-medium text-slate-800 mt-0.5">{entry.toilet}</p>
              </div>
            </div>

            {/* Activities & Notes */}
            <div className="text-xs space-y-1">
              <p>
                <strong>আজকের কার্যক্রম:</strong>{' '}
                <span className="text-slate-700">{entry.activities}</span>
              </p>
              {entry.noteToParents && (
                <p>
                  <strong>অভিভাবকের প্রতি নোট:</strong>{' '}
                  <span className="text-slate-700">{entry.noteToParents}</span>
                </p>
              )}
              {entry.itemsNeeded && (
                <p className="text-amber-800 font-medium">
                  <strong>বাসা থেকে দরকার:</strong> {entry.itemsNeeded}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <KgDailyDiaryModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleSaveDiary}
          initialData={editingEntry}
        />
      )}
    </div>
  );
}
