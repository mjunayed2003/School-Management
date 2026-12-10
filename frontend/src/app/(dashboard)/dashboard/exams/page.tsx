'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckCircleIcon, FileTextIcon, InfoIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

type ExamTab = 'marks' | 'schedules' | 'publish' | 'report-cards';
type PresetKey = 'GPA_5' | 'CGPA_4' | 'PERCENTAGE';

interface ExamItem {
  id: string;
  name: string;
  examType?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  gradingPolicy?: { id: string; name: string };
}

interface ExamScheduleItem {
  id: string;
  examId: string;
  levelId: string;
  sectionId?: string | null;
  subjectId: string;
  examDate?: string;
  startTime?: string;
  endTime?: string;
  roomNumber?: string | null;
  maxMarks?: number; // hundredths, e.g. 10000 = 100
  passMarks?: number;
  level?: { name?: string; nameBn?: string };
  subject?: { name?: string; nameBn?: string };
}

interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string;
  code?: string;
  scaleType?: string;
}

interface StudentMarkRow {
  studentId: string;
  studentCode?: string;
  nameEn: string;
  nameBn: string;
  roll: string;
  obtainedMarks: string;
  letterGrade?: string;
  isAbsent: boolean;
  isWithheld: boolean;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.marks)) return obj.marks as T[];
  }
  return [];
}

const PRESET_CONFIGS: Record<
  PresetKey,
  {
    nameEn: string;
    nameBn: string;
    policyName: string;
    policyCode: string;
    passMarkPercentage: number;
    descriptionEn: string;
    descriptionBn: string;
  }
> = {
  GPA_5: {
    nameEn: 'Bangladesh GPA 5.0',
    nameBn: 'বাংলাদেশ GPA 5.0',
    policyName: 'Bangladesh National GPA 5.0 Policy',
    policyCode: 'BD_GPA_5',
    passMarkPercentage: 3300,
    descriptionEn: 'School, Madrasa & College (A+ to F, 33% pass mark)',
    descriptionBn: 'স্কুল, মাদ্রাসা ও কলেজ (A+ থেকে F, ৩৩% পাস নম্বর)',
  },
  CGPA_4: {
    nameEn: 'UGC / Polytechnic CGPA 4.0',
    nameBn: 'পলিটেকনিক / বিশ্ববিদ্যালয় CGPA 4.0',
    policyName: 'Polytechnic & UGC CGPA 4.0 Policy',
    policyCode: 'BD_CGPA_4',
    passMarkPercentage: 4000,
    descriptionEn: 'Polytechnic & Higher Ed (4.00 scale, 40% pass mark)',
    descriptionBn: 'পলিটেকনিক ও উচ্চশিক্ষা (৪.০০ স্কেল, ৪০% পাস নম্বর)',
  },
  PERCENTAGE: {
    nameEn: 'Percentage Pass / Fail',
    nameBn: 'শতকরা পাস / ফেল',
    policyName: 'Percentage Pass/Fail Policy',
    policyCode: 'BD_PERCENTAGE',
    passMarkPercentage: 3300,
    descriptionEn: 'KG & Primary simple pass/fail (33% pass mark)',
    descriptionBn: 'কেজি ও প্রাইমারি সহজ পাস/ফেল (৩৩% পাস নম্বর)',
  },
};

export default function ExamsPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<ExamTab>('marks');

  const [exams, setExams] = useState<ExamItem[]>([]);
  const [schedules, setSchedules] = useState<ExamScheduleItem[]>([]);
  const [years, setYears] = useState<AcademicOption[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [subjects, setSubjects] = useState<AcademicOption[]>([]);
  const [gradingPolicies, setGradingPolicies] = useState<AcademicOption[]>([]);
  const [allStudents, setAllStudents] = useState<
    Array<{ id: string; studentCode?: string; nameEn?: string; nameBn?: string }>
  >([]);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [markRows, setMarkRows] = useState<StudentMarkRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [creatingPolicyPreset, setCreatingPolicyPreset] = useState<PresetKey | null>(null);
  const [showPolicySetup, setShowPolicySetup] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Create Exam Form
  const [examName, setExamName] = useState('');
  const [examType, setExamType] = useState<'CLASS_TEST' | 'TERM' | 'FINAL' | 'BOARD_STYLE'>('TERM');
  const [examYearId, setExamYearId] = useState('');
  const [examPolicyId, setExamPolicyId] = useState('');
  const [examStartDate, setExamStartDate] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-01',
  );
  const [examEndDate, setExamEndDate] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-15',
  );

  // Create Schedule Form
  const [schedLevelId, setSchedLevelId] = useState('');
  const [schedSubjectId, setSchedSubjectId] = useState('');
  const [schedDate, setSchedDate] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-05',
  );
  const [schedStartTime, setSchedStartTime] = useState('10:00');
  const [schedEndTime, setSchedEndTime] = useState('13:00');
  const [schedMaxMarks, setSchedMaxMarks] = useState('100');
  const [schedPassMarks, setSchedPassMarks] = useState('33');
  const [schedRoom, setSchedRoom] = useState('');

  // Publish & Report Cards
  const [publishLevelId, setPublishLevelId] = useState('');
  const [reportStudentId, setReportStudentId] = useState('');
  const [previewReportPdfUrl, setPreviewReportPdfUrl] = useState<string | null>(null);

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccessMessage(msg);
      setErrorMessage(null);
    } else {
      setErrorMessage(msg);
      setSuccessMessage(null);
    }
  };

  const loadMetadata = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, yRes, lRes, subRes, gpRes, stRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/exams'),
        apiClient.get<unknown>('/api/v1/academic-structure/years'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects'),
        apiClient.get<unknown>('/api/v1/grading/policies'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
      ]);

      if (eRes.status === 'fulfilled') {
        const list = extractArray<ExamItem>(eRes.value);
        setExams(list);
        if (list.length > 0 && !selectedExamId) setSelectedExamId(list[0]!.id);
      }
      if (yRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(yRes.value);
        setYears(list);
        if (list.length > 0 && !examYearId) setExamYearId(list[0]!.id);
      }
      if (lRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(lRes.value);
        setLevels(list);
        if (list.length > 0 && !schedLevelId) setSchedLevelId(list[0]!.id);
      }
      if (subRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(subRes.value);
        setSubjects(list);
        if (list.length > 0 && !schedSubjectId) setSchedSubjectId(list[0]!.id);
      }
      if (gpRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(gpRes.value);
        setGradingPolicies(list);
        if (list.length > 0 && !examPolicyId) setExamPolicyId(list[0]!.id);
      }
      if (stRes.status === 'fulfilled') {
        const list = extractArray<{
          id: string;
          studentCode?: string;
          nameEn?: string;
          nameBn?: string;
        }>(stRes.value);
        setAllStudents(list);
        if (list.length > 0 && !reportStudentId) setReportStudentId(list[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedExamId, examYearId, schedLevelId, schedSubjectId, examPolicyId, reportStudentId]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  // Load schedules when selectedExamId changes
  const loadExamSchedules = useCallback(async (examId: string) => {
    if (!examId) {
      setSchedules([]);
      setSelectedScheduleId('');
      return;
    }
    try {
      const res = await apiClient.get<unknown>(`/api/v1/exams/${examId}/schedules`);
      const list = extractArray<ExamScheduleItem>(res);
      setSchedules(list);
      setSelectedScheduleId((prev) =>
        list.some((item) => item.id === prev) ? prev : (list[0]?.id ?? ''),
      );
    } catch {
      setSchedules([]);
      setSelectedScheduleId('');
    }
  }, []);

  useEffect(() => {
    void loadExamSchedules(selectedExamId);
  }, [selectedExamId, loadExamSchedules]);

  const currentSchedule = schedules.find((s) => s.id === selectedScheduleId) ?? null;
  const maxMarksDisplay = currentSchedule?.maxMarks
    ? Math.round(currentSchedule.maxMarks / 100)
    : 100;

  // Load students + existing saved marks for selectedScheduleId
  useEffect(() => {
    if (!selectedScheduleId || !currentSchedule) {
      setMarkRows([]);
      return;
    }
    let active = true;
    async function loadMarksGrid() {
      setLoadingMarks(true);
      try {
        const qs = new URLSearchParams({ limit: '100' });
        if (currentSchedule?.levelId) qs.set('levelId', currentSchedule.levelId);
        if (currentSchedule?.sectionId) qs.set('sectionId', currentSchedule.sectionId);

        const [stRes, mkRes] = await Promise.allSettled([
          apiClient.get<unknown>(`/api/v1/students?${qs.toString()}`),
          apiClient.get<unknown>(`/api/v1/exams/schedules/${selectedScheduleId}/marks`),
        ]);
        if (!active) return;

        const existingMap = new Map<
          string,
          { obtained: number; letterGrade?: string; isAbsent: boolean; isWithheld: boolean }
        >();
        if (mkRes.status === 'fulfilled') {
          extractArray<Record<string, unknown>>(mkRes.value).forEach((m) => {
            const sid = String(m.studentId ?? '');
            if (sid) {
              const rawObtained = Number(
                m.totalObtained ?? m.totalObtainedMarks ?? m.obtainedMarks ?? 0,
              );
              existingMap.set(sid, {
                obtained: Number((rawObtained / 100).toFixed(2)),
                ...(typeof m.letterGrade === 'string' ? { letterGrade: m.letterGrade } : {}),
                isAbsent: Boolean(m.isAbsent),
                isWithheld: Boolean(m.isWithheld),
              });
            }
          });
        }

        const studentsList =
          stRes.status === 'fulfilled' ? extractArray<Record<string, unknown>>(stRes.value) : [];

        const rows: StudentMarkRow[] = studentsList.map((s, idx) => {
          const id = String(s.id ?? '');
          const saved = existingMap.get(id);
          return {
            studentId: id,
            studentCode: String(s.studentCode ?? s.studentIdNumber ?? ''),
            nameEn: String(s.nameEn ?? s.nameBn ?? 'Student'),
            nameBn: String(s.nameBn ?? s.nameEn ?? 'শিক্ষার্থী'),
            roll: String(s.currentRollNumber ?? idx + 1),
            obtainedMarks: saved && !saved.isAbsent ? String(saved.obtained) : '',
            ...(saved?.letterGrade ? { letterGrade: saved.letterGrade } : {}),
            isAbsent: saved?.isAbsent ?? false,
            isWithheld: saved?.isWithheld ?? false,
          };
        });
        setMarkRows(rows);
      } finally {
        if (active) setLoadingMarks(false);
      }
    }
    void loadMarksGrid();
    return () => {
      active = false;
    };
  }, [selectedScheduleId, currentSchedule, maxMarksDisplay]);

  // 1-Click Grading Policy Setup (calls live Grading Scales + Policies APIs)
  const handleQuickCreatePolicy = async (presetKey: PresetKey) => {
    setCreatingPolicyPreset(presetKey);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const cfg = PRESET_CONFIGS[presetKey];
      // 1. Check existing scales or create from preset
      const existingScalesRes = await apiClient
        .get<unknown>('/api/v1/grading/scales')
        .catch(() => []);
      const existingScales = extractArray<AcademicOption>(existingScalesRes);
      let scaleId = existingScales.find((s) => s.scaleType === presetKey)?.id ?? '';

      if (!scaleId) {
        const createdScale = await apiClient.post<{ id?: string }>(
          `/api/v1/grading/scales/preset/${presetKey}`,
          {},
        );
        scaleId = createdScale?.id ?? '';
      }

      if (!scaleId) {
        throw new Error('Could not resolve grade scale ID');
      }

      // 2. Create grading policy linked to the scale
      const uniqueCode = gradingPolicies.some((p) => p.code === cfg.policyCode)
        ? `${cfg.policyCode}_${Date.now().toString().slice(-4)}`
        : cfg.policyCode;

      const createdPolicy = await apiClient.post<{ id?: string; name?: string }>(
        '/api/v1/grading/policies',
        {
          name: cfg.policyName,
          code: uniqueCode,
          gradeScaleId: scaleId,
          passMarkPercentage: cfg.passMarkPercentage,
          componentPassRequired: true,
          failAnySubjectFailsAll: true,
          isDefault: gradingPolicies.length === 0,
        },
      );

      if (createdPolicy?.id) {
        setExamPolicyId(createdPolicy.id);
      }
      setShowPolicySetup(false);
      showMessage(
        'success',
        bi(
          `Grading policy "${cfg.policyName}" created and selected! You can now create exams.`,
          `গ্রেডিং নীতি "${cfg.nameBn}" সফলভাবে তৈরি ও নির্বাচিত হয়েছে! এখন পরীক্ষা তৈরি করুন।`,
        ),
      );
      await loadMetadata();
    } catch (err: unknown) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi(
              'Failed to setup grading policy. Make sure the backend server is restarted.',
              'গ্রেডিং নীতি তৈরি করা যায়নি। ব্যাকএন্ড সার্ভার চালু আছে কিনা দেখুন।',
            ),
      );
    } finally {
      setCreatingPolicyPreset(null);
    }
  };

  const handleMarkChange = (studentId: string, val: string) => {
    setErrorMessage(null);
    if (val !== '') {
      const num = Number(val);
      if (Number.isNaN(num) || num < 0 || num > maxMarksDisplay) {
        setErrorMessage(
          bi(
            `Obtained marks must be between 0 and ${maxMarksDisplay}.`,
            `প্রাপ্ত নম্বর অবশ্যই ০ থেকে ${formatDigits(maxMarksDisplay, locale)} এর মধ্যে হতে হবে।`,
          ),
        );
        return;
      }
    }
    setMarkRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, obtainedMarks: val } : r)),
    );
  };

  const handleSaveMarks = async () => {
    if (!selectedScheduleId || markRows.length === 0) return;
    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const maxHundredths = maxMarksDisplay * 100;
      const passHundredths = currentSchedule?.passMarks ?? 3300;
      await apiClient.post('/api/v1/exams/marks/bulk', {
        examScheduleId: selectedScheduleId,
        marks: markRows.map((r) => ({
          studentId: r.studentId,
          isAbsent: r.isAbsent,
          isWithheld: r.isWithheld,
          componentMarks: [
            {
              componentId: 'total',
              name: 'Total',
              maxMarks: maxHundredths,
              passMarks: passHundredths,
              obtainedMarks: r.isAbsent ? 0 : Math.round((Number(r.obtainedMarks) || 0) * 100),
              isAbsent: r.isAbsent,
              isWithheld: r.isWithheld,
            },
          ],
        })),
      });
      showMessage(
        'success',
        bi('Marks saved to database successfully.', 'নম্বর ডাটাবেসে সফলভাবে সংরক্ষিত হয়েছে।'),
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save marks.', 'নম্বর সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Create Exam
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || !examYearId || !examPolicyId) return;
    setSubmitting(true);
    try {
      const created = await apiClient.post<{ id?: string }>('/api/v1/exams', {
        name: examName.trim(),
        examType,
        academicYearId: examYearId,
        gradingPolicyId: examPolicyId,
        startDate: examStartDate,
        endDate: examEndDate,
      });
      setExamName('');
      if (created?.id) setSelectedExamId(created.id);
      showMessage('success', bi('Exam created successfully.', 'পরীক্ষা সফলভাবে তৈরি হয়েছে।'));
      await loadMetadata();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create exam.', 'পরীক্ষা তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Create Exam Schedule
  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || !schedLevelId || !schedSubjectId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/exams/schedules', {
        examId: selectedExamId,
        levelId: schedLevelId,
        subjectId: schedSubjectId,
        examDate: schedDate,
        startTime: schedStartTime,
        endTime: schedEndTime,
        maxMarks: Math.round((Number(schedMaxMarks) || 100) * 100),
        passMarks: Math.round((Number(schedPassMarks) || 33) * 100),
        ...(schedRoom.trim() ? { roomNumber: schedRoom.trim() } : {}),
        marksDistribution: [],
      });
      setSchedRoom('');
      showMessage('success', bi('Exam schedule added.', 'পরীক্ষার রুটিন যোগ হয়েছে।'));
      await loadExamSchedules(selectedExamId);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create schedule.', 'রুটিন তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Publish Results
  const handlePublishResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/exams/results/publish', {
        examId: selectedExamId,
        ...(publishLevelId ? { levelId: publishLevelId } : {}),
      });
      showMessage(
        'success',
        bi('Exam results published successfully.', 'পরীক্ষার ফলাফল সফলভাবে প্রকাশিত হয়েছে।'),
      );
      await loadMetadata();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to publish results.', 'ফলাফল প্রকাশ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Clean Header Card (PeopleDesk Green) */}
      <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {bi('Exams & Results', 'পরীক্ষা, নম্বর এন্ট্রি ও ফলাফল')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {bi(
              'Create exams & schedules, enter marks, publish results, and view student report cards.',
              'পরীক্ষা ও রুটিন তৈরি, নম্বর এন্ট্রি, ফলাফল প্রকাশ এবং রিপোর্ট কার্ড দেখুন।',
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMetadata()}
          className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
        >
          {bi('Refresh', 'রিফ্রেশ')}
        </button>
      </div>

      {/* Boxed Navigation Tabs */}
      <div className="bg-white border border-slate-200/90 p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'marks', label: bi('1. Marks Entry', '১. নম্বর এন্ট্রি') },
            {
              id: 'schedules',
              label: bi(
                `2. Exams & Schedules (${formatDigits(exams.length, locale)})`,
                `২. পরীক্ষা ও রুটিন (${formatDigits(exams.length, locale)})`,
              ),
            },
            { id: 'publish', label: bi('3. Publish Results', '৩. ফলাফল প্রকাশ') },
            { id: 'report-cards', label: bi('4. Report Cards', '৪. রিপোর্ট কার্ড') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center justify-between gap-2"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 bg-[#EDF7EE] border border-emerald-200 text-xs text-[#2E7D32] font-medium flex items-center justify-between gap-2">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: MARKS ENTRY GRID */}
      {/* ========================================================================= */}
      {activeTab === 'marks' && (
        <Can
          permission="marks.enter"
          fallback={
            <div className="p-5 bg-white border border-slate-200 text-xs text-rose-700">
              {bi('You do not have permission to enter marks.', 'নম্বর এন্ট্রি করার অনুমতি আপনার নেই।')}
            </div>
          }
        >
          <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
                </label>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white text-slate-800"
                >
                  {exams.length === 0 ? (
                    <option value="">
                      {bi('Create an exam in Tab 2 first', 'আগে ট্যাব ২-এ পরীক্ষা তৈরি করুন')}
                    </option>
                  ) : (
                    exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Select Subject Schedule *', 'বিষয় ও শ্রেণির রুটিন *')}
                </label>
                <select
                  value={selectedScheduleId}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white text-slate-800"
                >
                  {schedules.length === 0 ? (
                    <option value="">
                      {bi('Add a schedule in Tab 2 first', 'আগে ট্যাব ২-এ রুটিন যোগ করুন')}
                    </option>
                  ) : (
                    schedules.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {(locale === 'bn' ? sc.level?.nameBn || sc.level?.name : sc.level?.name) ||
                          bi('Class', 'শ্রেণি')}{' '}
                        —{' '}
                        {(locale === 'bn'
                          ? sc.subject?.nameBn || sc.subject?.name
                          : sc.subject?.name) || bi('Subject', 'বিষয়')}{' '}
                        ({bi('Max', 'পূর্ণমান')}:{' '}
                        {formatDigits(sc.maxMarks ? Math.round(sc.maxMarks / 100) : 100, locale)})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {loading || loadingMarks ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                {bi('Loading students and marks...', 'শিক্ষার্থী ও নম্বর লোড হচ্ছে...')}
              </p>
            ) : markRows.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-200 space-y-2">
                <p className="text-xs text-slate-500">
                  {bi(
                    'No students or exam schedule found. Create an Exam & Schedule in Tab 2 first.',
                    'কোনো শিক্ষার্থী বা পরীক্ষার রুটিন পাওয়া যায়নি। আগে ট্যাব ২ থেকে পরীক্ষা ও রুটিন তৈরি করুন।',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedules')}
                  className="px-3.5 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
                >
                  {bi('Go to Exams & Schedules', 'পরীক্ষা ও রুটিন ট্যাবে যান')}
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">{bi('Roll', 'রোল')}</th>
                        <th className="py-2.5 px-3 font-bold">
                          {bi('Student Name', 'শিক্ষার্থীর নাম')}
                        </th>
                        <th className="py-2.5 px-3 font-bold">
                          {bi(
                            `Obtained Marks (Max ${maxMarksDisplay})`,
                            `প্রাপ্ত নম্বর (সর্বোচ্চ ${formatDigits(maxMarksDisplay, locale)})`,
                          )}
                        </th>
                        <th className="py-2.5 px-3 font-bold text-center">{bi('Grade', 'গ্রেড')}</th>
                        <th className="py-2.5 px-3 font-bold text-center">
                          {bi('Absent', 'অনুপস্থিত')}
                        </th>
                        <th className="py-2.5 px-3 font-bold text-center">
                          {bi('Withheld', 'স্থগিত')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {markRows.map((row) => (
                        <tr key={row.studentId} className="hover:bg-[#EDF7EE]/40">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                            {row.roll}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {locale === 'bn' ? row.nameBn : row.nameEn}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              max={maxMarksDisplay}
                              step="0.5"
                              disabled={row.isAbsent}
                              placeholder={`0–${maxMarksDisplay}`}
                              value={row.isAbsent ? '' : row.obtainedMarks}
                              onChange={(e) => handleMarkChange(row.studentId, e.target.value)}
                              className="w-28 px-2.5 py-1.5 border border-slate-300 text-xs disabled:bg-slate-100"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {row.letterGrade ? (
                              <span className="inline-block px-2 py-0.5 bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200 font-bold text-[11px]">
                                {row.letterGrade}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={row.isAbsent}
                              onChange={(e) =>
                                setMarkRows((prev) =>
                                  prev.map((r) =>
                                    r.studentId === row.studentId
                                      ? { ...r, isAbsent: e.target.checked }
                                      : r,
                                  ),
                                )
                              }
                              className="accent-[#2E7D32]"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={row.isWithheld}
                              onChange={(e) =>
                                setMarkRows((prev) =>
                                  prev.map((r) =>
                                    r.studentId === row.studentId
                                      ? { ...r, isWithheld: e.target.checked }
                                      : r,
                                  ),
                                )
                              }
                              className="accent-[#2E7D32]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveMarks()}
                    className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                      : bi('Save Marks', 'নম্বর সংরক্ষণ করুন')}
                  </button>
                </div>
              </>
            )}
          </div>
        </Can>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: EXAMS, GRADING POLICY SETUP & SCHEDULES */}
      {/* ========================================================================= */}
      {activeTab === 'schedules' && (
        <div className="space-y-5">
          {/* Quick 1-Click Grading Policy Setup (auto-shown when 0 policies exist) */}
          {(gradingPolicies.length === 0 || showPolicySetup) && (
            <div className="bg-white border border-emerald-200 border-l-[3px] border-l-[#2E7D32] p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <InfoIcon className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {bi(
                        'Quick Setup: Grading Policy (1-Click)',
                        'দ্রুত সেটআপ: গ্রেডিং নীতি (১ ক্লিকে তৈরি করুন)',
                      )}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {bi(
                        'Select a grading standard below to save it in your database and unlock Exam creation.',
                        'নিচে থেকে আপনার প্রতিষ্ঠানের গ্রেডিং সিস্টেম নির্বাচন করুন — সাথে সাথেই পরীক্ষা তৈরি করা যাবে।',
                      )}
                    </p>
                  </div>
                </div>
                {gradingPolicies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPolicySetup(false)}
                    className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    aria-label={bi('Close', 'বন্ধ করুন')}
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['GPA_5', 'CGPA_4', 'PERCENTAGE'] as const).map((key) => {
                  const cfg = PRESET_CONFIGS[key];
                  const isBusy = creatingPolicyPreset === key;
                  return (
                    <div
                      key={key}
                      className="p-3.5 border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <span className="font-bold text-xs text-slate-900 block">
                          {locale === 'bn' ? cfg.nameBn : cfg.nameEn}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {locale === 'bn' ? cfg.descriptionBn : cfg.descriptionEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={creatingPolicyPreset !== null}
                        onClick={() => void handleQuickCreatePolicy(key)}
                        className="w-full px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy
                          ? bi('Creating...', 'তৈরি হচ্ছে...')
                          : bi('Use This Policy', 'এই নীতি চালু করুন')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Create New Exam */}
          <form
            onSubmit={handleCreateExam}
            className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 1: Create New Exam', 'ধাপ ১: নতুন পরীক্ষা তৈরি করুন')}
              </h2>
              {gradingPolicies.length > 0 && !showPolicySetup && (
                <button
                  type="button"
                  onClick={() => setShowPolicySetup(true)}
                  className="px-3 py-1 text-xs font-semibold border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] cursor-pointer"
                >
                  {bi('+ Add Grading Policy', '+ নতুন গ্রেডিং নীতি')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Exam Name *', 'পরীক্ষার নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder={bi('e.g. Annual Examination 2026', 'যেমন: বার্ষিক পরীক্ষা ২০২৬')}
                  className="w-full px-3 py-2 border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Exam Type *', 'পরীক্ষার ধরন *')}
                </label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as typeof examType)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                >
                  <option value="TERM">{bi('Term Exam', 'টার্ম পরীক্ষা')}</option>
                  <option value="FINAL">{bi('Final Exam', 'বার্ষিক পরীক্ষা')}</option>
                  <option value="CLASS_TEST">{bi('Class Test', 'ক্লাস টেস্ট')}</option>
                  <option value="BOARD_STYLE">{bi('Board Style', 'বোর্ড স্টাইল')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Academic Year *', 'শিক্ষাবর্ষ *')}
                </label>
                <select
                  required
                  value={examYearId}
                  onChange={(e) => setExamYearId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                >
                  {years.length === 0 ? (
                    <option value="">{bi('No academic year found', 'কোনো শিক্ষাবর্ষ নেই')}</option>
                  ) : (
                    years.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Grading Policy *', 'গ্রেডিং নীতি *')}
                </label>
                <select
                  required
                  value={examPolicyId}
                  onChange={(e) => setExamPolicyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                >
                  {gradingPolicies.length === 0 ? (
                    <option value="">
                      {bi('Use Quick Setup above first', 'উপর থেকে গ্রেডিং নীতি চালু করুন')}
                    </option>
                  ) : (
                    gradingPolicies.map((gp) => (
                      <option key={gp.id} value={gp.id}>
                        {gp.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Start Date *', 'শুরুর তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={examStartDate}
                  onChange={(e) => setExamStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('End Date *', 'শেষ তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={examEndDate}
                  onChange={(e) => setExamEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !examYearId || !examPolicyId}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? bi('Creating...', 'তৈরি হচ্ছে...')
                : bi('+ Create Exam', '+ পরীক্ষা তৈরি করুন')}
            </button>
          </form>

          {/* Existing Exams List from DB */}
          {exams.length > 0 && (
            <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Created Exams', 'তৈরিকৃত পরীক্ষাসমূহ')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {exams.map((ex) => {
                  const isActive = selectedExamId === ex.id;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setSelectedExamId(ex.id)}
                      className={`p-3.5 border border-l-[3px] text-left cursor-pointer transition-colors ${
                        isActive
                          ? 'border-emerald-300 border-l-[#2E7D32] bg-[#EDF7EE]/70'
                          : 'border-slate-200 border-l-slate-300 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 truncate">{ex.name}</span>
                        {ex.status && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200 shrink-0">
                            {ex.status}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {ex.examType || 'TERM'}
                        {ex.startDate ? ` · ${ex.startDate.split('T')[0]}` : ''}
                        {ex.endDate ? ` → ${ex.endDate.split('T')[0]}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: Add Subject Schedule */}
          {exams.length > 0 && (
            <form
              onSubmit={handleCreateSchedule}
              className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                {bi(
                  'Step 2: Add Subject Schedule to Exam',
                  'ধাপ ২: পরীক্ষার বিষয়ভিত্তিক রুটিন যোগ করুন',
                )}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Select Exam *', 'পরীক্ষা *')}
                  </label>
                  <select
                    required
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Class / Level *', 'শ্রেণি *')}
                  </label>
                  <select
                    required
                    value={schedLevelId}
                    onChange={(e) => setSchedLevelId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                  >
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {locale === 'bn' ? l.nameBn || l.name : l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Subject *', 'বিষয় *')}
                  </label>
                  <select
                    required
                    value={schedSubjectId}
                    onChange={(e) => setSchedSubjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {locale === 'bn' ? s.nameBn || s.name : s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Exam Date *', 'পরীক্ষার তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Start Time *', 'শুরুর সময় *')}
                  </label>
                  <input
                    type="time"
                    required
                    value={schedStartTime}
                    onChange={(e) => setSchedStartTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('End Time *', 'শেষ সময় *')}
                  </label>
                  <input
                    type="time"
                    required
                    value={schedEndTime}
                    onChange={(e) => setSchedEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Full Marks *', 'পূর্ণমান *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={schedMaxMarks}
                    onChange={(e) => setSchedMaxMarks(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Pass Marks *', 'পাস নম্বর *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={schedPassMarks}
                    onChange={(e) => setSchedPassMarks(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Room Number (Optional)', 'কক্ষ নম্বর (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={schedRoom}
                    onChange={(e) => setSchedRoom(e.target.value)}
                    placeholder="Room 201"
                    className="w-full px-3 py-2 border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !schedLevelId || !schedSubjectId}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {bi('+ Add Schedule', '+ রুটিন যোগ করুন')}
              </button>

              {/* Live Exam Schedules Table */}
              {schedules.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    {bi('Schedules for Selected Exam', 'নির্বাচিত পরীক্ষার রুটিনসমূহ')} (
                    {formatDigits(schedules.length, locale)})
                  </h3>
                  <div className="overflow-x-auto border border-slate-200">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 font-bold">{bi('Class', 'শ্রেণি')}</th>
                          <th className="py-2 px-3 font-bold">{bi('Subject', 'বিষয়')}</th>
                          <th className="py-2 px-3 font-bold">
                            {bi('Date & Time', 'তারিখ ও সময়')}
                          </th>
                          <th className="py-2 px-3 font-bold">{bi('Marks', 'নম্বর')}</th>
                          <th className="py-2 px-3 font-bold text-right">
                            {bi('Action', 'কার্যক্রম')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {schedules.map((sc) => (
                          <tr key={sc.id} className="hover:bg-[#EDF7EE]/40">
                            <td className="py-2 px-3 font-semibold text-slate-900">
                              {(locale === 'bn'
                                ? sc.level?.nameBn || sc.level?.name
                                : sc.level?.name) || '—'}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {(locale === 'bn'
                                ? sc.subject?.nameBn || sc.subject?.name
                                : sc.subject?.name) || '—'}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600">
                              {sc.examDate ? sc.examDate.split('T')[0] : '—'}{' '}
                              {sc.startTime && sc.endTime ? `(${sc.startTime}–${sc.endTime})` : ''}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-700">
                              {formatDigits(
                                sc.maxMarks ? Math.round(sc.maxMarks / 100) : 100,
                                locale,
                              )}{' '}
                              /{' '}
                              {formatDigits(
                                sc.passMarks ? Math.round(sc.passMarks / 100) : 33,
                                locale,
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedScheduleId(sc.id);
                                  setActiveTab('marks');
                                }}
                                className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] font-semibold text-xs cursor-pointer"
                              >
                                {bi('Enter Marks', 'নম্বর দিন')}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PUBLISH RESULTS */}
      {/* ========================================================================= */}
      {activeTab === 'publish' && (
        <form
          onSubmit={handlePublishResults}
          className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Publish Official Exam Results', 'পরীক্ষার চূড়ান্ত ফলাফল প্রকাশ করুন')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Computes GPA, letter grades, and merit positions from entered marks and makes report cards available.',
                'সংরক্ষিত নম্বর থেকে জিপিএ, গ্রেড ও মেধাক্রম গণনা করে ফলাফল প্রকাশ করবে।',
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
              </label>
              <select
                required
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
              >
                {exams.length === 0 ? (
                  <option value="">{bi('No exams created yet', 'কোনো পরীক্ষা তৈরি হয়নি')}</option>
                ) : (
                  exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Class / Level (Optional)', 'শ্রেণি (ঐচ্ছিক)')}
              </label>
              <select
                value={publishLevelId}
                onChange={(e) => setPublishLevelId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
              >
                <option value="">{bi('All Classes', 'সকল শ্রেণি')}</option>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {locale === 'bn' ? l.nameBn || l.name : l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedExamId}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            <CheckCircleIcon className="w-4 h-4" />
            <span>
              {submitting
                ? bi('Publishing...', 'প্রকাশ হচ্ছে...')
                : bi('Publish Results', 'ফলাফল প্রকাশ করুন')}
            </span>
          </button>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: REPORT CARDS (INLINE VIEW + PDF DOWNLOAD) */}
      {/* ========================================================================= */}
      {activeTab === 'report-cards' && (
        <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
            {bi('Student Report Cards (PDF)', 'শিক্ষার্থীর রিপোর্ট কার্ড (PDF)')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setPreviewReportPdfUrl(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
              >
                {exams.length === 0 ? (
                  <option value="">{bi('No exams available', 'কোনো পরীক্ষা নেই')}</option>
                ) : (
                  exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <select
                value={reportStudentId}
                onChange={(e) => {
                  setReportStudentId(e.target.value);
                  setPreviewReportPdfUrl(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
              >
                {allStudents.length === 0 ? (
                  <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                ) : (
                  allStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {(locale === 'bn' ? s.nameBn || s.nameEn : s.nameEn || s.nameBn) || '—'}{' '}
                      {s.studentCode ? `(${s.studentCode})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {selectedExamId && reportStudentId && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPreviewReportPdfUrl(
                    `/api/v1/exams/${selectedExamId}/results/students/${reportStudentId}/pdf?inline=1`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold cursor-pointer"
              >
                <FileTextIcon className="w-3.5 h-3.5" />
                <span>{bi('View PDF Here', 'এখানেই দেখুন')}</span>
              </button>
              <a
                href={`/api/v1/exams/${selectedExamId}/results/students/${reportStudentId}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold"
              >
                <span>{bi('Download Report Card PDF', 'রিপোর্ট কার্ড PDF ডাউনলোড')}</span>
              </a>
            </div>
          )}

          {previewReportPdfUrl && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  {bi('Report Card Preview', 'রিপোর্ট কার্ড প্রিভিউ')}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewReportPdfUrl(null)}
                  className="p-1 border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label={bi('Close Preview', 'প্রিভিউ বন্ধ করুন')}
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </div>
              <iframe
                src={previewReportPdfUrl}
                title="Report Card Preview"
                className="w-full h-[72vh] border border-slate-200"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
