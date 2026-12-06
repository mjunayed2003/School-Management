'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button, Input, Select, Textarea } from '@/components/ui/index';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface SectionOption {
  id: string;
  name: string;
  levelName?: string;
}

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

interface DiaryEntryRecord {
  id: string;
  sectionId: string;
  studentId?: string | null;
  entryDate: string;
  mood?: string | null;
  meals?: { breakfast?: string; lunch?: string; snacks?: string } | null;
  nap?: { durationMinutes?: number; quality?: string } | null;
  toilet?: { pottyCount?: number; notes?: string } | null;
  activities?: string[] | null;
  noteToParents?: string | null;
  itemsNeeded?: string | null;
  student?: { nameBn?: string; nameEn?: string } | null;
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function KgDiaryPage() {
  const { bi } = useDashboardI18n();
  const today = new Date().toISOString().split('T')[0] ?? '';

  const [selectedDate, setSelectedDate] = useState(today);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [entries, setEntries] = useState<DiaryEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create form state
  const [sectionId, setSectionId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [mood, setMood] = useState('HAPPY');
  const [snacks, setSnacks] = useState('');
  const [napMinutes, setNapMinutes] = useState('45');
  const [napQuality, setNapQuality] = useState<'RESTFUL' | 'RESTLESS' | 'DID_NOT_SLEEP'>('RESTFUL');
  const [toiletNotes, setToiletNotes] = useState('');
  const [activitiesText, setActivitiesText] = useState('');
  const [noteToParents, setNoteToParents] = useState('');
  const [itemsNeeded, setItemsNeeded] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [diaryRes, levelsRes, stuRes] = await Promise.all([
        apiClient.get<unknown>(`/api/v1/kg/diary?entryDate=${encodeURIComponent(selectedDate)}`),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/students?limit=100').catch(() => []),
      ]);

      setEntries(unwrapArray<DiaryEntryRecord>(diaryRes));
      setStudents(unwrapArray<StudentOption>(stuRes));

      const levels = unwrapArray<{
        id: string;
        name: string;
        sections?: { id: string; name: string }[];
      }>(levelsRes);
      const flatSections: SectionOption[] = [];
      for (const lvl of levels) {
        if (Array.isArray(lvl.sections)) {
          for (const sec of lvl.sections) {
            flatSections.push({ id: sec.id, name: sec.name, levelName: lvl.name });
          }
        }
      }
      setSections(flatSections);
      if (flatSections.length > 0 && !sectionId) {
        setSectionId(flatSections[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load KG daily diary');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, sectionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId) {
      setError(bi('Please select a class section.', 'অনুগ্রহ করে একটি সেকশন নির্বাচন করুন।'));
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const activities = activitiesText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

      const payload: Record<string, unknown> = {
        sectionId,
        entryDate: selectedDate,
        mood,
        meals: snacks.trim() ? { snacks: snacks.trim() } : undefined,
        nap: {
          durationMinutes: Number(napMinutes) || 0,
          quality: napQuality,
        },
        toilet: toiletNotes.trim() ? { notes: toiletNotes.trim() } : undefined,
        ...(studentId ? { studentId } : {}),
        ...(activities.length > 0 ? { activities } : {}),
        ...(noteToParents.trim() ? { noteToParents: noteToParents.trim() } : {}),
        ...(itemsNeeded.trim() ? { itemsNeeded: itemsNeeded.trim() } : {}),
      };

      await apiClient.post('/api/v1/kg/diary', payload);
      setFeedback(
        bi('Daily diary entry saved successfully!', 'দৈনিক ডায়েরি সফলভাবে সংরক্ষণ হয়েছে!'),
      );
      setSnacks('');
      setToiletNotes('');
      setActivitiesText('');
      setNoteToParents('');
      setItemsNeeded('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save diary entry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/diary" label="KG Daily Diary API" />

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/dashboard/kg" className="hover:text-slate-700">
              {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">
              {bi('Daily Diary', 'দৈনিক ডায়েরি')}
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1">
            {bi('KG Daily Diary Register', 'কেজি দৈনিক ডায়েরি রেজিস্টার')}
          </h1>
        </div>
        <div className="w-52">
          <Input
            label={bi('Diary Date', 'ডায়েরির তারিখ')}
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      <Can permission="kg.diary.write">
        <form
          onSubmit={(e) => void handleCreateEntry(e)}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Add Daily Diary Entry', 'নতুন দৈনিক ডায়েরি এন্ট্রি')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Select
              label={bi('Class Section *', 'শ্রেণি ও সেকশন *')}
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Section --', '-- সেকশন নির্বাচন করুন --'), value: '' },
                ...sections.map((s) => ({
                  value: s.id,
                  label: s.levelName ? `${s.levelName} - ${s.name}` : s.name,
                })),
              ]}
            />
            <Select
              label={bi('Student (Optional for Whole Class)', 'শিক্ষার্থী (ঐচ্ছিক)')}
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              options={[
                { label: bi('Whole Section', 'সম্পূর্ণ সেকশন'), value: '' },
                ...students.map((s) => ({
                  value: s.id,
                  label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
                })),
              ]}
            />
            <Select
              label={bi('Mood', 'মেজাজ (Mood)')}
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              options={[
                { label: bi('😊 Happy', '😊 আনন্দিত'), value: 'HAPPY' },
                { label: bi('⚡ Active', '⚡ সক্রিয়'), value: 'ACTIVE' },
                { label: bi('🧘 Calm', '🧘 শান্ত'), value: 'CALM' },
                { label: bi('😢 Crying', '😢 কান্নাকাটি'), value: 'CRYING' },
                { label: bi('😴 Tired', '😴 ক্লান্ত'), value: 'TIRED' },
              ]}
            />
            <Select
              label={bi('Nap Quality', 'ঘুমের মান')}
              value={napQuality}
              onChange={(e) =>
                setNapQuality(e.target.value as 'RESTFUL' | 'RESTLESS' | 'DID_NOT_SLEEP')
              }
              options={[
                { label: bi('Restful', 'ভালো ঘুম হয়েছে'), value: 'RESTFUL' },
                { label: bi('Restless', 'অস্বস্তিকর ঘুম'), value: 'RESTLESS' },
                { label: bi('Did Not Sleep', 'ঘুমায়নি'), value: 'DID_NOT_SLEEP' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={bi('Meals / Tiffin Notes', 'খাবার / টিফিনের বিবরণ')}
              placeholder={bi('e.g., Finished fruits and biscuits', 'যেমন: ফল ও বিস্কুট শেষ করেছে')}
              value={snacks}
              onChange={(e) => setSnacks(e.target.value)}
            />
            <Input
              label={bi('Nap Duration (Minutes)', 'ঘুমের সময়কাল (মিনিট)')}
              type="number"
              min={0}
              max={600}
              value={napMinutes}
              onChange={(e) => setNapMinutes(e.target.value)}
            />
            <Input
              label={bi('Toilet / Hygiene Notes', 'টয়লেট / পরিচ্ছন্নতা নোট')}
              placeholder={bi('e.g., Normal, 2 times', 'যেমন: স্বাভাবিক, ২ বার')}
              value={toiletNotes}
              onChange={(e) => setToiletNotes(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={bi('Activities (Comma Separated)', 'কার্যক্রম (কমা দিয়ে লিখুন)')}
              placeholder={bi('Drawing, Rhymes, Puzzle', 'ছবি আঁকা, ছড়া, পাজল')}
              value={activitiesText}
              onChange={(e) => setActivitiesText(e.target.value)}
            />
            <Input
              label={bi('Items Needed Tomorrow', 'আগামীকালের প্রয়োজনীয় সামগ্রী')}
              placeholder={bi('e.g., Drawing book', 'যেমন: ড্রয়িং খাতা')}
              value={itemsNeeded}
              onChange={(e) => setItemsNeeded(e.target.value)}
            />
            <Textarea
              label={bi('Note to Parents', 'অভিভাবকের প্রতি বার্তা')}
              value={noteToParents}
              onChange={(e) => setNoteToParents(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : bi('Save Daily Diary', 'দৈনিক ডায়েরি সংরক্ষণ করুন')}
            </Button>
          </div>
        </form>
      </Can>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            {bi(`Diary Entries (${entries.length})`, `ডায়েরি এন্ট্রিসমূহ (${entries.length})`)}
          </h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {bi('Loading diary entries...', 'ডায়েরি লোড হচ্ছে...')}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi('No diary entries recorded for this date.', 'এই তারিখে কোনো ডায়েরি এন্ট্রি নেই।')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <div key={entry.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">
                    {entry.student?.nameBn ||
                      entry.student?.nameEn ||
                      bi('Whole Section', 'সম্পূর্ণ সেকশন')}
                  </p>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-amber-100 text-amber-800">
                    {entry.mood || 'NORMAL'}
                  </span>
                </div>
                {entry.meals?.snacks && (
                  <p className="text-xs text-slate-700">
                    <strong>{bi('Meals:', 'খাবার:')}</strong> {entry.meals.snacks}
                  </p>
                )}
                {entry.noteToParents && (
                  <p className="text-xs text-slate-700">
                    <strong>{bi('Note to Parents:', 'অভিভাবকের নোট:')}</strong>{' '}
                    {entry.noteToParents}
                  </p>
                )}
                {entry.itemsNeeded && (
                  <p className="text-xs text-amber-800">
                    <strong>{bi('Items Needed:', 'প্রয়োজনীয় সামগ্রী:')}</strong> {entry.itemsNeeded}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
