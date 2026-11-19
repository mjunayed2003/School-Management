'use client';

import React, { useState } from 'react';
import { Can } from '../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../components/ui';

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
  const [viewMode, setViewMode] = useState<'MONTH' | 'LIST'>('MONTH');
  const [showHijri, setShowHijri] = useState(true);

  const [events, setEvents] = useState<CalendarEventItem[]>([
    {
      id: 'ev-01',
      title: 'বার্ষিক পরীক্ষা ২০২৬ শুরু',
      category: 'EXAM',
      startDate: '2026-11-25',
      endDate: '2026-12-10',
      location: 'প্রধান একাডেমি ভবন',
      description: '১ম থেকে ১০ম শ্রেণির শিক্ষার্থীদের চূড়ান্ত মূল্যায়ন পরীক্ষা।',
      hijriDateStr: '১৫ জুমাদাল উলা ১৪৪৮ হিজরি',
      requiresRsvp: false,
      attendingCount: 0,
    },
    {
      id: 'ev-02',
      title: 'অভিভাবক-শিক্ষক মতবিনিময় সভা (Parent-Teacher Meeting)',
      category: 'MEETING',
      startDate: '2026-11-20',
      location: 'স্কুল অডিটোরিয়াম',
      description: 'শিক্ষার্থীদের অর্ধবার্ষিক মূল্যায়ন ও অগ্রগতির খতিয়ান উপস্থাপন।',
      hijriDateStr: '১০ জুমাদাল উলা ১৪৪৮ হিজরি',
      requiresRsvp: true,
      attendingCount: 165,
    },
    {
      id: 'ev-03',
      title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস',
      category: 'HOLIDAY',
      startDate: '2026-02-21',
      description: 'জাতীয় শোক ও ছুটির দিন। ক্যাম্পাসে জাতীয় পতাকা উত্তোলন ও প্রভাতফেরী।',
      hijriDateStr: '৩ শাবান ১৪৪৭ হিজরি',
      requiresRsvp: false,
      attendingCount: 0,
    },
    {
      id: 'ev-04',
      title: 'বার্ষিক আন্তঃস্কুল বিজ্ঞান ও গণিত মেলা',
      category: 'CULTURAL',
      startDate: '2026-11-28',
      location: 'স্কুল খেলার মাঠ ও ল্যাব',
      description: 'শিক্ষার্থীদের রোবটিক্স, পরিবেশবান্ধব প্রযুক্তি ও প্রজেক্ট প্রদর্শনী।',
      hijriDateStr: '১৮ জুমাদাল উলা ১৪৪৮ হিজরি',
      requiresRsvp: true,
      attendingCount: 88,
    },
  ]);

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
      hijriDateStr: '১৪৪৮ হিজরি',
      requiresRsvp: newRsvp,
      attendingCount: 0,
    };

    setEvents([...events, created]);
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
            প্রাতিষ্ঠানিক ইভেন্ট ও ক্যালেন্ডার (Event & Academic Calendar)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            একাডেমিক দিনপঞ্জি, পরীক্ষা, সভা, ছুটি ও হিজরি তারিখ রূপান্তরসহ সার্বিক ইভেন্ট ব্যবস্থাপনা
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
            <span>🌙 হিজরি তারিখ {showHijri ? 'চালু' : 'বন্ধ'}</span>
          </button>

          <Can permission="event.manage">
            <Button type="button" onClick={() => setIsModalOpen(true)}>
              + নতুন ইভেন্ট যোগ করুন
            </Button>
          </Can>
        </div>
      </div>

      {/* Calendar Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-slate-900">নভেম্বর ২০২৬</span>
          {showHijri && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              জুমাদাল উলা ১৪৪৮ হিজরি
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
              মাসিক গ্রিড
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              তালিকা ভিউ ({events.length})
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1: MONTH GRID */}
      {viewMode === 'MONTH' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold text-slate-600 py-2.5">
            <div>রবি</div>
            <div>সোম</div>
            <div>মঙ্গল</div>
            <div>বুধ</div>
            <div>বৃহস্পতি</div>
            <div className="text-rose-600">শুক্র</div>
            <div className="text-amber-600">শনি</div>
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
                  <div className="text-xs text-slate-400">📍 স্থান: {ev.location}</div>
                )}
              </div>

              {ev.requiresRsvp && (
                <div className="text-right shrink-0 bg-indigo-50/70 p-3 rounded-xl border border-indigo-100 text-xs">
                  <span className="text-[11px] text-indigo-800 font-bold uppercase block">
                    অংশগ্রহণ নিশ্চিতকরণ (RSVP)
                  </span>
                  <span className="text-base font-extrabold text-indigo-900">
                    {ev.attendingCount} জন
                  </span>
                  <span className="text-slate-500 text-[11px] block">উপস্থিত থাকবেন জানিয়েছেন</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Event Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="নতুন ইভেন্ট যোগ করুন">
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <Input
            label="ইভেন্টের শিরোনাম"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="উদাঃ অর্ধবার্ষিক পরীক্ষা শুরু"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="ক্যাটেগরি"
              value={newCategory}
              onChange={(e) =>
                setNewCategory(
                  e.target.value as
                    'ACADEMIC' | 'EXAM' | 'HOLIDAY' | 'MEETING' | 'SPORTS' | 'CULTURAL',
                )
              }
              options={[
                { value: 'ACADEMIC', label: 'একাডেমিক' },
                { value: 'EXAM', label: 'পরীক্ষা' },
                { value: 'HOLIDAY', label: 'ছুটি' },
                { value: 'MEETING', label: 'অভিভাবক সভা / মিটিং' },
                { value: 'SPORTS', label: 'ক্রীড়া প্রতিযোগিতা' },
                { value: 'CULTURAL', label: 'সাংস্কৃতিক অনুষ্ঠান' },
              ]}
            />
            <Input
              label="তারিখ"
              type="date"
              value={newStartDate}
              onChange={(e) => setNewStartDate(e.target.value)}
              required
            />
          </div>

          <Input
            label="স্থান (Location)"
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder="উদাঃ স্কুল মিলনায়তন"
          />

          <Textarea
            label="বিস্তারিত বিবরণ"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="ইভেন্টের উদ্দেশ্য ও নির্দেশনাবলি..."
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
              অভিভাবকদের জন্য আরএসভিপি (RSVP Confirmation) বাধ্যতামূলক করুন
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              বাতিল
            </Button>
            <Button type="submit">সংরক্ষণ করুন</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
