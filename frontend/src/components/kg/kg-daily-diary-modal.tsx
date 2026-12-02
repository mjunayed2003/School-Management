'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface DiaryEntryData {
  id?: string | undefined;
  studentId?: string | undefined;
  sectionId?: string | undefined;
  studentName?: string | undefined;
  entryDate: string;
  meals: 'FINISHED_ALL' | 'FINISHED_HALF' | 'LITTLE' | 'REFUSED';
  mealNotes?: string | undefined;
  nap: 'SLEPT_WELL' | 'RESTLESS' | 'DID_NOT_SLEEP';
  napMinutes?: number | undefined;
  mood: 'HAPPY' | 'ACTIVE' | 'CALM' | 'CRYING' | 'TIRED';
  toilet: string;
  activities: string;
  noteToParents?: string | undefined;
  itemsNeeded?: string | undefined;
  isLocked?: boolean | undefined;
}

export interface KgDailyDiaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: DiaryEntryData) => Promise<void> | void;
  initialData?: DiaryEntryData | null;
  sections?: Array<{ id: string; name: string }>;
  students?: Array<{ id: string; name: string; roll: number }>;
}

function getDiaryTemplates(bi: (en: string, bn: string) => string) {
  return [
    {
      id: 'normal',
      name: bi(
        'Regular Class & Play Day',
        'সাধারণ ক্লাস ও রঙিন খেলাধুলা (Regular Day)',
      ),
      meals: 'FINISHED_ALL' as const,
      mealNotes: bi(
        'Finished all fruits and nutritious tiffin.',
        'টিফিনে ফল ও পুষ্টিকর খাবার সম্পূর্ণ শেষ করেছে।',
      ),
      nap: 'SLEPT_WELL' as const,
      napMinutes: 45,
      mood: 'HAPPY' as const,
      toilet: bi(
        'Normally used the washroom 2 times.',
        'স্বাভাবিকভাবে ২ বার ওয়াশরুম ব্যবহার করেছে।',
      ),
      activities: bi(
        'Painting with brush, rhyme recitation, and block building.',
        'রং তুলি দিয়ে ছবি আঁকা, ছড়া আবৃত্তি ও ব্লক বিল্ডিং।',
      ),
      noteToParents: bi(
        'Had great fun playing nicely with everyone in class today.',
        'আজ ক্লাসে সবার সাথে মিলেমিশে অনেক আনন্দ করেছে।',
      ),
      itemsNeeded: '',
    },
    {
      id: 'rainy',
      name: bi(
        'Rainy Day Indoor Activity',
        'বৃষ্টির দিন ও ইনডোর অ্যাক্টিভিটি (Rainy Day Indoor)',
      ),
      meals: 'FINISHED_HALF' as const,
      mealNotes: bi(
        'Ate half the meal and drank water regularly.',
        'অর্ধেক খাবার খেয়েছে, পানি নিয়মিত পান করেছে।',
      ),
      nap: 'SLEPT_WELL' as const,
      napMinutes: 60,
      mood: 'CALM' as const,
      toilet: bi(
        'Regular handwashing and washroom visits were normal.',
        'নিয়মিত হাত ধোয়া ও ওয়াশরুম গমন স্বাভাবিক ছিল।',
      ),
      activities: bi(
        'Making paper boats, storytelling, and solving puzzles.',
        'কাগজের নৌকা বানানো, গল্প বলা এবং পাজল সমাধান।',
      ),
      noteToParents: bi(
        'Was very enthusiastic in indoor games due to the rain.',
        'বৃষ্টির কারণে ইনডোর গেমসে খুব উৎসাহী ছিল।',
      ),
      itemsNeeded: bi(
        'One extra set of dry clothes and socks.',
        'অতিরিক্ত এক সেট শুকনো পোশাক ও মোজা।',
      ),
    },
    {
      id: 'tired',
      name: bi(
        'Low Energy / Needs Care',
        'ক্লান্ত বা শরীর খারাপের দিন (Low Energy / Needs Care)',
      ),
      meals: 'LITTLE' as const,
      mealNotes: bi(
        'Had mild loss of appetite today, but was given lukewarm water.',
        'আজ খাবারে কিছুটা অরুচি ছিল, তবে কুসুম গরম পানি পান করানো হয়েছে।',
      ),
      nap: 'RESTLESS' as const,
      napMinutes: 30,
      mood: 'TIRED' as const,
      toilet: bi(
        'Visited washroom once; kept under close observation.',
        '১ বার ওয়াশরুমে গিয়েছে, সতর্ক নজর রাখা হয়েছে।',
      ),
      activities: bi('Light storytelling and picture viewing.', 'হালকা গল্প শোনা ও ছবি দেখা।'),
      noteToParents: bi(
        'Was a bit tired today; please ensure adequate rest at home.',
        'আজ কিছুটা অলস ছিল, বাসায় ফিরে পর্যাপ্ত বিশ্রাম দিন।',
      ),
      itemsNeeded: bi(
        'Water bottle and light nutritious snacks.',
        'পানীয় বোতল ও পুষ্টিকর হালকা জলখাবার।',
      ),
    },
  ];
}

export function KgDailyDiaryModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  sections,
  students,
}: KgDailyDiaryModalProps) {
  const { bi } = useDashboardI18n();

  const resolvedSections = sections ?? [
    { id: 'sec-play-a', name: bi('Playgroup - Rose (Play-A)', 'প্লে গ্রুপ - গোলাপ (Play-A)') },
    { id: 'sec-nursery-b', name: bi('Nursery - Shapla (Nursery-B)', 'নার্সারি - শাপলা (Nursery-B)') },
  ];

  const resolvedStudents = students ?? [
    { id: 'stu-1', name: bi('Afrin Jahan Mehjabin', 'আফরিন জাহান মেহজাবিন'), roll: 1 },
    { id: 'stu-2', name: bi('Tahmid Hasan Arham', 'তাহমিদ হাসান আরহাম'), roll: 2 },
    { id: 'stu-3', name: bi('Sumaiya Akter', 'সুমাইয়া আক্তার'), roll: 3 },
  ];

  const diaryTemplates = getDiaryTemplates(bi);

  const [targetType, setTargetType] = useState<'section' | 'student'>('student');
  const [sectionId, setSectionId] = useState(
    initialData?.sectionId || resolvedSections[0]?.id || '',
  );
  const [studentId, setStudentId] = useState(
    initialData?.studentId || resolvedStudents[0]?.id || '',
  );
  const [entryDate, setEntryDate] = useState(
    initialData?.entryDate || (new Date().toISOString().split('T')[0] ?? ''),
  );
  const [meals, setMeals] = useState<DiaryEntryData['meals']>(initialData?.meals || 'FINISHED_ALL');
  const [mealNotes, setMealNotes] = useState(initialData?.mealNotes || '');
  const [nap, setNap] = useState<DiaryEntryData['nap']>(initialData?.nap || 'SLEPT_WELL');
  const [napMinutes, setNapMinutes] = useState(initialData?.napMinutes || 45);
  const [mood, setMood] = useState<DiaryEntryData['mood']>(initialData?.mood || 'HAPPY');
  const [toilet, setToilet] = useState(
    () =>
      initialData?.toilet ||
      bi('Normal, used washroom 2 times.', 'স্বাভাবিক, ২ বার ওয়াশরুম ব্যবহার করেছে।'),
  );
  const [activities, setActivities] = useState(
    () =>
      initialData?.activities ||
      bi('Rhyme recitation, block building, and drawing.', 'ছড়া আবৃত্তি, ব্লক বিল্ডিং ও ছবি আঁকা।'),
  );
  const [noteToParents, setNoteToParents] = useState(initialData?.noteToParents || '');
  const [itemsNeeded, setItemsNeeded] = useState(initialData?.itemsNeeded || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = (templateId: string) => {
    const tpl = diaryTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setMeals(tpl.meals);
    setMealNotes(tpl.mealNotes);
    setNap(tpl.nap);
    setNapMinutes(tpl.napMinutes);
    setMood(tpl.mood);
    setToilet(tpl.toilet);
    setActivities(tpl.activities);
    setNoteToParents(tpl.noteToParents);
    setItemsNeeded(tpl.itemsNeeded);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const selectedStudent = resolvedStudents.find((s) => s.id === studentId);
      await onSubmit({
        id: initialData?.id,
        sectionId: targetType === 'section' ? sectionId : undefined,
        studentId: targetType === 'student' ? studentId : undefined,
        studentName: targetType === 'student' ? selectedStudent?.name : undefined,
        entryDate,
        meals,
        mealNotes,
        nap,
        napMinutes: Number(napMinutes),
        mood,
        toilet,
        activities,
        noteToParents,
        itemsNeeded,
      });
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : bi('Failed to save diary entry.', 'ডায়েরি এন্ট্রি সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        initialData?.id
          ? bi('Edit Daily Diary', 'দৈনিক ডায়েরি সম্পাদন (Edit Diary)')
          : bi('New Daily Diary Entry', 'নতুন দৈনিক ডায়েরি এন্ট্রি (Daily Diary)')
      }
      description={bi(
        'Daily care, meals, nap, and developmental activity log for KG & pre-primary children.',
        'কেজি ও প্রাক-প্রাথমিক শিশুদের দৈনিক যত্ন, খাবার, ঘুম ও মনোদৈহিক বিকাশ রেকর্ড।',
      )}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Security & Audit notice */}
        <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded-lg text-xs flex items-center justify-between">
          <span>
            ℹ️ <strong>{bi('Locking & Audit Policy:', 'লকিং ও অডিট নীতি:')}</strong>{' '}
            {bi(
              'Teachers can edit entries up to 24 hours after submission. Afterwards, the entry locks automatically and all changes are logged in the audit trail.',
              'এন্ট্রি সাবমিট করার ২৪ ঘণ্টা পর্যন্ত শিক্ষক এটি সম্পাদন করতে পারবেন। এরপর এন্ট্রি স্বয়ংক্রিয় লক হবে এবং সমস্ত পরিবর্তন অডিট লগে রেকর্ড হবে।',
            )}
          </span>
          <span className="font-semibold text-blue-900 bg-blue-100 px-2 py-0.5 rounded ml-2 whitespace-nowrap">
            Audit Active
          </span>
        </div>

        {/* Templates Selector */}
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {bi(
              '⚡ Select Quick-Fill Template:',
              '⚡ দ্রুত লেখার টেমপ্লেট নির্বাচন করুন (Quick Fill Template):',
            )}
          </label>
          <div className="flex flex-wrap gap-2">
            {diaryTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className="text-xs bg-white border border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 text-slate-700 px-2.5 py-1.5 rounded-md font-medium transition"
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>

        {/* Target and Date Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {bi('Entry Target', 'এন্ট্রির ধরন')}
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTargetType('student')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md border ${
                  targetType === 'student'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {bi('Single Student', 'একক শিক্ষার্থী')}
              </button>
              <button
                type="button"
                onClick={() => setTargetType('section')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md border ${
                  targetType === 'section'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {bi('Whole Section', 'পুরো শাখা')}
              </button>
            </div>
          </div>

          {targetType === 'student' ? (
            <div>
              <Select
                label={bi('Select Student', 'শিক্ষার্থী নির্বাচন')}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                options={resolvedStudents.map((s) => ({
                  value: s.id,
                  label: `${bi(`Roll ${s.roll}`, `রোল ${s.roll}`)} - ${s.name}`,
                }))}
                required
              />
            </div>
          ) : (
            <div>
              <Select
                label={bi('Select Section', 'শাখা নির্বাচন')}
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                options={resolvedSections.map((sec) => ({
                  value: sec.id,
                  label: sec.name,
                }))}
                required
              />
            </div>
          )}

          <div>
            <Input
              label={bi('Date', 'তারিখ')}
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Meals, Nap, and Mood in grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Select
              label={bi('Meals Status', 'খাবারের অবস্থা (Meals)')}
              value={meals}
              onChange={(e) => setMeals(e.target.value as DiaryEntryData['meals'])}
              options={[
                {
                  value: 'FINISHED_ALL',
                  label: bi('Finished All', 'সব খাবার শেষ করেছে (Finished All)'),
                },
                {
                  value: 'FINISHED_HALF',
                  label: bi('Finished Half', 'অর্ধেক খেয়েছে (Finished Half)'),
                },
                {
                  value: 'LITTLE',
                  label: bi('Little Bit', 'খুব অল্প খেয়েছে (Little bit)'),
                },
                {
                  value: 'REFUSED',
                  label: bi('Refused', 'খাবার খেতে অস্বীকৃতি (Refused)'),
                },
              ]}
              required
            />
          </div>

          <div>
            <Select
              label={bi('Nap & Rest', 'ঘুম ও বিশ্রাম (Nap)')}
              value={nap}
              onChange={(e) => setNap(e.target.value as DiaryEntryData['nap'])}
              options={[
                {
                  value: 'SLEPT_WELL',
                  label: bi('Slept Well', 'শান্তিপূর্ণ ঘুম (Slept Well)'),
                },
                {
                  value: 'RESTLESS',
                  label: bi('Restless', 'ছটফট করেছে (Restless)'),
                },
                {
                  value: 'DID_NOT_SLEEP',
                  label: bi('Did Not Sleep', 'ঘুমায়নি (Did Not Sleep)'),
                },
              ]}
              required
            />
            <div className="mt-1">
              <Input
                label={bi('Nap Duration (minutes)', 'ঘুমের সময় (মিনিট)')}
                type="number"
                min="0"
                max="240"
                value={napMinutes}
                onChange={(e) => setNapMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div>
            <Select
              label={bi('Mood', 'মানসিক মেজাজ (Mood)')}
              value={mood}
              onChange={(e) => setMood(e.target.value as DiaryEntryData['mood'])}
              options={[
                { value: 'HAPPY', label: bi('Happy & Cheerful', 'আনন্দিত ও উৎফুল্ল (Happy)') },
                { value: 'ACTIVE', label: bi('Active & Energetic', 'সক্রিয় ও চটপটে (Active)') },
                { value: 'CALM', label: bi('Calm & Steady', 'শান্ত ও স্থির (Calm)') },
                { value: 'CRYING', label: bi('Crying', 'কান্নাকাটি করছিল (Crying)') },
                { value: 'TIRED', label: bi('Tired / Sleepy', 'ক্লান্ত / ঘুমভাব (Tired)') },
              ]}
              required
            />
          </div>
        </div>

        {/* Meal Notes & Toilet */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Input
              label={bi('Meal Notes (e.g., tiffin, water)', 'খাবার সংক্রান্ত মন্তব্য (যেমন: টিফিন, পানি)')}
              value={mealNotes}
              onChange={(e) => setMealNotes(e.target.value)}
              placeholder={bi('Finished all tiffin food...', 'টিফিনের খাবার সম্পূর্ণ শেষ করেছে...')}
            />
          </div>
          <div>
            <Input
              label={bi('Hygiene & Toilet', 'টয়লেট / পরিচ্ছন্নতা (Hygiene & Toilet)')}
              value={toilet}
              onChange={(e) => setToilet(e.target.value)}
              placeholder={bi('Normal, used washroom 2 times...', 'স্বাভাবিক, ২ বার ওয়াশরুমে গিয়েছে...')}
              required
            />
          </div>
        </div>

        {/* Activities */}
        <div>
          <Input
            label={bi("Today's Activities & Learning", 'আজকের কার্যক্রম ও শিক্ষণ (Activities & Learning)')}
            value={activities}
            onChange={(e) => setActivities(e.target.value)}
            placeholder={bi(
              'Rhyme recitation, block building, paper boat crafting...',
              'ছড়া আবৃত্তি, ব্লক বিল্ডিং, কাগজের নৌকা তৈরি...',
            )}
            required
          />
        </div>

        {/* Note to parents and Items needed */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Textarea
              label={bi('Note to Parents', 'অভিভাবকের প্রতি নোট (Note to Parents)')}
              value={noteToParents}
              onChange={(e) => setNoteToParents(e.target.value)}
              rows={2}
              placeholder={bi('Had a wonderful day today...', 'আজ সারাদিন চমৎকার কেটেছে...')}
            />
          </div>
          <div>
            <Textarea
              label={bi('Items Needed from Home', 'বাসা থেকে প্রয়োজনীয় জিনিস (Items Needed from Home)')}
              value={itemsNeeded}
              onChange={(e) => setItemsNeeded(e.target.value)}
              rows={2}
              placeholder={bi(
                'e.g., One extra set of clothes and water bottle tomorrow...',
                'যেমন: কাল এক সেট অতিরিক্ত জামাকাপড় ও পানির বোতল...',
              )}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            {bi('Cancel', 'বাতিল')}
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {bi('Save Diary Entry', 'ডায়েরি সংরক্ষণ করুন')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
