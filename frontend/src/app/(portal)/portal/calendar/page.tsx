'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';

type ApiEventType =
  | 'ACADEMIC'
  | 'HOLIDAY'
  | 'EXAM'
  | 'PARENT_MEETING'
  | 'SPORTS'
  | 'CULTURAL'
  | 'MEETING'
  | 'ACTIVITY'
  | 'OTHER';

type ApiRsvpStatus = 'ATTENDING' | 'NOT_ATTENDING' | 'MAYBE' | 'DECLINED';

interface RawHijriDate {
  formattedBn?: string;
  formattedAr?: string;
}

interface RawCalendarEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  startDate: string;
  endDate: string;
  eventType: ApiEventType;
  isRsvpRequired: boolean;
  hijriDate?: RawHijriDate;
  userRsvp?: ApiRsvpStatus | null;
}

interface FeedTokenResponse {
  token: string;
  feedUrl: string;
  isActive: boolean;
}

interface CalendarEventItem {
  id: string;
  title: string;
  category: 'ACADEMIC' | 'HOLIDAY' | 'EXAM' | 'MEETING';
  startDate: string;
  endDate?: string;
  hijriDate?: string;
  location?: string;
  description: string;
  rsvpRequired: boolean;
  myRsvp?: 'ATTENDING' | 'DECLINED';
}

function mapEventCategory(eventType: ApiEventType): CalendarEventItem['category'] {
  if (eventType === 'EXAM') return 'EXAM';
  if (eventType === 'HOLIDAY') return 'HOLIDAY';
  if (eventType === 'MEETING' || eventType === 'PARENT_MEETING') return 'MEETING';
  return 'ACADEMIC';
}

function formatDhakaDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function mapEvent(raw: RawCalendarEvent): CalendarEventItem {
  const startFormatted = formatDhakaDate(raw.startDate);
  const endFormatted = formatDhakaDate(raw.endDate);
  const myRsvp: CalendarEventItem['myRsvp'] =
    raw.userRsvp === 'ATTENDING'
      ? 'ATTENDING'
      : raw.userRsvp === 'DECLINED' || raw.userRsvp === 'NOT_ATTENDING'
        ? 'DECLINED'
        : undefined;

  return {
    id: raw.id,
    title: raw.title,
    category: mapEventCategory(raw.eventType),
    startDate: startFormatted,
    ...(endFormatted && endFormatted !== startFormatted ? { endDate: endFormatted } : {}),
    ...(raw.hijriDate?.formattedBn ? { hijriDate: raw.hijriDate.formattedBn } : {}),
    ...(raw.location ? { location: raw.location } : {}),
    description: raw.description || '',
    rsvpRequired: Boolean(raw.isRsvpRequired),
    ...(myRsvp ? { myRsvp } : {}),
  };
}

export default function PortalCalendarPage() {
  const [showHijri, setShowHijri] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [rsvpPendingIds, setRsvpPendingIds] = useState<Record<string, boolean>>({});

  // iCal subscription state
  const [showIcalModal, setShowIcalModal] = useState(false);
  const [icalFeedUrl, setIcalFeedUrl] = useState<string>('');
  const [isIcalLoading, setIsIcalLoading] = useState<boolean>(false);
  const [icalError, setIcalError] = useState<string | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data?: RawCalendarEvent[] } | RawCalendarEvent[]>(
        '/api/v1/events?includeHijri=true&limit=100',
      );
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setEvents(list.map(mapEvent));
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'ক্যালেন্ডার ইভেন্ট লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const buildFullFeedUrl = (feedPath: string): string => {
    if (feedPath.startsWith('http://') || feedPath.startsWith('https://')) {
      return feedPath;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}${feedPath}`;
  };

  const generateIcalToken = useCallback(async () => {
    setIsIcalLoading(true);
    setIcalError(null);
    setCopiedSuccess(false);
    try {
      const res = await apiClient.post<FeedTokenResponse>('/api/v1/events/ical/token', {});
      setIcalFeedUrl(buildFullFeedUrl(res.feedUrl));
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'iCal ফিড টোকেন তৈরি করা সম্ভব হয়নি।';
      setIcalError(message);
    } finally {
      setIsIcalLoading(false);
    }
  }, []);

  const handleOpenIcalModal = () => {
    setShowIcalModal(true);
    setCopiedSuccess(false);
    if (!icalFeedUrl) {
      void generateIcalToken();
    }
  };

  const handleCopyIcalUrl = async () => {
    if (!icalFeedUrl) return;
    try {
      await navigator.clipboard.writeText(icalFeedUrl);
      setCopiedSuccess(true);
    } catch {
      setIcalError('ক্লিপবোর্ডে কপি করা যায়নি। অনুগ্রহ করে ম্যানুয়ালি কপি করুন।');
    }
  };

  const handleRevokeToken = async () => {
    setIsIcalLoading(true);
    setIcalError(null);
    setCopiedSuccess(false);
    try {
      await apiClient.delete('/api/v1/events/ical/token');
      const res = await apiClient.post<FeedTokenResponse>('/api/v1/events/ical/token', {});
      setIcalFeedUrl(buildFullFeedUrl(res.feedUrl));
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'টোকেন প্রত্যাহার ও নতুন টোকেন তৈরি করা যায়নি।';
      setIcalError(message);
    } finally {
      setIsIcalLoading(false);
    }
  };

  const handleRsvpToggle = async (id: string, status: 'ATTENDING' | 'DECLINED') => {
    if (rsvpPendingIds[id]) return;
    setRsvpPendingIds((prev) => ({ ...prev, [id]: true }));
    setError(null);
    try {
      await apiClient.post(`/api/v1/events/${encodeURIComponent(id)}/rsvp`, { status });
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, myRsvp: status } : e)));
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.userMessage : 'উপস্থিতি নিশ্চিতকরণ সংরক্ষণ করা যায়নি।';
      setError(message);
    } finally {
      setRsvpPendingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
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
            onClick={handleOpenIcalModal}
            className="px-3 py-1.5 rounded-none text-xs font-semibold bg-brand-primary text-white hover:bg-brand-primary/90 transition-all shadow-2xs"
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

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="px-3 py-1.5 bg-white border border-red-300 text-red-700 rounded-lg font-semibold hover:bg-red-50 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Event Cards */}
      {isLoading ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
          ক্যালেন্ডার ইভেন্ট লোড হচ্ছে...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
          এই ক্যাটাগরিতে কোনো ইভেন্ট পাওয়া যায়নি।
        </div>
      ) : (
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
                {ev.description && <p className="text-xs text-slate-600 mt-1">{ev.description}</p>}

                {ev.location && (
                  <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
                    <span>📍</span> স্থান: {ev.location}
                  </p>
                )}
              </div>

              {/* RSVP Section if required */}
              {ev.rsvpRequired && (
                <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    আপনার উপস্থিতি নিশ্চিতকরণ:
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={Boolean(rsvpPendingIds[ev.id])}
                      onClick={() => void handleRsvpToggle(ev.id, 'ATTENDING')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all disabled:opacity-50 ${
                        ev.myRsvp === 'ATTENDING'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      উপস্থিত থাকব
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(rsvpPendingIds[ev.id])}
                      onClick={() => void handleRsvpToggle(ev.id, 'DECLINED')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all disabled:opacity-50 ${
                        ev.myRsvp === 'DECLINED'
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
      )}

      {/* iCal Subscription Modal */}
      <Modal
        isOpen={showIcalModal}
        onClose={() => {
          setShowIcalModal(false);
          setCopiedSuccess(false);
        }}
        title="ক্যালেন্ডার সিঙ্ক (iCal Subscription)"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            আপনার গুগল ক্যালেন্ডার (Google Calendar), অ্যাপল ক্যালেন্ডার বা আউটলুকে এই ক্যালেন্ডার লিংকটি যোগ
            করলে প্রতিষ্ঠানের সকল ছুটি ও পরীক্ষার নোটিশ স্বয়ংক্রিয়ভাবে আপনার ফোনে আপডেট থাকবে।
          </p>

          {icalError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
              {icalError}
            </div>
          )}

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">
              আপনার ব্যক্তিগত নিরাপদ iCal ফিড লিংক:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={isIcalLoading ? 'টোকেন তৈরি হচ্ছে...' : icalFeedUrl}
                className="w-full text-xs font-mono bg-white px-3 py-2 border border-slate-300 rounded-lg text-slate-700 select-all"
              />
              <button
                type="button"
                disabled={isIcalLoading || !icalFeedUrl}
                onClick={() => void handleCopyIcalUrl()}
                className="px-3 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold whitespace-nowrap hover:bg-brand-primary/90 disabled:opacity-50"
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
              disabled={isIcalLoading}
              onClick={() => void handleRevokeToken()}
              className="text-xs text-red-600 hover:text-red-700 font-bold hover:underline disabled:opacity-50"
            >
              {isIcalLoading ? 'প্রক্রিয়াকরণ হচ্ছে...' : '🔄 টোকেন প্রত্যাহার ও নতুন টোকেন তৈরি'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowIcalModal(false);
                setCopiedSuccess(false);
              }}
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
