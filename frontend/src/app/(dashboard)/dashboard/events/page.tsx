'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

type EventType =
  | 'ACADEMIC'
  | 'HOLIDAY'
  | 'EXAM'
  | 'PARENT_MEETING'
  | 'SPORTS'
  | 'CULTURAL'
  | 'MEETING'
  | 'ACTIVITY'
  | 'OTHER';

interface CalendarEventRecord {
  id: string;
  title: string;
  eventType: EventType;
  audienceType: string;
  startDate: string;
  endDate: string;
  isAllDay?: boolean;
  location?: string | null;
  description?: string | null;
  isRsvpRequired?: boolean;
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

interface AttendanceHolidayRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description?: string | null;
  isRecurring?: boolean;
}

interface AttendanceCalendarSettings {
  weeklyOffDays: string[];
  enableAbsentSms: boolean;
}

const WEEK_DAYS = [
  { key: 'SUNDAY', labelEn: 'Sun', labelBn: 'রবি' },
  { key: 'MONDAY', labelEn: 'Mon', labelBn: 'সোম' },
  { key: 'TUESDAY', labelEn: 'Tue', labelBn: 'মঙ্গল' },
  { key: 'WEDNESDAY', labelEn: 'Wed', labelBn: 'বুধ' },
  { key: 'THURSDAY', labelEn: 'Thu', labelBn: 'বৃহঃ' },
  { key: 'FRIDAY', labelEn: 'Fri', labelBn: 'শুক্র' },
  { key: 'SATURDAY', labelEn: 'Sat', labelBn: 'শনি' },
] as const;

export default function EventsCalendarStaffPage() {
  const { bi } = useDashboardI18n();
  const [viewMode, setViewMode] = useState<'MONTH' | 'LIST' | 'HOLIDAYS'>('MONTH');

  const now = useMemo(() => new Date(), []);
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth()); // 0-indexed

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [holidays, setHolidays] = useState<AttendanceHolidayRecord[]>([]);
  const [weeklyOffDays, setWeeklyOffDays] = useState<string[]>(['FRIDAY', 'SATURDAY']);
  const [enableAbsentSms, setEnableAbsentSms] = useState<boolean>(true);
  const [holidayName, setHolidayName] = useState('');
  const [holidayStart, setHolidayStart] = useState(new Date().toISOString().split('T')[0]!);
  const [holidayEnd, setHolidayEnd] = useState(new Date().toISOString().split('T')[0]!);
  const [holidayDesc, setHolidayDesc] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0]!;
  const [newTitle, setNewTitle] = useState('');
  const [newEventType, setNewEventType] = useState<EventType>('ACADEMIC');
  const [newStartDate, setNewStartDate] = useState(todayStr);
  const [newEndDate, setNewEndDate] = useState(todayStr);
  const [newLocation, setNewLocation] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newRsvp, setNewRsvp] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [evRes, holRes, setRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/events?limit=100'),
        apiClient.get<unknown>('/api/v1/attendance/holidays'),
        apiClient.get<AttendanceCalendarSettings>('/api/v1/attendance/settings'),
      ]);
      if (evRes.status === 'fulfilled') {
        setEvents(unwrapArray<CalendarEventRecord>(evRes.value));
      } else {
        setError(
          evRes.reason instanceof Error ? evRes.reason.message : 'Failed to load calendar events',
        );
      }
      if (holRes.status === 'fulfilled') {
        setHolidays(unwrapArray<AttendanceHolidayRecord>(holRes.value));
      }
      if (setRes.status === 'fulfilled' && setRes.value) {
        if (Array.isArray(setRes.value.weeklyOffDays)) {
          setWeeklyOffDays(setRes.value.weeklyOffDays);
        }
        if (typeof setRes.value.enableAbsentSms === 'boolean') {
          setEnableAbsentSms(setRes.value.enableAbsentSms);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleToggleWeeklyOff = (dayKey: string) => {
    setWeeklyOffDays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey],
    );
  };

  const handleSaveCalendarSmsSettings = async () => {
    setSavingSettings(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.patch('/api/v1/attendance/settings', {
        weeklyOffDays,
        enableAbsentSms,
      });
      setFeedback(
        bi(
          'Weekly off days & SMS suppression rules saved!',
          'সাপ্তাহিক বন্ধের দিন ও SMS নিয়ন্ত্রণ সেটিংস সংরক্ষিত হয়েছে!',
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update calendar settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayName.trim()) return;
    setSavingSettings(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/attendance/holidays', {
        name: holidayName.trim(),
        startDate: holidayStart,
        endDate: holidayEnd || holidayStart,
        ...(holidayDesc.trim() ? { description: holidayDesc.trim() } : {}),
      });
      setHolidayName('');
      setHolidayDesc('');
      setFeedback(
        bi(
          'Official holiday added! Absent SMS will be automatically paused on these dates.',
          'সরকারি/প্রতিষ্ঠানিক বন্ধের দিন যোগ হয়েছে! এই তারিখগুলোতে অটো Absent SMS বন্ধ থাকবে।',
        ),
      );
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add holiday');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    setSavingSettings(true);
    setError(null);
    try {
      await apiClient.delete(`/api/v1/attendance/holidays/${id}`);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove holiday');
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 3) {
      setError(
        bi(
          'Event title must be at least 3 characters.',
          'ইভেন্টের শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/events', {
        title: newTitle.trim(),
        eventType: newEventType,
        audienceType: 'ALL',
        startDate: new Date(`${newStartDate}T00:00:00Z`).toISOString(),
        endDate: new Date(`${newEndDate || newStartDate}T23:59:59Z`).toISOString(),
        isAllDay: true,
        isRsvpRequired: newRsvp,
        ...(newLocation.trim() ? { location: newLocation.trim() } : {}),
        ...(newDesc.trim() ? { description: newDesc.trim() } : {}),
      });
      // Sync HOLIDAY events to AttendanceHoliday so Absent SMS is automatically suppressed
      if (newEventType === 'HOLIDAY') {
        await apiClient
          .post('/api/v1/attendance/holidays', {
            name: newTitle.trim(),
            startDate: newStartDate,
            endDate: newEndDate || newStartDate,
            ...(newDesc.trim() ? { description: newDesc.trim() } : {}),
          })
          .catch(() => {});
      }
      setIsModalOpen(false);
      setNewTitle('');
      setNewLocation('');
      setNewDesc('');
      setNewRsvp(false);
      setFeedback(bi('Calendar event created successfully!', 'নতুন ইভেন্ট সফলভাবে তৈরি হয়েছে!'));
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.delete(`/api/v1/events/${encodeURIComponent(id)}`);
      setFeedback(bi('Event removed from calendar.', 'ইভেন্টটি ক্যালেন্ডার থেকে মুছে ফেলা হয়েছে।'));
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    } finally {
      setSubmitting(false);
    }
  };

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOffset = new Date(currentYear, currentMonth, 1).getDay();
  const monthLabel = new Date(currentYear, currentMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(currentYear, currentMonth + delta, 1);
    setCurrentYear(next.getFullYear());
    setCurrentMonth(next.getMonth());
  };

  const getEventsForDay = (day: number) => {
    const target = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return events.filter((ev) => {
      const start = (ev.startDate || '').split('T')[0]!;
      const end = (ev.endDate || start).split('T')[0]!;
      return target >= start && target <= end;
    });
  };

  const getCategoryStyle = (type: EventType) => {
    switch (type) {
      case 'EXAM':
        return 'bg-rose-100 text-rose-800';
      case 'HOLIDAY':
        return 'bg-amber-100 text-amber-800';
      case 'PARENT_MEETING':
      case 'MEETING':
        return 'bg-indigo-100 text-indigo-800';
      case 'SPORTS':
      case 'CULTURAL':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-sky-100 text-sky-800';
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/events" label="Academic Calendar & Events API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi(
              'Institutional Events & Academic Calendar',
              'প্রতিষ্ঠানের ইভেন্ট ও একাডেমিক ক্যালেন্ডার',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Manage exams, parent-teacher meetings, holidays, and cultural events stored in PostgreSQL.',
              'পরীক্ষা, অভিভাবক সভা, ছুটি ও সাংস্কৃতিক অনুষ্ঠানসমূহ পরিচালনা করুন।',
            )}
          </p>
        </div>
        <Can permission="event.manage">
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            {bi('+ Add New Event', '+ নতুন ইভেন্ট যোগ করুন')}
          </Button>
        </Can>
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

      {/* Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => shiftMonth(-1)}>
            ←
          </Button>
          <span className="font-bold text-slate-900 min-w-[140px] text-center">{monthLabel}</span>
          <Button size="sm" variant="outline" onClick={() => shiftMonth(1)}>
            →
          </Button>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={viewMode === 'MONTH' ? 'primary' : 'outline'}
            onClick={() => setViewMode('MONTH')}
          >
            {bi('Month Grid', 'মাসিক গ্রিড')}
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'LIST' ? 'primary' : 'outline'}
            onClick={() => setViewMode('LIST')}
          >
            {bi(`List View (${events.length})`, `তালিকা (${events.length})`)}
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'HOLIDAYS' ? 'primary' : 'outline'}
            onClick={() => setViewMode('HOLIDAYS')}
          >
            {bi(`Closed Days & SMS (${holidays.length})`, `বন্ধের দিন ও SMS (${holidays.length})`)}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi('Loading calendar events...', 'ইভেন্ট লোড হচ্ছে...')}
        </div>
      ) : viewMode === 'MONTH' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div
                key={d}
                className={`py-2.5 ${d === 'Fri' ? 'text-rose-600' : d === 'Sat' ? 'text-amber-600' : ''}`}
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[96px] border-b border-r border-slate-100 bg-slate-50/40"
              />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dayEvents = getEventsForDay(day);
              return (
                <div
                  key={day}
                  className="min-h-[96px] p-2 border-b border-r border-slate-100 space-y-1"
                >
                  <span className="text-xs font-bold text-slate-700">{day}</span>
                  <div className="space-y-1">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className={`text-[11px] font-semibold px-1.5 py-0.5 rounded truncate ${getCategoryStyle(ev.eventType)}`}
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
      ) : viewMode === 'HOLIDAYS' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Off Days & Auto Absent SMS Policy */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi('Weekly Off Days & SMS Suppression Rules', 'সাপ্তাহিক বন্ধের দিন ও SMS নিয়ন্ত্রণ')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {bi(
                  'No automatic absent SMS will be dispatched on weekly off days, official holidays, or for students marked on Leave.',
                  'সাপ্তাহিক বন্ধের দিন, সরকারি/প্রতিষ্ঠানিক ছুটির দিন এবং ছুটিতে (LEAVE) থাকা শিক্ষার্থীর ফোনে কখনোই অটো Absent SMS যাবে না।',
                )}
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                {bi('Select Weekly Closed Days', 'সাপ্তাহিক বন্ধের দিন নির্বাচন করুন')}
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {WEEK_DAYS.map((day) => {
                  const selected = weeklyOffDays.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => handleToggleWeeklyOff(day.key)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                        selected
                          ? 'bg-rose-50 border-rose-300 text-rose-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {bi(day.labelEn, day.labelBn)}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={enableAbsentSms}
                onChange={(e) => setEnableAbsentSms(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-900 block">
                  {bi(
                    'Enable Automatic Absent SMS on Working Days',
                    'কর্মদিবসে অটো Absent SMS চালু রাখুন',
                  )}
                </span>
                <span className="text-slate-500">
                  {bi(
                    'Automatically skipped on Weekly Off days, Holidays, and for Leave students.',
                    'সাপ্তাহিক বন্ধ, ছুটির দিন এবং LEAVE মার্ক করা শিক্ষার্থীর জন্য স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।',
                  )}
                </span>
              </div>
            </label>

            <Button
              type="button"
              variant="primary"
              disabled={savingSettings}
              onClick={() => void handleSaveCalendarSmsSettings()}
            >
              {savingSettings
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : bi('Save Calendar & SMS Rules', 'ক্যালেন্ডার ও SMS সেটিংস সংরক্ষণ করুন')}
            </Button>
          </div>

          {/* Official Holidays / Closed Days List */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi('Official Holidays & Closed Dates', 'সরকারি ও প্রাতিষ্ঠানিক ছুটির তালিকা')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {bi(
                  'Add Eid vacations, national holidays, or emergency closure dates to pause attendance SMS.',
                  'ঈদের ছুটি, জাতীয় দিবস বা জরুরি বন্ধের তারিখ যোগ করুন যাতে ওই দিনগুলোতে কোনো SMS না যায়।',
                )}
              </p>
            </div>

            <form onSubmit={(e) => void handleAddHoliday(e)} className="space-y-3">
              <Input
                label={bi('Holiday / Closure Name *', 'ছুটি / বন্ধের কারণ *')}
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                placeholder={bi('e.g., Victory Day / Eid-ul-Fitr', 'যেমন: বিজয় দিবস / ঈদুল ফিতর')}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label={bi('Start Date *', 'শুরুর তারিখ *')}
                  type="date"
                  value={holidayStart}
                  onChange={(e) => {
                    setHolidayStart(e.target.value);
                    if (e.target.value > holidayEnd) setHolidayEnd(e.target.value);
                  }}
                  required
                />
                <Input
                  label={bi('End Date *', 'শেষ তারিখ *')}
                  type="date"
                  value={holidayEnd}
                  onChange={(e) => setHolidayEnd(e.target.value)}
                  required
                />
              </div>
              <Input
                label={bi('Note (Optional)', 'নোট (ঐচ্ছিক)')}
                value={holidayDesc}
                onChange={(e) => setHolidayDesc(e.target.value)}
                placeholder={bi('Optional remarks', 'ঐচ্ছিক মন্তব্য')}
              />
              <Button type="submit" variant="primary" size="sm" disabled={savingSettings}>
                {bi('+ Add Closed Day / Holiday', '+ বন্ধের দিন যোগ করুন')}
              </Button>
            </form>

            <div className="border-t border-slate-200 pt-4 space-y-2 max-h-64 overflow-y-auto">
              {holidays.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  {bi('No official holidays configured yet.', 'এখনো কোনো ছুটির দিন যুক্ত করা হয়নি।')}
                </p>
              ) : (
                holidays.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{h.name}</p>
                      <p className="font-mono text-[11px] text-slate-600">
                        {(h.startDate || '').split('T')[0]} → {(h.endDate || '').split('T')[0]}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:text-rose-800"
                      disabled={savingSettings}
                      onClick={() => void handleDeleteHoliday(h.id)}
                    >
                      {bi('Remove', 'মুছুন')}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi(
            'No calendar events added yet. Click "+ Add New Event" to create one.',
            'এখনো কোনো ইভেন্ট যোগ করা হয়নি। নতুন ইভেন্ট তৈরি করতে "+ নতুন ইভেন্ট যোগ করুন" ক্লিক করুন।',
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${getCategoryStyle(ev.eventType)}`}
                  >
                    {ev.eventType}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {(ev.startDate || '').split('T')[0]} → {(ev.endDate || '').split('T')[0]}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{ev.title}</h3>
                {ev.location && <p className="text-xs text-slate-500">📍 {ev.location}</p>}
                {ev.description && <p className="text-xs text-slate-600">{ev.description}</p>}
              </div>
              <Can permission="event.manage">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:text-rose-700"
                  disabled={submitting}
                  onClick={() => void handleDeleteEvent(ev.id)}
                >
                  {bi('Delete', 'মুছুন')}
                </Button>
              </Can>
            </div>
          ))}
        </div>
      )}

      {/* Create Event Modal */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={bi('Add New Calendar Event', 'নতুন ক্যালেন্ডার ইভেন্ট যোগ করুন')}
        >
          <form onSubmit={(e) => void handleCreateEvent(e)} className="space-y-4">
            <Input
              label={bi('Event Title *', 'ইভেন্টের শিরোনাম *')}
              placeholder={bi('e.g., Annual Sports Day 2026', 'যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬')}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              minLength={3}
              required
            />
            <Select
              label={bi('Event Category *', 'ইভেন্টের ধরন *')}
              value={newEventType}
              onChange={(e) => setNewEventType(e.target.value as EventType)}
              options={[
                { label: bi('Academic', 'একাডেমিক (ACADEMIC)'), value: 'ACADEMIC' },
                { label: bi('Examination', 'পরীক্ষা (EXAM)'), value: 'EXAM' },
                { label: bi('Holiday', 'ছুটির দিন (HOLIDAY)'), value: 'HOLIDAY' },
                {
                  label: bi('Parent Meeting', 'অভিভাবক সভা (PARENT_MEETING)'),
                  value: 'PARENT_MEETING',
                },
                { label: bi('Sports', 'ক্রীড়া (SPORTS)'), value: 'SPORTS' },
                { label: bi('Cultural', 'সাংস্কৃতিক (CULTURAL)'), value: 'CULTURAL' },
                { label: bi('Meeting', 'মিটিং (MEETING)'), value: 'MEETING' },
                { label: bi('Other', 'অন্যান্য (OTHER)'), value: 'OTHER' },
              ]}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Start Date *', 'শুরুর তারিখ *')}
                type="date"
                value={newStartDate}
                onChange={(e) => {
                  setNewStartDate(e.target.value);
                  if (e.target.value > newEndDate) setNewEndDate(e.target.value);
                }}
                required
              />
              <Input
                label={bi('End Date *', 'শেষ তারিখ *')}
                type="date"
                value={newEndDate}
                onChange={(e) => setNewEndDate(e.target.value)}
                required
              />
            </div>
            <Input
              label={bi('Location (Optional)', 'স্থান (ঐচ্ছিক)')}
              placeholder={bi('e.g., School Auditorium', 'যেমন: স্কুল অডিটোরিয়াম')}
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
            />
            <Textarea
              label={bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newRsvp}
                onChange={(e) => setNewRsvp(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi(
                'Require RSVP confirmation from attendees',
                'অংশগ্রহণকারীদের RSVP কনফার্মেশন প্রয়োজন',
              )}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Event', 'ইভেন্ট সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
