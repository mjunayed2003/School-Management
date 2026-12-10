'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface HomeworkAssignmentItem {
  id: string;
  courseId: string;
  title: string;
  description: string;
  instructions?: string | null;
  totalPoints: number;
  dueDate: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  gradesReleased: boolean;
  submissionsCount: number;
  courseTitle: string;
  className: string;
  classNameBn?: string;
  sectionName: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teacherDesignation?: string;
}

interface SubmissionRecord {
  id: string;
  studentId: string;
  submissionText?: string | null;
  submittedAt?: string | null;
  status: string;
  gradePoints?: number | null;
  feedback?: string | null;
  student?: { nameBn?: string; nameEn?: string; studentCode?: string };
}

interface CourseOption {
  id: string;
  title: string;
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

function formatDhakaDateTime(iso: string, locale: 'en' | 'bn'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const formatted = new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
  return formatted;
}

export default function HomeworkManagementPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'LIST' | 'SUBMISSIONS'>('LIST');

  const [assignments, setAssignments] = useState<HomeworkAssignmentItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [filterTeacherId, setFilterTeacherId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');

  const [selectedHw, setSelectedHw] = useState<HomeworkAssignmentItem | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [releasingGrades, setReleasingGrades] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Homework Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCourseId, setNewCourseId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newTotalPoints, setNewTotalPoints] = useState('20');
  const [newDueDate, setNewDueDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });

  // Grade Submission Modal
  const [gradingSubmission, setGradingSubmission] = useState<SubmissionRecord | null>(null);
  const [gradePoints, setGradePoints] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (filterTeacherId) params.set('teacherId', filterTeacherId);
      if (filterCourseId) params.set('courseId', filterCourseId);

      const [hwRes, courseRes, teacherRes] = await Promise.all([
        apiClient.get<unknown>(`/api/v1/lms/assignments?${params.toString()}`),
        apiClient.get<unknown>('/api/v1/lms/courses').catch(() => []),
        apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
      ]);

      setAssignments(unwrapArray<HomeworkAssignmentItem>(hwRes));
      const courseList = unwrapArray<CourseOption>(courseRes);
      setCourses(courseList);
      setTeachers(unwrapArray<TeacherOption>(teacherRes));

      if (courseList.length > 0 && !newCourseId) {
        setNewCourseId(courseList[0]!.id);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load homework assignments.', 'হোমওয়ার্ক তালিকা লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [filterTeacherId, filterCourseId, newCourseId, bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenSubmissions = async (hw: HomeworkAssignmentItem) => {
    setSelectedHw(hw);
    setActiveTab('SUBMISSIONS');
    setError(null);
    try {
      const detail = await apiClient.get<{
        submissions?: SubmissionRecord[];
        gradesReleased?: boolean;
      }>(`/api/v1/lms/assignments/${encodeURIComponent(hw.id)}`);
      setSubmissions(Array.isArray(detail?.submissions) ? detail.submissions : []);
      if (typeof detail?.gradesReleased === 'boolean') {
        setSelectedHw((prev) =>
          prev && prev.id === hw.id ? { ...prev, gradesReleased: detail.gradesReleased! } : prev,
        );
      }
    } catch (err) {
      setSubmissions([]);
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load student submissions.', 'শিক্ষার্থীদের জমাকৃত কাজ লোড করা যায়নি।'),
      );
    }
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseId || !newTitle.trim() || !newDescription.trim()) {
      setError(
        bi(
          'Please select a course and enter title and description.',
          'কোর্স, শিরোনাম ও বিবরণ পূরণ করুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<{ id?: string }>(
        `/api/v1/lms/courses/${encodeURIComponent(newCourseId)}/assignments`,
        {
          title: newTitle.trim(),
          description: newDescription.trim(),
          ...(newInstructions.trim() ? { instructions: newInstructions.trim() } : {}),
          totalPoints: Math.max(1, Number(newTotalPoints) || 20),
          dueDate: new Date(newDueDate).toISOString(),
          allowLateSubmissions: true,
        },
      );

      if (created?.id) {
        await apiClient
          .post(`/api/v1/lms/assignments/${encodeURIComponent(created.id)}/publish`, {})
          .catch(() => {});
      }

      setCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setNewInstructions('');
      setFeedback(
        bi('Homework posted and published successfully.', 'হোমওয়ার্ক সফলভাবে পোস্ট ও প্রকাশিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to post homework.', 'হোমওয়ার্ক পোস্ট করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishDraft = async (hwId: string) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/lms/assignments/${encodeURIComponent(hwId)}/publish`, {});
      setFeedback(bi('Homework published.', 'হোমওয়ার্ক প্রকাশিত হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to publish homework.', 'হোমওয়ার্ক প্রকাশ করা যায়নি।'),
      );
    }
  };

  const handleReleaseGrades = async () => {
    if (!selectedHw) return;
    setReleasingGrades(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/lms/assignments/${encodeURIComponent(selectedHw.id)}/release-grades`,
        {},
      );
      setSelectedHw((prev) => (prev ? { ...prev, gradesReleased: true } : prev));
      setFeedback(
        bi(
          'Grades released! Students and guardians can now view their scores.',
          'নম্বর প্রকাশিত হয়েছে! শিক্ষার্থী ও অভিভাবকরা এখন ফলাফল দেখতে পারবেন।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to release grades.', 'নম্বর প্রকাশ করা যায়নি।'),
      );
    } finally {
      setReleasingGrades(false);
    }
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission || !selectedHw) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/lms/submissions/${encodeURIComponent(gradingSubmission.id)}/grade`,
        {
          gradePoints: Math.max(0, Number(gradePoints) || 0),
          ...(gradeFeedback.trim() ? { feedback: gradeFeedback.trim() } : {}),
        },
      );
      setGradingSubmission(null);
      setFeedback(
        bi('Student submission graded successfully.', 'শিক্ষার্থীর খাতা মূল্যায়ন সংরক্ষিত হয়েছে।'),
      );
      await handleOpenSubmissions(selectedHw);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to grade submission.', 'মূল্যায়ন সংরক্ষণ করা যায়নি।'),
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
            {bi('Homework & Assignments', 'হোমওয়ার্ক ও মূল্যায়ন')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {bi(
              'Assign class homework, track submissions by teacher or course, and publish grades.',
              'হোমওয়ার্ক প্রদান, শিক্ষক ও কোর্স অনুযায়ী পর্যবেক্ষণ এবং শিক্ষার্থীদের খাতা মূল্যায়ন করুন।',
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-slate-700 cursor-pointer"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
          <Can permission="academic.manage">
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white cursor-pointer"
            >
              {bi('+ Post Homework', '+ নতুন হোমওয়ার্ক')}
            </button>
          </Can>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="p-3.5 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-medium flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs + Filters Bar */}
      <div className="bg-white p-4 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('LIST')}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'LIST'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            {bi(
              `Homework List (${formatDigits(assignments.length, locale)})`,
              `হোমওয়ার্ক তালিকা (${formatDigits(assignments.length, locale)})`,
            )}
          </button>
          {selectedHw && (
            <button
              type="button"
              onClick={() => setActiveTab('SUBMISSIONS')}
              className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === 'SUBMISSIONS'
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
              }`}
            >
              {bi(`Submissions: ${selectedHw.title}`, `জমাকৃত কাজ: ${selectedHw.title}`)}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[420px]">
          <Select
            label={bi('Filter by Teacher', 'শিক্ষক অনুযায়ী ফিল্টার')}
            value={filterTeacherId}
            onChange={(e) => setFilterTeacherId(e.target.value)}
            options={[
              { label: bi('All Teachers', 'সকল শিক্ষক'), value: '' },
              ...teachers.map((t) => ({
                value: t.id,
                label: `${(locale === 'bn' ? t.nameBn || t.nameEn : t.nameEn || t.nameBn) || t.fullName || bi('Teacher', 'শিক্ষক')}${t.designation ? ` (${t.designation})` : ''}`,
              })),
            ]}
          />
          <Select
            label={bi('Filter by Course', 'কোর্স অনুযায়ী ফিল্টার')}
            value={filterCourseId}
            onChange={(e) => setFilterCourseId(e.target.value)}
            options={[
              { label: bi('All Courses', 'সকল কোর্স'), value: '' },
              ...courses.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />
        </div>
      </div>

      {/* TAB 1: HOMEWORK CARDS */}
      {activeTab === 'LIST' ? (
        loading ? (
          <div className="bg-white p-10 border border-slate-200 text-center text-xs text-slate-400">
            {bi('Loading homework assignments...', 'হোমওয়ার্ক লোড হচ্ছে...')}
          </div>
        ) : assignments.length === 0 ? (
          <div className="bg-white p-10 border border-slate-200 text-center text-xs text-slate-500 space-y-3">
            <p>
              {bi(
                'No homework assignments found. Click "+ Post Homework" to create one.',
                'কোনো হোমওয়ার্ক পাওয়া যায়নি। নতুন হোমওয়ার্ক যোগ করতে "+ নতুন হোমওয়ার্ক" ক্লিক করুন।',
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignments.map((hw) => (
              <div
                key={hw.id}
                className="bg-white p-5 border border-slate-200 border-l-[3px] border-l-[#2E7D32] shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#2E7D32]">
                      {locale === 'bn' ? hw.classNameBn || hw.className : hw.className}
                      {hw.sectionName ? ` · ${hw.sectionName}` : ''}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700">
                      {hw.subjectName || hw.courseTitle}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">{hw.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{hw.description}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {hw.teacherName && (
                      <span className="inline-block px-2 py-0.5 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-[11px] font-semibold">
                        {bi('Teacher:', 'শিক্ষক:')} {hw.teacherName}
                        {hw.teacherDesignation ? ` (${hw.teacherDesignation})` : ''}
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 border ${
                        hw.status === 'PUBLISHED'
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {hw.status === 'PUBLISHED' ? bi('Published', 'প্রকাশিত') : bi('Draft', 'খসড়া')}
                    </span>
                    {hw.gradesReleased && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 bg-sky-50 border border-sky-200 text-sky-800">
                        {bi('Grades Released', 'নম্বর প্রকাশিত')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                    <span>
                      {bi('Full Marks:', 'পূর্ণমান:')}{' '}
                      <strong>{formatDigits(hw.totalPoints, locale)}</strong>
                    </span>
                    <span className="text-rose-600 font-medium">
                      {bi('Due:', 'শেষ সময়:')} {formatDhakaDateTime(hw.dueDate, locale)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-600 font-medium">
                    <strong className="text-[#2E7D32]">
                      {formatDigits(hw.submissionsCount, locale)}
                    </strong>{' '}
                    {bi('submitted', 'জমা দিয়েছে')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {hw.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() => void handlePublishDraft(hw.id)}
                        className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
                      >
                        {bi('Publish', 'প্রকাশ করুন')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleOpenSubmissions(hw)}
                      className="px-3 py-1.5 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold cursor-pointer"
                    >
                      {bi('View Submissions & Grade', 'জমাকৃত কাজ ও মূল্যায়ন')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* TAB 2: SUBMISSIONS & GRADING */
        <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{selectedHw?.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedHw?.teacherName
                  ? `${bi('Teacher:', 'শিক্ষক:')} ${selectedHw.teacherName} · `
                  : ''}
                {bi('Full Marks:', 'পূর্ণমান:')} {formatDigits(selectedHw?.totalPoints ?? 0, locale)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedHw && !selectedHw.gradesReleased && (
                <button
                  type="button"
                  disabled={releasingGrades}
                  onClick={() => void handleReleaseGrades()}
                  className="px-3.5 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {releasingGrades
                    ? bi('Releasing...', 'প্রকাশ হচ্ছে...')
                    : bi('Release Grades', 'নম্বর প্রকাশ করুন')}
                </button>
              )}
              {selectedHw?.gradesReleased && (
                <span className="px-2.5 py-1 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-semibold">
                  {bi('Grades Released', 'নম্বর প্রকাশিত')}
                </span>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('LIST')}
                className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {bi('Back to List', 'তালিকায় ফিরুন')}
              </button>
            </div>
          </div>

          {submissions.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              {bi(
                'No student submissions yet for this homework.',
                'এই হোমওয়ার্কের জন্য এখনো কোনো শিক্ষার্থী জমা দেয়নি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Student', 'শিক্ষার্থী')}</th>
                    <th className="py-3 px-4">{bi('Submitted At', 'জমার সময়')}</th>
                    <th className="py-3 px-4">{bi('Submission', 'উত্তর / বিবরণ')}</th>
                    <th className="py-3 px-4">{bi('Marks', 'প্রাপ্ত নম্বর')}</th>
                    <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                    <th className="py-3 px-4 text-right">{bi('Action', 'কার্যক্রম')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {submissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {(locale === 'bn'
                          ? sub.student?.nameBn || sub.student?.nameEn
                          : sub.student?.nameEn || sub.student?.nameBn) ||
                          sub.studentId.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {sub.submittedAt ? formatDhakaDateTime(sub.submittedAt, locale) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-md">
                        {sub.submissionText || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#2E7D32]">
                        {sub.gradePoints != null
                          ? `${formatDigits(sub.gradePoints, locale)} / ${formatDigits(selectedHw?.totalPoints ?? 0, locale)}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-slate-100 border border-slate-200 text-slate-700">
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setGradingSubmission(sub);
                            setGradePoints(sub.gradePoints != null ? String(sub.gradePoints) : '');
                            setGradeFeedback(sub.feedback ?? '');
                          }}
                          className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold cursor-pointer"
                        >
                          {bi('Grade', 'নম্বর দিন')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Post New Homework Modal */}
      {createModalOpen && (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title={bi('Post New Homework', 'নতুন হোমওয়ার্ক পোস্ট করুন')}
        >
          <form onSubmit={(e) => void handleCreateHomework(e)} className="space-y-4">
            {courses.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                {bi(
                  'No courses found yet. Create a course in Syllabus & Lesson Plans first.',
                  'কোনো কোর্স পাওয়া যায়নি। আগে "সিলেবাস ও পাঠপরিকল্পনা" থেকে একটি কোর্স তৈরি করুন।',
                )}
              </div>
            ) : (
              <Select
                label={bi('Select Course *', 'কোর্স নির্বাচন করুন *')}
                value={newCourseId}
                onChange={(e) => setNewCourseId(e.target.value)}
                required
                options={[
                  { label: bi('Select Course', 'কোর্স নির্বাচন'), value: '' },
                  ...courses.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />
            )}
            <Input
              label={bi('Homework Title *', 'হোমওয়ার্কের শিরোনাম *')}
              placeholder={bi('e.g. Chapter 2 Problem Set', 'যেমন: অধ্যায় ২ সমস্যা সমাধান')}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Description *', 'বিবরণ *')}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              rows={3}
              required
            />
            <Textarea
              label={bi('Instructions (Optional)', 'নির্দেশনা (ঐচ্ছিক)')}
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              rows={2}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Full Marks *', 'পূর্ণমান *')}
                type="number"
                min={1}
                value={newTotalPoints}
                onChange={(e) => setNewTotalPoints(e.target.value)}
                required
              />
              <Input
                label={bi('Due Date & Time *', 'জমার শেষ তারিখ ও সময় *')}
                type="datetime-local"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submitting || courses.length === 0 || !newCourseId}
              >
                {submitting
                  ? bi('Posting...', 'পোস্ট হচ্ছে...')
                  : bi('Post & Publish', 'পোস্ট ও প্রকাশ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Grade Submission Modal */}
      {gradingSubmission && (
        <Modal
          isOpen={!!gradingSubmission}
          onClose={() => setGradingSubmission(null)}
          title={bi('Grade Student Submission', 'শিক্ষার্থীর খাতা মূল্যায়ন')}
        >
          <form onSubmit={(e) => void handleSaveGrade(e)} className="space-y-4">
            <Input
              label={bi(
                `Marks Obtained (Max: ${selectedHw?.totalPoints ?? 100}) *`,
                `প্রাপ্ত নম্বর (সর্বোচ্চ: ${formatDigits(selectedHw?.totalPoints ?? 100, locale)}) *`,
              )}
              type="number"
              min={0}
              max={selectedHw?.totalPoints ?? 100}
              value={gradePoints}
              onChange={(e) => setGradePoints(e.target.value)}
              required
            />
            <Textarea
              label={bi('Teacher Feedback (Optional)', 'শিক্ষকের মন্তব্য (ঐচ্ছিক)')}
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setGradingSubmission(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save Grade', 'নম্বর সংরক্ষণ')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
