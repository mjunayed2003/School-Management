'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';

interface CalendarEventItem {
  id: string;
  title: string;
  category: 'ACADEMIC' | 'HOLIDAY' | 'EXAM' | 'MEETING';
  startDate: string;
  endDate?: string;
  hijriDate?: string;
  location?: string;
  description: string;
  rsvpRequired?: boolean;
  myRsvp?: 'GOING' | 'NOT_GOING';
}

export default function PortalCalendarPage() {
  const [showHijri, setShowHijri] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  // iCal subscription state
  const [showIcalModal, setShowIcalModal] = useState(false);
  const [icalToken, setIcalToken] = useState('cal_tok_sec_89df7a2b918f');
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const [events, setEvents] = useState<CalendarEventItem[]>([
    {
      id: 'ev-1',
      title: 'বার্ষিক পরীক্ষা ২০২৬ সূচনা',
      category: 'EXAM',
      startDate: '২০২৬-১১-২৫',
      endDate: '২০২৬-১২-১০',
      hijriDate: '১৫ জুমাদাল উলা ১৪৪৮',
      location: 'প্রধান ক্যাম্পাস পরীক্ষা হল',
      description: '১ম থেকে ১০ম শ্রেণির সকল বিষয়ের চূড়ান্ত মূল্যায়ন পরীক্ষা।',
      rsvpRequired: false,
    },
    {
      id: 'ev-2',
      title: 'অভিভাবক ও শিক্ষক মতবিনিময় সভা (PTM)',
      category: 'MEETING',
      startDate: '২০২৬-১১-২১',
      hijriDate: '১১ জুমাদাল উলা ১৪৪৮',
      location: 'অডিটোরিয়াম',
      description: 'শিক্ষার্থীদের অগ্রগতি ও আচরণিক উন্নয়ন পর্যালোচনা সভা।',
      rsvpRequired: true,
      myRsvp: 'GOING',
    },
    {
      id: 'ev-3',
      title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস',
      category: 'HOLIDAY',
      startDate: '২০২৬-০২-২১',
      hijriDate: '৪ রমজান ১৪৪৭',
      description: 'সরকারি সাধারণ ছুটি ও জাতীয় দিবস উদযাপন।',
      rsvpRequired: false,
    },
    {
      id: 'ev-4',
      title: 'বিজ্ঞান মেলা ও রোবোটিক্স প্রদর্শনী',
      category: 'ACADEMIC',
      startDate: '২০২৬-১২-১৫',
      hijriDate: '৫ জুমাদাস সানি ১৪৪৮',
      location: 'স্কুল প্রাঙ্গণ',
      description: 'শিক্ষার্থীদের উদ্ভাবনী বিজ্ঞান প্রকল্প উপস্থাপন ও পুরস্কার বিতরণী।',
      rsvpRequired: true,
    },
  ]);

  const icalFeedUrl = `https://api.smartcampus.edu.bd/api/events/ical?token=${icalToken}`;

  const handleCopyIcalUrl = () => {
    navigator.clipboard.writeText(icalFeedUrl);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleRevokeToken = () => {
    const newToken = `cal_tok_sec_${Math.random().toString(36).substring(2, 14)}`;
    setIcalToken(newToken);
    setCopiedSuccess(false);
  };

  const handleRsvpToggle = (id: string, status: 'GOING' | 'NOT_GOING') => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, myRsvp: status } : e)));
  };

  const filteredEvents = events.filter(
    (e) => filterCategory === 'ALL' || e.category === filterCategory,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            একাডেমিক ক্যালেন্ডার ও ইভেন্ট
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            ছুটি, পরীক্ষা, অভিভাবক সভা ও একাডেমিক অনুষ্ঠানের সময়সূচি
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Hijri toggle */}
          <button
            type="button"
            onClick={() => setShowHijri(!showHijri)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              showHijri
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            🌙 হিজরি তারিখ {showHijri ? 'চালু' : 'বন্ধ'}
          </button>
          {/* iCal button */}
          <button
            type="button"
            onClick={() => setShowIcalModal(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-primary text-white hover:bg-brand-primary/90 transition-all shadow-2xs"
          >
            📅 iCal সাবস্ক্রাইব
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto pb-1">
        {[
          { id: 'ALL', label: 'সকল ইভেন্ট' },
          { id: 'ACADEMIC', label: 'একাডেমিক' },
          { id: 'HOLIDAY', label: 'ছুটি' },
          { id: 'EXAM', label: 'পরীক্ষা' },
          { id: 'MEETING', label: 'অভিভাবক সভা (PTM)' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterCategory(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              filterCategory === tab.id
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Event Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEvents.map((ev) => (
          <div
            key={ev.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                  {ev.category === 'EXAM'
                    ? 'পরীক্ষা'
                    : ev.category === 'HOLIDAY'
                      ? 'ছুটি'
                      : ev.category === 'MEETING'
                        ? 'অভিভাবক সভা'
                        : 'একাডেমিক'}
                </span>
                <span className="text-xs font-semibold text-slate-700">
                  {ev.startDate} {ev.endDate ? `হতে ${ev.endDate}` : ''}
                </span>
              </div>

              {showHijri && ev.hijriDate && (
                <div className="text-xs font-medium text-emerald-700 mb-1 flex items-center gap-1">
                  <span>🌙</span> {ev.hijriDate}
                </div>
              )}

              <h2 className="text-base font-bold text-slate-900">{ev.title}</h2>
              <p className="text-xs text-slate-600 mt-1">{ev.description}</p>

              {ev.location && (
                <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
                  <span>📍</span> স্থান: {ev.location}
                </p>
              )}
            </div>

            {/* RSVP Section if required */}
            {ev.rsvpRequired && (
              <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">আপনার উপস্থিতি নিশ্চিতকরণ:</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRsvpToggle(ev.id, 'GOING')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      ev.myRsvp === 'GOING'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    উপস্থিত থাকব
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRsvpToggle(ev.id, 'NOT_GOING')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      ev.myRsvp === 'NOT_GOING'
                        ? 'bg-red-600 text-white'
                        : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    থাকব না
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* iCal Subscription Modal */}
      <Modal
        isOpen={showIcalModal}
        onClose={() => setShowIcalModal(false)}
        title="ক্যালেন্ডার সিঙ্ক (iCal Subscription)"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            আপনার গুগল ক্যালেন্ডার (Google Calendar), অ্যাপল ক্যালেন্ডার বা আউটলুকে এই ক্যালেন্ডার লিংকটি যোগ
            করলে প্রতিষ্ঠানের সকল ছুটি ও পরীক্ষার নোটিশ স্বয়ংক্রিয়ভাবে আপনার ফোনে আপডেট থাকবে।
          </p>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">
              আপনার ব্যক্তিগত নিরাপদ iCal ফিড লিংক:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={icalFeedUrl}
                className="w-full text-xs font-mono bg-white px-3 py-2 border border-slate-300 rounded-lg text-slate-700 select-all"
              />
              <button
                type="button"
                onClick={handleCopyIcalUrl}
                className="px-3 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold whitespace-nowrap hover:bg-brand-primary/90"
              >
                {copiedSuccess ? '✓ কপি হয়েছে' : 'কপি করুন'}
              </button>
            </div>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
            <strong>🔒 নিরাপত্তা সতর্কতা:</strong>
            <p>
              এই লিংকটিতে আপনার জন্য নির্ধারিত গোপন টোকেন রয়েছে। লিংকটি কারো সাথে শেয়ার করবেন না।
              লিংকটি ফাঁস হয়ে থাকলে বা ডিভাইস হারিয়ে গেলে নিচের বোতাম চেপে তাৎক্ষণিক টোকেনটি বাতিল করে
              নতুন টোকেন তৈরি করুন।
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleRevokeToken}
              className="text-xs text-red-600 hover:text-red-700 font-bold hover:underline"
            >
              🔄 টোকেন প্রত্যাহার ও নতুন টোকেন তৈরি
            </button>
            <button
              type="button"
              onClick={() => setShowIcalModal(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
