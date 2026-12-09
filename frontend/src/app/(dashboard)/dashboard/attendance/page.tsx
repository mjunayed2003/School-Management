'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Select, Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import { IdCardCameraScanner } from '@/components/attendance/id-card-scanner';
import { PrincipalStaffAttendancePanel } from './_components/principal-staff-attendance-panel';
import { StudentCalendarPanel } from './_components/student-calendar-panel';

type AttendanceTab =
  'marking' | 'student-calendar' | 'id-scan' | 'qr' | 'staff' | 'leave' | 'reports';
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

interface DailyReportData {
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  halfDayCount: number;
  leaveCount: number;
  holidayCount: number;
  attendancePercentage: number;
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

interface AttendancePolicySettings {
  enablePeriodAttendance: boolean;
  enableAbsentSms: boolean;
  qrValiditySeconds: number;
  editLockWindowMinutes: number;
}

const PERIOD_OPTIONS = [
  { value: 'PERIOD_1', en: '1st Period', bn: '১ম পিরিয়ড' },
  { value: 'PERIOD_2', en: '2nd Period', bn: '২য় পিরিয়ড' },
  { value: 'PERIOD_3', en: '3rd Period', bn: '৩য় পিরিয়ড' },
  { value: 'PERIOD_4', en: '4th Period', bn: '৪র্থ পিরিয়ড' },
  { value: 'PERIOD_5', en: '5th Period', bn: '৫ম পিরিয়ড' },
  { value: 'PERIOD_6', en: '6th Period', bn: '৬ষ্ঠ পিরিয়ড' },
  { value: 'PERIOD_7', en: '7th Period', bn: '৭ম পিরিয়ড' },
  { value: 'PERIOD_8', en: '8th Period', bn: '৮ম পিরিয়ড' },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AttendancePage() {
  const { locale, bi } = useDashboardI18n();
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'OWNER', 'ADMIN', 'PRINCIPAL', 'HEADMASTER'].includes(
    (user?.role ?? '').toUpperCase(),
  );
  const [activeTab, setActiveTab] = useState<AttendanceTab>('marking');
  const [sheetSearch, setSheetSearch] = useState('');
  const [reportClassSearch, setReportClassSearch] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Academic Metadata (Live from DB with fallback)
  const [levels, setLevels] = useState<AcademicLevelOption[]>([]);
  const [sections, setSections] = useState<AcademicSectionOption[]>([]);
  const [selectedLevel, setSelectedLevel] = useState('CLS-10');
  const [selectedSection, setSelectedSection] = useState('SEC-A');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedPeriod, setSelectedPeriod] = useState('PERIOD_1');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [allSubjectsFallback, setAllSubjectsFallback] = useState<
    Array<{ id: string; name: string; nameBn?: string | null; code?: string }>
  >([]);
  const [dailyTakenInfo, setDailyTakenInfo] = useState<{
    count: number;
    markedById: string | null;
    markedByName: string | null;
  } | null>(null);

  // Principal Attendance Mode Settings (Live from GET/PATCH /api/attendance/settings)
  const [policySettings, setPolicySettings] = useState<AttendancePolicySettings>({
    enablePeriodAttendance: false,
    enableAbsentSms: true,
    qrValiditySeconds: 30,
    editLockWindowMinutes: 1440,
  });
  const [showPolicyPanel, setShowPolicyPanel] = useState(false);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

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
    if (sectionAttendanceMode !== 'SUBJECT_WISE') {
      return;
    }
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
      : policySettings.enablePeriodAttendance
        ? selectedPeriod
        : 'DAILY';

  const isLockedByAnotherTeacher =
    sectionAttendanceMode === 'DAILY' &&
    !isAdmin &&
    Boolean(
      dailyTakenInfo?.count && dailyTakenInfo.markedById && dailyTakenInfo.markedById !== user?.id,
    );

  const isMissingAssignedSubject = sectionAttendanceMode === 'SUBJECT_WISE' && !selectedSubjectId;

  // Attendance Sheet State (Live from backend)
  const [attendanceSheet, setAttendanceSheet] = useState<StudentAttendanceRow[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [savingStudentIds, setSavingStudentIds] = useState<Record<string, boolean>>({});
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Rotating QR Code State (Live from backend)
  const [qrToken, setQrToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrExpiresSeconds, setQrExpiresSeconds] = useState(30);
  const [qrSecondsRemaining, setQrSecondsRemaining] = useState(30);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);

  // Leave Approvals State (Live from backend)
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [isLoadingLeaves, setIsLoadingLeaves] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestItem | null>(null);
  const [showLeaveReviewModal, setShowLeaveReviewModal] = useState(false);
  const [leaveReviewAction, setLeaveReviewAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [leaveReviewNote, setLeaveReviewNote] = useState('');
  const [isReviewingLeave, setIsReviewingLeave] = useState(false);

  // Daily Report State (Live from backend, supports All Classes + Single Class)
  const [reportScope, setReportScope] = useState<'ALL' | 'SINGLE'>('ALL');
  const [dailyReport, setDailyReport] = useState<DailyReportData | null>(null);
  const [allClassesReport, setAllClassesReport] = useState<DailyByClassResponse | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  // Filtered sections for selected level
  const availableSections = useMemo(() => {
    if (sections.length === 0) return [];
    const matching = sections.filter((s) => s.levelId === selectedLevel);
    return matching.length > 0 ? matching : sections;
  }, [sections, selectedLevel]);

  // 1. Load live academic levels, sections & tenant attendance settings on mount
  useEffect(() => {
    let active = true;
    async function loadAcademicStructure() {
      try {
        const [levelsRes, sectionsRes, settingsRes, subjectsRes] = await Promise.all([
          apiClient.get<AcademicLevelOption[]>('/api/academic-structure/levels').catch(() => []),
          apiClient
            .get<AcademicSectionOption[]>('/api/academic-structure/sections')
            .catch(() => []),
          apiClient
            .get<Partial<AttendancePolicySettings>>('/api/attendance/settings')
            .catch(() => null),
          isAdmin
            ? apiClient
                .get<Array<{ id: string; name: string; nameBn?: string | null; code?: string }>>(
                  '/api/academic-structure/subjects',
                )
                .catch(() => [])
            : Promise.resolve([]),
        ]);
        if (!active) return;
        if (Array.isArray(subjectsRes)) {
          setAllSubjectsFallback(subjectsRes);
        }

        if (settingsRes && typeof settingsRes === 'object') {
          setPolicySettings((prev) => ({
            enablePeriodAttendance:
              typeof settingsRes.enablePeriodAttendance === 'boolean'
                ? settingsRes.enablePeriodAttendance
                : prev.enablePeriodAttendance,
            enableAbsentSms:
              typeof settingsRes.enableAbsentSms === 'boolean'
                ? settingsRes.enableAbsentSms
                : prev.enableAbsentSms,
            qrValiditySeconds:
              typeof settingsRes.qrValiditySeconds === 'number'
                ? settingsRes.qrValiditySeconds
                : prev.qrValiditySeconds,
            editLockWindowMinutes:
              typeof settingsRes.editLockWindowMinutes === 'number'
                ? settingsRes.editLockWindowMinutes
                : prev.editLockWindowMinutes,
          }));
        }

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
        // Keep fallback options in offline/test environments
      }
    }
    void loadAcademicStructure();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Update Per-Section Attendance Mode (DAILY vs SUBJECT_WISE) for Principal/Admin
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
              'This section now uses Subject-wise Attendance (teachers take attendance only for their assigned subjects).',
              'এই শাখায় এখন "সাবজেক্ট ভিত্তিক উপস্থিতি" চালু করা হয়েছে (শিক্ষকরা শুধু নির্ধারিত সাবজেক্টের উপস্থিতি নেবেন)।',
            )
          : bi(
              'This section now uses Single Daily Attendance (1x per day by any assigned teacher).',
              'এই শাখায় এখন "দিনে ১ বার (দৈনিক উপস্থিতি)" চালু করা হয়েছে।',
            ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(
          bi(
            'Failed to update section attendance mode.',
            'শাখার উপস্থিতি মোড পরিবর্তন করতে সমস্যা হয়েছে।',
          ),
        );
      }
    } finally {
      setIsSavingPolicy(false);
    }
  };

  // Update Principal Attendance Policy Settings (Persists to DB for whole institution)
  const handleUpdatePolicy = async (patch: Partial<AttendancePolicySettings>) => {
    const previous = policySettings;
    const next = { ...policySettings, ...patch };
    setPolicySettings(next);
    setIsSavingPolicy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.patch('/api/attendance/settings', patch);
      setSuccessMessage(
        patch.enablePeriodAttendance !== undefined
          ? patch.enablePeriodAttendance
            ? bi(
                'Attendance mode switched to Period-by-Period (every teacher/class).',
                'উপস্থিতির ধরন "প্রতি পিরিয়ড / ক্লাস ভিত্তিক" চালু করা হয়েছে।',
              )
            : bi(
                'Attendance mode switched to Once Daily (single daily roll-call).',
                'উপস্থিতির ধরন "দিনে একবার (দৈনিক হাজিরা)" চালু করা হয়েছে।',
              )
          : bi('Attendance settings saved.', 'উপস্থিতি সেটিংস সংরক্ষিত হয়েছে।'),
      );
    } catch (err: unknown) {
      setPolicySettings(previous);
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      }
    } finally {
      setIsSavingPolicy(false);
    }
  };

  // When level changes, auto-select its first section
  const handleLevelChange = (nextLevelId: string) => {
    setSelectedLevel(nextLevelId);
    const match = sections.find((s) => s.levelId === nextLevelId);
    if (match) {
      setSelectedSection(match.id);
    }
  };

  // 2. Load real students + existing attendance records for selected section & date
  const loadSectionAttendance = useCallback(async () => {
    if (!UUID_REGEX.test(selectedSection)) {
      return;
    }
    setIsLoadingStudents(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({
        page: '1',
        limit: '100',
        sectionId: selectedSection,
      });
      if (UUID_REGEX.test(selectedLevel)) {
        qs.set('levelId', selectedLevel);
      }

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

  // 3. Persist attendance records immediately to backend (used by single-click & Mark All Present)
  const persistAttendanceRecords = useCallback(
    async (records: Array<{ studentId: string; status: AttendanceStatus }>, isBulk = false) => {
      if (records.length === 0) return;

      // Only send real UUIDs to backend strict schema
      const validRecords = records.filter((r) => UUID_REGEX.test(r.studentId));
      if (!UUID_REGEX.test(selectedSection) || validRecords.length === 0) {
        setLastSavedAt(
          new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
            timeZone: 'Asia/Dhaka',
          }),
        );
        return;
      }

      if (isBulk) {
        setIsBulkSaving(true);
      } else {
        const flag: Record<string, boolean> = {};
        for (const r of validRecords) flag[r.studentId] = true;
        setSavingStudentIds((prev) => ({ ...prev, ...flag }));
      }

      setErrorMessage(null);
      setErrorRequestId(null);

      try {
        await apiClient.post('/api/attendance/students/bulk', {
          sectionId: selectedSection,
          date: selectedDate,
          period: effectivePeriod,
          records: validRecords.map((r) => ({
            studentId: r.studentId,
            status: r.status,
          })),
        });

        setLastSavedAt(
          new Date().toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-US', {
            timeZone: 'Asia/Dhaka',
          }),
        );
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setErrorMessage(err.userMessage);
          setErrorRequestId(err.requestId || null);
        } else {
          setErrorMessage(
            bi(
              'Failed to auto-save attendance. Please check your connection.',
              'উপস্থিতি স্বয়ংক্রিয়ভাবে সংরক্ষণ করতে ব্যর্থ হয়েছে।',
            ),
          );
        }
      } finally {
        if (isBulk) {
          setIsBulkSaving(false);
        } else {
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

  // Instant Auto-Save on clicking Present / Absent / Late / Leave
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceSheet((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row)),
    );
    void persistAttendanceRecords([{ studentId, status }], false);
  };

  // Instant Auto-Save on clicking Mark All Present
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

  // 4. Live Rotating QR Code Generator (Backend HMAC Token)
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
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsGeneratingQr(false);
    }
  }, [selectedSection, selectedDate, effectivePeriod]);

  useEffect(() => {
    if (activeTab !== 'qr') return;
    void fetchLiveQrToken();
  }, [activeTab, fetchLiveQrToken]);

  useEffect(() => {
    if (activeTab !== 'qr') return;
    const interval = setInterval(() => {
      setQrSecondsRemaining((prev) => {
        if (prev <= 1) {
          void fetchLiveQrToken();
          return qrExpiresSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTab, fetchLiveQrToken, qrExpiresSeconds]);

  // 5. Live Leave Requests Loader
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
          teacher?: { nameEn?: string; nameBn?: string; designation?: string };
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
    } catch {
      // Keep current list on failure
    } finally {
      setIsLoadingLeaves(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'leave') {
      void loadLeaveRequests();
    }
  }, [activeTab, loadLeaveRequests]);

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
          `Leave request ${leaveReviewAction === 'APPROVED' ? 'approved' : 'rejected'} successfully.`,
          `ছুটির আবেদন সফলভাবে ${leaveReviewAction === 'APPROVED' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} করা হয়েছে।`,
        ),
      );
      setShowLeaveReviewModal(false);
      setSelectedLeave(null);
      setLeaveReviewNote('');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      }
    } finally {
      setIsReviewingLeave(false);
    }
  };

  // 6. Live Attendance Report Loader (All Classes + Single Section)
  const loadDailyReport = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const [byClassRes, singleRes] = await Promise.all([
        apiClient
          .get<DailyByClassResponse>(
            `/api/attendance/reports/daily-by-class?date=${encodeURIComponent(selectedDate)}`,
          )
          .catch(() => null),
        reportScope === 'SINGLE' && UUID_REGEX.test(selectedSection)
          ? apiClient
              .get<DailyReportData>(
                `/api/attendance/reports/daily?date=${encodeURIComponent(selectedDate)}&sectionId=${encodeURIComponent(selectedSection)}`,
              )
              .catch(() => null)
          : apiClient
              .get<DailyReportData>(
                `/api/attendance/reports/daily?date=${encodeURIComponent(selectedDate)}`,
              )
              .catch(() => null),
      ]);

      if (byClassRes && Array.isArray(byClassRes.classes)) {
        setAllClassesReport(byClassRes);
      }
      if (singleRes && typeof singleRes.totalStudents === 'number') {
        setDailyReport(singleRes);
      } else {
        setDailyReport(null);
      }
    } finally {
      setIsLoadingReport(false);
    }
  }, [selectedDate, selectedSection, reportScope]);

  useEffect(() => {
    if (activeTab === 'reports') {
      void loadDailyReport();
    }
  }, [activeTab, loadDailyReport]);

  // Live Sheet Summary (always reflects instant clicks)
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
      : [
          { value: 'CLS-10', label: bi('Class 10', 'দশম শ্রেণি (Class 10)') },
          { value: 'CLS-09', label: bi('Class 9', 'নবম শ্রেণি (Class 9)') },
        ];

  const sectionOptions =
    availableSections.length > 0
      ? availableSections.map((s) => ({
          value: s.id,
          label: locale === 'bn' ? s.nameBn || s.name : s.name || s.nameBn || s.id,
        }))
      : [
          { value: 'SEC-A', label: bi('A (Padma)', 'ক (পদ্মা)') },
          { value: 'SEC-B', label: bi('B (Meghna)', 'খ (মেঘনা)') },
        ];

  const isAnySaving = isBulkSaving || Object.keys(savingStudentIds).length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi('Attendance & Leave Management', 'উপস্থিতি ও ছুটি ব্যবস্থাপনা')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Instant auto-saving daily class attendance, rotating QR tokens, staff leave approvals, and live reports',
              'তাৎক্ষণিক অটো-সেভ দৈনিক ক্লাস উপস্থিতি, ঘূর্ণায়মান কিউআর টোকেন, স্টাফ ছুটি অনুমোদন ও লাইভ রিপোর্ট',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {isAnySaving ? (
            <span
              data-testid="autosave-status"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold"
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              {bi('Auto-saving...', 'সংরক্ষণ হচ্ছে...')}
            </span>
          ) : (
            <span
              data-testid="autosave-status"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
            >
              <span>✓</span>
              {lastSavedAt
                ? bi(`Auto-saved at ${lastSavedAt}`, `স্বয়ংক্রিয় সংরক্ষিত (${lastSavedAt})`)
                : bi('Instant Auto-Save Active', 'তাৎক্ষণিক অটো-সেভ চালু')}
            </span>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorRequestId && (
            <p className="text-[11px] font-mono text-rose-600">
              {bi(`Request ID: ${errorRequestId}`, `অনুরোধ আইডি (Request ID): ${errorRequestId}`)}
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          {successMessage}
        </div>
      )}

      {/* Principal Per-Section Attendance Mode Settings Bar (Daily Once vs Subject-wise) */}
      <Can permission="academic.manage">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold text-slate-800">
                ⚙️{' '}
                {bi(
                  `Section Mode (${activeSectionObj?.name ?? 'Selected'}):`,
                  `শাখার উপস্থিতি মোড (${activeSectionObj?.name ?? 'নির্বাচিত'}):`,
                )}
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <button
                  type="button"
                  data-testid="mode-daily-btn"
                  disabled={isSavingPolicy || !UUID_REGEX.test(selectedSection)}
                  onClick={() => void handleUpdateSectionMode('DAILY')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    sectionAttendanceMode === 'DAILY'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {bi('Once Daily (1x/day)', 'দিনে ১ বার (দৈনিক)')}
                </button>
                <button
                  type="button"
                  data-testid="mode-period-btn"
                  disabled={isSavingPolicy || !UUID_REGEX.test(selectedSection)}
                  onClick={() => void handleUpdateSectionMode('SUBJECT_WISE')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    sectionAttendanceMode === 'SUBJECT_WISE'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {bi('Subject-wise', 'সাবজেক্ট ভিত্তিক')}
                </button>
              </div>
              <span className="text-[11px] text-slate-500">
                {sectionAttendanceMode === 'SUBJECT_WISE'
                  ? bi(
                      'Each teacher marks attendance only for their assigned subject(s) in this section.',
                      'এই শাখায় শিক্ষকরা শুধু তাদের নির্ধারিত সাবজেক্টেরই উপস্থিতি নিতে পারবেন।',
                    )
                  : bi(
                      'Attendance is taken once per day by any assigned teacher for this section.',
                      'এই শাখায় দিনে ১ বার যেকোনো নির্ধারিত শিক্ষক উপস্থিতি নিতে পারবেন।',
                    )}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowPolicyPanel((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 self-start sm:self-auto cursor-pointer"
            >
              {showPolicyPanel
                ? bi('Hide Settings', 'সেটিংস লুকান')
                : bi('More Settings', 'আরও সেটিংস')}
            </button>
          </div>

          {showPolicyPanel && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policySettings.enableAbsentSms}
                  disabled={isSavingPolicy}
                  onChange={(e) => void handleUpdatePolicy({ enableAbsentSms: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-semibold text-slate-800 block">
                    {bi('Automatic Absent SMS Alert', 'অনুপস্থিত শিক্ষার্থীর অভিভাবককে অটো এসএমএস')}
                  </span>
                  <span className="text-slate-500">
                    {bi(
                      'Automatically notify guardians when a student is marked Absent.',
                      'শিক্ষার্থী অনুপস্থিত হলে অভিভাবকের ফোনে স্বয়ংক্রিয় এসএমএস পাঠানো হবে।',
                    )}
                  </span>
                </div>
              </label>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-slate-800 block">
                    {bi('QR Code Rotation Time', 'কিউআর কোড পরিবর্তনের সময়')}
                  </span>
                  <span className="text-slate-500">
                    {bi(
                      'How often the Live QR code refreshes.',
                      'কত সেকেন্ড পর পর নতুন কিউআর কোড তৈরি হবে।',
                    )}
                  </span>
                </div>
                <select
                  value={policySettings.qrValiditySeconds}
                  disabled={isSavingPolicy}
                  onChange={(e) =>
                    void handleUpdatePolicy({ qrValiditySeconds: Number(e.target.value) })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                >
                  <option value={30}>30s</option>
                  <option value={60}>60s</option>
                  <option value={90}>90s</option>
                  <option value={120}>120s</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </Can>

      {/* Navigation Tabs - Mobile Scrollable */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('marking')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'marking'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Class Attendance (Marking)', 'ক্লাস উপস্থিতি গ্রহণ (Marking)')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('student-calendar')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'student-calendar'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Student Calendar & Swap', 'শিক্ষার্থী ক্যালেন্ডার ও সোয়াপ')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('id-scan')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'id-scan'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('📷 ID Card Camera Scan', '📷 ক্যামেরা দিয়ে আইডি কার্ড স্ক্যান')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'qr'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Rotating QR Code (Live QR)', 'ঘূর্ণায়মান কিউআর কোড (Live QR)')}
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'staff'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Staff Attendance (Principal)', 'শিক্ষক ও স্টাফ উপস্থিতি (অধ্যক্ষ)')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('leave')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'leave'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Leave Requests', 'ছুটি অনুমোদন (Leave Requests)')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'reports'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Attendance Reports', 'উপস্থিতি রিপোর্ট (Reports)')}
        </button>
      </div>

      {/* Tab 1: Class Attendance Marking (Instant Auto-Save) */}
      {activeTab === 'marking' && (
        <Can
          permission="attendance.mark"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to mark attendance.', 'উপস্থিতি গ্রহণের অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-5">
            {/* Filter Controls Bar */}
            <div
              className={`grid grid-cols-1 gap-3 ${
                sectionAttendanceMode === 'SUBJECT_WISE' || policySettings.enablePeriodAttendance
                  ? 'sm:grid-cols-4'
                  : 'sm:grid-cols-3'
              }`}
            >
              <Select
                label={bi('Class', 'শ্রেণি')}
                value={selectedLevel}
                onChange={(e) => handleLevelChange(e.target.value)}
                options={levelOptions}
              />
              <Select
                label={bi('Section', 'সেকশন')}
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                options={sectionOptions}
              />
              {sectionAttendanceMode === 'SUBJECT_WISE' ? (
                <Select
                  label={bi('Subject', 'সাবজেক্ট')}
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  options={
                    sectionSubjectOptions.length > 0
                      ? sectionSubjectOptions.map((sub) => ({
                          value: sub.id,
                          label: locale === 'bn' ? sub.nameBn || sub.name : sub.name,
                        }))
                      : [
                          {
                            value: '',
                            label: bi('No assigned subject', 'কোনো সাবজেক্ট নির্ধারিত নেই'),
                          },
                        ]
                  }
                />
              ) : policySettings.enablePeriodAttendance ? (
                <Select
                  label={bi('Period / Class Slot', 'পিরিয়ড / ক্লাস')}
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  options={PERIOD_OPTIONS.map((p) => ({
                    value: p.value,
                    label: locale === 'bn' ? p.bn : p.en,
                  }))}
                />
              ) : null}
              <div className="w-full">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {bi('Date', 'তারিখ')}
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg shadow-sm text-sm border-slate-300 focus:border-brand-primary text-slate-900 bg-white"
                />
              </div>
            </div>

            {/* Section Mode / Already-Taken Status Banner */}
            {sectionAttendanceMode === 'DAILY' && dailyTakenInfo && dailyTakenInfo.count > 0 && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  isLockedByAnotherTeacher
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <span className="font-semibold">
                  ✓{' '}
                  {dailyTakenInfo.markedByName
                    ? bi(
                        `Today's daily attendance for this class has already been taken by ${dailyTakenInfo.markedByName}.`,
                        `এই ক্লাসের আজকের দৈনিক উপস্থিতি ইতিমধ্যে ${dailyTakenInfo.markedByName} নিয়েছেন।`,
                      )
                    : bi(
                        "Today's daily attendance for this class has already been taken.",
                        'এই ক্লাসের আজকের দৈনিক উপস্থিতি ইতিমধ্যে নেওয়া হয়েছে।',
                      )}
                </span>
                {isLockedByAnotherTeacher && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                    {bi('View Only', 'শুধু দেখার জন্য')}
                  </span>
                )}
              </div>
            )}

            {isMissingAssignedSubject && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                {bi(
                  'This section uses Subject-wise Attendance, and you have no subject assigned here yet. Please ask the Principal to assign your subject.',
                  'এই শাখায় সাবজেক্ট ভিত্তিক উপস্থিতি চালু আছে, কিন্তু আপনার নামে এখানে কোনো সাবজেক্ট অ্যাসাইন করা নেই। প্রিন্সিপালকে সাবজেক্ট অ্যাসাইন করতে বলুন।',
                )}
              </div>
            )}

            {/* Live Counter & Quick Actions Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center flex-wrap gap-2 text-xs text-slate-600">
                <span>
                  {bi('Total:', 'মোট:')}{' '}
                  <strong className="text-slate-900">
                    {formatDigits(sheetSummary.total, locale)}
                  </strong>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  {bi('Present', 'উপস্থিত')}: {formatDigits(sheetSummary.present, locale)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                  {bi('Absent', 'অনুপস্থিত')}: {formatDigits(sheetSummary.absent, locale)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                  {bi('Late', 'বিলম্বিত')}: {formatDigits(sheetSummary.late, locale)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">
                  {bi('Leave', 'ছুটি')}: {formatDigits(sheetSummary.leave, locale)}
                </span>
              </div>
              <div className="flex items-center flex-wrap gap-2">
                <input
                  type="search"
                  value={sheetSearch}
                  onChange={(e) => setSheetSearch(e.target.value)}
                  placeholder={bi(
                    'Search by Name, ID, Roll, or Class...',
                    'নাম, আইডি, রোল বা শ্রেণি দিয়ে খুঁজুন...',
                  )}
                  className="px-3 py-1.5 text-xs border border-slate-300 bg-white text-slate-900 w-full sm:w-64 focus:outline-none focus:border-[#2E7D32]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    attendanceSheet.length === 0 ||
                    isBulkSaving ||
                    isLockedByAnotherTeacher ||
                    isMissingAssignedSubject
                  }
                  onClick={handleMarkAllPresent}
                >
                  {bi('✓ Mark All Present', '✓ সবাইকে উপস্থিত চিহ্নিত করুন')}
                </Button>
              </div>
            </div>

            {/* Student Attendance List with Large Touch Targets & Instant Auto-Save */}
            {isLoadingStudents ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {bi('Loading students...', 'শিক্ষার্থী তালিকা লোড হচ্ছে...')}
              </div>
            ) : attendanceSheet.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                {bi(
                  'No students enrolled in this section yet.',
                  'এই সেকশনে এখনও কোনো শিক্ষার্থী ভর্তি হয়নি।',
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {attendanceSheet
                  .filter((student) => {
                    const q = sheetSearch.trim().toLowerCase();
                    if (!q) return true;
                    const levelObj = levels.find((l) => l.id === selectedLevel);
                    const secObj = sections.find((s) => s.id === selectedSection);
                    const haystack = [
                      student.nameEn,
                      student.nameBn,
                      student.studentCode,
                      student.studentId,
                      String(student.roll),
                      levelObj?.name,
                      levelObj?.nameBn,
                      secObj?.name,
                      secObj?.nameBn,
                    ]
                      .filter(Boolean)
                      .join(' ')
                      .toLowerCase();
                    return haystack.includes(q);
                  })
                  .map((student) => {
                    const isRowSaving = Boolean(savingStudentIds[student.studentId]);
                    return (
                      <div
                        key={student.studentId}
                        className="p-3 sm:p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center space-x-3 rtl:space-x-reverse">
                          <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-800 font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                            {formatDigits(student.roll, locale)}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 text-sm sm:text-base">
                                {locale === 'bn' ? student.nameBn : student.nameEn}
                              </p>
                              {isRowSaving && (
                                <span className="text-[10px] text-amber-700 font-semibold">
                                  {bi('Saving...', 'সেভ হচ্ছে...')}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 font-mono">
                              {student.studentCode || student.studentId}
                            </p>
                          </div>
                        </div>

                        {/* Large Mobile-Friendly Status Segmented Controls (Min 44px tap targets) */}
                        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            disabled={isLockedByAnotherTeacher || isMissingAssignedSubject}
                            onClick={() => handleStatusChange(student.studentId, 'PRESENT')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              student.status === 'PRESENT'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {bi('Present', 'উপস্থিত')}
                          </button>
                          <button
                            type="button"
                            disabled={isLockedByAnotherTeacher || isMissingAssignedSubject}
                            onClick={() => handleStatusChange(student.studentId, 'ABSENT')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              student.status === 'ABSENT'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {bi('Absent', 'অনুপস্থিত')}
                          </button>
                          <button
                            type="button"
                            disabled={isLockedByAnotherTeacher || isMissingAssignedSubject}
                            onClick={() => handleStatusChange(student.studentId, 'LATE')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              student.status === 'LATE'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {bi('Late', 'বিলম্বিত')}
                          </button>
                          <button
                            type="button"
                            disabled={isLockedByAnotherTeacher || isMissingAssignedSubject}
                            onClick={() => handleStatusChange(student.studentId, 'LEAVE')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              student.status === 'LEAVE'
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {bi('Leave', 'ছুটি')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Auto-Save Footer Note (No Save Button Required) */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                {bi(
                  'Changes are saved automatically as soon as you tap Present, Absent, Late, or Leave.',
                  'উপস্থিত, অনুপস্থিত, বিলম্বিত বা ছুটি বাটনে ক্লিক করার সাথে সাথেই স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়।',
                )}
              </span>
              {lastSavedAt && (
                <span className="font-mono text-emerald-700 font-semibold">✓ {lastSavedAt}</span>
              )}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 1.5: Mobile Camera ID Card Scanner */}
      {activeTab === 'id-scan' && (
        <Can
          permission="attendance.mark"
          fallback={
            <p className="text-sm text-rose-600 p-6 bg-white rounded-xl border border-slate-200">
              {bi(
                'You do not have permission to scan ID cards for attendance.',
                'আইডি কার্ড স্ক্যান করে উপস্থিতি নেওয়ার অনুমতি আপনার নেই।',
              )}
            </p>
          }
        >
          <IdCardCameraScanner date={selectedDate} period={effectivePeriod} />
        </Can>
      )}

      {/* Tab 2: Live Rotating QR Display */}
      {activeTab === 'qr' && (
        <Can
          permission="attendance.mark"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to display QR codes.', 'কিউআর প্রদর্শনের অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 sm:p-10 max-w-lg mx-auto text-center space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {bi('Live Classroom Attendance QR Code', 'শ্রেণিকক্ষের লাইভ উপস্থিতি কিউআর কোড')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {bi(
                  'Signed HMAC QR token rotates automatically to prevent screenshot sharing and proxy attendance.',
                  'স্ক্রিনশট ও প্রক্সি রোধে সাইনড কিউআর টোকেন স্বয়ংক্রিয়ভাবে পরিবর্তিত হয়।',
                )}
              </p>
            </div>

            <div
              className={`grid gap-3 text-left ${
                policySettings.enablePeriodAttendance ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <Select
                label={bi('Class', 'শ্রেণি')}
                value={selectedLevel}
                onChange={(e) => handleLevelChange(e.target.value)}
                options={levelOptions}
              />
              <Select
                label={bi('Section', 'সেকশন')}
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                options={sectionOptions}
              />
              {policySettings.enablePeriodAttendance && (
                <Select
                  label={bi('Period', 'পিরিয়ড')}
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  options={PERIOD_OPTIONS.map((p) => ({
                    value: p.value,
                    label: locale === 'bn' ? p.bn : p.en,
                  }))}
                />
              )}
            </div>

            {/* Live Scannable Rotating QR Code */}
            <div className="p-5 bg-slate-900 text-white rounded-2xl mx-auto w-72 flex flex-col items-center justify-center space-y-3 shadow-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={bi('Live Classroom Attendance QR Code', 'লাইভ ক্লাসরুম উপস্থিতি কিউআর কোড')}
                  className="w-56 h-56 rounded-xl bg-white p-2 border-4 border-emerald-400 shadow-sm object-contain"
                />
              ) : (
                <div className="w-56 h-56 bg-white p-4 rounded-xl flex flex-col items-center justify-center text-slate-900 font-mono text-xs border-4 border-emerald-400 space-y-2">
                  <div className="text-3xl">📱</div>
                  <div className="font-bold">
                    {isGeneratingQr
                      ? bi('Generating QR...', 'কিউআর তৈরি হচ্ছে...')
                      : bi('Preparing QR...', 'কিউআর প্রস্তুত হচ্ছে...')}
                  </div>
                </div>
              )}
              {qrToken && (
                <p className="text-[10px] font-mono text-slate-400 truncate max-w-[230px]">
                  Token: {qrToken.slice(0, 28)}...
                </p>
              )}
            </div>

            {/* Countdown Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono font-bold text-slate-700">
                <span>{bi('Next token refresh in:', 'টোকেন পরিবর্তনের বাকি:')}</span>
                <span className="text-brand-primary">
                  {bi(
                    `${qrSecondsRemaining}s`,
                    `${formatDigits(qrSecondsRemaining, locale)} সেকেন্ড`,
                  )}
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-brand-primary h-2.5 rounded-full transition-all duration-1000"
                  style={{
                    width: `${Math.max(0, Math.min(100, (qrSecondsRemaining / Math.max(1, qrExpiresSeconds)) * 100))}%`,
                  }}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isGeneratingQr}
              onClick={() => void fetchLiveQrToken()}
            >
              {bi('Rotate Token Now', 'এখনই নতুন টোকেন তৈরি করুন')}
            </Button>
          </div>
        </Can>
      )}

      {/* Tab 3: Leave Approvals */}
      {activeTab === 'leave' && (
        <Can
          permission="leave.approve"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to approve leave requests.',
                'ছুটি অনুমোদনের অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Teacher & Staff Leave Applications', 'শিক্ষক ও স্টাফদের ছুটির আবেদন তালিকা')}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadLeaveRequests()}
              >
                {bi('Refresh', 'রিফ্রেশ')}
              </Button>
            </div>
            {isLoadingLeaves ? (
              <p className="py-6 text-center text-xs text-slate-400">
                {bi('Loading leave requests...', 'ছুটির আবেদন লোড হচ্ছে...')}
              </p>
            ) : leaveRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {bi('No staff leave requests found.', 'কোনো ছুটির আবেদন পাওয়া যায়নি।')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((leave) => (
                  <div
                    key={leave.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <span className="font-bold text-slate-900 text-sm">
                          {locale === 'bn' ? leave.staffNameBn : leave.staffNameEn}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            leave.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-800'
                              : leave.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-800'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {leave.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {locale === 'bn' ? leave.leaveTypeBn : leave.leaveTypeEn}
                      </p>
                      <p className="text-xs text-slate-500">
                        {bi(
                          `Dates: ${leave.startDate} to ${leave.endDate} • Reason: ${leave.reasonEn}`,
                          `তারিখ: ${leave.startDate} হতে ${leave.endDate} • কারণ: ${leave.reasonBn}`,
                        )}
                      </p>
                    </div>

                    {leave.status === 'PENDING' && (
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setSelectedLeave(leave);
                            setLeaveReviewAction('APPROVED');
                            setShowLeaveReviewModal(true);
                          }}
                        >
                          {bi('Approve', 'অনুমোদন')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-rose-600 hover:text-rose-700"
                          onClick={() => {
                            setSelectedLeave(leave);
                            setLeaveReviewAction('REJECTED');
                            setShowLeaveReviewModal(true);
                          }}
                        >
                          {bi('Reject', 'প্রত্যাখ্যান')}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Tab 4: Attendance Reports (Live from Backend + Current Sheet) */}
      {activeTab === 'reports' && (
        <Can
          permission="attendance.read"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to view attendance reports.',
                'রিপোর্ট দেখার অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 flex-1">
                <Select
                  label={bi('Report Scope', 'রিপোর্টের ধরন')}
                  value={reportScope}
                  onChange={(e) => setReportScope(e.target.value as 'ALL' | 'SINGLE')}
                  options={[
                    {
                      value: 'ALL',
                      label: bi('All Classes (Full Institution)', 'সকল শ্রেণি (সম্পূর্ণ প্রতিষ্ঠান)'),
                    },
                    {
                      value: 'SINGLE',
                      label: bi('Single Class & Section', 'নির্দিষ্ট শ্রেণি ও সেকশন'),
                    },
                  ]}
                />
                {reportScope === 'SINGLE' && (
                  <>
                    <Select
                      label={bi('Class', 'শ্রেণি')}
                      value={selectedLevel}
                      onChange={(e) => handleLevelChange(e.target.value)}
                      options={levelOptions}
                    />
                    <Select
                      label={bi('Section', 'সেকশন')}
                      value={selectedSection}
                      onChange={(e) => setSelectedSection(e.target.value)}
                      options={sectionOptions}
                    />
                  </>
                )}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {bi('Report Date', 'রিপোর্টের তারিখ')}
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg shadow-sm text-sm border-slate-300 text-slate-900 bg-white"
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={isLoadingReport}
                onClick={() => void loadDailyReport()}
              >
                {bi('Refresh Report', 'রিপোর্ট রিফ্রেশ')}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500 font-medium">
                  {reportScope === 'ALL'
                    ? bi('All Classes Average Attendance', 'সকল শ্রেণির গড় উপস্থিতি হার')
                    : bi('Class Attendance Rate', 'শ্রেণির উপস্থিতি হার')}
                </p>
                <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">
                  {isLoadingReport
                    ? '...'
                    : `${formatDigits(
                        reportScope === 'ALL' && allClassesReport
                          ? allClassesReport.overall.attendancePercentage
                          : dailyReport
                            ? dailyReport.attendancePercentage
                            : sheetSummary.rate,
                        locale,
                      )}%`}
                </p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500 font-medium">{bi('Present', 'উপস্থিত')}</p>
                <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
                  {isLoadingReport
                    ? '...'
                    : formatDigits(
                        reportScope === 'ALL' && allClassesReport
                          ? allClassesReport.overall.presentCount
                          : dailyReport
                            ? dailyReport.presentCount
                            : sheetSummary.present,
                        locale,
                      )}
                </p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500 font-medium">{bi('Absent', 'অনুপস্থিত')}</p>
                <p className="text-2xl font-bold font-mono text-rose-600 mt-1">
                  {isLoadingReport
                    ? '...'
                    : formatDigits(
                        reportScope === 'ALL' && allClassesReport
                          ? allClassesReport.overall.absentCount
                          : dailyReport
                            ? dailyReport.absentCount
                            : sheetSummary.absent,
                        locale,
                      )}
                </p>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500 font-medium">
                  {bi('Late / Leave', 'বিলম্বিত / ছুটি')}
                </p>
                <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
                  {isLoadingReport
                    ? '...'
                    : `${formatDigits(
                        reportScope === 'ALL' && allClassesReport
                          ? allClassesReport.overall.lateCount
                          : dailyReport
                            ? dailyReport.lateCount
                            : sheetSummary.late,
                        locale,
                      )} / ${formatDigits(
                        reportScope === 'ALL' && allClassesReport
                          ? allClassesReport.overall.leaveCount
                          : dailyReport
                            ? dailyReport.leaveCount
                            : sheetSummary.leave,
                        locale,
                      )}`}
                </p>
              </div>
            </div>

            {/* All Classes & Sections Percentage Breakdown Table */}
            {reportScope === 'ALL' && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {bi(
                      'Class-by-Class Attendance Percentage',
                      'সকল শ্রেণি ও সেকশন ভিত্তিক উপস্থিতির হার (%)',
                    )}
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="search"
                      value={reportClassSearch}
                      onChange={(e) => setReportClassSearch(e.target.value)}
                      placeholder={bi('Search class or section...', 'শ্রেণি বা সেকশন খুঁজুন...')}
                      className="px-3 py-1.5 text-xs border border-slate-300 bg-white text-slate-900 w-48 sm:w-56 focus:outline-none focus:border-[#2E7D32]"
                    />
                    <span className="text-xs text-slate-500 font-mono">{selectedDate}</span>
                  </div>
                </div>
                {isLoadingReport ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    {bi('Loading class breakdown...', 'সকল শ্রেণির রিপোর্ট লোড হচ্ছে...')}
                  </p>
                ) : !allClassesReport || allClassesReport.classes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    {bi(
                      'No classes or attendance records found for this date.',
                      'এই তারিখে কোনো শ্রেণি বা উপস্থিতির তথ্য পাওয়া যায়নি।',
                    )}
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-xs sm:text-sm text-left">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3 font-bold">{bi('Class', 'শ্রেণি')}</th>
                          <th className="py-2.5 px-3 font-bold">{bi('Section', 'সেকশন')}</th>
                          <th className="py-2.5 px-3 font-bold text-center">
                            {bi('Marked', 'মোট')}
                          </th>
                          <th className="py-2.5 px-3 font-bold text-center text-emerald-700">
                            {bi('Present', 'উপস্থিত')}
                          </th>
                          <th className="py-2.5 px-3 font-bold text-center text-rose-700">
                            {bi('Absent', 'অনুপস্থিত')}
                          </th>
                          <th className="py-2.5 px-3 font-bold text-center text-amber-700">
                            {bi('Late / Leave', 'বিলম্বিত / ছুটি')}
                          </th>
                          <th className="py-2.5 px-3 font-bold">
                            {bi('Attendance %', 'উপস্থিতির হার')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allClassesReport.classes
                          .filter((row) => {
                            const q = reportClassSearch.trim().toLowerCase();
                            if (!q) return true;
                            return [row.levelName, row.levelNameBn, row.sectionName]
                              .filter(Boolean)
                              .join(' ')
                              .toLowerCase()
                              .includes(q);
                          })
                          .map((row) => (
                            <tr key={row.sectionId} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                {locale === 'bn' ? row.levelNameBn : row.levelName}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">{row.sectionName}</td>
                              <td className="py-2.5 px-3 text-center font-mono">
                                {formatDigits(row.totalStudents, locale)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-semibold text-emerald-700">
                                {formatDigits(row.presentCount, locale)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-semibold text-rose-600">
                                {formatDigits(row.absentCount, locale)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-amber-700">
                                {formatDigits(row.lateCount, locale)} /{' '}
                                {formatDigits(row.leaveCount, locale)}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2 min-w-[140px]">
                                  <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div
                                      className={`h-2 rounded-full ${
                                        row.attendancePercentage >= 80
                                          ? 'bg-emerald-500'
                                          : row.attendancePercentage >= 50
                                            ? 'bg-amber-500'
                                            : 'bg-rose-500'
                                      }`}
                                      style={{
                                        width: `${Math.max(0, Math.min(100, row.attendancePercentage))}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="font-mono font-bold text-slate-800 w-12 text-right">
                                    {formatDigits(row.attendancePercentage, locale)}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Tab: Student Monthly Calendar, Manual Mark, Leave Grant & Swap */}
      {activeTab === 'student-calendar' && <StudentCalendarPanel />}

      {/* Tab: Principal-Only Staff Attendance (Teachers, Accountants, Librarians) */}
      {activeTab === 'staff' && isAdmin && <PrincipalStaffAttendancePanel />}

      {/* Review Leave Modal */}
      <Modal
        isOpen={showLeaveReviewModal}
        onClose={() => setShowLeaveReviewModal(false)}
        title={bi('Review Leave Request', 'ছুটির আবেদন পর্যালোচনা')}
        size="md"
      >
        {selectedLeave && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              {locale === 'bn' ? (
                <>
                  আপনি কি নিশ্চিতভাবে{' '}
                  <span className="font-bold text-slate-900">{selectedLeave.staffNameBn}</span>-এর{' '}
                  {selectedLeave.leaveTypeBn} আবেদনটি{' '}
                  <span className="font-bold text-brand-primary">
                    {leaveReviewAction === 'APPROVED' ? 'অনুমোদন' : 'প্রত্যাখ্যান'}
                  </span>{' '}
                  করতে চান?
                </>
              ) : (
                <>
                  Are you sure you want to{' '}
                  <span className="font-bold text-brand-primary">
                    {leaveReviewAction === 'APPROVED' ? 'approve' : 'reject'}
                  </span>{' '}
                  the {selectedLeave.leaveTypeEn} request from{' '}
                  <span className="font-bold text-slate-900">{selectedLeave.staffNameEn}</span>?
                </>
              )}
            </p>
            <input
              type="text"
              value={leaveReviewNote}
              onChange={(e) => setLeaveReviewNote(e.target.value)}
              placeholder={bi('Optional review note...', 'মন্তব্য (ঐচ্ছিক)...')}
              className="w-full px-3 py-2 border rounded-lg text-xs border-slate-300"
            />
            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLeaveReviewModal(false)}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="button"
                variant="primary"
                isLoading={isReviewingLeave}
                onClick={() => void handleConfirmLeaveReview()}
              >
                {bi('Confirm', 'চূড়ান্ত করুন')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
