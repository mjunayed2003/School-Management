'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type ExamTab = 'marks' | 'schedules' | 'publish' | 'report-cards';

interface ExamItem {
  id: string;
  name: string;
  examType?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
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
}

interface StudentMarkRow {
  studentId: string;
  studentCode?: string;
  nameEn: string;
  nameBn: string;
  roll: number;
  obtainedMarks: string;
  isAbsent: boolean;
  isWithheld: boolean;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function ExamsPage() {
  const { bi } = useDashboardI18n();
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
        if (list.length > 0 && !publishLevelId) setPublishLevelId(list[0]!.id);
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
  }, [
    selectedExamId,
    examYearId,
    schedLevelId,
    publishLevelId,
    schedSubjectId,
    examPolicyId,
    reportStudentId,
  ]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  // Load schedules when selectedExamId changes
  useEffect(() => {
    if (!selectedExamId) {
      setSchedules([]);
      setSelectedScheduleId('');
      return;
    }
    let active = true;
    async function loadSchedules() {
      try {
        const res = await apiClient.get<unknown>(`/api/v1/exams/${selectedExamId}/schedules`);
        if (!active) return;
        const list = extractArray<ExamScheduleItem>(res);
        setSchedules(list);
        setSelectedScheduleId(list[0]?.id ?? '');
      } catch {
        if (!active) return;
        setSchedules([]);
        setSelectedScheduleId('');
      }
    }
    void loadSchedules();
    return () => {
      active = false;
    };
  }, [selectedExamId]);

  const currentSchedule = schedules.find((s) => s.id === selectedScheduleId) ?? null;
  const maxMarksDisplay = currentSchedule?.maxMarks
    ? Math.round(currentSchedule.maxMarks / 100)
    : 100;

  // Load students + existing marks for selectedScheduleId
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
          { obtained: number; isAbsent: boolean; isWithheld: boolean }
        >();
        if (mkRes.status === 'fulfilled') {
          extractArray<Record<string, unknown>>(mkRes.value).forEach((m) => {
            const sid = String(m.studentId ?? '');
            if (sid) {
              const rawObtained = Number(m.totalObtainedMarks ?? m.obtainedMarks ?? 0);
              existingMap.set(sid, {
                obtained: rawObtained > maxMarksDisplay ? rawObtained / 100 : rawObtained,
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
            roll: Number(s.currentRollNumber ?? idx + 1),
            obtainedMarks: saved && !saved.isAbsent ? String(saved.obtained) : '',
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

  const handleMarkChange = (studentId: string, val: string) => {
    setErrorMessage(null);
    if (val !== '') {
      const num = Number(val);
      if (Number.isNaN(num) || num < 0 || num > maxMarksDisplay) {
        setErrorMessage(
          bi(
            `Obtained marks must be between 0 and ${maxMarksDisplay}.`,
            `প্রাপ্ত নম্বর অবশ্যই ০ হতে ${maxMarksDisplay} এর মধ্যে হতে হবে।`,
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
        bi('Marks saved to database!', 'নম্বর ডাটাবেসে সফলভাবে সংরক্ষিত হয়েছে!'),
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save marks.', 'নম্বর সংরক্ষণ ব্যর্থ হয়েছে।'),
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
      await apiClient.post('/api/v1/exams', {
        name: examName.trim(),
        examType,
        academicYearId: examYearId,
        gradingPolicyId: examPolicyId,
        startDate: examStartDate,
        endDate: examEndDate,
      });
      setExamName('');
      showMessage('success', bi('Exam created successfully.', 'পরীক্ষা সফলভাবে তৈরি হয়েছে।'));
      await loadMetadata();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create exam.', 'পরীক্ষা তৈরি ব্যর্থ হয়েছে।'),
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
      showMessage('success', bi('Exam schedule added.', 'পরীক্ষার রুটিন যোগ হয়েছে।'));
      const res = await apiClient.get<unknown>(`/api/v1/exams/${selectedExamId}/schedules`);
      setSchedules(extractArray<ExamScheduleItem>(res));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create schedule.', 'রুটিন তৈরি ব্যর্থ হয়েছে।'),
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
      showMessage('success', bi('Exam results published!', 'পরীক্ষার ফলাফল প্রকাশিত হয়েছে!'));
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to publish results.', 'ফলাফল প্রকাশ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Exams, Marks Entry & Result Publishing', 'পরীক্ষা, নম্বর এন্ট্রি ও ফলাফল প্রকাশ')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Create exams & schedules, enter marks for enrolled students, publish results, and download report cards.',
                'পরীক্ষা ও রুটিন তৈরি, শিক্ষার্থীদের নম্বর এন্ট্রি, ফলাফল প্রকাশ এবং রিপোর্ট কার্ড ডাউনলোড করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadMetadata()}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
          {(
            [
              { id: 'marks', label: bi('1. Marks Entry Grid', '১. নম্বর এন্ট্রি গ্রিড') },
              { id: 'schedules', label: bi('2. Exams & Schedules', '২. পরীক্ষা ও রুটিন') },
              { id: 'publish', label: bi('3. Publish Results', '৩. ফলাফল প্রকাশ') },
              { id: 'report-cards', label: bi('4. Report Cards (PDF)', '৪. রিপোর্ট কার্ড') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-emerald-600 text-emerald-700 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium"
        >
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
          {successMessage}
        </div>
      )}

      {/* TAB 1: MARKS ENTRY GRID */}
      {activeTab === 'marks' && (
        <Can
          permission="marks.enter"
          fallback={
            <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
              {bi('You do not have permission to enter marks.', 'নম্বর এন্ট্রি করার অনুমতি আপনার নেই।')}
            </div>
          }
        >
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
                </label>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Subject & Class Schedule *', 'বিষয় ও শ্রেণির রুটিন নির্বাচন করুন *')}
                </label>
                <select
                  value={selectedScheduleId}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {schedules.length === 0 ? (
                    <option value="">
                      {bi('Add a schedule in Tab 2 first', 'আগে ট্যাব ২-এ রুটিন যোগ করুন')}
                    </option>
                  ) : (
                    schedules.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.level?.name || 'Class'} - {sc.subject?.name || 'Subject'} (Max:{' '}
                        {sc.maxMarks ? Math.round(sc.maxMarks / 100) : 100})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {loading || loadingMarks ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                {bi('Loading students and marks...', 'শিক্ষার্থী ও নম্বর লোড হচ্ছে...')}
              </p>
            ) : markRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-10 text-center border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No students or exam schedule found. Create an Exam & Schedule in Tab 2 first.',
                  'কোনো শিক্ষার্থী বা পরীক্ষার রুটিন পাওয়া যায়নি। আগে ট্যাব ২ থেকে পরীক্ষা ও রুটিন তৈরি করুন।',
                )}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Roll', 'রোল')}</th>
                        <th className="py-2.5 px-3">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                        <th className="py-2.5 px-3">
                          {bi(
                            `Obtained Marks (Max: ${maxMarksDisplay})`,
                            `প্রাপ্ত নম্বর (সর্বোচ্চ: ${maxMarksDisplay})`,
                          )}
                        </th>
                        <th className="py-2.5 px-3 text-center">{bi('Absent', 'অনুপস্থিত')}</th>
                        <th className="py-2.5 px-3 text-center">{bi('Withheld', 'স্থগিত')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {markRows.map((row) => (
                        <tr key={row.studentId}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{row.roll}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {row.nameEn || row.nameBn}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              max={maxMarksDisplay}
                              disabled={row.isAbsent}
                              placeholder={`0-${maxMarksDisplay}`}
                              value={row.isAbsent ? '' : row.obtainedMarks}
                              onChange={(e) => handleMarkChange(row.studentId, e.target.value)}
                              className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs disabled:bg-slate-100"
                            />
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
                    className="px-5 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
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

      {/* TAB 2: EXAMS & SCHEDULES */}
      {activeTab === 'schedules' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateExam}
            className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Step 1: Create New Exam', 'ধাপ ১: নতুন পরীক্ষা তৈরি করুন')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Exam Name *', 'পরীক্ষার নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder={bi('e.g. Annual Examination 2026', 'যেমন: বার্ষিক পরীক্ষা ২০২৬')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Exam Type *', 'পরীক্ষার ধরন *')}
                </label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as typeof examType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="TERM">Term Exam</option>
                  <option value="FINAL">Final Exam</option>
                  <option value="CLASS_TEST">Class Test</option>
                  <option value="BOARD_STYLE">Board Style</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Academic Year *', 'শিক্ষাবর্ষ *')}
                </label>
                <select
                  required
                  value={examYearId}
                  onChange={(e) => setExamYearId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Grading Policy *', 'গ্রেডিং নীতি *')}
                </label>
                <select
                  required
                  value={examPolicyId}
                  onChange={(e) => setExamPolicyId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {gradingPolicies.length === 0 ? (
                    <option value="">
                      {bi('Configure grading policy first', 'আগে গ্রেডিং নীতি তৈরি করুন')}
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
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Start Date *', 'শুরুর তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={examStartDate}
                  onChange={(e) => setExamStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('End Date *', 'শেষ তারিখ *')}
                </label>
                <input
                  type="date"
                  required
                  value={examEndDate}
                  onChange={(e) => setExamEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !examYearId || !examPolicyId}
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {bi('+ Create Exam', '+ পরীক্ষা তৈরি করুন')}
            </button>
          </form>

          {exams.length > 0 && (
            <form
              onSubmit={handleCreateSchedule}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi(
                  'Step 2: Add Subject Schedule to Exam',
                  'ধাপ ২: পরীক্ষার বিষয়ভিত্তিক রুটিন যোগ করুন',
                )}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Exam *', 'পরীক্ষা *')}
                  </label>
                  <select
                    required
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Class / Level *', 'শ্রেণি *')}
                  </label>
                  <select
                    required
                    value={schedLevelId}
                    onChange={(e) => setSchedLevelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Subject *', 'বিষয় *')}
                  </label>
                  <select
                    required
                    value={schedSubjectId}
                    onChange={(e) => setSchedSubjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Exam Date *', 'পরীক্ষার তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Start Time (HH:MM) *', 'শুরুর সময় *')}
                  </label>
                  <input
                    type="time"
                    required
                    value={schedStartTime}
                    onChange={(e) => setSchedStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('End Time (HH:MM) *', 'শেষ সময় *')}
                  </label>
                  <input
                    type="time"
                    required
                    value={schedEndTime}
                    onChange={(e) => setSchedEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Full Marks *', 'পূর্ণমান *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={schedMaxMarks}
                    onChange={(e) => setSchedMaxMarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Pass Marks *', 'পাস নম্বর *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={schedPassMarks}
                    onChange={(e) => setSchedPassMarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Room Number (Optional)', 'কক্ষ নম্বর (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={schedRoom}
                    onChange={(e) => setSchedRoom(e.target.value)}
                    placeholder="Room 201"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Add Schedule', '+ রুটিন যোগ করুন')}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: PUBLISH RESULTS */}
      {activeTab === 'publish' && (
        <form
          onSubmit={handlePublishResults}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Publish Official Exam Results', 'পরীক্ষার চূড়ান্ত ফলাফল প্রকাশ করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
              </label>
              <select
                required
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Class / Level (Optional)', 'শ্রেণি (ঐচ্ছিক)')}
              </label>
              <select
                value={publishLevelId}
                onChange={(e) => setPublishLevelId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">{bi('All Classes', 'সকল শ্রেণি')}</option>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !selectedExamId}
            className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {bi('Publish Results', 'ফলাফল প্রকাশ করুন')}
          </button>
        </form>
      )}

      {/* TAB 4: REPORT CARDS */}
      {activeTab === 'report-cards' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Download Student Report Card (PDF)', 'শিক্ষার্থীর রিপোর্ট কার্ড (PDF) ডাউনলোড')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Exam *', 'পরীক্ষা নির্বাচন করুন *')}
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <select
                value={reportStudentId}
                onChange={(e) => setReportStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {allStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {selectedExamId && reportStudentId && (
            <a
              href={`/api/v1/exams/${selectedExamId}/results/students/${reportStudentId}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90"
            >
              {bi('Download Report Card PDF', 'রিপোর্ট কার্ড PDF ডাউনলোড করুন')}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
