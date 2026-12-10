'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface LmsLesson {
  id: string;
  moduleId: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  orderIndex: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  releaseDate?: string | null;
}

interface LmsModule {
  id: string;
  title: string;
  description?: string | null;
  orderIndex: number;
  lessons?: LmsLesson[];
}

interface LmsCourse {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  levelId?: string;
  sectionId?: string;
  subjectId?: string;
  level?: { name?: string; nameBn?: string };
  section?: { name?: string };
  subject?: { name?: string; nameEn?: string; nameBn?: string };
  modules?: LmsModule[];
}

interface AcademicYearOption {
  id: string;
  name: string;
}

interface LevelOption {
  id: string;
  name: string;
  nameBn?: string;
}

interface SectionOption {
  id: string;
  name: string;
  levelId?: string;
}

interface SubjectOption {
  id: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
}

interface TeacherOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  fullName?: string;
  name?: string;
  designation?: string;
  user?: { id?: string; fullName?: string };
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

export default function SyllabusCoveragePage() {
  const { locale, bi } = useDashboardI18n();

  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseDetail, setCourseDetail] = useState<LmsCourse | null>(null);

  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [togglingLessonId, setTogglingLessonId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Course Modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseYearId, setCourseYearId] = useState('');
  const [courseLevelId, setCourseLevelId] = useState('');
  const [courseSectionId, setCourseSectionId] = useState('');
  const [courseSubjectId, setCourseSubjectId] = useState('');
  const [courseTeacherId, setCourseTeacherId] = useState('');

  // Create Module (Chapter/Unit) Modal
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleDesc, setModuleDesc] = useState('');

  // Create / Edit Lesson Plan Modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonModuleId, setLessonModuleId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonStatus, setLessonStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>('DRAFT');

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [coursesRes, yearsRes, levelsRes, sectionsRes, subjectsRes, teachersRes] =
        await Promise.all([
          apiClient.get<unknown>('/api/v1/lms/courses'),
          apiClient.get<unknown>('/api/v1/academic-structure/years').catch(() => []),
          apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
          apiClient.get<unknown>('/api/v1/academic-structure/sections').catch(() => []),
          apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
          apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
        ]);

      const courseList = unwrapArray<LmsCourse>(coursesRes);
      const yearList = unwrapArray<AcademicYearOption>(yearsRes);
      const levelList = unwrapArray<LevelOption>(levelsRes);
      const sectionList = unwrapArray<SectionOption>(sectionsRes);
      const subjectList = unwrapArray<SubjectOption>(subjectsRes);
      const teacherList = unwrapArray<TeacherOption>(teachersRes);

      setCourses(courseList);
      setYears(yearList);
      setLevels(levelList);
      setSections(sectionList);
      setSubjects(subjectList);
      setTeachers(teacherList);

      if (courseList.length > 0 && !selectedCourseId) {
        setSelectedCourseId(courseList[0]!.id);
      }
      if (yearList.length > 0 && !courseYearId) setCourseYearId(yearList[0]!.id);
      if (levelList.length > 0 && !courseLevelId) {
        const firstLevelId = levelList[0]!.id;
        setCourseLevelId(firstLevelId);
        const matchingSec = sectionList.find((s) => s.levelId === firstLevelId) ?? sectionList[0];
        if (matchingSec) setCourseSectionId(matchingSec.id);
      }
      if (subjectList.length > 0 && !courseSubjectId) setCourseSubjectId(subjectList[0]!.id);
      // LmsCourse.teacherId references Teacher.id (NOT User.id)
      if (teacherList.length > 0 && !courseTeacherId) {
        setCourseTeacherId(teacherList[0]!.id);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load syllabus courses.', 'সিলেবাস কোর্স লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, courseYearId, courseLevelId, courseSubjectId, courseTeacherId, bi]);

  const loadCourseDetail = useCallback(
    async (courseId: string) => {
      if (!courseId) {
        setCourseDetail(null);
        return;
      }
      try {
        const detail = await apiClient.get<LmsCourse>(
          `/api/v1/lms/courses/${encodeURIComponent(courseId)}`,
        );
        setCourseDetail(detail);
        if (detail.modules && detail.modules.length > 0 && !lessonModuleId) {
          setLessonModuleId(detail.modules[0]!.id);
        }
      } catch (err) {
        setError(
          err instanceof ApiClientError
            ? err.userMessage
            : bi('Failed to load syllabus chapters and lessons.', 'অধ্যায় ও পাঠ লোড করা যায়নি।'),
        );
      }
    },
    [lessonModuleId, bi],
  );

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedCourseId) {
      void loadCourseDetail(selectedCourseId);
    }
  }, [selectedCourseId, loadCourseDetail]);

  const flatLessons = useMemo(() => {
    const out: Array<LmsLesson & { unitTitle: string }> = [];
    for (const mod of courseDetail?.modules ?? []) {
      for (const lesson of mod.lessons ?? []) {
        out.push({ ...lesson, unitTitle: mod.title });
      }
    }
    return out;
  }, [courseDetail]);

  const totalLessons = flatLessons.length;
  const completedLessons = flatLessons.filter((l) => l.status === 'PUBLISHED').length;
  const draftLessons = flatLessons.filter((l) => l.status === 'DRAFT').length;
  const coveragePercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const availableSections = useMemo(() => {
    const matched = sections.filter((s) => !courseLevelId || s.levelId === courseLevelId);
    return matched.length > 0 ? matched : sections;
  }, [sections, courseLevelId]);

  const getTeacherLabel = (t: TeacherOption) => {
    const primary =
      locale === 'bn'
        ? t.nameBn || t.nameEn || t.fullName || t.user?.fullName || t.name
        : t.nameEn || t.nameBn || t.fullName || t.user?.fullName || t.name;
    return primary || bi('Teacher', 'শিক্ষক');
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !courseTitle.trim() ||
      !courseYearId ||
      !courseLevelId ||
      !courseSectionId ||
      !courseSubjectId ||
      !courseTeacherId
    ) {
      setError(bi('Please fill all required syllabus fields.', 'সকল প্রয়োজনীয় ফিল্ড পূরণ করুন।'));
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<LmsCourse>('/api/v1/lms/courses', {
        title: courseTitle.trim(),
        academicYearId: courseYearId,
        levelId: courseLevelId,
        sectionId: courseSectionId,
        subjectId: courseSubjectId,
        teacherId: courseTeacherId,
      });
      setCourseModalOpen(false);
      setCourseTitle('');
      setFeedback(bi('Syllabus course created successfully.', 'সিলেবাস কোর্স সফলভাবে তৈরি হয়েছে।'));
      await loadBase();
      if (created?.id) setSelectedCourseId(created.id);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create syllabus course.', 'সিলেবাস কোর্স তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !moduleTitle.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/lms/courses/${encodeURIComponent(selectedCourseId)}/modules`, {
        title: moduleTitle.trim(),
        ...(moduleDesc.trim() ? { description: moduleDesc.trim() } : {}),
        orderIndex: (courseDetail?.modules?.length ?? 0) + 1,
      });
      setModuleModalOpen(false);
      setModuleTitle('');
      setModuleDesc('');
      setFeedback(bi('Chapter added to syllabus.', 'নতুন অধ্যায় সিলেবাসে যুক্ত হয়েছে।'));
      await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add chapter.', 'অধ্যায় যুক্ত করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openNewLessonModal = () => {
    setEditingLessonId(null);
    setLessonModuleId(courseDetail?.modules?.[0]?.id ?? '');
    setLessonTitle('');
    setLessonSummary('');
    setLessonContent('');
    setLessonStatus('DRAFT');
    setLessonModalOpen(true);
  };

  const openEditLessonModal = (lesson: LmsLesson) => {
    setEditingLessonId(lesson.id);
    setLessonModuleId(lesson.moduleId);
    setLessonTitle(lesson.title);
    setLessonSummary(lesson.summary ?? '');
    setLessonContent(lesson.content ?? '');
    setLessonStatus(lesson.status);
    setLessonModalOpen(true);
  };

  const handleQuickToggleStatus = async (lesson: LmsLesson) => {
    const nextStatus = lesson.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setTogglingLessonId(lesson.id);
    setError(null);
    try {
      await apiClient.put(`/api/v1/lms/lessons/${encodeURIComponent(lesson.id)}`, {
        status: nextStatus,
      });
      if (selectedCourseId) await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update lesson status.', 'পাঠের অবস্থা পরিবর্তন করা যায়নি।'),
      );
    } finally {
      setTogglingLessonId(null);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      if (editingLessonId) {
        await apiClient.put(`/api/v1/lms/lessons/${encodeURIComponent(editingLessonId)}`, {
          title: lessonTitle.trim(),
          summary: lessonSummary.trim(),
          content: lessonContent.trim(),
          status: lessonStatus,
        });
        setFeedback(bi('Lesson plan updated.', 'পাঠপরিকল্পনা আপডেট হয়েছে।'));
      } else {
        if (!lessonModuleId) {
          setError(
            bi('Please create or select a chapter first.', 'প্রথমে একটি অধ্যায় তৈরি বা নির্বাচন করুন।'),
          );
          setSubmitting(false);
          return;
        }
        await apiClient.post(`/api/v1/lms/modules/${encodeURIComponent(lessonModuleId)}/lessons`, {
          title: lessonTitle.trim(),
          ...(lessonSummary.trim() ? { summary: lessonSummary.trim() } : {}),
          ...(lessonContent.trim() ? { content: lessonContent.trim() } : {}),
        });
        setFeedback(bi('Lesson plan created.', 'নতুন পাঠপরিকল্পনা তৈরি হয়েছে।'));
      }
      setLessonModalOpen(false);
      if (selectedCourseId) await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save lesson plan.', 'পাঠপরিকল্পনা সংরক্ষণ করা যায়নি।'),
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
            {bi('Syllabus & Lesson Plans', 'সিলেবাস ও পাঠপরিকল্পনা')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {bi(
              'Organize class-wise chapters, lesson plans, and track syllabus completion progress.',
              'শ্রেণি ও বিষয়ভিত্তিক সিলেবাস অধ্যায়, পাঠপরিকল্পনা এবং সম্পন্নতার অগ্রগতি পরিচালনা করুন।',
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.manage">
            <button
              type="button"
              onClick={() => setCourseModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] cursor-pointer"
            >
              {bi('+ New Syllabus', '+ নতুন সিলেবাস')}
            </button>
            <button
              type="button"
              disabled={!selectedCourseId}
              onClick={() => setModuleModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {bi('+ Add Chapter', '+ অধ্যায় যোগ')}
            </button>
            <button
              type="button"
              disabled={!selectedCourseId || (courseDetail?.modules?.length ?? 0) === 0}
              onClick={openNewLessonModal}
              className="px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {bi('+ Add Lesson Plan', '+ নতুন পাঠপরিকল্পনা')}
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

      {/* Selector & Progress Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-5 border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
          <Select
            label={bi('Select Syllabus Course', 'সিলেবাস কোর্স নির্বাচন করুন')}
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            options={[
              {
                label: bi('-- Select Course --', '-- কোর্স নির্বাচন করুন --'),
                value: '',
              },
              ...courses.map((c) => ({
                value: c.id,
                label: `${c.title}${c.level?.name ? ` (${locale === 'bn' ? c.level.nameBn || c.level.name : c.level.name})` : ''}`,
              })),
            ]}
          />
          <p className="text-xs text-slate-500">
            {bi(
              `Chapters: ${formatDigits(courseDetail?.modules?.length ?? 0, locale)} · Lessons: ${formatDigits(totalLessons, locale)}`,
              `অধ্যায়: ${formatDigits(courseDetail?.modules?.length ?? 0, locale)} · পাঠ: ${formatDigits(totalLessons, locale)}`,
            )}
          </p>
        </div>

        <div className="lg:col-span-2 bg-white p-5 border border-slate-200/90 border-l-[3px] border-l-[#2E7D32] shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {bi('Syllabus Coverage Progress', 'সিলেবাস সম্পন্নতার অগ্রগতি')}
              </p>
              <p className="text-3xl font-extrabold text-[#2E7D32] mt-1">
                {formatDigits(coveragePercent, locale)}%{' '}
                <span className="text-xs font-medium text-slate-500">
                  ({formatDigits(completedLessons, locale)} / {formatDigits(totalLessons, locale)}{' '}
                  {bi('completed', 'সম্পন্ন')})
                </span>
              </p>
            </div>
            <div className="flex gap-2 text-xs">
              <span className="px-2.5 py-1 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] font-semibold">
                {bi('Completed', 'সম্পন্ন')}: {formatDigits(completedLessons, locale)}
              </span>
              <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                {bi('Planned', 'পরিকল্পিত')}: {formatDigits(draftLessons, locale)}
              </span>
            </div>
          </div>
          <div className="w-full h-2.5 bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#2E7D32] transition-all duration-300"
              style={{ width: `${coveragePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Lesson Plan Table */}
      <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <h2 className="text-sm font-bold text-slate-900">
            {courseDetail
              ? `${courseDetail.title} — ${bi('Lesson Plans', 'পাঠপরিকল্পনা তালিকা')}`
              : bi('Lesson Plans', 'পাঠপরিকল্পনা তালিকা')}
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {bi(
              `Total: ${formatDigits(totalLessons, locale)}`,
              `মোট পাঠ: ${formatDigits(totalLessons, locale)}`,
            )}
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {bi('Loading syllabus...', 'সিলেবাস লোড হচ্ছে...')}
          </div>
        ) : courses.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-3">
            <p>
              {bi(
                'No syllabus courses created yet. Click "+ New Syllabus" to get started.',
                'এখনো কোনো সিলেবাস কোর্স তৈরি করা হয়নি। শুরু করতে "+ নতুন সিলেবাস" ক্লিক করুন।',
              )}
            </p>
            <Can permission="academic.manage">
              <button
                type="button"
                onClick={() => setCourseModalOpen(true)}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
              >
                {bi('+ Create First Syllabus', '+ প্রথম সিলেবাস তৈরি করুন')}
              </button>
            </Can>
          </div>
        ) : flatLessons.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {bi(
              'No lesson plans in this syllabus yet. Add a Chapter first, then add Lesson Plans.',
              'এই সিলেবাসে এখনো কোনো পাঠপরিকল্পনা নেই। প্রথমে একটি অধ্যায় যোগ করুন, তারপর পাঠপরিকল্পনা যুক্ত করুন।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">{bi('Chapter & Lesson Topic', 'অধ্যায় ও টপিক')}</th>
                  <th className="py-3 px-4">{bi('Learning Objective', 'শিখনফল / সারসংক্ষেপ')}</th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4 text-right">{bi('Actions', 'কার্যক্রম')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {flatLessons.map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{lesson.title}</p>
                      <p className="text-[11px] text-slate-500">{lesson.unitTitle}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-md">
                      {lesson.summary || lesson.content || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold border ${
                          lesson.status === 'PUBLISHED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {lesson.status === 'PUBLISHED'
                          ? bi('Completed', 'সম্পন্ন')
                          : bi('Planned', 'পরিকল্পিত')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Can permission="academic.manage">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={togglingLessonId === lesson.id}
                            onClick={() => void handleQuickToggleStatus(lesson)}
                            className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {lesson.status === 'PUBLISHED'
                              ? bi('Mark Planned', 'পরিকল্পিত করুন')
                              : bi('Mark Completed', 'সম্পন্ন করুন')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditLessonModal(lesson)}
                            className="px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            {bi('Edit', 'সম্পাদনা')}
                          </button>
                        </div>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Course Modal */}
      {courseModalOpen && (
        <Modal
          isOpen={courseModalOpen}
          onClose={() => setCourseModalOpen(false)}
          title={bi('Create Syllabus Course', 'নতুন সিলেবাস কোর্স তৈরি করুন')}
        >
          <form onSubmit={(e) => void handleCreateCourse(e)} className="space-y-4">
            <Input
              label={bi('Syllabus Title *', 'সিলেবাসের শিরোনাম *')}
              placeholder={bi('e.g. Class 9 Physics 2026', 'যেমন: নবম শ্রেণি পদার্থবিজ্ঞান ২০২৬')}
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={bi('Academic Year *', 'শিক্ষাবর্ষ *')}
                value={courseYearId}
                onChange={(e) => setCourseYearId(e.target.value)}
                required
                options={[
                  { label: bi('Select Year', 'শিক্ষাবর্ষ নির্বাচন'), value: '' },
                  ...years.map((y) => ({ value: y.id, label: y.name })),
                ]}
              />
              <Select
                label={bi('Class / Level *', 'শ্রেণি *')}
                value={courseLevelId}
                onChange={(e) => {
                  const lvlId = e.target.value;
                  setCourseLevelId(lvlId);
                  const matchingSec = sections.find((s) => s.levelId === lvlId);
                  setCourseSectionId(matchingSec?.id ?? sections[0]?.id ?? '');
                }}
                required
                options={[
                  { label: bi('Select Class', 'শ্রেণি নির্বাচন'), value: '' },
                  ...levels.map((l) => ({
                    value: l.id,
                    label: locale === 'bn' ? l.nameBn || l.name : l.name,
                  })),
                ]}
              />
              <Select
                label={bi('Section *', 'সেকশন *')}
                value={courseSectionId}
                onChange={(e) => setCourseSectionId(e.target.value)}
                required
                options={[
                  { label: bi('Select Section', 'সেকশন নির্বাচন'), value: '' },
                  ...availableSections.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
              <Select
                label={bi('Subject *', 'বিষয় *')}
                value={courseSubjectId}
                onChange={(e) => setCourseSubjectId(e.target.value)}
                required
                options={[
                  { label: bi('Select Subject', 'বিষয় নির্বাচন'), value: '' },
                  ...subjects.map((s) => ({
                    value: s.id,
                    label:
                      (locale === 'bn'
                        ? s.nameBn || s.nameEn || s.name
                        : s.nameEn || s.name || s.nameBn) || bi('Subject', 'বিষয়'),
                  })),
                ]}
              />
            </div>
            <Select
              label={bi('Assigned Teacher *', 'দায়িত্বপ্রাপ্ত শিক্ষক *')}
              value={courseTeacherId}
              onChange={(e) => setCourseTeacherId(e.target.value)}
              required
              options={[
                { label: bi('Select Teacher', 'শিক্ষক নির্বাচন করুন'), value: '' },
                ...teachers.map((t) => ({
                  value: t.id,
                  label: getTeacherLabel(t),
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCourseModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Create Syllabus', 'সিলেবাস তৈরি করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create Chapter / Module Modal */}
      {moduleModalOpen && (
        <Modal
          isOpen={moduleModalOpen}
          onClose={() => setModuleModalOpen(false)}
          title={bi('Add Chapter / Unit', 'নতুন অধ্যায় যোগ করুন')}
        >
          <form onSubmit={(e) => void handleCreateModule(e)} className="space-y-4">
            <Input
              label={bi('Chapter Title *', 'অধ্যায়ের শিরোনাম *')}
              placeholder={bi('e.g. Chapter 1: Measurement', 'যেমন: অধ্যায় ১: পরিমাপ')}
              value={moduleTitle}
              onChange={(e) => setModuleTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
              value={moduleDesc}
              onChange={(e) => setModuleDesc(e.target.value)}
              rows={2}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModuleModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Chapter', 'অধ্যায় সংরক্ষণ')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create / Edit Lesson Plan Modal */}
      {lessonModalOpen && (
        <Modal
          isOpen={lessonModalOpen}
          onClose={() => setLessonModalOpen(false)}
          title={
            editingLessonId
              ? bi('Edit Lesson Plan', 'পাঠপরিকল্পনা সম্পাদনা')
              : bi('Add Lesson Plan', 'নতুন পাঠপরিকল্পনা যোগ করুন')
          }
        >
          <form onSubmit={(e) => void handleSaveLesson(e)} className="space-y-4">
            {!editingLessonId && (
              <Select
                label={bi('Chapter / Unit *', 'অধ্যায় *')}
                value={lessonModuleId}
                onChange={(e) => setLessonModuleId(e.target.value)}
                required
                options={[
                  { label: bi('Select Chapter', 'অধ্যায় নির্বাচন করুন'), value: '' },
                  ...(courseDetail?.modules ?? []).map((m) => ({ value: m.id, label: m.title })),
                ]}
              />
            )}
            <Input
              label={bi('Lesson Topic *', 'পাঠের শিরোনাম *')}
              placeholder={bi('e.g. Vernier Scale Practice', 'যেমন: ভার্নিয়ার স্কেলের ব্যবহার')}
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Learning Objective / Summary', 'শিখনফল / সারসংক্ষেপ')}
              value={lessonSummary}
              onChange={(e) => setLessonSummary(e.target.value)}
              rows={2}
            />
            <Textarea
              label={bi('Teaching Aids & Lesson Notes', 'শিক্ষা উপকরণ ও পাঠের নোট')}
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              rows={3}
            />
            {editingLessonId && (
              <Select
                label={bi('Completion Status', 'অবস্থা')}
                value={lessonStatus}
                onChange={(e) =>
                  setLessonStatus(e.target.value as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED')
                }
                options={[
                  { label: bi('Planned', 'পরিকল্পিত'), value: 'DRAFT' },
                  { label: bi('Completed', 'সম্পন্ন'), value: 'PUBLISHED' },
                  { label: bi('Archived', 'সংরক্ষিত'), value: 'ARCHIVED' },
                ]}
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setLessonModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Lesson Plan', 'সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
