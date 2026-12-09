'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { IdCardCameraScanner } from '@/components/attendance/id-card-scanner';
import { Button, Modal, Select } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

export type DailyOpsSubTab = 'marking' | 'id-scan' | 'qr' | 'leave' | 'reports';
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE';

interface AcademicLevelOption {
  id: string;
  name: string;
  nameBn?: string;
}

interface SectionSubjectAssignmentOption {
  id: string;
  subjectId: string;
  teacherId: string;
  subject?: {
    id: string;
    name: string;
    nameBn?: string | null;
    code?: string;
  };
}

interface AcademicSectionOption {
  id: string;
  name: string;
  nameBn?: string;
  levelId: string;
  attendanceMode?: 'DAILY' | 'SUBJECT_WISE';
  sectionSubjectTeachers?: SectionSubjectAssignmentOption[];
}

interface StudentAttendanceRow {
  studentId: string;
  studentCode?: string;
  nameEn: string;
  nameBn: string;
  roll: number;
  status: AttendanceStatus;
}

interface LeaveRequestItem {
  id: string;
  staffNameEn: string;
  staffNameBn: string;
  leaveTypeEn: string;
  leaveTypeBn: string;
  startDate: string;
  endDate: string;
  reasonEn: string;
  reasonBn: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
}

interface ClassDailyAttendanceRow {
  levelId: string;
  levelName: string;
  levelNameBn: string;
  sectionId: string;
  sectionName: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  attendancePercentage: number;
}

interface DailyByClassResponse {
  date: string;
  overall: {
    totalStudents: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    leaveCount: number;
    attendancePercentage: number;
  };
  classes: ClassDailyAttendanceRow[];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function DailyOperationsPanel({
  initialSubTab = 'marking',
}: {
  initialSubTab?: DailyOpsSubTab;
}) {
  const { locale, bi } = useDashboardI18n();
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'PRINCIPAL', 'HEADMASTER'].includes(
    (user?.role ?? '').toUpperCase(),
  );

  const [subTab, setSubTab] = useState<DailyOpsSubTab>(initialSubTab);
  const [sheetSearch, setSheetSearch] = useState('');
  const [reportClassSearch, setReportClassSearch] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Academic Metadata
  const [levels, setLevels] = useState<AcademicLevelOption[]>([]);
  const [sections, setSections] = useState<AcademicSectionOption[]>([]);
  const [selectedLevel, setSelectedLevel] = useState('CLS-10');
  const [selectedSection, setSelectedSection] = useState('SEC-A');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [allSubjectsFallback, setAllSubjectsFallback] = useState<
    Array<{ id: string; name: string; nameBn?: string | null; code?: string }>
  >([]);
  const [dailyTakenInfo, setDailyTakenInfo] = useState<{
    count: number;
    markedById: string | null;
    markedByName: string | null;
  } | null>(null);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  // Sheet State
  const [attendanceSheet, setAttendanceSheet] = useState<StudentAttendanceRow[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [savingStudentIds, setSavingStudentIds] = useState<Record<string, boolean>>({});
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Rotating QR State
  const [qrToken, setQrToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrExpiresSeconds, setQrExpiresSeconds] = useState(30);
  const [qrSecondsRemaining, setQrSecondsRemaining] = useState(30);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);

  // Leave Requests State
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [isLoadingLeaves, setIsLoadingLeaves] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestItem | null>(null);
  const [leaveReviewAction, setLeaveReviewAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [leaveReviewNote, setLeaveReviewNote] = useState('');
  const [isReviewingLeave, setIsReviewingLeave] = useState(false);

  // Daily Reports State
  const [allClassesReport, setAllClassesReport] = useState<DailyByClassResponse | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  const activeSectionObj = useMemo(
    () => sections.find((s) => s.id === selectedSection) ?? null,
    [sections, selectedSection],
  );
  const sectionAttendanceMode: 'DAILY' | 'SUBJECT_WISE' =
    activeSectionObj?.attendanceMode === 'SUBJECT_WISE' ? 'SUBJECT_WISE' : 'DAILY';

  const sectionSubjectOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; nameBn?: string | null }>();
    for (const a of activeSectionObj?.sectionSubjectTeachers ?? []) {
      if (a.subject?.id && !map.has(a.subject.id)) {
        map.set(a.subject.id, {
          id: a.subject.id,
          name: a.subject.name,
          nameBn: a.subject.nameBn ?? null,
        });
      }
    }
    if (map.size === 0 && isAdmin) {
      for (const s of allSubjectsFallback) {
        if (!map.has(s.id)) {
          map.set(s.id, { id: s.id, name: s.name, nameBn: s.nameBn ?? null });
        }
      }
    }
    return Array.from(map.values());
  }, [activeSectionObj, isAdmin, allSubjectsFallback]);

  useEffect(() => {
    if (sectionAttendanceMode !== 'SUBJECT_WISE') return;
    if (
      sectionSubjectOptions.length > 0 &&
      !sectionSubjectOptions.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(sectionSubjectOptions[0]!.id);
    } else if (sectionSubjectOptions.length === 0 && selectedSubjectId !== '') {
      setSelectedSubjectId('');
    }
  }, [sectionAttendanceMode, sectionSubjectOptions, selectedSubjectId]);

  const effectivePeriod =
    sectionAttendanceMode === 'SUBJECT_WISE'
      ? selectedSubjectId
        ? `SUBJECT:${selectedSubjectId}`
        : ''
      : 'DAILY';

  const isLockedByAnotherTeacher =
    sectionAttendanceMode === 'DAILY' &&
    !isAdmin &&
    Boolean(
      dailyTakenInfo?.count && dailyTakenInfo.markedById && dailyTakenInfo.markedById !== user?.id,
    );

  const availableSections = useMemo(() => {
    if (sections.length === 0) return [];
    const matching = sections.filter((s) => s.levelId === selectedLevel);
    return matching.length > 0 ? matching : sections;
  }, [sections, selectedLevel]);

  // 1. Load Levels & Sections
  useEffect(() => {
    let active = true;
    async function loadAcademicStructure() {
      try {
        const [levelsRes, sectionsRes, subjectsRes] = await Promise.all([
          apiClient.get<AcademicLevelOption[]>('/api/academic-structure/levels').catch(() => []),
          apiClient
            .get<AcademicSectionOption[]>('/api/academic-structure/sections')
            .catch(() => []),
          isAdmin
            ? apiClient
                .get<Array<{ id: string; name: string; nameBn?: string | null; code?: string }>>(
                  '/api/academic-structure/subjects',
                )
                .catch(() => [])
            : Promise.resolve([]),
        ]);
        if (!active) return;
        if (Array.isArray(subjectsRes)) setAllSubjectsFallback(subjectsRes);

        if (Array.isArray(levelsRes) && levelsRes.length > 0) {
          setLevels(levelsRes);
          const firstLevelId = levelsRes[0]!.id;
          setSelectedLevel(firstLevelId);
          if (Array.isArray(sectionsRes) && sectionsRes.length > 0) {
            setSections(sectionsRes);
            const firstMatch =
              sectionsRes.find((s) => s.levelId === firstLevelId) ?? sectionsRes[0]!;
            setSelectedSection(firstMatch.id);
          }
        } else if (Array.isArray(sectionsRes) && sectionsRes.length > 0) {
          setSections(sectionsRes);
          setSelectedSection(sectionsRes[0]!.id);
        }
      } catch {
        // Fallback options retained
      }
    }
    void loadAcademicStructure();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleUpdateSectionMode = async (mode: 'DAILY' | 'SUBJECT_WISE') => {
    if (!UUID_REGEX.test(selectedSection) || sectionAttendanceMode === mode) return;
    setIsSavingPolicy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.patch(`/api/academic-structure/sections/${selectedSection}`, {
        attendanceMode: mode,
      });
      setSections((prev) =>
        prev.map((sec) => (sec.id === selectedSection ? { ...sec, attendanceMode: mode } : sec)),
      );
      setSuccessMessage(
        mode === 'SUBJECT_WISE'
          ? bi(
              'Section switched to Subject-wise Attendance.',
              'সাবজেক্ট ভিত্তিক উপস্থিতি চালু করা হয়েছে।',
            )
          : bi('Section switched to Daily Attendance.', 'দৈনিক একবার উপস্থিতি চালু করা হয়েছে।'),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update mode.', 'মোড পরিবর্তন করা যায়নি।'),
      );
    } finally {
      setIsSavingPolicy(false);
    }
  };

  // 2. Load Students + Saved Attendance
  const loadSectionAttendance = useCallback(async () => {
    if (!UUID_REGEX.test(selectedSection)) return;
    setIsLoadingStudents(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({ page: '1', limit: '100', sectionId: selectedSection });
      if (UUID_REGEX.test(selectedLevel)) qs.set('levelId', selectedLevel);

      const [studentsRes, recordsRes] = await Promise.all([
        apiClient
          .get<{
            data?: Array<{
              id: string;
              studentCode?: string;
              nameEn?: string;
              nameBn?: string;
              currentRollNumber?: string | number | null;
            }>;
          }>(`/api/students?${qs.toString()}`)
          .catch(() => null),
        effectivePeriod
          ? apiClient
              .get<
                Array<{
                  studentId: string;
                  status: AttendanceStatus;
                  markedById?: string | null;
                  markedByName?: string | null;
                }>
              >(
                `/api/attendance/students/records?sectionId=${encodeURIComponent(selectedSection)}&date=${encodeURIComponent(selectedDate)}&period=${encodeURIComponent(effectivePeriod)}`,
              )
              .catch(() => [])
          : Promise.resolve([]),
      ]);

      if (studentsRes && Array.isArray(studentsRes.data)) {
        const savedMap = new Map<string, AttendanceStatus>();
        let firstMarkerId: string | null = null;
        let firstMarkerName: string | null = null;
        if (Array.isArray(recordsRes)) {
          for (const rec of recordsRes) {
            if (!firstMarkerId && rec.markedById) {
              firstMarkerId = rec.markedById;
              firstMarkerName = rec.markedByName ?? null;
            }
            if (
              rec.status === 'PRESENT' ||
              rec.status === 'ABSENT' ||
              rec.status === 'LATE' ||
              rec.status === 'LEAVE'
            ) {
              savedMap.set(rec.studentId, rec.status);
            }
          }
          setDailyTakenInfo(
            recordsRes.length > 0
              ? {
                  count: recordsRes.length,
                  markedById: firstMarkerId,
                  markedByName: firstMarkerName,
                }
              : null,
          );
        } else {
          setDailyTakenInfo(null);
        }

        const mapped: StudentAttendanceRow[] = studentsRes.data.map((s, idx) => ({
          studentId: s.id,
          studentCode: s.studentCode || s.id.slice(0, 8),
          nameEn: s.nameEn || s.nameBn || 'Student',
          nameBn: s.nameBn || s.nameEn || 'শিক্ষার্থী',
          roll: Number(s.currentRollNumber) || idx + 1,
          status: savedMap.get(s.id) ?? 'PRESENT',
        }));
        mapped.sort((a, b) => a.roll - b.roll);
        setAttendanceSheet(mapped);
      }
    } finally {
      setIsLoadingStudents(false);
    }
  }, [selectedLevel, selectedSection, selectedDate, effectivePeriod]);

  useEffect(() => {
    void loadSectionAttendance();
  }, [loadSectionAttendance]);

  // 3. Auto-save attendance records
  const persistAttendanceRecords = useCallback(
    async (records: Array<{ studentId: string; status: AttendanceStatus }>, isBulk = false) => {
      if (records.length === 0) return;
      const validRecords = records.filter((r) => UUID_REGEX.test(r.studentId));
      if (!UUID_REGEX.test(selectedSection) || validRecords.length === 0) {
        setLastSavedAt(
          new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
            timeZone: 'Asia/Dhaka',
          }),
        );
        return;
      }

      if (isBulk) setIsBulkSaving(true);
      else {
        const flag: Record<string, boolean> = {};
        for (const r of validRecords) flag[r.studentId] = true;
        setSavingStudentIds((prev) => ({ ...prev, ...flag }));
      }
      setErrorMessage(null);

      try {
        await apiClient.post('/api/attendance/students/bulk', {
          sectionId: selectedSection,
          date: selectedDate,
          period: effectivePeriod,
          records: validRecords.map((r) => ({ studentId: r.studentId, status: r.status })),
        });
        setLastSavedAt(
          new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
            timeZone: 'Asia/Dhaka',
          }),
        );
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to auto-save attendance.', 'উপস্থিতি সংরক্ষণ ব্যর্থ হয়েছে।'),
        );
      } finally {
        if (isBulk) setIsBulkSaving(false);
        else {
          setSavingStudentIds((prev) => {
            const next = { ...prev };
            for (const r of validRecords) delete next[r.studentId];
            return next;
          });
        }
      }
    },
    [selectedSection, selectedDate, effectivePeriod, locale, bi],
  );

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceSheet((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row)),
    );
    void persistAttendanceRecords([{ studentId, status }], false);
  };

  const handleMarkAllPresent = () => {
    const updated = attendanceSheet.map((row) => ({
      ...row,
      status: 'PRESENT' as AttendanceStatus,
    }));
    setAttendanceSheet(updated);
    void persistAttendanceRecords(
      updated.map((r) => ({ studentId: r.studentId, status: 'PRESENT' })),
      true,
    );
  };

  // 4. Live Rotating QR
  const fetchLiveQrToken = useCallback(async () => {
    if (!UUID_REGEX.test(selectedSection)) {
      setQrToken(`SMART-QR-PREVIEW-${Date.now().toString(36).toUpperCase()}`);
      setQrExpiresSeconds(30);
      setQrSecondsRemaining(30);
      return;
    }
    setIsGeneratingQr(true);
    try {
      const res = await apiClient.post<{
        token?: string;
        qrDataUrl?: string;
        expiresInSeconds?: number;
      }>('/api/attendance/students/qr/generate', {
        sectionId: selectedSection,
        date: selectedDate,
        period: effectivePeriod,
      });
      if (res?.token) {
        setQrToken(res.token);
        setQrDataUrl(res.qrDataUrl || '');
        const ttl = res.expiresInSeconds && res.expiresInSeconds > 0 ? res.expiresInSeconds : 30;
        setQrExpiresSeconds(ttl);
        setQrSecondsRemaining(ttl);
      }
    } catch (err) {
      if (err instanceof ApiClientError) setErrorMessage(err.userMessage);
    } finally {
      setIsGeneratingQr(false);
    }
  }, [selectedSection, selectedDate, effectivePeriod]);

  useEffect(() => {
    if (subTab !== 'qr') return;
    void fetchLiveQrToken();
  }, [subTab, fetchLiveQrToken]);

  useEffect(() => {
    if (subTab !== 'qr') return;
    const timer = setInterval(() => {
      setQrSecondsRemaining((prev) => {
        if (prev <= 1) {
          void fetchLiveQrToken();
          return qrExpiresSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [subTab, fetchLiveQrToken, qrExpiresSeconds]);

  // 5. Leave Requests
  const loadLeaveRequests = useCallback(async () => {
    setIsLoadingLeaves(true);
    try {
      const res = await apiClient.get<
        Array<{
          id: string;
          status: LeaveRequestItem['status'];
          startDate: string;
          endDate: string;
          reason?: string;
          leaveType?: { code?: string; name?: string };
          teacher?: { nameEn?: string; nameBn?: string };
        }>
      >('/api/attendance/staff/leave/requests');
      if (Array.isArray(res)) {
        setLeaveRequests(
          res.map((r) => ({
            id: r.id,
            staffNameEn: r.teacher?.nameEn || r.teacher?.nameBn || 'Staff Member',
            staffNameBn: r.teacher?.nameBn || r.teacher?.nameEn || 'স্টাফ সদস্য',
            leaveTypeEn: r.leaveType?.name || r.leaveType?.code || 'Leave',
            leaveTypeBn: r.leaveType?.name || r.leaveType?.code || 'ছুটি',
            startDate: String(r.startDate).slice(0, 10),
            endDate: String(r.endDate).slice(0, 10),
            reasonEn: r.reason || '-',
            reasonBn: r.reason || '-',
            status: r.status,
          })),
        );
      }
    } finally {
      setIsLoadingLeaves(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'leave') void loadLeaveRequests();
  }, [subTab, loadLeaveRequests]);

  const handleConfirmLeaveReview = async () => {
    if (!selectedLeave) return;
    setIsReviewingLeave(true);
    setErrorMessage(null);
    try {
      await apiClient.patch(`/api/attendance/staff/leave/requests/${selectedLeave.id}/review`, {
        status: leaveReviewAction,
        ...(leaveReviewNote.trim() ? { reviewNote: leaveReviewNote.trim() } : {}),
      });
      setLeaveRequests((prev) =>
        prev.map((l) => (l.id === selectedLeave.id ? { ...l, status: leaveReviewAction } : l)),
      );
      setSuccessMessage(
        bi(
          `Leave request ${leaveReviewAction.toLowerCase()}.`,
          `ছুটির আবেদন ${leaveReviewAction === 'APPROVED' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} হয়েছে।`,
        ),
      );
      setSelectedLeave(null);
      setLeaveReviewNote('');
    } catch (err) {
      if (err instanceof ApiClientError) setErrorMessage(err.userMessage);
    } finally {
      setIsReviewingLeave(false);
    }
  };

  // 6. Daily Class-by-Class Report
  const loadDailyReport = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const res = await apiClient
        .get<DailyByClassResponse>(
          `/api/attendance/reports/daily-by-class?date=${encodeURIComponent(selectedDate)}`,
        )
        .catch(() => null);
      if (res && Array.isArray(res.classes)) setAllClassesReport(res);
    } finally {
      setIsLoadingReport(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (subTab === 'reports') void loadDailyReport();
  }, [subTab, loadDailyReport]);

  const filteredSheet = attendanceSheet.filter((row) => {
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return true;
    return [row.nameEn, row.nameBn, row.studentCode, String(row.roll)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const filteredReportClasses = (allClassesReport?.classes ?? []).filter((c) => {
    const q = reportClassSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.levelName, c.levelNameBn, c.sectionName].join(' ').toLowerCase().includes(q);
  });

  const sheetSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    for (const s of attendanceSheet) {
      if (s.status === 'PRESENT') present++;
      else if (s.status === 'ABSENT') absent++;
      else if (s.status === 'LATE') late++;
      else if (s.status === 'LEAVE') leave++;
    }
    const total = attendanceSheet.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 1000) / 10 : 0;
    return { total, present, absent, late, leave, rate };
  }, [attendanceSheet]);

  const levelOptions =
    levels.length > 0
      ? levels.map((l) => ({
          value: l.id,
          label: locale === 'bn' ? l.nameBn || l.name : l.name || l.nameBn || l.id,
        }))
      : [{ value: 'CLS-10', label: bi('Class 10', 'দশম শ্রেণি') }];

  const sectionOptions =
    availableSections.length > 0
      ? availableSections.map((s) => ({
          value: s.id,
          label: locale === 'bn' ? s.nameBn || s.name : s.name || s.nameBn || s.id,
        }))
      : [{ value: 'SEC-A', label: bi('Section A', 'শাখা ক') }];

  const isAnySaving = isBulkSaving || Object.keys(savingStudentIds).length > 0;

  const subTabs: Array<{ id: DailyOpsSubTab; en: string; bn: string }> = [
    { id: 'marking', en: 'Student Roll Call', bn: 'ক্লাস রোল কল' },
    { id: 'id-scan', en: 'ID Card Scan', bn: 'আইডি কার্ড স্ক্যান' },
    { id: 'qr', en: 'Rotating QR', bn: 'ঘূর্ণায়মান QR' },
    { id: 'leave', en: 'Leave Approvals', bn: 'ছুটির আবেদন' },
    { id: 'reports', en: 'Class-wise Report', bn: 'শ্রেণিভিত্তিক রিপোর্ট' },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-tab Strip & Auto-Save Badge */}
      <div className="bg-white border border-slate-200/90 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
              }`}
            >
              {bi(t.en, t.bn)}
            </button>
          ))}
        </div>

        <span
          data-testid="autosave-status"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold border ${
            isAnySaving
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-[#EDF7EE] border-emerald-200 text-[#2E7D32]'
          }`}
        >
          {isAnySaving
            ? bi('Auto-saving...', 'সংরক্ষণ হচ্ছে...')
            : lastSavedAt
              ? bi(`Saved ${lastSavedAt}`, `সংরক্ষিত (${lastSavedAt})`)
              : bi('Instant Auto-Save Active', 'তাৎক্ষণিক অটো-সেভ চালু')}
        </span>
      </div>

      {errorMessage && (
        <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div className="p-3 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs">
          {successMessage}
        </div>
      )}

      {/* SUB-TAB 1: STUDENT ROLL CALL */}
      {subTab === 'marking' && (
        <div className="space-y-4">
          {/* Filters + Section Mode */}
          <div className="bg-white border border-slate-200/90 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <Select
                label={bi('Class', 'শ্রেণি')}
                value={selectedLevel}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedLevel(nextId);
                  const match = sections.find((s) => s.levelId === nextId);
                  if (match) setSelectedSection(match.id);
                }}
                options={levelOptions}
              />
              <Select
                label={bi('Section', 'শাখা')}
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                options={sectionOptions}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {bi('Date', 'তারিখ')}
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-slate-900"
                />
              </div>
              {sectionAttendanceMode === 'SUBJECT_WISE' && (
                <Select
                  label={bi('Subject', 'বিষয়')}
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  options={
                    sectionSubjectOptions.length > 0
                      ? sectionSubjectOptions.map((s) => ({
                          value: s.id,
                          label: locale === 'bn' ? s.nameBn || s.name : s.name,
                        }))
                      : [{ value: '', label: bi('No assigned subjects', 'নির্ধারিত বিষয় নেই') }]
                  }
                />
              )}
            </div>

            <Can permission="academic.manage">
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">
                  {bi('Section Attendance Mode:', 'শাখার উপস্থিতি মোড:')}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={isSavingPolicy || !UUID_REGEX.test(selectedSection)}
                    onClick={() => void handleUpdateSectionMode('DAILY')}
                    className={`px-3 py-1 font-semibold border ${
                      sectionAttendanceMode === 'DAILY'
                        ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {bi('Once Daily', 'দিনে ১ বার')}
                  </button>
                  <button
                    type="button"
                    disabled={isSavingPolicy || !UUID_REGEX.test(selectedSection)}
                    onClick={() => void handleUpdateSectionMode('SUBJECT_WISE')}
                    className={`px-3 py-1 font-semibold border ${
                      sectionAttendanceMode === 'SUBJECT_WISE'
                        ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {bi('Subject-wise', 'সাবজেক্ট ভিত্তিক')}
                  </button>
                </div>
              </div>
            </Can>
          </div>

          {/* Search + Summary + Mark All Present */}
          <div className="bg-white border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={sheetSearch}
              onChange={(e) => setSheetSearch(e.target.value)}
              placeholder={bi(
                'Search student by name, ID or roll...',
                'নাম, আইডি বা রোল দিয়ে খুঁজুন...',
              )}
              className="px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900 w-full sm:w-72"
            />
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-[#2E7D32]">
                {bi('Present', 'উপস্থিত')}: {formatDigits(sheetSummary.present, locale)}
              </span>
              <span className="font-semibold text-rose-600">
                {bi('Absent', 'অনুপস্থিত')}: {formatDigits(sheetSummary.absent, locale)}
              </span>
              <span className="font-semibold text-amber-600">
                {bi('Late', 'দেরি')}: {formatDigits(sheetSummary.late, locale)}
              </span>
              <span className="font-semibold text-violet-600">
                {bi('Leave', 'ছুটি')}: {formatDigits(sheetSummary.leave, locale)}
              </span>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isLockedByAnotherTeacher || isBulkSaving}
                onClick={handleMarkAllPresent}
              >
                {bi('Mark All Present', 'সবাইকে উপস্থিত চিহ্নিত করুন')}
              </Button>
            </div>
          </div>

          {/* Roll Call Table */}
          <div className="bg-white border border-slate-200/90 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3 font-semibold">{bi('Roll', 'রোল')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Student', 'শিক্ষার্থী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('ID', 'আইডি')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Mark Status', 'স্ট্যাটাস দিন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingStudents ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      {bi('Loading students...', 'শিক্ষার্থী লোড হচ্ছে...')}
                    </td>
                  </tr>
                ) : filteredSheet.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      {bi('No students found in this section.', 'এই শাখায় কোনো শিক্ষার্থী নেই।')}
                    </td>
                  </tr>
                ) : (
                  filteredSheet.map((row) => (
                    <tr key={row.studentId} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-700">
                        {formatDigits(row.roll, locale)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">
                          {locale === 'bn' ? row.nameBn : row.nameEn}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {locale === 'bn' ? row.nameEn : row.nameBn}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{row.studentCode}</td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex flex-wrap gap-1 justify-end">
                          {(
                            [
                              {
                                val: 'PRESENT',
                                en: 'Present',
                                bn: 'উপস্থিত',
                                activeCls: 'bg-emerald-600 text-white border-emerald-600',
                              },
                              {
                                val: 'ABSENT',
                                en: 'Absent',
                                bn: 'অনুপস্থিত',
                                activeCls: 'bg-rose-600 text-white border-rose-600',
                              },
                              {
                                val: 'LATE',
                                en: 'Late',
                                bn: 'দেরি',
                                activeCls: 'bg-amber-500 text-white border-amber-500',
                              },
                              {
                                val: 'LEAVE',
                                en: 'Leave',
                                bn: 'ছুটি',
                                activeCls: 'bg-violet-600 text-white border-violet-600',
                              },
                            ] as const
                          ).map((btn) => (
                            <button
                              key={btn.val}
                              type="button"
                              disabled={isLockedByAnotherTeacher || savingStudentIds[row.studentId]}
                              onClick={() => handleStatusChange(row.studentId, btn.val)}
                              className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                row.status === btn.val
                                  ? btn.activeCls
                                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {bi(btn.en, btn.bn)}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ID CARD SCANNER */}
      {subTab === 'id-scan' && (
        <div className="bg-white border border-slate-200/90 p-5">
          <IdCardCameraScanner
            date={selectedDate}
            period={effectivePeriod || 'DAILY'}
            onScanSuccess={() => void loadSectionAttendance()}
          />
        </div>
      )}

      {/* SUB-TAB 3: ROTATING QR CODE */}
      {subTab === 'qr' && (
        <div className="bg-white border border-slate-200/90 p-6 flex flex-col items-center text-center gap-4">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Live Rotating Attendance QR Code', 'লাইভ ঘূর্ণায়মান উপস্থিতি QR কোড')}
          </h3>
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Attendance QR Code"
              className="w-56 h-56 border border-slate-200 p-2 bg-white"
            />
          ) : (
            <div className="w-56 h-56 border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-500 p-4">
              {isGeneratingQr
                ? bi('Generating QR...', 'QR তৈরি হচ্ছে...')
                : qrToken || bi('Select a section to generate QR', 'শাখা নির্বাচন করুন')}
            </div>
          )}
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-[#2E7D32]">
              {bi(
                `Refreshes in ${qrSecondsRemaining}s`,
                `${formatDigits(qrSecondsRemaining, locale)} সেকেন্ডে রিফ্রেশ হবে`,
              )}
            </span>
            <button
              type="button"
              onClick={() => void fetchLiveQrToken()}
              className="px-3 py-1.5 font-semibold bg-[#2E7D32] text-white hover:bg-[#256628]"
            >
              {bi('Refresh QR Now', 'এখনই রিফ্রেশ')}
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: LEAVE REQUEST APPROVALS */}
      {subTab === 'leave' && (
        <div className="bg-white border border-slate-200/90 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">{bi('Staff', 'স্টাফ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Dates', 'তারিখ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Reason', 'কারণ')}</th>
                <th className="py-2.5 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoadingLeaves ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    {bi('Loading leave requests...', 'আবেদন লোড হচ্ছে...')}
                  </td>
                </tr>
              ) : leaveRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    {bi('No leave requests found.', 'কোনো ছুটির আবেদন নেই।')}
                  </td>
                </tr>
              ) : (
                leaveRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {locale === 'bn' ? req.staffNameBn : req.staffNameEn}
                    </td>
                    <td className="py-2.5 px-3">{req.leaveTypeEn}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {req.startDate} → {req.endDate}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{req.reasonEn}</td>
                    <td className="py-2.5 px-3 font-semibold">{req.status}</td>
                    <td className="py-2.5 px-3 text-right">
                      {req.status === 'PENDING' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLeave(req);
                              setLeaveReviewAction('APPROVED');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-[#2E7D32] text-white"
                          >
                            {bi('Approve', 'অনুমোদন')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLeave(req);
                              setLeaveReviewAction('REJECTED');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-rose-600 text-white"
                          >
                            {bi('Reject', 'প্রত্যাখ্যান')}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <Modal
            isOpen={Boolean(selectedLeave)}
            onClose={() => setSelectedLeave(null)}
            title={
              leaveReviewAction === 'APPROVED'
                ? bi('Approve Leave Request', 'ছুটির আবেদন অনুমোদন')
                : bi('Reject Leave Request', 'ছুটির আবেদন প্রত্যাখ্যান')
            }
          >
            <div className="space-y-3">
              <textarea
                rows={3}
                value={leaveReviewNote}
                onChange={(e) => setLeaveReviewNote(e.target.value)}
                placeholder={bi('Optional review note...', 'মন্তব্য (ঐচ্ছিক)...')}
                className="w-full px-3 py-2 text-xs border border-slate-300"
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedLeave(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isReviewingLeave}
                  onClick={() => void handleConfirmLeaveReview()}
                >
                  {isReviewingLeave
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Confirm', 'নিশ্চিত করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      )}

      {/* SUB-TAB 5: DAILY CLASS-BY-CLASS REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={reportClassSearch}
              onChange={(e) => setReportClassSearch(e.target.value)}
              placeholder={bi('Search class or section...', 'শ্রেণি বা শাখা খুঁজুন...')}
              className="px-3 py-2 text-xs border border-slate-300 bg-white w-full sm:w-64"
            />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 bg-white"
            />
          </div>

          <div className="bg-white border border-slate-200/90 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Class / Section', 'শ্রেণি / শাখা')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Total', 'মোট')}</th>
                  <th className="py-2.5 px-3 font-semibold text-[#2E7D32]">
                    {bi('Present', 'উপস্থিত')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-rose-600">
                    {bi('Absent', 'অনুপস্থিত')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-amber-600">{bi('Late', 'দেরি')}</th>
                  <th className="py-2.5 px-3 font-semibold text-violet-600">
                    {bi('Leave', 'ছুটি')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Rate %', 'হার %')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingReport ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {bi('Loading class report...', 'রিপোর্ট লোড হচ্ছে...')}
                    </td>
                  </tr>
                ) : filteredReportClasses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {bi(
                        'No class attendance recorded for this date.',
                        'এই তারিখে কোনো রেকর্ড নেই।',
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredReportClasses.map((row) => (
                    <tr key={row.sectionId}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {locale === 'bn' ? row.levelNameBn : row.levelName} — {row.sectionName}
                      </td>
                      <td className="py-2.5 px-3">{formatDigits(row.totalStudents, locale)}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#2E7D32]">
                        {formatDigits(row.presentCount, locale)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-rose-600">
                        {formatDigits(row.absentCount, locale)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-amber-600">
                        {formatDigits(row.lateCount, locale)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-violet-600">
                        {formatDigits(row.leaveCount, locale)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#2E7D32]">
                        {formatDigits(`${row.attendancePercentage}%`, locale)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
