'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { KgDailyDiaryModal, DiaryEntryData } from '@/components/kg/kg-daily-diary-modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface BilingualDiaryEntry extends DiaryEntryData {
  studentNameBn?: string;
  mealNotesBn?: string;
  toiletBn?: string;
  activitiesBn?: string;
  noteToParentsBn?: string;
  itemsNeededBn?: string;
}

export default function KgDiaryPage() {
  const { locale, bi } = useDashboardI18n();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntryData | null>(null);
  const today = new Date().toISOString().split('T')[0] ?? '';
  const [selectedDate, setSelectedDate] = useState(today);

  const [diaryEntries, setDiaryEntries] = useState<BilingualDiaryEntry[]>([
    {
      id: 'entry-1',
      studentId: 'stu-1',
      studentName: 'Afrin Jahan Mehjabin',
      studentNameBn: 'আফরিন জাহান মেহজাবিন',
      entryDate: today,
      meals: 'FINISHED_ALL',
      mealNotes: 'Finished all fruits and biscuits during tiffin.',
      mealNotesBn: 'টিফিনে পুরো ফল ও বিস্কুট শেষ করেছে।',
      nap: 'SLEPT_WELL',
      napMinutes: 50,
      mood: 'HAPPY',
      toilet: 'Normal, used washroom 2 times.',
      toiletBn: 'স্বাভাবিক, ২ বার ওয়াশরুম গিয়েছে।',
      activities: 'Drawing butterflies with paintbrush and reciting Bangla rhymes.',
      activitiesBn: 'রং তুলি দিয়ে প্রজাপতি আঁকা ও বাংলা ছড়া আবৃত্তি।',
      noteToParents: 'Was wonderfully active throughout class today.',
      noteToParentsBn: 'আজ সারা ক্লাসে চমৎকার সক্রিয় ছিল।',
      itemsNeeded: 'Needs 1 extra colorful drawing notebook tomorrow.',
      itemsNeededBn: 'কাল ১টি অতিরিক্ত রঙিন ড্রয়িং খাতা লাগবে।',
    },
    {
      id: 'entry-2',
      studentId: 'stu-2',
      studentName: 'Tahmid Hasan Arham',
      studentNameBn: 'তাহমিদ হাসান আরহাম',
      entryDate: today,
      meals: 'FINISHED_HALF',
      mealNotes: 'Drank water regularly, had mild reluctance toward food.',
      mealNotesBn: 'পানি নিয়মিত খেয়েছে, খাবারে কিছুটা অরুচি ছিল।',
      nap: 'SLEPT_WELL',
      napMinutes: 40,
      mood: 'CALM',
      toilet: 'Used washroom 1 time.',
      toiletBn: '১ বার ওয়াশরুমে গিয়েছে।',
      activities: 'Solving puzzles and building houses with blocks.',
      activitiesBn: 'পাজল সমাধান ও ব্লক দিয়ে ঘর তৈরি।',
      noteToParents: 'Was a bit quiet today.',
      noteToParentsBn: 'আজ কিছুটা শান্ত ছিল।',
    },
  ]);

  const handleSaveDiary = async (data: DiaryEntryData) => {
    if (data.id) {
      setDiaryEntries((prev) => prev.map((item) => (item.id === data.id ? { ...data } : item)));
    } else {
      const newEntry: BilingualDiaryEntry = {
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
            {bi('😊 Happy', '😊 আনন্দিত')}
          </span>
        );
      case 'ACTIVE':
        return (
          <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('⚡ Active', '⚡ সক্রিয়')}
          </span>
        );
      case 'CALM':
        return (
          <span className="bg-slate-100 text-slate-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('🧘 Calm', '🧘 শান্ত')}
          </span>
        );
      case 'CRYING':
        return (
          <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('😢 Crying', '😢 কান্নাকাটি')}
          </span>
        );
      case 'TIRED':
        return (
          <span className="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('😴 Tired', '😴 ক্লান্ত')}
          </span>
        );
      default:
        return null;
    }
  };

  const resolveField = (enVal?: string, bnVal?: string) =>
    locale === 'bn' ? (bnVal ?? enVal) : enVal;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG Daily Diary API" />
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/kg" className="text-slate-400 hover:text-slate-600 text-sm">
              {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {bi('Teacher Daily Diary Entry', 'শিক্ষক দৈনিক ডায়েরি এন্ট্রি')}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Instantly record daily care, meals, naps, and activities for pre-primary students.',
              'প্রাক-প্রাথমিক শিক্ষার্থীদের দৈনিক যত্ন, আহার, ঘুম ও কার্যক্রম তাৎক্ষণিক লিপিবদ্ধ করুন।',
            )}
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
            {bi('+ New Diary Entry', '+ নতুন ডায়েরি এন্ট্রি')}
          </Button>
        </Can>
      </div>

      {/* Date Filter & Fast Selector */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">
            {bi('Filter by Date:', 'তারিখ অনুযায়ী ফিল্টার:')}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs border border-slate-300 rounded px-2.5 py-1 text-slate-700"
          />
        </div>
        <span className="text-xs text-slate-500">
          {bi(`Total Entries: ${diaryEntries.length}`, `মোট এন্ট্রি: ${diaryEntries.length} টি`)}
        </span>
      </div>

      {/* Diary Entries Feed / Table */}
      <div className="space-y-3">
        {diaryEntries.map((entry) => {
          const studentName = resolveField(entry.studentName, entry.studentNameBn);
          const toilet = resolveField(entry.toilet, entry.toiletBn) ?? '';
          const activities = resolveField(entry.activities, entry.activitiesBn) ?? '';
          const noteToParents = resolveField(entry.noteToParents, entry.noteToParentsBn);
          const itemsNeeded = resolveField(entry.itemsNeeded, entry.itemsNeededBn);

          return (
            <div
              key={entry.id}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition space-y-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {studentName || bi('Section-wide General Entry', 'শাখা-ভিত্তিক সাধারণ এন্ট্রি')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {bi(`Date: ${entry.entryDate}`, `তারিখ: ${entry.entryDate}`)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {getMoodBadge(entry.mood)}
                  <Can permission="kg.diary.write">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry({
                          ...entry,
                          studentName,
                          mealNotes: resolveField(entry.mealNotes, entry.mealNotesBn),
                          toilet,
                          activities,
                          noteToParents,
                          itemsNeeded,
                        });
                        setIsModalOpen(true);
                      }}
                      className="text-xs text-blue-600 hover:underline font-semibold"
                    >
                      {bi('Edit', 'সম্পাদন (Edit)')}
                    </button>
                  </Can>
                </div>
              </div>

              {/* Quick Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div>
                  <span className="text-slate-500 font-medium">{bi('Meals:', 'খাবার:')}</span>
                  <p className="font-bold text-slate-800 mt-0.5">{entry.meals}</p>
                </div>
                <div>
                  <span className="text-slate-500 font-medium">{bi('Nap:', 'ঘুম:')}</span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {entry.nap} ({entry.napMinutes} {bi('min', 'মি.')})
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 font-medium">
                    {bi('Toilet / Hygiene:', 'টয়লেট / পরিচ্ছন্নতা:')}
                  </span>
                  <p className="font-medium text-slate-800 mt-0.5">{toilet}</p>
                </div>
              </div>

              {/* Activities & Notes */}
              <div className="text-xs space-y-1">
                <p>
                  <strong>{bi("Today's Activities:", 'আজকের কার্যক্রম:')}</strong>{' '}
                  <span className="text-slate-700">{activities}</span>
                </p>
                {noteToParents && (
                  <p>
                    <strong>{bi('Note to Parents:', 'অভিভাবকের প্রতি নোট:')}</strong>{' '}
                    <span className="text-slate-700">{noteToParents}</span>
                  </p>
                )}
                {itemsNeeded && (
                  <p className="text-amber-800 font-medium">
                    <strong>{bi('Items Needed from Home:', 'বাসা থেকে দরকার:')}</strong>{' '}
                    {itemsNeeded}
                  </p>
                )}
              </div>
            </div>
          );
        })}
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
