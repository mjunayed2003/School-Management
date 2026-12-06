'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal, SafeHtml } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface LessonAttachment {
  id: string;
  fileName: string;
  fileSizeBytes?: number;
  signedUrl?: string;
}

interface CourseLesson {
  id: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  videoUrl?: string | null;
  status: string;
  attachments?: LessonAttachment[];
}

interface CourseModule {
  id: string;
  title: string;
  orderIndex: number;
  lessons?: CourseLesson[];
}

interface LiveSessionItem {
  id: string;
  title: string;
  meetingUrl: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  status: string;
}

interface Course {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  level?: { name?: string };
  section?: { name?: string };
  subject?: { nameEn?: string; nameBn?: string };
  teacher?: { nameEn?: string; nameBn?: string };
  modules?: CourseModule[];
  liveSessions?: LiveSessionItem[];
}

interface ProgressDashboardData {
  totalStudents?: number;
  totalLessons?: number;
  averageCompletionPercent?: number;
  students?: Array<{
    studentId: string;
    studentName: string;
    completedLessons: number;
    totalLessons: number;
    completionPercent: number;
  }>;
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
  nameEn?: string;
  nameBn?: string;
  fullName?: string;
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

export default function CoursesPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'builder' | 'materials' | 'live' | 'progress'>(
    'builder',
  );

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseDetail, setCourseDetail] = useState<Course | null>(null);
  const [progressData, setProgressData] = useState<ProgressDashboardData | null>(null);

  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Course Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [courseYearId, setCourseYearId] = useState('');
  const [courseLevelId, setCourseLevelId] = useState('');
  const [courseSectionId, setCourseSectionId] = useState('');
  const [courseSubjectId, setCourseSubjectId] = useState('');
  const [courseTeacherId, setCourseTeacherId] = useState('');

  // Add Module inline
  const [newModuleTitle, setNewModuleTitle] = useState('');

  // New Lesson form state (per module)
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonContent, setNewLessonContent] = useState('');
  const [newLessonVideoUrl, setNewLessonVideoUrl] = useState('');
  const [hasVideoHostError, setHasVideoHostError] = useState(false);

  // Live session state
  const [liveTitle, setLiveTitle] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingPassword, setMeetingPassword] = useState('');
  const [sessionStartTime, setSessionStartTime] = useState(() => {
    const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [sessionEndTime, setSessionEndTime] = useState(() => {
    const d = new Date(Date.now() + 3 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });

  const videoHostError = hasVideoHostError
    ? bi(
        'Disallowed video host. Only YouTube, Vimeo, and Google Drive links are permitted.',
        'অননুমোদিত ভিডিও হোস্ট। Disallowed video host. Only YouTube, Vimeo, and Google Drive links are permitted.',
      )
    : '';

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

      const courseList = unwrapArray<Course>(coursesRes);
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
      if (teacherList.length > 0 && !courseTeacherId) setCourseTeacherId(teacherList[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load LMS courses');
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, courseYearId, courseLevelId, courseSubjectId, courseTeacherId]);

  const loadCourseDetail = useCallback(async (courseId: string) => {
    if (!courseId) {
      setCourseDetail(null);
      return;
    }
    try {
      const detail = await apiClient.get<Course>(
        `/api/v1/lms/courses/${encodeURIComponent(courseId)}`,
      );
      setCourseDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load course details');
    }
  }, []);

  const loadProgress = useCallback(async (courseId: string) => {
    if (!courseId) return;
    try {
      const data = await apiClient.get<ProgressDashboardData>(
        `/api/v1/lms/courses/${encodeURIComponent(courseId)}/progress-dashboard`,
      );
      setProgressData(data);
    } catch {
      setProgressData(null);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedCourseId) {
      void loadCourseDetail(selectedCourseId);
      if (activeTab === 'progress') {
        void loadProgress(selectedCourseId);
      }
    }
  }, [selectedCourseId, activeTab, loadCourseDetail, loadProgress]);

  const availableSections = useMemo(() => {
    const lvl = levels.find((l) => l.id === courseLevelId);
    return lvl?.sections ?? [];
  }, [levels, courseLevelId]);

  const allAttachments = useMemo(() => {
    const list: Array<LessonAttachment & { lessonTitle: string }> = [];
    for (const mod of courseDetail?.modules ?? []) {
      for (const les of mod.lessons ?? []) {
        for (const att of les.attachments ?? []) {
          list.push({ ...att, lessonTitle: les.title });
        }
      }
    }
    return list;
  }, [courseDetail]);

  const handleVideoUrlChange = (url: string) => {
    setNewLessonVideoUrl(url);
    if (!url.trim()) {
      setHasVideoHostError(false);
      return;
    }
    const isAllowlisted =
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      url.includes('vimeo.com') ||
      url.includes('drive.google.com');
    setHasVideoHostError(!isAllowlisted);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newCourseTitle.trim() ||
      !courseYearId ||
      !courseLevelId ||
      !courseSectionId ||
      !courseSubjectId ||
      !courseTeacherId
    ) {
      setError(bi('Please fill all required fields.', 'সকল প্রয়োজনীয় ফিল্ড পূরণ করুন।'));
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<Course>('/api/v1/lms/courses', {
        title: newCourseTitle.trim(),
        ...(newCourseDesc.trim() ? { description: newCourseDesc.trim() } : {}),
        academicYearId: courseYearId,
        levelId: courseLevelId,
        sectionId: courseSectionId,
        subjectId: courseSubjectId,
        teacherId: courseTeacherId,
      });
      setShowCreateModal(false);
      setNewCourseTitle('');
      setNewCourseDesc('');
      setFeedback(bi('Course created successfully!', 'নতুন কোর্স সফলভাবে তৈরি হয়েছে!'));
      await loadBase();
      if (created?.id) setSelectedCourseId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create course');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishCourse = async () => {
    if (!selectedCourseId) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(
        `/api/v1/lms/courses/${encodeURIComponent(selectedCourseId)}/publish`,
        {},
      );
      setFeedback(bi('Course published to students!', 'কোর্সটি শিক্ষার্থীদের জন্য প্রকাশিত হয়েছে!'));
      await loadCourseDetail(selectedCourseId);
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish course');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !newModuleTitle.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/v1/lms/courses/${encodeURIComponent(selectedCourseId)}/modules`, {
        title: newModuleTitle.trim(),
        orderIndex: (courseDetail?.modules?.length ?? 0) + 1,
      });
      setNewModuleTitle('');
      setFeedback(bi('Module added!', 'নতুন মডিউল যোগ করা হয়েছে!'));
      await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add module');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddLesson = async (moduleId: string) => {
    if (!newLessonTitle.trim() || hasVideoHostError) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/v1/lms/modules/${encodeURIComponent(moduleId)}/lessons`, {
        title: newLessonTitle.trim(),
        ...(newLessonContent.trim() ? { content: newLessonContent.trim() } : {}),
        ...(newLessonVideoUrl.trim() ? { videoUrl: newLessonVideoUrl.trim() } : {}),
      });
      setNewLessonTitle('');
      setNewLessonContent('');
      setNewLessonVideoUrl('');
      setFeedback(bi('Lesson saved to database!', 'লেসন সফলভাবে সংরক্ষণ হয়েছে!'));
      if (selectedCourseId) await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add lesson');
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleLiveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !liveTitle.trim() || !meetingUrl.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(
        `/api/v1/lms/courses/${encodeURIComponent(selectedCourseId)}/live-sessions`,
        {
          title: liveTitle.trim(),
          meetingUrl: meetingUrl.trim(),
          ...(meetingPassword.trim() ? { meetingPassword: meetingPassword.trim() } : {}),
          scheduledStartTime: new Date(sessionStartTime).toISOString(),
          scheduledEndTime: new Date(sessionEndTime).toISOString(),
        },
      );
      setLiveTitle('');
      setMeetingUrl('');
      setMeetingPassword('');
      setFeedback(bi('Virtual live class scheduled!', 'ভার্চুয়াল লাইভ ক্লাস সফলভাবে শিডিউল হয়েছে!'));
      await loadCourseDetail(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule live session');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/lms/courses" label="LMS & Course Builder API" />

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Course & Digital Class Management (LMS)', 'কোর্স ও ডিজিটাল ক্লাস ম্যানেজমেন্ট (LMS)')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Modules, lecture content, allowlisted video links, virtual live classes, and section progress.',
              'মডিউল, লেকচার কনটেন্ট, অনুমোদিত ভিডিও লিঙ্ক, ভার্চুয়াল লাইভ ক্লাস এবং অগ্রগতি পর্যবেক্ষণ।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {courseDetail && courseDetail.status !== 'PUBLISHED' && (
            <Can permission="lms.teach">
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => void handlePublishCourse()}
              >
                {bi('Publish Course', 'কোর্স প্রকাশ করুন')}
              </Button>
            </Can>
          )}
          <Can permission="lms.teach">
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>
              {bi('+ Create New Course', '+ নতুন কোর্স তৈরি করুন')}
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

      {/* Course Selector + Tabs */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="max-w-lg">
          <Select
            label={bi('Selected Course', 'নির্বাচিত কোর্স')}
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            options={[
              { label: bi('-- Select Course --', '-- কোর্স নির্বাচন করুন --'), value: '' },
              ...courses.map((c) => ({
                value: c.id,
                label: `${c.title} (${c.status})`,
              })),
            ]}
          />
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {(
            [
              { key: 'builder', en: 'Curriculum Builder', bn: 'কারিকুলাম বিল্ডার' },
              { key: 'materials', en: 'File Materials', bn: 'ফাইল ও নোটস' },
              { key: 'live', en: 'Virtual Live Class', bn: 'ভার্চুয়াল লাইভ ক্লাস' },
              { key: 'progress', en: 'Section Progress Dashboard', bn: 'সেকশন অগ্রগতি' },
            ] as const
          ).map((t) => (
            <Button
              key={t.key}
              variant={activeTab === t.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(t.key)}
            >
              {bi(t.en, t.bn)}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi('Loading courses...', 'কোর্স লোড হচ্ছে...')}
        </div>
      ) : !courseDetail ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          {bi(
            'No courses created yet. Click "+ Create New Course" to build your first digital course.',
            'এখনো কোনো কোর্স তৈরি করা হয়নি। প্রথম ডিজিটাল কোর্স তৈরি করতে "+ নতুন কোর্স তৈরি করুন" ক্লিক করুন।',
          )}
        </div>
      ) : activeTab === 'builder' ? (
        <div className="space-y-4">
          <Can permission="lms.teach">
            <form
              onSubmit={(e) => void handleAddModule(e)}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex-1">
                <Input
                  label={bi('New Unit / Module Title', 'নতুন ইউনিট / মডিউলের নাম')}
                  placeholder={bi(
                    'e.g., Unit 1: Quadratic Equations',
                    'যেমন: অধ্যায় ১: দ্বিঘাত সমীকরণ',
                  )}
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="outline" disabled={submitting}>
                {bi('+ Add Module', '+ মডিউল যোগ করুন')}
              </Button>
            </form>
          </Can>

          {(courseDetail.modules ?? []).length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
              {bi(
                'No modules in this course yet. Add your first module above.',
                'এই কোর্সে এখনো কোনো মডিউল নেই। উপরের ফরম থেকে প্রথম মডিউল যোগ করুন।',
              )}
            </div>
          ) : (
            (courseDetail.modules ?? []).map((mod) => (
              <div
                key={mod.id}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
                  <span className="text-xs text-slate-500">
                    {(mod.lessons ?? []).length} {bi('lessons', 'লেসন')}
                  </span>
                </div>

                {(mod.lessons ?? []).map((les) => (
                  <div
                    key={les.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-sm text-slate-900">{les.title}</h4>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                        {les.status}
                      </span>
                    </div>
                    {les.content && (
                      <div className="text-xs text-slate-700">
                        <SafeHtml html={les.content} />
                      </div>
                    )}
                    {les.videoUrl && (
                      <p className="text-xs text-blue-700">
                        🎬 {bi('Video Link:', 'ভিডিও লিঙ্ক:')}{' '}
                        <a
                          href={les.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {les.videoUrl}
                        </a>
                      </p>
                    )}
                  </div>
                ))}

                <Can permission="lms.teach">
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 space-y-3">
                    <p className="text-xs font-bold text-indigo-700">
                      {bi('+ Add New Lesson', '+ নতুন লেসন যোগ করুন')}
                    </p>
                    <Input
                      label={bi('Lesson Title', 'লেসনের শিরোনাম')}
                      placeholder={bi(
                        'Lesson title (e.g., Lesson 1.2: Factorization Method)',
                        'লেসনের শিরোনাম (যেমন: লেসন ১.২: উৎপাদকে বিশ্লেষণ)',
                      )}
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                    />
                    <Textarea
                      label={bi('Lesson Content / Instructions', 'লেসন কনটেন্ট ও নির্দেশনা')}
                      placeholder={bi(
                        'Lesson content and instructions (HTML allowed, scripts filtered automatically)',
                        'লেসন কনটেন্ট ও নির্দেশনা লিখুন...',
                      )}
                      value={newLessonContent}
                      onChange={(e) => setNewLessonContent(e.target.value)}
                      rows={3}
                    />
                    <Input
                      label={bi(
                        'Video Link (YouTube, Vimeo, Google Drive only)',
                        'ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)',
                      )}
                      placeholder={bi(
                        'Video Link (YouTube, Vimeo, Google Drive only)',
                        'ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)',
                      )}
                      value={newLessonVideoUrl}
                      onChange={(e) => handleVideoUrlChange(e.target.value)}
                    />
                    {videoHostError && (
                      <p className="text-xs font-semibold text-rose-600">⚠️ {videoHostError}</p>
                    )}
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={submitting || !newLessonTitle.trim() || hasVideoHostError}
                      onClick={() => void handleAddLesson(mod.id)}
                    >
                      {bi('Save Lesson', 'লেসন সংরক্ষণ করুন')}
                    </Button>
                  </div>
                </Can>
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'materials' ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Course File Materials', 'কোর্সের ফাইল ও নোটসমূহ')}
          </h2>
          {allAttachments.length === 0 ? (
            <p className="text-sm text-slate-500">
              {bi(
                'No file attachments uploaded to this course yet.',
                'এই কোর্সে এখনো কোনো ফাইল সংযুক্ত করা হয়নি।',
              )}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {allAttachments.map((att) => (
                <div key={att.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">📎 {att.fileName}</p>
                    <p className="text-xs text-slate-500">{att.lessonTitle}</p>
                  </div>
                  {att.signedUrl && (
                    <a
                      href={att.signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-brand-primary hover:underline"
                    >
                      {bi('Download', 'ডাউনলোড')}
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'live' ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <Can permission="lms.teach">
            <form onSubmit={(e) => void handleScheduleLiveSession(e)} className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                {bi(
                  'Schedule Virtual Live Class (Zoom / Google Meet / Jitsi)',
                  'ভার্চুয়াল লাইভ ক্লাস শিডিউল করুন',
                )}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={bi('Session Title *', 'সেশনের শিরোনাম *')}
                  placeholder={bi('e.g., Live Q&A on Chapter 2', 'যেমন: অধ্যায় ২ লাইভ প্রশ্নোত্তর')}
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  required
                />
                <Input
                  label={bi('Meeting URL *', 'মিটিং লিঙ্ক (Google Meet / Zoom) *')}
                  placeholder="https://meet.google.com/..."
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  required
                />
                <Input
                  label={bi('Start Time *', 'শুরুর সময় *')}
                  type="datetime-local"
                  value={sessionStartTime}
                  onChange={(e) => setSessionStartTime(e.target.value)}
                  required
                />
                <Input
                  label={bi('End Time *', 'শেষ সময় *')}
                  type="datetime-local"
                  value={sessionEndTime}
                  onChange={(e) => setSessionEndTime(e.target.value)}
                  required
                />
              </div>
              <Input
                label={bi('Meeting Password (Optional)', 'মিটিং পাসওয়ার্ড (ঐচ্ছিক)')}
                value={meetingPassword}
                onChange={(e) => setMeetingPassword(e.target.value)}
              />
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Scheduling...', 'শিডিউল হচ্ছে...')
                  : bi('Schedule Live Class', 'লাইভ ক্লাস শিডিউল করুন')}
              </Button>
            </form>
          </Can>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {bi('Scheduled Live Sessions', 'শিডিউলকৃত লাইভ ক্লাসসমূহ')}
            </h3>
            {(courseDetail.liveSessions ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">
                {bi('No live sessions scheduled yet.', 'এখনো কোনো লাইভ ক্লাস শিডিউল করা হয়নি।')}
              </p>
            ) : (
              (courseDetail.liveSessions ?? []).map((ls) => (
                <div
                  key={ls.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{ls.title}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(ls.scheduledStartTime).toLocaleString()}
                    </p>
                  </div>
                  <a
                    href={ls.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-brand-primary hover:underline"
                  >
                    {bi('Join Meeting ↗', 'মিটিংয়ে যোগ দিন ↗')}
                  </a>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Section Progress Dashboard', 'সেকশন অগ্রগতি ড্যাশবোর্ড')}
          </h2>
          {!progressData ? (
            <p className="text-sm text-slate-500">
              {bi(
                'No progress analytics available yet for this course.',
                'এই কোর্সের অগ্রগতি তথ্য এখনো তৈরি হয়নি।',
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Total Students', 'মোট শিক্ষার্থী')}</p>
                <p className="text-2xl font-bold text-slate-900">
                  {progressData.totalStudents ?? 0}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{bi('Total Lessons', 'মোট লেসন')}</p>
                <p className="text-2xl font-bold text-slate-900">
                  {progressData.totalLessons ?? 0}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-700">{bi('Avg Completion', 'গড় সম্পন্নতা')}</p>
                <p className="text-2xl font-bold text-emerald-900">
                  {progressData.averageCompletionPercent ?? 0}%
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Course Modal */}
      {showCreateModal && (
        <Modal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title={bi('Create New Digital Course', 'নতুন ডিজিটাল কোর্স তৈরি করুন')}
        >
          <form onSubmit={(e) => void handleCreateCourse(e)} className="space-y-4">
            <Input
              label={bi('Course Title *', 'কোর্সের শিরোনাম *')}
              placeholder={bi('e.g., Class 9 General Mathematics', 'যেমন: নবম শ্রেণি সাধারণ গণিত')}
              value={newCourseTitle}
              onChange={(e) => setNewCourseTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
              value={newCourseDesc}
              onChange={(e) => setNewCourseDesc(e.target.value)}
              rows={2}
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
                  value: t.id,
                  label: t.nameBn || t.nameEn || t.fullName || 'Teacher',
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setShowCreateModal(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Creating...', 'তৈরি হচ্ছে...')
                  : bi('Create Course', 'কোর্স তৈরি করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
