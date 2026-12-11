'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import { apiClient } from '@/lib/api-client';
import { SetupTab } from './_components/setup-tab';
import { TeachingLoadsTab } from './_components/loads-tab';
import {
  extractErrorMessage,
  formatDhakaDate,
  getBilingualLabel,
  getDayLabel,
  unwrapArray,
  WEEK_DAYS,
  type AcademicYearOption,
  type AssignedSubstituteItem,
  type LevelOption,
  type PeriodItem,
  type RoomOption,
  type SectionOption,
  type ShiftOption,
  type SubjectOption,
  type SuggestedSubstituteItem,
  type TeacherAvailabilityItem,
  type TeacherOption,
  type TeachingLoadItem,
  type TimetableRecord,
} from './_components/types';

type TimetableHubTab = 'grid' | 'generate' | 'substitute' | 'loads' | 'setup';

interface GeneratorReportState {
  placedCount: number;
  penaltyScore: number;
  unplacedCount: number;
  unplacedRequirements: Array<{
    sectionId: string;
    subjectName: string;
    periodsRemaining: number;
    reason: string;
  }>;
  softViolations: Array<{ type: string; description: string; penalty: number }>;
}

const DEFAULT_DAYS = [
  { key: 'SUNDAY', labelEn: 'Sunday (SUN)', labelBn: 'রবিবার (SUN)' },
  { key: 'MONDAY', labelEn: 'Monday (MON)', labelBn: 'সোমবার (MON)' },
  { key: 'TUESDAY', labelEn: 'Tuesday (TUE)', labelBn: 'মঙ্গলবার (TUE)' },
  { key: 'WEDNESDAY', labelEn: 'Wednesday (WED)', labelBn: 'বুধবার (WED)' },
  { key: 'THURSDAY', labelEn: 'Thursday (THU)', labelBn: 'বৃহস্পতিবার (THU)' },
];

const FALLBACK_PERIODS: PeriodItem[] = [
  {
    id: '',
    periodNumber: 1,
    name: 'Period 1',
    startTime: '08:00',
    endTime: '08:45',
    isBreak: false,
  },
  {
    id: '',
    periodNumber: 2,
    name: 'Period 2',
    startTime: '08:45',
    endTime: '09:30',
    isBreak: false,
  },
  {
    id: '',
    periodNumber: 3,
    name: 'Period 3',
    startTime: '09:30',
    endTime: '10:15',
    isBreak: false,
  },
  {
    id: '',
    periodNumber: 4,
    name: 'Period 4',
    startTime: '10:15',
    endTime: '11:00',
    isBreak: false,
  },
  {
    id: '',
    periodNumber: 5,
    name: 'Period 5',
    startTime: '11:15',
    endTime: '12:00',
    isBreak: false,
  },
  {
    id: '',
    periodNumber: 6,
    name: 'Period 6',
    startTime: '12:00',
    endTime: '12:45',
    isBreak: false,
  },
];

export default function TimetableDashboardPage() {
  const { bi, locale } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<TimetableHubTab>('grid');

  const [timetables, setTimetables] = useState<TimetableRecord[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<TimetableRecord | null>(null);
  const [sectionFilter, setSectionFilter] = useState('');

  const [shifts, setShifts] = useState<ShiftOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teachingLoads, setTeachingLoads] = useState<TeachingLoadItem[]>([]);
  const [availabilities, setAvailabilities] = useState<TeacherAvailabilityItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Timetable Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newYearId, setNewYearId] = useState('');
  const [newShiftId, setNewShiftId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().split('T')[0]!);

  // Add Manual Slot Modal
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slotDay, setSlotDay] = useState('SUNDAY');
  const [slotPeriodId, setSlotPeriodId] = useState('');
  const [slotSectionId, setSlotSectionId] = useState('');
  const [slotSubjectId, setSlotSubjectId] = useState('');
  const [slotTeacherId, setSlotTeacherId] = useState('');
  const [slotRoomId, setSlotRoomId] = useState('');
  const [slotIsLab, setSlotIsLab] = useState(false);

  // Auto-generator state
  const [maxPeriodsPerDay, setMaxPeriodsPerDay] = useState('5');
  const [genReport, setGenReport] = useState<GeneratorReportState | null>(null);

  // Substitute assignment state
  const [subDate, setSubDate] = useState(() => new Date().toISOString().split('T')[0]!);
  const [subSlotId, setSubSlotId] = useState('');
  const [subReason, setSubReason] = useState('Teacher leave / substitute coverage');
  const [suggestedSubs, setSuggestedSubs] = useState<SuggestedSubstituteItem[]>([]);
  const [assignedSubs, setAssignedSubs] = useState<AssignedSubstituteItem[]>([]);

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
        setSubSlotId((prev) =>
          prev && res?.slots?.some((s) => s.id === prev) ? prev : (res?.slots?.[0]?.id ?? ''),
        );
      } catch (err: unknown) {
        setError(
          extractErrorMessage(err, bi('Failed to load routine slots.', 'রুটিন স্লট লোড করা যায়নি।')),
        );
      }
    },
    [bi],
  );

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        ttRes,
        shiftRes,
        yearRes,
        teacherRes,
        roomRes,
        lvlRes,
        secRes,
        subjRes,
        loadsRes,
        availRes,
      ] = await Promise.all([
        apiClient.get<unknown>('/api/v1/timetable'),
        apiClient.get<unknown>('/api/v1/timetable/shifts').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/years').catch(() => []),
        apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
        apiClient.get<unknown>('/api/v1/timetable/rooms').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/sections').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
        apiClient.get<unknown>('/api/v1/timetable/teaching-loads').catch(() => []),
        apiClient.get<unknown>('/api/v1/timetable/teacher-availability').catch(() => []),
      ]);

      const ttList = unwrapArray<TimetableRecord>(ttRes);
      const shiftList = unwrapArray<ShiftOption>(shiftRes);
      const yearList = unwrapArray<AcademicYearOption>(yearRes);
      const roomList = unwrapArray<RoomOption>(roomRes);

      setTimetables(ttList);
      setShifts(shiftList);
      setYears(yearList);
      setTeachers(unwrapArray<TeacherOption>(teacherRes));
      setRooms(roomList);
      setLevels(unwrapArray<LevelOption>(lvlRes));
      setSections(unwrapArray<SectionOption>(secRes));
      setSubjects(unwrapArray<SubjectOption>(subjRes));
      setTeachingLoads(unwrapArray<TeachingLoadItem>(loadsRes));
      setAvailabilities(unwrapArray<TeacherAvailabilityItem>(availRes));

      setSelectedId((prev) =>
        prev && ttList.some((t) => t.id === prev) ? prev : (ttList[0]?.id ?? ''),
      );
      setNewShiftId((prev) => prev || shiftList[0]?.id || '');
      const currentYear = yearList.find((y) => y.isCurrent) ?? yearList[0];
      setNewYearId((prev) => prev || currentYear?.id || '');
      setSlotRoomId((prev) => prev || roomList[0]?.id || '');
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to load timetables.', 'ক্লাস রুটিন লোড করা যায়নি।')),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  const loadSubstitutesForDate = useCallback(async (date: string) => {
    try {
      const res = await apiClient.get<unknown>(
        `/api/v1/timetable/substitutes?date=${encodeURIComponent(date)}`,
      );
      setAssignedSubs(unwrapArray<AssignedSubstituteItem>(res));
    } catch {
      setAssignedSubs([]);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    if (activeTab === 'substitute' && subDate) {
      void loadSubstitutesForDate(subDate);
    }
  }, [activeTab, subDate, loadSubstitutesForDate]);

  const activeShift = useMemo(
    () => detail?.shift ?? shifts.find((s) => s.id === detail?.shiftId) ?? shifts[0] ?? null,
    [detail, shifts],
  );

  const days = useMemo(() => {
    const opDays = activeShift?.operatingDays;
    if (Array.isArray(opDays) && opDays.length > 0) {
      return opDays.map((key) => {
        const upper = key.toUpperCase();
        const found = WEEK_DAYS.find((d) => d.key === upper);
        return {
          key: upper,
          label: found ? (locale === 'bn' ? found.bn : found.en) : upper,
        };
      });
    }
    return DEFAULT_DAYS.map((d) => ({
      key: d.key,
      label: locale === 'bn' ? d.labelBn : d.labelEn,
    }));
  }, [activeShift, locale]);

  const periods = useMemo<PeriodItem[]>(() => {
    const shiftPeriods = activeShift?.periods;
    if (Array.isArray(shiftPeriods) && shiftPeriods.length > 0) {
      return [...shiftPeriods].sort((a, b) => a.periodNumber - b.periodNumber);
    }
    return FALLBACK_PERIODS.map((p) => ({
      ...p,
      name: locale === 'bn' ? `পিরিয়ড ${formatDigits(p.periodNumber, locale)}` : p.name,
    }));
  }, [activeShift, locale]);

  const allSlots = useMemo(() => detail?.slots ?? [], [detail]);

  const slots = useMemo(() => {
    if (!sectionFilter) return allSlots;
    return allSlots.filter((s) => s.sectionId === sectionFilter);
  }, [allSlots, sectionFilter]);

  // Detect live double-booking conflicts across teacher/room/section for same day + period
  const conflictingSlotIds = useMemo(() => {
    const conflicts = new Set<string>();
    const seenTeacher = new Map<string, string>();
    const seenRoom = new Map<string, string>();
    const seenSection = new Map<string, string>();

    for (const s of allSlots) {
      const pNum = s.period?.periodNumber ?? s.periodNumber ?? 1;
      const day = (s.dayOfWeek || '').toUpperCase();
      if (s.teacherId) {
        const key = `${day}:${pNum}:${s.teacherId}`;
        if (seenTeacher.has(key)) conflicts.add(s.id);
        else seenTeacher.set(key, s.id);
      }
      if (s.roomId) {
        const key = `${day}:${pNum}:${s.roomId}`;
        if (seenRoom.has(key)) conflicts.add(s.id);
        else seenRoom.set(key, s.id);
      }
      if (s.sectionId) {
        const key = `${day}:${pNum}:${s.sectionId}`;
        if (seenSection.has(key)) conflicts.add(s.id);
        else seenSection.set(key, s.id);
      }
    }
    return conflicts;
  }, [allSlots]);

  const conflictCount = conflictingSlotIds.size;

  const handleCreateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newYearId || !newShiftId || !effectiveFrom) {
      setError(
        bi(
          'Please enter routine title, academic year, shift, and effective date.',
          'রুটিনের নাম, শিক্ষাবর্ষ, শিফট ও শুরুর তারিখ নির্বাচন করুন।',
        ),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<TimetableRecord>('/api/v1/timetable', {
        title: newTitle.trim(),
        academicYearId: newYearId,
        shiftId: newShiftId,
        effectiveFrom,
      });
      setCreateOpen(false);
      setNewTitle('');
      setFeedback(bi('Draft timetable created!', 'ড্রাফট রুটিন তৈরি হয়েছে!'));
      await loadBase();
      if (created?.id) setSelectedId(created.id);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to create timetable.', 'নতুন রুটিন তৈরি করা যায়নি।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTimetable = async () => {
    if (!detail || detail.status === 'PUBLISHED') return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.delete(`/api/v1/timetable/${encodeURIComponent(detail.id)}`);
      setFeedback(bi('Draft timetable deleted.', 'ড্রাফট রুটিন মুছে ফেলা হয়েছে।'));
      setSelectedId('');
      await loadBase();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, bi('Failed to delete timetable.', 'রুটিন মুছে ফেলা যায়নি।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddSlotModal = () => {
    setError(null);
    setFeedback(null);
    const nonBreakPeriods = periods.filter((p) => !p.isBreak && p.id);
    setSlotDay(days[0]?.key ?? 'SUNDAY');
    setSlotPeriodId(nonBreakPeriods[0]?.id ?? '');
    setSlotSectionId(sectionFilter || sections[0]?.id || '');
    setSlotSubjectId(subjects[0]?.id ?? '');
    setSlotTeacherId(teachers[0]?.id ?? '');
    setSlotRoomId(rooms[0]?.id ?? '');
    setSlotIsLab(false);
    setSlotModalOpen(true);
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedId ||
      !slotDay ||
      !slotPeriodId ||
      !slotSectionId ||
      !slotSubjectId ||
      !slotTeacherId ||
      !slotRoomId
    ) {
      setError(
        bi(
          'Please select day, period, section, subject, teacher, and room.',
          'দিন, পিরিয়ড, শাখা, বিষয়, শিক্ষক ও রুম নির্বাচন করুন।',
        ),
      );
      return;
    }

    const subj = subjects.find((s) => s.id === slotSubjectId);
    const subjectName = getBilingualLabel(subj, locale, 'Subject');

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/timetable/${encodeURIComponent(selectedId)}/slots`, {
        dayOfWeek: slotDay,
        periodId: slotPeriodId,
        sectionId: slotSectionId,
        teacherId: slotTeacherId,
        roomId: slotRoomId,
        subjectId: slotSubjectId,
        subjectName,
        isLab: slotIsLab,
      });
      setSlotModalOpen(false);
      setFeedback(bi('Class slot added to routine.', 'নতুন ক্লাস স্লট রুটিনে যুক্ত হয়েছে।'));
      await loadDetail(selectedId);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to add class slot.', 'ক্লাস স্লট যুক্ত করা যায়নি।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveConflictSlot = async (slotId: string) => {
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.delete(
        `/api/v1/timetable/${encodeURIComponent(selectedId)}/slots/${encodeURIComponent(slotId)}`,
      );
      setDetail((prev) =>
        prev ? { ...prev, slots: (prev.slots ?? []).filter((s) => s.id !== slotId) } : prev,
      );
      setFeedback(bi('Conflicting slot removed.', 'কনফ্লিক্ট স্লট সমাধান করা হয়েছে।'));
    } catch (err: unknown) {
      setError(extractErrorMessage(err, bi('Failed to remove slot.', 'স্লট মুছে ফেলা যায়নি।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedId || conflictCount > 0) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/timetable/${encodeURIComponent(selectedId)}/publish`, {
        changeSummary: 'Published via Timetable Hub',
      });
      setFeedback(bi('Official routine published!', 'রুটিন অফিসিয়াল প্রকাশ করা হয়েছে!'));
      await loadBase();
      await loadDetail(selectedId);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to publish timetable.', 'রুটিন প্রকাশ করা যায়নি।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunGenerator = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<{
        placedCount?: number;
        penaltyScore?: number;
        slots?: unknown[];
        unplacedRequirements?: Array<{
          sectionId: string;
          subjectName: string;
          periodsRemaining: number;
          reason: string;
        }>;
        validationReport?: {
          totalPenaltyScore?: number;
          softViolations?: Array<{ type: string; description: string; penalty: number }>;
        };
      }>(`/api/v1/timetable/${encodeURIComponent(selectedId)}/generate`, {
        maxPeriodsPerDayThreshold: Math.min(10, Math.max(1, Number(maxPeriodsPerDay) || 5)),
      });

      const placed = Array.isArray(res?.slots) ? res.slots.length : (res?.placedCount ?? 0);
      const penalty = res?.validationReport?.totalPenaltyScore ?? res?.penaltyScore ?? 0;
      const unplacedReqs = Array.isArray(res?.unplacedRequirements) ? res.unplacedRequirements : [];
      const softVios = Array.isArray(res?.validationReport?.softViolations)
        ? res.validationReport.softViolations
        : [];

      setGenReport({
        placedCount: placed,
        penaltyScore: penalty,
        unplacedCount: unplacedReqs.length,
        unplacedRequirements: unplacedReqs,
        softViolations: softVios,
      });

      setFeedback(
        bi(
          'Draft routine generated! Review in grid before publishing.',
          'নতুন ড্রাফট রুটিন তৈরি হয়েছে!',
        ),
      );
      await loadDetail(selectedId);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to run auto-routine generator.', 'স্বয়ংক্রিয় রুটিন তৈরি ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuggestSubstitutes = async () => {
    const targetSlot = allSlots.find((s) => s.id === (subSlotId || allSlots[0]?.id));
    const periodId = targetSlot?.periodId || targetSlot?.period?.id;
    if (!subDate || !periodId) {
      setError(
        bi('Select a date and a target routine slot first.', 'আগে তারিখ এবং লক্ষ্য স্লট নির্বাচন করুন।'),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        date: subDate,
        periodId,
        ...(targetSlot?.subjectId ? { subjectId: targetSlot.subjectId } : {}),
      });
      const res = await apiClient.get<unknown>(
        `/api/v1/timetable/substitutes/suggest?${qs.toString()}`,
      );
      setSuggestedSubs(unwrapArray<SuggestedSubstituteItem>(res));
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to find free teachers.', 'মুক্ত শিক্ষক খুঁজতে সমস্যা হয়েছে।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubstitute = async (substituteTeacherId: string, teacherName: string) => {
    const targetSlotId = subSlotId || allSlots[0]?.id;
    if (!targetSlotId || !subDate) {
      setError(
        bi(
          'Select a routine slot and date before assigning a substitute.',
          'বিকল্প শিক্ষক নিয়োগের আগে স্লট ও তারিখ নির্বাচন করুন।',
        ),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/timetable/substitutes/assign', {
        timetableSlotId: targetSlotId,
        substituteTeacherId,
        date: subDate,
        reason: subReason.trim() || 'Teacher leave / substitute coverage',
      });
      setFeedback(
        bi(
          `Substitute teacher ${teacherName} assigned! Automatic SMS notification sent.`,
          `বিকল্প শিক্ষক ${teacherName} নিযুক্ত হয়েছেন! স্বয়ংক্রিয় এসএমএস নোটিফিকেশন পাঠানো হয়েছে।`,
        ),
      );
      await loadSubstitutesForDate(subDate);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to assign substitute teacher.', 'বিকল্প শিক্ষক নিয়োগ করা যায়নি।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSubstitute = async (assignmentId: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.delete(`/api/v1/timetable/substitutes/${encodeURIComponent(assignmentId)}`);
      setFeedback(bi('Substitute assignment cancelled.', 'বিকল্প শিক্ষক নিয়োগ বাতিল করা হয়েছে।'));
      await loadSubstitutesForDate(subDate);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to cancel substitute assignment.', 'নিয়োগ বাতিল করা যায়নি।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const totalPeriodsCount = useMemo(
    () => shifts.reduce((acc, s) => acc + (s.periods?.length ?? 0), 0),
    [shifts],
  );

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {bi('Class Routine & Timetable Management', 'ক্লাস রুটিন ও সময়সূচি ব্যবস্থাপনা')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Routine grid editor, conflict detection, auto-routine generator, teaching loads, shifts, rooms, and substitute assignment.',
              'রুটিন গ্রিড এডিটর, কনফ্লিক্ট শনাক্তকরণ, স্বয়ংক্রিয় রুটিন জেনারেটর, পাঠদান লোড, শিফট-রুম সেটআপ ও বিকল্প শিক্ষক নিয়োগ।',
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadBase();
              if (selectedId) void loadDetail(selectedId);
            }}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
          <Can permission="timetable.manage">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setFeedback(null);
                setCreateOpen(true);
              }}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
            >
              {bi('+ Create Draft Routine', '+ নতুন ড্রাফট রুটিন')}
            </button>
          </Can>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {bi('Shifts & Periods', 'শিফট ও পিরিয়ড')}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatDigits(shifts.length, locale)} / {formatDigits(totalPeriodsCount, locale)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {bi('Rooms & Labs', 'ক্লাসরুম ও ল্যাব')}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatDigits(rooms.length, locale)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {bi('Teaching Loads', 'পাঠদান লোড')}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatDigits(teachingLoads.length, locale)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {bi('Routine Slots', 'সক্রিয় ক্লাস স্লট')}
          </div>
          <div className="text-2xl font-bold text-[#2E7D32] mt-1">
            {formatDigits(allSlots.length, locale)}
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-none px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-xs text-[#1B5E20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Timetable Selector + 5 Boxed Tabs */}
      <div className="bg-white border border-slate-200 rounded-none p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Selected Timetable', 'নির্বাচিত রুটিন')}
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('-- Select Timetable --', '-- রুটিন নির্বাচন করুন --')}</option>
              {timetables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title || t.name || 'Untitled'} ({t.status})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Filter by Section', 'শাখা অনুযায়ী ফিল্টার')}
            </label>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Sections', 'সকল শাখা')}</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>

          {detail && (
            <div className="md:col-span-3 flex items-center justify-end gap-2">
              <span
                className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border rounded-none ${
                  detail.status === 'PUBLISHED'
                    ? 'bg-[#EDF7EE] border-[#C8E6C9] text-[#1B5E20]'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {detail.status}
              </span>
              {detail.status !== 'PUBLISHED' && (
                <Can permission="timetable.manage">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDeleteTimetable()}
                    className="px-3 py-1.5 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                  >
                    {bi('Delete Draft', 'ড্রাফট মুছুন')}
                  </button>
                </Can>
              )}
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('grid')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'grid'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi(
              `Routine Grid Editor (${conflictCount} conflicts)`,
              `রুটিন গ্রিড এডিটর (${conflictCount} টি কনফ্লিক্ট)`,
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'generate'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi('Auto-Routine Generator', 'স্বয়ংক্রিয় রুটিন জেনারেটর')}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('substitute')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'substitute'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi('Substitute Teacher Assignment', 'বিকল্প শিক্ষক নিয়োগ')}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('loads')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'loads'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi('Teaching Loads & Availability', 'পাঠদান লোড ও প্রাপ্যতা')} (
            {formatDigits(teachingLoads.length, locale)})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
              activeTab === 'setup'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi('Shifts, Periods & Rooms', 'শিফট, পিরিয়ড ও রুম')}
          </button>
        </div>
      </div>

      {/* TAB 1: ROUTINE GRID EDITOR */}
      {activeTab === 'grid' && (
        <div className="bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Interactive Weekly Routine Grid', 'সাপ্তাহিক রুটিন গ্রিড')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Add or remove class slots directly. Double-booking conflicts for teachers, rooms, or sections are highlighted in red.',
                  'সরাসরি ক্লাস স্লট যোগ বা পরিবর্তন করুন। শিক্ষক, রুম বা শাখার ডবল-বুকিং কনফ্লিক্ট লাল রঙে দেখাবে।',
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Can permission="timetable.manage">
                <button
                  type="button"
                  disabled={!selectedId || detail?.status === 'PUBLISHED'}
                  onClick={handleOpenAddSlotModal}
                  className="px-3.5 py-2 border border-[#C8E6C9] bg-[#EDF7EE] hover:bg-[#DCEDD9] text-[#1B5E20] text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {bi('+ Add Manual Slot', '+ ক্লাস স্লট যোগ করুন')}
                </button>
              </Can>
              <Can permission="timetable.publish">
                <button
                  type="button"
                  disabled={!selectedId || conflictCount > 0 || submitting}
                  onClick={() => void handlePublish()}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {bi('Publish Official Routine', 'রুটিন অফিসিয়াল প্রকাশ করুন')}
                </button>
              </Can>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi('Loading routine grid...', 'রুটিন গ্রিড লোড হচ্ছে...')}
            </div>
          ) : !detail ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">
                {shifts.length === 0
                  ? bi(
                      'No shifts configured yet. Go to the "Shifts, Periods & Rooms" tab first to set up a shift and periods.',
                      'এখনো কোনো শিফট তৈরি করা হয়নি। প্রথমে "শিফট, পিরিয়ড ও রুম" ট্যাব থেকে শিফট ও পিরিয়ড তৈরি করুন।',
                    )
                  : bi(
                      'No timetables created yet. Click "+ Create Draft Routine" above to get started.',
                      'এখনো কোনো রুটিন তৈরি হয়নি। শুরু করতে উপরে "+ নতুন ড্রাফট রুটিন" ক্লিক করুন।',
                    )}
              </p>
              {shifts.length === 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Go to Shifts & Rooms Setup', 'শিফট ও রুম সেটআপে যান')}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 w-40 font-bold">
                      {bi('Time & Period', 'সময় ও পিরিয়ড')}
                    </th>
                    {days.map((d) => (
                      <th key={d.key} className="py-3 px-4 font-bold">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periods.map((p) => (
                    <tr key={p.id || p.periodNumber} className={p.isBreak ? 'bg-amber-50/40' : ''}>
                      <td className="py-3 px-4 align-top font-semibold text-slate-800 bg-slate-50/60 border-r border-slate-100">
                        <div>
                          {p.name}
                          {p.isBreak && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded-none">
                              {bi('Break', 'বিরতি')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                          {p.startTime} – {p.endTime}
                        </div>
                      </td>

                      {days.map((d) => {
                        if (p.isBreak) {
                          return (
                            <td
                              key={d.key}
                              className="py-3 px-3 text-center text-[11px] text-amber-700 font-medium"
                            >
                              {bi('Tiffin / Break', 'বিরতি')}
                            </td>
                          );
                        }
                        const cellSlots = slots.filter(
                          (s) =>
                            (s.dayOfWeek || '').toUpperCase() === d.key &&
                            (s.period?.periodNumber ?? s.periodNumber ?? 1) === p.periodNumber,
                        );
                        return (
                          <td
                            key={d.key}
                            className="py-2 px-2 align-top space-y-2 min-w-[175px] border-r border-slate-100 last:border-r-0"
                          >
                            {cellSlots.map((slot) => {
                              const isConflict = conflictingSlotIds.has(slot.id);
                              const subjectTitle =
                                getBilingualLabel(slot.subject, locale) ||
                                slot.subjectName ||
                                'Subject';
                              const teacherTitle = getBilingualLabel(
                                slot.teacher,
                                locale,
                                'Teacher',
                              );
                              return (
                                <div
                                  key={slot.id}
                                  className={`p-2.5 border rounded-none space-y-1 ${
                                    isConflict
                                      ? 'bg-red-50 border-red-400'
                                      : 'bg-white border-slate-200 hover:border-[#2E7D32]'
                                  }`}
                                >
                                  {isConflict && (
                                    <div className="flex items-center justify-between text-[11px] font-bold text-red-700">
                                      <span>
                                        {bi('Double Booking Conflict!', '⚠️ ডবল বুকিং কনফ্লিক্ট!')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void handleResolveConflictSlot(slot.id)}
                                        className="underline hover:text-red-900 cursor-pointer"
                                      >
                                        {bi('Resolve', 'পরিবর্তন')}
                                      </button>
                                    </div>
                                  )}
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-bold text-slate-900">{subjectTitle}</span>
                                    {slot.section?.name && (
                                      <span className="text-[10px] px-1.5 py-0.5 bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] font-semibold rounded-none shrink-0">
                                        {slot.section.name}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-600">{teacherTitle}</p>
                                  <div className="flex items-center justify-between pt-0.5">
                                    <span className="text-[10px] text-slate-400">
                                      {slot.room?.name || ''}
                                    </span>
                                    {!isConflict && detail.status !== 'PUBLISHED' && (
                                      <Can permission="timetable.manage">
                                        <button
                                          type="button"
                                          disabled={submitting}
                                          onClick={() => void handleResolveConflictSlot(slot.id)}
                                          className="text-[10px] text-red-600 hover:underline cursor-pointer"
                                        >
                                          {bi('Remove', 'মুছুন')}
                                        </button>
                                      </Can>
                                    )}
                                  </div>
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

      {/* TAB 2: AUTO-ROUTINE GENERATOR */}
      {activeTab === 'generate' && (
        <div className="bg-white border border-slate-200 rounded-none p-5 space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-none text-xs text-amber-900">
            {bi(
              'Note: The auto-routine generator creates a draft preview only and never publishes directly without your review.',
              'দ্রষ্টব্য: স্বয়ংক্রিয় জেনারেটর কেবল খসড়া প্রিভিউ তৈরি করে; আপনার যাচাই ছাড়া সরাসরি লাইভ/পাবলিশ করে না।',
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Max Periods / Teacher / Day', 'শিক্ষক প্রতি দৈনিক সর্বোচ্চ ক্লাস')}
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={maxPeriodsPerDay}
                onChange={(e) => setMaxPeriodsPerDay(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!selectedId || submitting || detail?.status === 'PUBLISHED'}
                onClick={() => void handleRunGenerator()}
                className="px-5 py-2.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? bi('Running Solver...', 'রুটিন তৈরি হচ্ছে...')
                  : bi('Generate New Draft Routine', 'নতুন ড্রাফট রুটিন তৈরি করুন')}
              </button>
              <span className="text-xs text-slate-500">
                {bi('Configured loads:', 'পাঠদান লোড:')}{' '}
                <strong>{formatDigits(teachingLoads.length, locale)}</strong>
              </span>
            </div>
          </div>

          {genReport && (
            <div className="space-y-4 pt-2">
              <div className="p-4 bg-[#EDF7EE] border border-[#C8E6C9] rounded-none text-xs text-[#1B5E20] flex flex-wrap gap-6">
                <div>
                  {bi('Placed Slots:', 'বসানো স্লট:')}{' '}
                  <strong className="text-sm">{formatDigits(genReport.placedCount, locale)}</strong>
                </div>
                <div>
                  {bi('Penalty Score:', 'পেনাল্টি স্কোর:')}{' '}
                  <strong className="text-sm">
                    {formatDigits(genReport.penaltyScore, locale)}
                  </strong>
                </div>
                <div>
                  {bi('Unplaced Requirements:', 'অসমাপ্ত লোড:')}{' '}
                  <strong className="text-sm">
                    {formatDigits(genReport.unplacedCount, locale)}
                  </strong>
                </div>
              </div>

              {genReport.unplacedRequirements.length > 0 && (
                <div className="border border-red-200 bg-red-50 p-4 rounded-none space-y-2">
                  <h4 className="text-xs font-bold text-red-800">
                    {bi('Unplaced Requirements', 'যে ক্লাসগুলো বসানো যায়নি')}
                  </h4>
                  <ul className="space-y-1 text-xs text-red-700 list-disc pl-4">
                    {genReport.unplacedRequirements.map((u, idx) => (
                      <li key={idx}>
                        <strong>{u.subjectName}</strong> ({u.periodsRemaining}{' '}
                        {bi('periods remaining', 'পিরিয়ড বাকি')}) — {u.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {genReport.softViolations.length > 0 && (
                <div className="border border-amber-200 bg-amber-50 p-4 rounded-none space-y-2">
                  <h4 className="text-xs font-bold text-amber-900">
                    {bi('Soft Constraint Notices', 'অপ্টিমাইজেশন নোট')}
                  </h4>
                  <ul className="space-y-1 text-xs text-amber-800 list-disc pl-4">
                    {genReport.softViolations.slice(0, 10).map((sv, idx) => (
                      <li key={idx}>{sv.description}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SUBSTITUTE TEACHER ASSIGNMENT */}
      {activeTab === 'substitute' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-none p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Substitution Date', 'তারিখ')}
                </label>
                <input
                  type="date"
                  value={subDate}
                  onChange={(e) => setSubDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Target Routine Slot', 'রুটিন স্লট')}
                </label>
                <select
                  value={subSlotId}
                  onChange={(e) => setSubSlotId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                >
                  <option value="">{bi('-- Select Slot --', '-- স্লট --')}</option>
                  {allSlots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getDayLabel(s.dayOfWeek, locale)} · P
                      {s.period?.periodNumber ?? s.periodNumber ?? 1} —{' '}
                      {getBilingualLabel(s.subject, locale) || s.subjectName || 'Class'} (
                      {s.section?.name || ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Reason', 'কারণ')}
                </label>
                <input
                  type="text"
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                />
              </div>

              <div className="md:col-span-2">
                <Can permission="substitute.assign">
                  <button
                    type="button"
                    disabled={submitting || allSlots.length === 0}
                    onClick={() => void handleSuggestSubstitutes()}
                    className="w-full px-3 py-2 border border-[#C8E6C9] bg-[#EDF7EE] hover:bg-[#DCEDD9] text-[#1B5E20] text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                  >
                    {bi('Suggest Free', 'মুক্ত শিক্ষক খুঁজুন')}
                  </button>
                </Can>
              </div>
            </div>

            {suggestedSubs.length > 0 && (
              <div className="border border-[#C8E6C9] bg-[#EDF7EE]/50 p-4 rounded-none space-y-2">
                <h4 className="text-xs font-bold text-[#1B5E20]">
                  {bi('Suggested Free Teachers (Same Subject Prioritized)', 'প্রস্তাবিত মুক্ত শিক্ষক')}
                </h4>
                <div className="divide-y divide-[#C8E6C9]">
                  {suggestedSubs.map((st) => {
                    const stName =
                      locale === 'bn' ? st.nameBn || st.nameEn : st.nameEn || st.nameBn;
                    return (
                      <div
                        key={st.teacherId}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <div className="text-xs">
                          <span className="font-bold text-slate-900">{stName}</span>
                          {st.designation && (
                            <span className="text-slate-500 ml-2">{st.designation}</span>
                          )}
                          {st.isSameSubject && (
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold bg-[#2E7D32] text-white rounded-none">
                              {bi('Same Subject', 'একই বিষয়')}
                            </span>
                          )}
                        </div>
                        <Can permission="substitute.assign">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleAssignSubstitute(st.teacherId, stName)}
                            className="px-3 py-1 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                          >
                            {bi('Assign Substitute', 'বিকল্প শিক্ষক নিযুক্ত করুন')}
                          </button>
                        </Can>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Full Teacher Directory */}
            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                {bi('Teacher Directory', 'শিক্ষক তালিকা')} ({formatDigits(teachers.length, locale)})
              </h3>
              {teachers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi(
                    'No teachers available in directory.',
                    'শিক্ষক তালিকায় কোনো শিক্ষক পাওয়া যায়নি।',
                  )}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200">
                  {teachers.map((t) => {
                    const tName = getBilingualLabel(t, locale, 'Teacher');
                    return (
                      <div
                        key={t.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div>
                          <p className="font-bold text-xs text-slate-900">{tName}</p>
                          {t.designation && (
                            <p className="text-[11px] text-slate-500">{t.designation}</p>
                          )}
                        </div>
                        <Can permission="substitute.assign">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleAssignSubstitute(t.id, tName)}
                            className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                          >
                            {bi('Assign Substitute', 'বিকল্প শিক্ষক নিযুক্ত করুন')}
                          </button>
                        </Can>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Assigned Substitutes History */}
          <div className="bg-white border border-slate-200 rounded-none overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                {bi(
                  'Substitute Assignments for Selected Date',
                  'নির্বাচিত তারিখের বিকল্প শিক্ষক নিয়োগ তালিকা',
                )}
              </h3>
            </div>
            {assignedSubs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {bi(
                  'No substitutes assigned for this date.',
                  'এই তারিখে কোনো বিকল্প শিক্ষক নিয়োগ দেওয়া হয়নি।',
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                      <th className="py-2.5 px-4 font-bold">
                        {bi('Date & Period', 'তারিখ ও পিরিয়ড')}
                      </th>
                      <th className="py-2.5 px-4 font-bold">
                        {bi('Class / Subject', 'শাখা ও বিষয়')}
                      </th>
                      <th className="py-2.5 px-4 font-bold">
                        {bi('Original -> Substitute', 'মূল -> বিকল্প শিক্ষক')}
                      </th>
                      <th className="py-2.5 px-4 font-bold">{bi('Status', 'অবস্থা')}</th>
                      <th className="py-2.5 px-4 font-bold text-right">{bi('Action', 'অ্যাকশন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignedSubs.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {formatDhakaDate(sub.date, locale)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sub.period?.name || ''} ({sub.period?.startTime}–{sub.period?.endTime})
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {sub.slot?.subjectName || 'Class'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sub.section?.name || ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="text-slate-500">
                            {getBilingualLabel(sub.originalTeacher, locale, 'Original')}
                          </span>
                          <span className="mx-1.5">→</span>
                          <span className="font-bold text-[#2E7D32]">
                            {getBilingualLabel(sub.substituteTeacher, locale, 'Substitute')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold border rounded-none ${
                              sub.status === 'CANCELLED'
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-[#EDF7EE] border-[#C8E6C9] text-[#1B5E20]'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {sub.status === 'ASSIGNED' && (
                            <Can permission="substitute.assign">
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleCancelSubstitute(sub.id)}
                                className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-none cursor-pointer"
                              >
                                {bi('Cancel', 'বাতিল')}
                              </button>
                            </Can>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TEACHING LOADS & AVAILABILITY */}
      {activeTab === 'loads' && (
        <TeachingLoadsTab
          years={years}
          levels={levels}
          sections={sections}
          subjects={subjects}
          teachers={teachers}
          rooms={rooms}
          periods={periods}
          teachingLoads={teachingLoads}
          availabilities={availabilities}
          onRefresh={loadBase}
          onFeedback={(msg) => {
            setError(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setError(msg);
          }}
        />
      )}

      {/* TAB 5: SHIFTS, PERIODS & ROOMS SETUP */}
      {activeTab === 'setup' && (
        <SetupTab
          shifts={shifts}
          rooms={rooms}
          onRefresh={loadBase}
          onFeedback={(msg) => {
            setError(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setError(msg);
          }}
        />
      )}

      {/* Create Draft Timetable Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Create Draft Timetable', 'নতুন ড্রাফট রুটিন তৈরি করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateTimetable(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Timetable Title *', 'রুটিনের নাম *')}
                </label>
                <input
                  type="text"
                  placeholder={bi(
                    'e.g., Morning Shift Routine 2026',
                    'যেমন: প্রভাতী শিফট রুটিন ২০২৬',
                  )}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Academic Year *', 'শিক্ষাবর্ষ *')}
                </label>
                <select
                  value={newYearId}
                  onChange={(e) => setNewYearId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                >
                  <option value="">{bi('-- Select Year --', '-- শিক্ষাবর্ষ --')}</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Shift *', 'শিফট *')}
                </label>
                <select
                  value={newShiftId}
                  onChange={(e) => setNewShiftId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                >
                  <option value="">{bi('-- Select Shift --', '-- শিফট --')}</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Effective From *', 'কার্যকর হওয়ার তারিখ *')}
                </label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? bi('Creating...', 'তৈরি হচ্ছে...')
                    : bi('Create Routine', 'রুটিন তৈরি করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Manual Class Slot Modal */}
      {slotModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Add Class Slot Manually', 'ম্যানুয়াল ক্লাস স্লট যোগ করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAddSlot(e)} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Day of Week *', 'দিন *')}
                  </label>
                  <select
                    value={slotDay}
                    onChange={(e) => setSlotDay(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    {days.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Period *', 'পিরিয়ড *')}
                  </label>
                  <select
                    value={slotPeriodId}
                    onChange={(e) => setSlotPeriodId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select period', 'পিরিয়ড নির্বাচন করুন')}</option>
                    {periods
                      .filter((p) => !p.isBreak && p.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.startTime}–{p.endTime})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Section *', 'শাখা *')}
                  </label>
                  <select
                    value={slotSectionId}
                    onChange={(e) => setSlotSectionId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select section', 'শাখা নির্বাচন করুন')}</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Subject *', 'বিষয় *')}
                  </label>
                  <select
                    value={slotSubjectId}
                    onChange={(e) => setSlotSubjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select subject', 'বিষয় নির্বাচন করুন')}</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {getBilingualLabel(sub, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Teacher *', 'শিক্ষক *')}
                  </label>
                  <select
                    value={slotTeacherId}
                    onChange={(e) => setSlotTeacherId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select teacher', 'শিক্ষক নির্বাচন করুন')}</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {getBilingualLabel(t, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Room *', 'রুম *')}
                  </label>
                  <select
                    value={slotRoomId}
                    onChange={(e) => setSlotRoomId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select room', 'রুম নির্বাচন করুন')}</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={slotIsLab}
                  onChange={(e) => setSlotIsLab(e.target.checked)}
                  className="accent-[#2E7D32]"
                />
                <span>{bi('Practical / Lab Class', 'ব্যবহারিক / ল্যাব ক্লাস')}</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSlotModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? bi('Adding...', 'যুক্ত হচ্ছে...')
                    : bi('Save Class Slot', 'স্লট সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
