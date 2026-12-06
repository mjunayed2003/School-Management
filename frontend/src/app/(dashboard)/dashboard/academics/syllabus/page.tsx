'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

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
  level?: { name?: string };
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
  sections?: { id: string; name: string }[];
}

interface SubjectOption {
  id: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
}

interface TeacherOption {
  id: string;
  fullName?: string;
  name?: string;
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
  const { bi } = useDashboardI18n();

  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseDetail, setCourseDetail] = useState<LmsCourse | null>(null);

  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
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
      const [coursesRes, yearsRes, levelsRes, subjectsRes, teachersRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/lms/courses'),
        apiClient.get<unknown>('/api/v1/academic-structure/years').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
        apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
      ]);

      const courseList = unwrapArray<LmsCourse>(coursesRes);
      const yearList = unwrapArray<AcademicYearOption>(yearsRes);
      const levelList = unwrapArray<LevelOption>(levelsRes);
      const subjectList = unwrapArray<SubjectOption>(subjectsRes);
      const teacherList = unwrapArray<TeacherOption>(teachersRes);

      setCourses(courseList);
      setYears(yearList);
      setLevels(levelList);
      setSubjects(subjectList);
      setTeachers(teacherList);

      if (courseList.length > 0 && !selectedCourseId) {
        setSelectedCourseId(courseList[0]!.id);
      }
      if (yearList.length > 0 && !courseYearId) setCourseYearId(yearList[0]!.id);
      if (levelList.length > 0 && !courseLevelId) {
        setCourseLevelId(levelList[0]!.id);
        if (levelList[0]!.sections?.[0]) setCourseSectionId(levelList[0]!.sections[0].id);
      }
      if (subjectList.length > 0 && !courseSubjectId) setCourseSubjectId(subjectList[0]!.id);
      if (teacherList.length > 0 && !courseTeacherId) {
        setCourseTeacherId(teacherList[0]!.user?.id || teacherList[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load syllabus courses');
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, courseYearId, courseLevelId, courseSubjectId, courseTeacherId]);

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
          err instanceof Error ? err.message : 'Failed to load syllabus chapters and lessons',
        );
      }
    },
    [lessonModuleId],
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
    const lvl = levels.find((l) => l.id === courseLevelId);
    return lvl?.sections ?? [];
  }, [levels, courseLevelId]);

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
      setFeedback(bi('Syllabus course created successfully!', 'সিলেবাস কোর্স সফলভাবে তৈরি হয়েছে!'));
      await loadBase();
      if (created?.id) setSelectedCourseId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create syllabus course');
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
      setFeedback(bi('Chapter / Unit added to syllabus!', 'নতুন অধ্যায় সিলেবাসে যুক্ত হয়েছে!'));
      await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add chapter');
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
        setFeedback(bi('Lesson plan updated!', 'পাঠপরিকল্পনা আপডেট হয়েছে!'));
      } else {
        if (!lessonModuleId) {
          setError(
            bi('Please create/select a chapter first.', 'প্রথমে একটি অধ্যায় তৈরি/নির্বাচন করুন।'),
          );
          setSubmitting(false);
          return;
        }
        await apiClient.post(`/api/v1/lms/modules/${encodeURIComponent(lessonModuleId)}/lessons`, {
          title: lessonTitle.trim(),
          ...(lessonSummary.trim() ? { summary: lessonSummary.trim() } : {}),
          ...(lessonContent.trim() ? { content: lessonContent.trim() } : {}),
        });
        setFeedback(bi('Lesson plan created!', 'নতুন পাঠপরিকল্পনা তৈরি হয়েছে!'));
      }
      setLessonModalOpen(false);
      if (selectedCourseId) await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lesson plan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/lms/courses" label="Syllabus & Lesson Plans API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Syllabus & Lesson Plan Tracker', 'সিলেবাস ও পাঠপরিকল্পনা ট্র্যাকার')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Track live class-wise syllabus chapters, lesson plans, and completion progress from PostgreSQL.',
              'শ্রেণি ও বিষয়ভিত্তিক সিলেবাস অধ্যায়, পাঠপরিকল্পনা এবং সম্পন্নতার অগ্রগতি পর্যবেক্ষণ করুন।',
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.manage">
            <Button variant="outline" onClick={() => setCourseModalOpen(true)}>
              {bi('+ New Syllabus Course', '+ নতুন সিলেবাস কোর্স')}
            </Button>
            <Button
              variant="outline"
              disabled={!selectedCourseId}
              onClick={() => setModuleModalOpen(true)}
            >
              {bi('+ Add Chapter / Unit', '+ অধ্যায় যোগ করুন')}
            </Button>
            <Button
              variant="primary"
              disabled={!selectedCourseId || (courseDetail?.modules?.length ?? 0) === 0}
              onClick={openNewLessonModal}
            >
              {bi('+ Add New Lesson Plan', '+ নতুন পাঠপরিকল্পনা')}
            </Button>
          </Can>
        </div>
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

      {/* Selector & Progress Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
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
                label: `${c.title}${c.level?.name ? ` (${c.level.name})` : ''}`,
              })),
            ]}
          />
          <p className="text-xs text-slate-500">
            {bi(
              `Chapters: ${courseDetail?.modules?.length ?? 0} · Lessons: ${totalLessons}`,
              `অধ্যায়: ${courseDetail?.modules?.length ?? 0} · পাঠ: ${totalLessons}`,
            )}
          </p>
        </div>

        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {bi('Overall Syllabus Coverage', 'মোট সিলেবাস সম্পন্নতা')}
              </p>
              <p className="text-3xl font-bold text-slate-900 mt-1">
                {coveragePercent}%{' '}
                <span className="text-sm font-normal text-slate-500">
                  ({completedLessons} / {totalLessons} {bi('lessons published', 'পাঠ সম্পন্ন')})
                </span>
              </p>
            </div>
            <div className="flex gap-4 text-xs">
              <span className="text-emerald-700 font-semibold">
                ● {bi('Completed / Published', 'সম্পন্ন')}: {completedLessons}
              </span>
              <span className="text-amber-700 font-semibold">
                ● {bi('Planned / Draft', 'পরিকল্পিত')}: {draftLessons}
              </span>
            </div>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${coveragePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Lesson Plan Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex justify-between items-center">
          <h2 className="text-base font-semibold text-slate-900">
            {courseDetail
              ? `${courseDetail.title}: ${bi('Detailed Lesson Plan List', 'বিস্তারিত পাঠপরিকল্পনা তালিকা')}`
              : bi('Detailed Lesson Plan List', 'বিস্তারিত পাঠপরিকল্পনা তালিকা')}
          </h2>
          <span className="text-xs text-slate-500">
            {bi(`Total Lessons: ${totalLessons}`, `মোট পাঠ: ${totalLessons}`)}
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {bi('Loading syllabus...', 'সিলেবাস লোড হচ্ছে...')}
          </div>
        ) : courses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi(
              'No syllabus courses created yet. Click "+ New Syllabus Course" to get started.',
              'এখনো কোনো সিলেবাস কোর্স তৈরি করা হয়নি। শুরু করতে "+ নতুন সিলেবাস কোর্স" বাটনে ক্লিক করুন।',
            )}
          </div>
        ) : flatLessons.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi(
              'No lesson plans in this syllabus yet. Add a Chapter first, then add Lesson Plans.',
              'এই সিলেবাসে এখনো কোনো পাঠপরিকল্পনা নেই। প্রথমে একটি অধ্যায় যোগ করুন, তারপর পাঠপরিকল্পনা যুক্ত করুন।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Unit / Chapter & Topic', 'অধ্যায় ও টপিক')}</th>
                  <th className="py-3 px-4">
                    {bi('Learning Objective / Summary', 'শিখনফল / সারসংক্ষেপ')}
                  </th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {flatLessons.map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{lesson.title}</p>
                      <p className="text-xs text-slate-500">{lesson.unitTitle}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-md">
                      {lesson.summary || lesson.content || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          lesson.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {lesson.status === 'PUBLISHED'
                          ? bi('Completed', 'সম্পন্ন')
                          : bi('Planned (Draft)', 'পরিকল্পিত')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Can permission="academic.manage">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditLessonModal(lesson)}
                        >
                          {bi('Edit', 'সম্পাদনা')}
                        </Button>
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
          title={bi('Create New Syllabus Course', 'নতুন সিলেবাস কোর্স তৈরি করুন')}
        >
          <form onSubmit={(e) => void handleCreateCourse(e)} className="space-y-4">
            <Input
              label={bi('Course / Syllabus Title *', 'কোর্স / সিলেবাসের শিরোনাম *')}
              placeholder={bi('e.g., Class 9 Physics 2026', 'যেমন: নবম শ্রেণি পদার্থবিজ্ঞান ২০২৬')}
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
                  { label: bi('-- Select Year --', '-- শিক্ষাবর্ষ --'), value: '' },
                  ...years.map((y) => ({ value: y.id, label: y.name })),
                ]}
              />
              <Select
                label={bi('Class / Level *', 'শ্রেণি *')}
                value={courseLevelId}
                onChange={(e) => {
                  setCourseLevelId(e.target.value);
                  const found = levels.find((l) => l.id === e.target.value);
                  setCourseSectionId(found?.sections?.[0]?.id ?? '');
                }}
                required
                options={[
                  { label: bi('-- Select Class --', '-- শ্রেণি --'), value: '' },
                  ...levels.map((l) => ({ value: l.id, label: l.name })),
                ]}
              />
              <Select
                label={bi('Section *', 'সেকশন *')}
                value={courseSectionId}
                onChange={(e) => setCourseSectionId(e.target.value)}
                required
                options={[
                  { label: bi('-- Select Section --', '-- সেকশন --'), value: '' },
                  ...availableSections.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
              <Select
                label={bi('Subject *', 'বিষয় *')}
                value={courseSubjectId}
                onChange={(e) => setCourseSubjectId(e.target.value)}
                required
                options={[
                  { label: bi('-- Select Subject --', '-- বিষয় --'), value: '' },
                  ...subjects.map((s) => ({
                    value: s.id,
                    label: s.nameBn || s.nameEn || s.name || 'Subject',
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
                { label: bi('-- Select Teacher --', '-- শিক্ষক নির্বাচন করুন --'), value: '' },
                ...teachers.map((t) => ({
                  value: t.user?.id || t.id,
                  label: t.user?.fullName || t.fullName || t.name || 'Teacher',
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCourseModalOpen(false)}>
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
              label={bi('Chapter / Unit Title *', 'অধ্যায়ের শিরোনাম *')}
              placeholder={bi('e.g., Chapter 1: Measurement', 'যেমন: অধ্যায় ১: পরিমাপ')}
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
              <Button type="button" variant="ghost" onClick={() => setModuleModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Chapter', 'অধ্যায় সংরক্ষণ করুন')}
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
              ? bi('Edit Lesson Plan', 'পাঠপরিকল্পনা সম্পাদনা করুন')
              : bi('Add New Lesson Plan', 'নতুন পাঠপরিকল্পনা যোগ করুন')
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
                  { label: bi('-- Select Chapter --', '-- অধ্যায় নির্বাচন করুন --'), value: '' },
                  ...(courseDetail?.modules ?? []).map((m) => ({ value: m.id, label: m.title })),
                ]}
              />
            )}
            <Input
              label={bi('Lesson Topic / Title *', 'পাঠের শিরোনাম *')}
              placeholder={bi('e.g., Vernier Scale Practice', 'যেমন: ভার্নিয়ার স্কেলের ব্যবহার')}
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
                  { label: bi('Planned (Draft)', 'পরিকল্পিত (DRAFT)'), value: 'DRAFT' },
                  { label: bi('Completed (Published)', 'সম্পন্ন (PUBLISHED)'), value: 'PUBLISHED' },
                  { label: bi('Archived', 'আর্কাইভড (ARCHIVED)'), value: 'ARCHIVED' },
                ]}
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setLessonModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Lesson Plan', 'পাঠপরিকল্পনা সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
