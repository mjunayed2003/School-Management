'use client';

import React, { useMemo, useState } from 'react';
import { Can } from '../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface CalendarEventItem {
  id: string;
  title: string;
  category: 'ACADEMIC' | 'HOLIDAY' | 'EXAM' | 'MEETING' | 'SPORTS' | 'CULTURAL';
  startDate: string;
  endDate?: string | undefined;
  location?: string | undefined;
  description: string;
  hijriDateStr?: string | undefined;
  requiresRsvp: boolean;
  attendingCount: number;
}

export default function EventsCalendarStaffPage() {
  const { bi } = useDashboardI18n();
  const [viewMode, setViewMode] = useState<'MONTH' | 'LIST'>('MONTH');
  const [showHijri, setShowHijri] = useState(true);

  const defaultEvents = useMemo<CalendarEventItem[]>(
    () => [
      {
        id: 'ev-01',
        title: bi('Annual Exam 2026 Begins', 'বার্ষিক পরীক্ষা ২০২৬ শুরু'),
        category: 'EXAM',
        startDate: '2026-11-25',
        endDate: '2026-12-10',
        location: bi('Main Academic Building', 'প্রধান একাডেমি ভবন'),
        description: bi(
          'Final assessment examination for students of Class 1 to Class 10.',
          '১ম থেকে ১০ম শ্রেণির শিক্ষার্থীদের চূড়ান্ত মূল্যায়ন পরীক্ষা।',
        ),
        hijriDateStr: bi('15 Jumada al-Ula 1448 AH', '১৫ জুমাদাল উলা ১৪৪৮ হিজরি'),
        requiresRsvp: false,
        attendingCount: 0,
      },
      {
        id: 'ev-02',
        title: bi(
          'Parent-Teacher Meeting',
          'অভিভাবক-শিক্ষক মতবিনিময় সভা (Parent-Teacher Meeting)',
        ),
        category: 'MEETING',
        startDate: '2026-11-20',
        location: bi('School Auditorium', 'স্কুল অডিটোরিয়াম'),
        description: bi(
          'Presentation of students half-yearly evaluation and progress report.',
          'শিক্ষার্থীদের অর্ধবার্ষিক মূল্যায়ন ও অগ্রগতির খতিয়ান উপস্থাপন।',
        ),
        hijriDateStr: bi('10 Jumada al-Ula 1448 AH', '১০ জুমাদাল উলা ১৪৪৮ হিজরি'),
        requiresRsvp: true,
        attendingCount: 165,
      },
      {
        id: 'ev-03',
        title: bi(
          'Shaheed Day & International Mother Language Day',
          'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস',
        ),
        category: 'HOLIDAY',
        startDate: '2026-02-21',
        description: bi(
          'National mourning day and public holiday. National flag hoisting and morning procession on campus.',
          'জাতীয় শোক ও ছুটির দিন। ক্যাম্পাসে জাতীয় পতাকা উত্তোলন ও প্রভাতফেরী।',
        ),
        hijriDateStr: bi('3 Shaban 1447 AH', '৩ শাবান ১৪৪৭ হিজরি'),
        requiresRsvp: false,
        attendingCount: 0,
      },
      {
        id: 'ev-04',
        title: bi(
          'Annual Inter-School Science & Math Fair',
          'বার্ষিক আন্তঃস্কুল বিজ্ঞান ও গণিত মেলা',
        ),
        category: 'CULTURAL',
        startDate: '2026-11-28',
        location: bi('School Playground & Lab', 'স্কুল খেলার মাঠ ও ল্যাব'),
        description: bi(
          'Student showcase on robotics, eco-friendly technology, and science projects.',
          'শিক্ষার্থীদের রোবটিক্স, পরিবেশবান্ধব প্রযুক্তি ও প্রজেক্ট প্রদর্শনী।',
        ),
        hijriDateStr: bi('18 Jumada al-Ula 1448 AH', '১৮ জুমাদাল উলা ১৪৪৮ হিজরি'),
        requiresRsvp: true,
        attendingCount: 88,
      },
    ],
    [bi],
  );

  const [customEvents, setCustomEvents] = useState<CalendarEventItem[]>([]);
  const events = useMemo(() => [...defaultEvents, ...customEvents], [defaultEvents, customEvents]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<CalendarEventItem['category']>('ACADEMIC');
  const [newStartDate, setNewStartDate] = useState('2026-11-25');
  const [newLocation, setNewLocation] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newRsvp, setNewRsvp] = useState(false);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const created: CalendarEventItem = {
      id: `ev-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      startDate: newStartDate,
      location: newLocation.trim() || undefined,
      description: newDesc.trim(),
      hijriDateStr: bi('1448 AH', '১৪৪৮ হিজরি'),
      requiresRsvp: newRsvp,
      attendingCount: 0,
    };

    setCustomEvents((prev) => [...prev, created]);
    setIsModalOpen(false);
    setNewTitle('');
    setNewDesc('');
  };

  const daysInMonth = Array.from({ length: 30 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              'Institutional Events & Academic Calendar',
              'প্রাতিষ্ঠানিক ইভেন্ট ও ক্যালেন্ডার (Event & Academic Calendar)',
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Comprehensive event management with academic calendar, exams, meetings, holidays, and Hijri date conversion',
              'একাডেমিক দিনপঞ্জি, পরীক্ষা, সভা, ছুটি ও হিজরি তারিখ রূপান্তরসহ সার্বিক ইভেন্ট ব্যবস্থাপনা',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Hijri Toggle */}
          <button
            type="button"
            onClick={() => setShowHijri(!showHijri)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
              showHijri
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>
              {showHijri
                ? bi('🌙 Hijri Date On', '🌙 হিজরি তারিখ চালু')
                : bi('🌙 Hijri Date Off', '🌙 হিজরি তারিখ বন্ধ')}
            </span>
          </button>

          <Can permission="event.manage">
            <Button type="button" onClick={() => setIsModalOpen(true)}>
              {bi('+ Add New Event', '+ নতুন ইভেন্ট যোগ করুন')}
            </Button>
          </Can>
        </div>
      </div>

      {/* Calendar Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-slate-900">
            {bi('November 2026', 'নভেম্বর ২০২৬')}
          </span>
          {showHijri && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              {bi('Jumada al-Ula 1448 AH', 'জুমাদাল উলা ১৪৪৮ হিজরি')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-0.5 border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                viewMode === 'MONTH' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              {bi('Month Grid', 'মাসিক গ্রিড')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              {bi(`List View (${events.length})`, `তালিকা ভিউ (${events.length})`)}
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1: MONTH GRID */}
      {viewMode === 'MONTH' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold text-slate-600 py-2.5">
            <div>{bi('Sun', 'রবি')}</div>
            <div>{bi('Mon', 'সোম')}</div>
            <div>{bi('Tue', 'মঙ্গল')}</div>
            <div>{bi('Wed', 'বুধ')}</div>
            <div>{bi('Thu', 'বৃহস্পতি')}</div>
            <div className="text-rose-600">{bi('Fri', 'শুক্র')}</div>
            <div className="text-amber-600">{bi('Sat', 'শনি')}</div>
          </div>

          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 text-xs min-h-[460px]">
            {daysInMonth.map((day) => {
              const dayStr = `2026-11-${String(day).padStart(2, '0')}`;
              const dayEvents = events.filter((e) => e.startDate.startsWith(dayStr));

              return (
                <div
                  key={day}
                  className="p-2 min-h-[90px] flex flex-col justify-between hover:bg-slate-50/50"
                >
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-slate-800">{day}</span>
                    {showHijri && (
                      <span className="text-[10px] text-emerald-600 font-medium">
                        {((day + 5) % 30) + 1}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold truncate ${
                          ev.category === 'EXAM'
                            ? 'bg-rose-50 text-rose-700'
                            : ev.category === 'MEETING'
                              ? 'bg-indigo-50 text-indigo-700'
                              : ev.category === 'HOLIDAY'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                        }`}
                        title={ev.title}
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: LIST VIEW */}
      {viewMode === 'LIST' && (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      ev.category === 'EXAM'
                        ? 'bg-rose-50 text-rose-700'
                        : ev.category === 'MEETING'
                          ? 'bg-indigo-50 text-indigo-700'
                          : ev.category === 'HOLIDAY'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {ev.category}
                  </span>
                  <span className="font-semibold text-slate-800">{ev.startDate}</span>
                  {showHijri && ev.hijriDateStr && (
                    <span className="text-emerald-700 font-medium">({ev.hijriDateStr})</span>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900">{ev.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                {ev.location && (
                  <div className="text-xs text-slate-400">
                    {bi('📍 Location:', '📍 স্থান:')} {ev.location}
                  </div>
                )}
              </div>

              {ev.requiresRsvp && (
                <div className="text-right shrink-0 bg-indigo-50/70 p-3 rounded-xl border border-indigo-100 text-xs">
                  <span className="text-[11px] text-indigo-800 font-bold uppercase block">
                    {bi('RSVP Confirmation', 'অংশগ্রহণ নিশ্চিতকরণ (RSVP)')}
                  </span>
                  <span className="text-base font-extrabold text-indigo-900">
                    {bi(`${ev.attendingCount} attending`, `${ev.attendingCount} জন`)}
                  </span>
                  <span className="text-slate-500 text-[11px] block">
                    {bi('Confirmed attendance', 'উপস্থিত থাকবেন জানিয়েছেন')}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Event Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={bi('Add New Event', 'নতুন ইভেন্ট যোগ করুন')}
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <Input
            label={bi('Event Title', 'ইভেন্টের শিরোনাম')}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={bi('e.g., Half-Yearly Exam Starts', 'উদাঃ অর্ধবার্ষিক পরীক্ষা শুরু')}
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label={bi('Category', 'ক্যাটেগরি')}
              value={newCategory}
              onChange={(e) =>
                setNewCategory(
                  e.target.value as
                    | 'ACADEMIC'
                    | 'EXAM'
                    | 'HOLIDAY'
                    | 'MEETING'
                    | 'SPORTS'
                    | 'CULTURAL',
                )
              }
              options={[
                { value: 'ACADEMIC', label: bi('Academic', 'একাডেমিক') },
                { value: 'EXAM', label: bi('Examination', 'পরীক্ষা') },
                { value: 'HOLIDAY', label: bi('Holiday', 'ছুটি') },
                {
                  value: 'MEETING',
                  label: bi('Parent Meeting / Conference', 'অভিভাবক সভা / মিটিং'),
                },
                { value: 'SPORTS', label: bi('Sports Competition', 'ক্রীড়া প্রতিযোগিতা') },
                { value: 'CULTURAL', label: bi('Cultural Program', 'সাংস্কৃতিক অনুষ্ঠান') },
              ]}
            />
            <Input
              label={bi('Date', 'তারিখ')}
              type="date"
              value={newStartDate}
              onChange={(e) => setNewStartDate(e.target.value)}
              required
            />
          </div>

          <Input
            label={bi('Location', 'স্থান (Location)')}
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder={bi('e.g., School Auditorium', 'উদাঃ স্কুল মিলনায়তন')}
          />

          <Textarea
            label={bi('Detailed Description', 'বিস্তারিত বিবরণ')}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={bi('Event purpose and instructions...', 'ইভেন্টের উদ্দেশ্য ও নির্দেশনাবলি...')}
            rows={3}
          />

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="newRsvp"
              checked={newRsvp}
              onChange={(e) => setNewRsvp(e.target.checked)}
              className="rounded text-brand-primary"
            />
            <label htmlFor="newRsvp" className="text-xs font-semibold text-slate-700">
              {bi(
                'Require RSVP confirmation for guardians',
                'অভিভাবকদের জন্য আরএসভিপি (RSVP Confirmation) বাধ্যতামূলক করুন',
              )}
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="submit">{bi('Save Event', 'সংরক্ষণ করুন')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
