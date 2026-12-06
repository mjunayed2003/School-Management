'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface TimetableSlot {
  id: string;
  dayOfWeek: string;
  periodId?: string;
  periodNumber?: number;
  period?: { periodNumber?: number; name?: string; startTime?: string; endTime?: string };
  sectionId?: string;
  section?: { name?: string };
  subjectId?: string;
  subject?: { nameEn?: string; nameBn?: string };
  teacherId?: string;
  teacher?: { nameEn?: string; nameBn?: string };
  roomId?: string;
  room?: { name?: string; roomType?: string };
}

interface TimetableRecord {
  id: string;
  name: string;
  status: string;
  academicYearId?: string;
  shiftId?: string;
  slots?: TimetableSlot[];
}

interface ShiftOption {
  id: string;
  name: string;
}

interface AcademicYearOption {
  id: string;
  name: string;
}

interface TeacherOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  fullName?: string;
  designation?: string;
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

export default function TimetableDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'grid' | 'generate' | 'substitute'>('grid');

  const [timetables, setTimetables] = useState<TimetableRecord[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<TimetableRecord | null>(null);
  const [shifts, setShifts] = useState<ShiftOption[]>([]);
  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Timetable Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newYearId, setNewYearId] = useState('');
  const [newShiftId, setNewShiftId] = useState('');

  // Auto-generator result
  const [genReport, setGenReport] = useState<{
    placedCount?: number;
    penaltyScore?: number;
  } | null>(null);

  // Substitute assignment state
  const [subDate, setSubDate] = useState(new Date().toISOString().split('T')[0]!);
  const [subSlotId, setSubSlotId] = useState('');

  const days = useMemo(
    () => [
      { key: 'SUNDAY', label: bi('Sunday (SUN)', 'রবিবার (SUN)') },
      { key: 'MONDAY', label: bi('Monday (MON)', 'সোমবার (MON)') },
      { key: 'TUESDAY', label: bi('Tuesday (TUE)', 'মঙ্গলবার (TUE)') },
      { key: 'WEDNESDAY', label: bi('Wednesday (WED)', 'বুধবার (WED)') },
      { key: 'THURSDAY', label: bi('Thursday (THU)', 'বৃহস্পতিবার (THU)') },
    ],
    [bi],
  );

  const periods = useMemo(
    () => [
      { num: 1, name: bi('Period 1', 'পিরিয়ড ১'), time: '08:00 - 08:45' },
      { num: 2, name: bi('Period 2', 'পিরিয়ড ২'), time: '08:45 - 09:30' },
      { num: 3, name: bi('Period 3', 'পিরিয়ড ৩'), time: '09:30 - 10:15' },
      { num: 4, name: bi('Period 4', 'পিরিয়ড ৪'), time: '10:15 - 11:00' },
      { num: 5, name: bi('Period 5', 'পিরিয়ড ৫'), time: '11:15 - 12:00' },
      { num: 6, name: bi('Period 6', 'পিরিয়ড ৬'), time: '12:00 - 12:45' },
    ],
    [bi],
  );

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ttRes, shiftRes, yearRes, teacherRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/timetable'),
        apiClient.get<unknown>('/api/v1/timetable/shifts').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/years').catch(() => []),
        apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
      ]);
      const ttList = unwrapArray<TimetableRecord>(ttRes);
      const shiftList = unwrapArray<ShiftOption>(shiftRes);
      const yearList = unwrapArray<AcademicYearOption>(yearRes);

      setTimetables(ttList);
      setShifts(shiftList);
      setYears(yearList);
      setTeachers(unwrapArray<TeacherOption>(teacherRes));

      if (ttList.length > 0 && !selectedId) setSelectedId(ttList[0]!.id);
      if (shiftList.length > 0 && !newShiftId) setNewShiftId(shiftList[0]!.id);
      if (yearList.length > 0 && !newYearId) setNewYearId(yearList[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timetables');
    } finally {
      setLoading(false);
    }
  }, [selectedId, newShiftId, newYearId]);

  const loadDetail = useCallback(
    async (id: string) => {
      if (!id) {
        setDetail(null);
        return;
      }
      try {
        const res = await apiClient.get<TimetableRecord>(
          `/api/v1/timetable/${encodeURIComponent(id)}`,
        );
        setDetail(res);
        if (res?.slots?.[0] && !subSlotId) setSubSlotId(res.slots[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load routine slots');
      }
    },
    [subSlotId],
  );

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  const slots = detail?.slots ?? [];

  // Detect live double-booking conflicts across teacher/room/section for same day + period
  const conflictingSlotIds = useMemo(() => {
    const conflicts = new Set<string>();
    const seenTeacher = new Map<string, string>();
    const seenRoom = new Map<string, string>();

    for (const s of slots) {
      const pNum = s.period?.periodNumber ?? s.periodNumber ?? 1;
      const day = (s.dayOfWeek || '').toUpperCase();
      if (s.teacherId) {
        const key = `${day}:${pNum}:${s.teacherId}`;
        if (seenTeacher.has(key)) {
          conflicts.add(s.id);
        } else {
          seenTeacher.set(key, s.id);
        }
      }
      if (s.roomId) {
        const key = `${day}:${pNum}:${s.roomId}`;
        if (seenRoom.has(key)) {
          conflicts.add(s.id);
        } else {
          seenRoom.set(key, s.id);
        }
      }
    }
    return conflicts;
  }, [slots]);

  const conflictCount = conflictingSlotIds.size;

  const handleCreateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newYearId || !newShiftId) {
      setError(
        bi('Please enter name, academic year, and shift.', 'নাম, শিক্ষাবর্ষ ও শিফট নির্বাচন করুন।'),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiClient.post<TimetableRecord>('/api/v1/timetable', {
        name: newName.trim(),
        academicYearId: newYearId,
        shiftId: newShiftId,
      });
      setCreateOpen(false);
      setNewName('');
      setFeedback(bi('Draft timetable created!', 'ড্রাফট রুটিন তৈরি হয়েছে!'));
      await loadBase();
      if (created?.id) setSelectedId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create timetable');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveConflictSlot = async (slotId: string) => {
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.delete(
        `/api/v1/timetable/${encodeURIComponent(selectedId)}/slots/${encodeURIComponent(slotId)}`,
      );
      setDetail((prev) =>
        prev ? { ...prev, slots: (prev.slots ?? []).filter((s) => s.id !== slotId) } : prev,
      );
      setFeedback(bi('Conflicting slot removed.', 'কনফ্লিক্ট স্লট সমাধান করা হয়েছে।'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove conflicting slot');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedId || conflictCount > 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/v1/timetable/${encodeURIComponent(selectedId)}/publish`, {});
      setFeedback(bi('Official routine published!', 'রুটিন অফিসিয়াল প্রকাশ করা হয়েছে!'));
      await loadDetail(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish timetable');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunGenerator = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.post<{ placedCount?: number; penaltyScore?: number }>(
        `/api/v1/timetable/${encodeURIComponent(selectedId)}/generate`,
        {},
      );
      setGenReport(res || { placedCount: 0, penaltyScore: 0 });
      setFeedback(
        bi(
          'Draft routine generated! Review in grid before publishing.',
          'নতুন ড্রাফট রুটিন তৈরি হয়েছে!',
        ),
      );
      await loadDetail(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run auto-routine generator');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubstitute = async (substituteTeacherId: string, teacherName: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/timetable/substitutes/assign', {
        slotId: subSlotId || slots[0]?.id,
        substituteTeacherId,
        date: subDate,
        reason: 'Teacher leave / substitute coverage',
      });
      setFeedback(
        bi(
          `Substitute teacher ${teacherName} assigned! Automatic SMS notification sent.`,
          `বিকল্প শিক্ষক ${teacherName} নিযুক্ত হয়েছেন! স্বয়ংক্রিয় এসএমএস নোটিফিকেশন পাঠানো হয়েছে।`,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign substitute teacher');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/timetable/shifts" label="Timetable & Shifts API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi(
              'Class Routine & Timetable Management (Timetable & Routine Hub)',
              'ক্লাস রুটিন ও সময়সূচি ব্যবস্থাপনা (Timetable Hub)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Routine grid editor, live conflict highlighting, auto-suggestion preview, and substitute teacher assignment.',
              'রুটিন গ্রিড এডিটর, কনফ্লিক্ট শনাক্তকরণ, স্বয়ংক্রিয় রুটিন জেনারেটর ও বিকল্প শিক্ষক নিয়োগ।',
            )}
          </p>
        </div>
        <Can permission="timetable.manage">
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            {bi('+ Create Draft Routine', '+ নতুন ড্রাফট রুটিন')}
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

      {/* Timetable Selector + Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="max-w-md">
          <Select
            label={bi('Selected Timetable', 'নির্বাচিত রুটিন')}
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            options={[
              { label: bi('-- Select Timetable --', '-- রুটিন নির্বাচন করুন --'), value: '' },
              ...timetables.map((t) => ({ value: t.id, label: `${t.name} (${t.status})` })),
            ]}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <Button
            size="sm"
            variant={activeTab === 'grid' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('grid')}
          >
            {bi(
              `Routine Grid Editor (${conflictCount} conflicts)`,
              `রুটিন গ্রিড এডিটর (${conflictCount} টি কনফ্লিক্ট)`,
            )}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'generate' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('generate')}
          >
            {bi('Auto-Routine Generator (Preview & Violation Report)', 'স্বয়ংক্রিয় রুটিন জেনারেটর')}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'substitute' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('substitute')}
          >
            {bi('Substitute Teacher Assignment', 'বিকল্প শিক্ষক নিয়োগ')}
          </Button>
        </div>
      </div>

      {activeTab === 'grid' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {bi('Interactive Weekly Routine Grid', 'সাপ্তাহিক রুটিন গ্রিড')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Double-booking conflicts for teachers or rooms are highlighted with a red border.',
                  'শিক্ষক বা রুমের ডবল-বুকিং কনফ্লিক্ট লাল বর্ডারে চিহ্নিত হবে।',
                )}
              </p>
            </div>
            <Can permission="timetable.publish">
              <Button
                variant="primary"
                disabled={!selectedId || conflictCount > 0 || submitting}
                onClick={() => void handlePublish()}
              >
                {bi('Publish Official Routine', 'রুটিন অফিসিয়াল প্রকাশ করুন')}
              </Button>
            </Can>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi('Loading routine grid...', 'রুটিন গ্রিড লোড হচ্ছে...')}
            </div>
          ) : !detail ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi(
                'No timetables created yet. Click "+ Create Draft Routine" to get started.',
                'এখনো কোনো রুটিন তৈরি হয়নি। শুরু করতে "+ নতুন ড্রাফট রুটিন" ক্লিক করুন।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 w-36">{bi('Time & Period', 'সময় ও পিরিয়ড')}</th>
                    {days.map((d) => (
                      <th key={d.key} className="py-3 px-4">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periods.map((p) => (
                    <tr key={p.num}>
                      <td className="py-3 px-4 align-top font-semibold text-slate-700 bg-slate-50/40">
                        <div>{p.name}</div>
                        <div className="text-[11px] text-slate-400 font-normal">{p.time}</div>
                      </td>
                      {days.map((d) => {
                        const cellSlots = slots.filter(
                          (s) =>
                            (s.dayOfWeek || '').toUpperCase() === d.key &&
                            (s.period?.periodNumber ?? s.periodNumber ?? 1) === p.num,
                        );
                        return (
                          <td key={d.key} className="py-2 px-2 align-top space-y-2 min-w-[170px]">
                            {cellSlots.map((slot) => {
                              const isConflict = conflictingSlotIds.has(slot.id);
                              return (
                                <div
                                  key={slot.id}
                                  className={`p-2.5 rounded-xl border space-y-1 ${
                                    isConflict
                                      ? 'bg-rose-50 border-rose-400'
                                      : 'bg-white border-slate-200'
                                  }`}
                                >
                                  {isConflict && (
                                    <div className="flex items-center justify-between text-[11px] font-bold text-rose-700">
                                      <span>
                                        {bi('⚠️ Double Booking Conflict!', '⚠️ ডবল বুকিং কনফ্লিক্ট!')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void handleResolveConflictSlot(slot.id)}
                                        className="underline hover:text-rose-900"
                                      >
                                        {bi('Resolve', 'পরিবর্তন')}
                                      </button>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-bold text-slate-900">
                                      {slot.subject?.nameBn || slot.subject?.nameEn || 'Subject'}
                                    </span>
                                    {slot.section?.name && (
                                      <span className="text-[10px] text-slate-500">
                                        {slot.section.name}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-600">
                                    {slot.teacher?.nameBn || slot.teacher?.nameEn || 'Teacher'}
                                  </p>
                                  {slot.room?.name && (
                                    <p className="text-[10px] text-slate-400">{slot.room.name}</p>
                                  )}
                                </div>
                              );
                            })}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'generate' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {bi(
              'Note: The auto-routine generator creates a draft preview only and never publishes directly to live schedules without your review.',
              'দ্রষ্টব্য: স্বয়ংক্রিয় জেনারেটর কেবল খসড়া প্রিভিউ তৈরি করে; আপনার যাচাই ছাড়া সরাসরি লাইভ/পাবলিশ করে না।',
            )}
          </div>
          <Button
            variant="primary"
            disabled={!selectedId || submitting}
            onClick={() => void handleRunGenerator()}
          >
            {submitting
              ? bi('Running Solver...', 'রুটিন তৈরি হচ্ছে...')
              : bi('Generate New Draft Routine', 'নতুন ড্রাফট রুটিন তৈরি করুন')}
          </Button>
          {genReport && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {bi(
                `Draft generated — Placed slots: ${genReport.placedCount ?? 0}, Penalty Score: ${genReport.penaltyScore ?? 0}`,
                `ড্রাফট তৈরি সম্পন্ন — স্লট: ${genReport.placedCount ?? 0}, পেনাল্টি স্কোর: ${genReport.penaltyScore ?? 0}`,
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'substitute' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <Input
              label={bi('Substitution Date', 'তারিখ')}
              type="date"
              value={subDate}
              onChange={(e) => setSubDate(e.target.value)}
            />
            <Select
              label={bi('Target Routine Slot', 'রুটিন স্লট')}
              value={subSlotId}
              onChange={(e) => setSubSlotId(e.target.value)}
              options={[
                { label: bi('-- Select Slot --', '-- স্লট --'), value: '' },
                ...slots.map((s) => ({
                  value: s.id,
                  label: `${s.dayOfWeek} P${s.period?.periodNumber ?? s.periodNumber ?? 1} — ${s.subject?.nameEn || 'Class'}`,
                })),
              ]}
            />
          </div>

          {teachers.length === 0 ? (
            <p className="text-sm text-slate-500">
              {bi('No teachers available in directory.', 'শিক্ষক তালিকায় কোনো শিক্ষক পাওয়া যায়নি।')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {teachers.map((t) => {
                const tName = t.nameBn || t.nameEn || t.fullName || 'Teacher';
                return (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{tName}</p>
                      {t.designation && <p className="text-xs text-slate-500">{t.designation}</p>}
                    </div>
                    <Can permission="substitute.assign">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void handleAssignSubstitute(t.id, tName)}
                      >
                        {bi('Assign Substitute', 'বিকল্প শিক্ষক নিযুক্ত করুন')}
                      </Button>
                    </Can>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Draft Timetable Modal */}
      {createOpen && (
        <Modal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          title={bi('Create Draft Timetable', 'নতুন ড্রাফট রুটিন তৈরি করুন')}
        >
          <form onSubmit={(e) => void handleCreateTimetable(e)} className="space-y-4">
            <Input
              label={bi('Timetable Name *', 'রুটিনের নাম *')}
              placeholder={bi('e.g., Morning Shift Routine 2026', 'যেমন: প্রভাতী শিফট রুটিন ২০২৬')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <Select
              label={bi('Academic Year *', 'শিক্ষাবর্ষ *')}
              value={newYearId}
              onChange={(e) => setNewYearId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Year --', '-- শিক্ষাবর্ষ --'), value: '' },
                ...years.map((y) => ({ value: y.id, label: y.name })),
              ]}
            />
            <Select
              label={bi('Shift *', 'শিফট *')}
              value={newShiftId}
              onChange={(e) => setNewShiftId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Shift --', '-- শিফট --'), value: '' },
                ...shifts.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Create Routine', 'রুটিন তৈরি করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
