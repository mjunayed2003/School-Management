'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import type { Locale } from '@/lib/i18n/types';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  XIcon,
} from '@/components/ui/icons';

interface AcademicYearOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

interface AcademicLevelOption {
  id: string;
  name: string;
  nameBn?: string | null;
}

interface AcademicSectionOption {
  id: string;
  name: string;
  levelId: string;
}

interface SubjectOption {
  id: string;
  name?: string | null;
  nameEn?: string | null;
  nameBn?: string | null;
  code?: string;
}

interface TeacherOption {
  id: string;
  nameEn?: string | null;
  nameBn?: string | null;
  designation?: string | null;
}

interface LmsCourse {
  id: string;
  title: string;
  description?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isPublished: boolean;
  subject?: {
    id: string;
    code?: string;
    name?: string | null;
    nameEn?: string | null;
    nameBn?: string | null;
  };
  section?: { id: string; name: string };
  level?: { id: string; name: string; nameBn?: string | null };
  teacher?: {
    id: string;
    nameEn?: string | null;
    nameBn?: string | null;
    designation?: string | null;
  };
  modules?: LmsModule[];
  liveSessions?: LmsLiveSession[];
}

interface LmsModule {
  id: string;
  title: string;
  description?: string | null;
  orderIndex: number;
  isPublished: boolean;
  lessons: LmsLesson[];
}

interface LmsLesson {
  id: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  videoProvider?: string | null;
  videoUrl?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  releaseDate?: string | null;
  attachments?: LmsAttachment[];
}

interface LmsAttachment {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  createdAt?: string;
}

interface LmsLiveSession {
  id: string;
  title: string;
  description?: string | null;
  provider: string;
  meetingUrl?: string | null;
  meetingPassword?: string | null;
  scheduledStartTime: string;
  scheduledEndTime: string;
  status: string;
  isLinkAvailable?: boolean;
}

interface StudentProgressRow {
  studentId: string;
  studentCode: string;
  rollNumber?: string | null;
  nameEn?: string | null;
  nameBn?: string | null;
  completedLessons: number;
  totalLessons: number;
  completionPercentage: number;
}

interface SectionProgressResponse {
  courseId: string;
  courseTitle: string;
  sectionName: string;
  totalLessons: number;
  enrolledStudentsCount: number;
  students: StudentProgressRow[];
}

interface LessonDraft {
  title: string;
  content: string;
  videoUrl: string;
}

interface PreviewFileState {
  title: string;
  fileName: string;
  mimeType: string;
  blobUrl: string;
}

const ALLOWED_VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'vimeo.com',
  'player.vimeo.com',
  'drive.google.com',
];

const ALLOWED_MEETING_HOSTS = [
  'zoom.us',
  'us02web.zoom.us',
  'us04web.zoom.us',
  'us05web.zoom.us',
  'us06web.zoom.us',
  'meet.google.com',
  'teams.microsoft.com',
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message || fallback;
  }
  return fallback;
}

function formatDhakaDateTime(iso: string, lang: Locale): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    const formatted = dt.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return formatDigits(formatted, lang);
  } catch {
    return iso;
  }
}

function formatFileSize(bytes: number, lang: Locale): string {
  if (bytes >= 1024 * 1024) {
    return `${formatDigits((bytes / (1024 * 1024)).toFixed(2), lang)} MB`;
  }
  return `${formatDigits(Math.max(1, Math.round(bytes / 1024)), lang)} KB`;
}

function getBilingualLabel(
  obj: { nameBn?: string | null; nameEn?: string | null; name?: string | null } | undefined | null,
  lang: Locale,
): string {
  if (!obj) return '';
  if (lang === 'bn') {
    return obj.nameBn || obj.name || obj.nameEn || '';
  }
  return obj.nameEn || obj.name || obj.nameBn || '';
}

export default function CoursesPage() {
  const { locale: lang } = useDashboardI18n();
  const isBn = lang === 'bn';

  const [activeTab, setActiveTab] = useState<'curriculum' | 'live' | 'progress'>('curriculum');
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<LmsCourse | null>(null);

  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [levels, setLevels] = useState<AcademicLevelOption[]>([]);
  const [sections, setSections] = useState<AcademicSectionOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [courseLoading, setCourseLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<boolean>(false);

  // Create Course Modal
  const [showCourseModal, setShowCourseModal] = useState<boolean>(false);
  const [courseTitle, setCourseTitle] = useState<string>('');
  const [courseDesc, setCourseDesc] = useState<string>('');
  const [courseYearId, setCourseYearId] = useState<string>('');
  const [courseLevelId, setCourseLevelId] = useState<string>('');
  const [courseSectionId, setCourseSectionId] = useState<string>('');
  const [courseSubjectId, setCourseSubjectId] = useState<string>('');
  const [courseTeacherId, setCourseTeacherId] = useState<string>('');

  // Create Module Form
  const [newModuleTitle, setNewModuleTitle] = useState<string>('');

  // Per-module Lesson Form Drafts
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, LessonDraft>>({});

  // Upload Attachment Modal
  const [uploadLessonId, setUploadLessonId] = useState<string | null>(null);
  const [attTitle, setAttTitle] = useState<string>('');
  const [attFile, setAttFile] = useState<File | null>(null);
  const [downloadingAttId, setDownloadingAttId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFileState | null>(null);

  // Live Session Form
  const [liveTitle, setLiveTitle] = useState<string>('');
  const [liveUrl, setLiveUrl] = useState<string>('');
  const [livePass, setLivePass] = useState<string>('');
  const [liveStart, setLiveStart] = useState<string>('');
  const [liveEnd, setLiveEnd] = useState<string>('');

  // Progress Dashboard
  const [progressData, setProgressData] = useState<SectionProgressResponse | null>(null);
  const [progressLoading, setProgressLoading] = useState<boolean>(false);

  const loadCourseDetails = useCallback(
    async (courseId: string) => {
      if (!courseId) return;
      setCourseLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiClient.get<LmsCourse>(`/api/v1/lms/courses/${courseId}`);
        setSelectedCourse(res);
      } catch (err: unknown) {
        setErrorMsg(
          extractErrorMessage(
            err,
            isBn ? 'কোর্সের বিস্তারিত লোড করা যায়নি।' : 'Failed to load course details.',
          ),
        );
      } finally {
        setCourseLoading(false);
      }
    },
    [isBn],
  );

  const loadBase = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [cRes, yRes, lRes, secRes, sRes, tRes] = await Promise.all([
        apiClient.get<LmsCourse[]>('/api/v1/lms/courses').catch(() => []),
        apiClient.get<AcademicYearOption[]>('/api/v1/academic-structure/years').catch(() => []),
        apiClient.get<AcademicLevelOption[]>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient
          .get<AcademicSectionOption[]>('/api/v1/academic-structure/sections')
          .catch(() => []),
        apiClient.get<SubjectOption[]>('/api/v1/academic-structure/subjects').catch(() => []),
        apiClient.get<TeacherOption[]>('/api/v1/hr/staff?limit=100').catch(() => []),
      ]);

      const courseList = Array.isArray(cRes) ? cRes : [];
      const yearList = Array.isArray(yRes) ? yRes : [];
      const levelList = Array.isArray(lRes) ? lRes : [];
      const sectionList = Array.isArray(secRes) ? secRes : [];
      const subjectList = Array.isArray(sRes) ? sRes : [];
      const teacherList = Array.isArray(tRes) ? tRes : [];

      setCourses(courseList);
      setYears(yearList);
      setLevels(levelList);
      setSections(sectionList);
      setSubjects(subjectList);
      setTeachers(teacherList);

      if (yearList.length > 0) {
        const currentYear = yearList.find((y) => y.isCurrent) ?? yearList[0];
        if (currentYear) setCourseYearId((prev) => prev || currentYear.id);
      }

      if (courseList.length > 0) {
        const firstCourse = courseList[0];
        if (firstCourse) {
          setSelectedCourseId((prev) => {
            const targetId = prev && courseList.some((c) => c.id === prev) ? prev : firstCourse.id;
            void loadCourseDetails(targetId);
            return targetId;
          });
        }
      } else {
        setSelectedCourseId('');
        setSelectedCourse(null);
      }
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'কোর্স তথ্য লোড করা যায়নি।' : 'Failed to load courses.'),
      );
    } finally {
      setLoading(false);
    }
  }, [isBn, loadCourseDetails]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  // Cleanup Blob URL when preview closes
  useEffect(() => {
    return () => {
      if (previewFile?.blobUrl) {
        URL.revokeObjectURL(previewFile.blobUrl);
      }
    };
  }, [previewFile]);

  const loadProgress = useCallback(
    async (courseId: string) => {
      if (!courseId) return;
      setProgressLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiClient.get<SectionProgressResponse>(
          `/api/v1/lms/courses/${courseId}/progress-dashboard`,
        );
        setProgressData(res);
      } catch (err: unknown) {
        setProgressData(null);
        setErrorMsg(
          extractErrorMessage(
            err,
            isBn ? 'প্রগ্রেস ড্যাশবোর্ড লোড করা যায়নি।' : 'Failed to load progress dashboard.',
          ),
        );
      } finally {
        setProgressLoading(false);
      }
    },
    [isBn],
  );

  const handleSelectCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setProgressData(null);
    void loadCourseDetails(courseId);
    if (activeTab === 'progress') {
      void loadProgress(courseId);
    }
  };

  const handleTabSwitch = (tab: 'curriculum' | 'live' | 'progress') => {
    setActiveTab(tab);
    setErrorMsg(null);
    if (tab === 'progress' && selectedCourseId) {
      void loadProgress(selectedCourseId);
    }
  };

  const filteredSections = useMemo(() => {
    if (!courseLevelId) return sections;
    return sections.filter((s) => s.levelId === courseLevelId);
  }, [sections, courseLevelId]);

  const averageCompletionPercent = useMemo(() => {
    if (
      !progressData ||
      !Array.isArray(progressData.students) ||
      progressData.students.length === 0
    ) {
      return 0;
    }
    const sum = progressData.students.reduce(
      (acc, row) => acc + (row.completionPercentage || 0),
      0,
    );
    return Math.round(sum / progressData.students.length);
  }, [progressData]);

  const getLessonDraft = (moduleId: string): LessonDraft =>
    lessonDrafts[moduleId] ?? { title: '', content: '', videoUrl: '' };

  const updateLessonDraft = (moduleId: string, patch: Partial<LessonDraft>) => {
    setLessonDrafts((prev) => ({
      ...prev,
      [moduleId]: {
        ...(prev[moduleId] ?? { title: '', content: '', videoUrl: '' }),
        ...patch,
      },
    }));
  };

  const validateVideoHost = (urlStr: string): string | null => {
    if (!urlStr.trim()) return null;
    try {
      const parsed = new URL(urlStr.trim());
      if (parsed.protocol !== 'https:') {
        return isBn
          ? 'Disallowed video host: শুধুমাত্র HTTPS লিঙ্ক অনুমোদিত।'
          : 'Disallowed video host: Only HTTPS URLs are permitted.';
      }
      const host = parsed.hostname.toLowerCase();
      if (!ALLOWED_VIDEO_HOSTS.includes(host)) {
        return isBn
          ? `Disallowed video host (${host}). শুধুমাত্র YouTube, Vimeo অথবা Google Drive লিঙ্ক ব্যবহার করুন।`
          : `Disallowed video host (${host}). Only YouTube, Vimeo, or Google Drive links are allowed.`;
      }
      return null;
    } catch {
      return isBn
        ? 'Disallowed video host: সঠিক ভিডিও লিঙ্ক দিন।'
        : 'Disallowed video host: Invalid URL format.';
    }
  };

  const validateMeetingHost = (urlStr: string): string | null => {
    try {
      const parsed = new URL(urlStr.trim());
      if (parsed.protocol !== 'https:') {
        return isBn
          ? 'অনিরাপদ মিটিং লিঙ্ক: শুধুমাত্র HTTPS লিঙ্ক অনুমোদিত।'
          : 'Disallowed meeting link: Only HTTPS URLs are permitted.';
      }
      const host = parsed.hostname.toLowerCase();
      const allowed = ALLOWED_MEETING_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
      if (!allowed) {
        return isBn
          ? `অননুমোদিত মিটিং হোস্ট (${host})। শুধুমাত্র Zoom, Google Meet বা Microsoft Teams লিঙ্ক অনুমোদিত।`
          : `Disallowed meeting host (${host}). Only Zoom, Google Meet, or Microsoft Teams are allowed.`;
      }
      return null;
    } catch {
      return isBn ? 'সঠিক মিটিং লিঙ্ক দিন।' : 'Invalid meeting URL format.';
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      !courseTitle.trim() ||
      !courseYearId ||
      !courseLevelId ||
      !courseSectionId ||
      !courseSubjectId ||
      !courseTeacherId
    ) {
      setErrorMsg(
        isBn
          ? 'কোর্স তৈরি করতে সব আবশ্যক ঘর পূরণ করুন।'
          : 'Please complete all required fields to create a course.',
      );
      return;
    }

    setActionBusy(true);
    try {
      const created = await apiClient.post<LmsCourse>('/api/v1/lms/courses', {
        title: courseTitle.trim(),
        ...(courseDesc.trim() ? { description: courseDesc.trim() } : {}),
        academicYearId: courseYearId,
        levelId: courseLevelId,
        sectionId: courseSectionId,
        subjectId: courseSubjectId,
        teacherId: courseTeacherId,
      });

      setSuccessMsg(isBn ? 'নতুন কোর্স সফলভাবে তৈরি হয়েছে।' : 'New course created successfully.');
      setShowCourseModal(false);
      setCourseTitle('');
      setCourseDesc('');
      setCourseLevelId('');
      setCourseSectionId('');
      setCourseSubjectId('');
      setCourseTeacherId('');

      const list = await apiClient.get<LmsCourse[]>('/api/v1/lms/courses');
      setCourses(Array.isArray(list) ? list : []);
      if (created?.id) {
        setSelectedCourseId(created.id);
        await loadCourseDetails(created.id);
      }
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'কোর্স তৈরি করা যায়নি।' : 'Failed to create course.'),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleCoursePublish = async () => {
    if (!selectedCourse) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionBusy(true);
    try {
      if (selectedCourse.status === 'PUBLISHED') {
        await apiClient.put(`/api/v1/lms/courses/${selectedCourse.id}`, { status: 'DRAFT' });
        setSuccessMsg(isBn ? 'কোর্স ড্রাফট অবস্থায় নেওয়া হয়েছে।' : 'Course moved back to Draft.');
      } else {
        await apiClient.post(`/api/v1/lms/courses/${selectedCourse.id}/publish`, {});
        setSuccessMsg(
          isBn
            ? 'কোর্স সফলভাবে প্রকাশিত হয়েছে! এখন প্রকাশিত মডিউল ও লেসন শিক্ষার্থীরা দেখতে পাবে।'
            : 'Course published! Students can now access published modules and lessons.',
        );
      }
      await loadCourseDetails(selectedCourse.id);
      const list = await apiClient.get<LmsCourse[]>('/api/v1/lms/courses');
      setCourses(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          isBn ? 'কোর্স স্ট্যাটাস পরিবর্তন করা যায়নি।' : 'Failed to update course status.',
        ),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !newModuleTitle.trim()) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionBusy(true);
    try {
      await apiClient.post(`/api/v1/lms/courses/${selectedCourse.id}/modules`, {
        title: newModuleTitle.trim(),
        orderIndex: (selectedCourse.modules?.length ?? 0) + 1,
      });
      setNewModuleTitle('');
      setSuccessMsg(isBn ? 'নতুন অধ্যায়/মডিউল যোগ করা হয়েছে।' : 'Module added successfully.');
      await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'মডিউল যোগ করা যায়নি।' : 'Failed to create module.'),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleModulePublish = async (mod: LmsModule) => {
    if (!selectedCourse) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionBusy(true);
    try {
      const nextPublished = !mod.isPublished;
      await apiClient.put(`/api/v1/lms/modules/${mod.id}`, { isPublished: nextPublished });
      setSuccessMsg(
        nextPublished
          ? isBn
            ? 'মডিউল প্রকাশিত হয়েছে।'
            : 'Module published.'
          : isBn
            ? 'মডিউল ড্রাফট করা হয়েছে।'
            : 'Module set to draft.',
      );
      await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          isBn ? 'মডিউল স্ট্যাটাস পরিবর্তন করা যায়নি।' : 'Failed to update module status.',
        ),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent, moduleId: string) => {
    e.preventDefault();
    if (!selectedCourse) return;
    const draft = getLessonDraft(moduleId);
    if (!draft.title.trim()) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (draft.videoUrl.trim()) {
      const vidErr = validateVideoHost(draft.videoUrl);
      if (vidErr) {
        setErrorMsg(vidErr);
        return;
      }
    }

    setActionBusy(true);
    try {
      await apiClient.post(`/api/v1/lms/modules/${moduleId}/lessons`, {
        title: draft.title.trim(),
        ...(draft.content.trim() ? { content: draft.content.trim() } : {}),
        ...(draft.videoUrl.trim() ? { videoUrl: draft.videoUrl.trim() } : {}),
      });
      updateLessonDraft(moduleId, { title: '', content: '', videoUrl: '' });
      setSuccessMsg(
        isBn ? 'নতুন লেসন নিরাপদে সংরক্ষিত হয়েছে।' : 'Lesson created and sanitized successfully.',
      );
      await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'লেসন তৈরি করা যায়নি।' : 'Failed to create lesson.'),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleLessonPublish = async (lesson: LmsLesson) => {
    if (!selectedCourse) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionBusy(true);
    try {
      const nextStatus = lesson.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
      await apiClient.put(`/api/v1/lms/lessons/${lesson.id}`, { status: nextStatus });
      setSuccessMsg(
        nextStatus === 'PUBLISHED'
          ? isBn
            ? 'লেসন প্রকাশিত হয়েছে।'
            : 'Lesson published.'
          : isBn
            ? 'লেসন ড্রাফট করা হয়েছে।'
            : 'Lesson moved to draft.',
      );
      await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          isBn ? 'লেসন স্ট্যাটাস পরিবর্তন করা যায়নি।' : 'Failed to update lesson status.',
        ),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleUploadAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadLessonId || !attFile || !attTitle.trim()) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (attFile.size > 15 * 1024 * 1024) {
      setErrorMsg(isBn ? 'সর্বোচ্চ ১৫ মেগাবাইট ফাইল অনুমোদিত।' : 'Maximum file size is 15 MB.');
      return;
    }

    setActionBusy(true);
    try {
      const base64Content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(attFile);
      });

      await apiClient.post(`/api/v1/lms/lessons/${uploadLessonId}/attachments`, {
        title: attTitle.trim(),
        fileName: attFile.name,
        fileContentBase64: base64Content,
      });

      setUploadLessonId(null);
      setAttTitle('');
      setAttFile(null);
      setSuccessMsg(
        isBn
          ? 'ফাইল সফলভাবে ক্লাউড স্টোরেজে আপলোড হয়েছে।'
          : 'Material uploaded securely to cloud storage.',
      );
      if (selectedCourse) await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'ফাইল আপলোড ব্যর্থ হয়েছে।' : 'Attachment upload failed.'),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleOpenAttachment = async (att: LmsAttachment, forceDownload = false) => {
    setErrorMsg(null);
    setDownloadingAttId(att.id);
    try {
      const tokenRes = await apiClient.get<{ token: string; expiresAt: number }>(
        `/api/v1/lms/attachments/${att.id}/download-token`,
      );
      const downloadUrl = `/api/v1/lms/attachments/${att.id}/download?token=${encodeURIComponent(tokenRes.token)}`;
      const response = await fetch(downloadUrl, { credentials: 'include' });
      if (!response.ok) {
        throw new Error(
          isBn ? 'ফাইলটি ডাউনলোড করা যায়নি।' : `File download failed (HTTP ${response.status}).`,
        );
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const isInlinePreviewable =
        !forceDownload && (att.mimeType === 'application/pdf' || att.mimeType.startsWith('image/'));

      if (isInlinePreviewable) {
        if (previewFile?.blobUrl) {
          URL.revokeObjectURL(previewFile.blobUrl);
        }
        setPreviewFile({
          title: att.title,
          fileName: att.fileName,
          mimeType: att.mimeType,
          blobUrl,
        });
      } else {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = att.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      }
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, isBn ? 'ফাইলটি খুলতে সমস্যা হয়েছে।' : 'Failed to open attachment.'),
      );
    } finally {
      setDownloadingAttId(null);
    }
  };

  const handleCreateLiveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !liveTitle.trim() || !liveUrl.trim() || !liveStart || !liveEnd) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const meetErr = validateMeetingHost(liveUrl);
    if (meetErr) {
      setErrorMsg(meetErr);
      return;
    }

    const startDate = new Date(liveStart);
    const endDate = new Date(liveEnd);
    if (startDate >= endDate) {
      setErrorMsg(isBn ? 'শেষের সময় শুরুর সময়ের পরে হতে হবে।' : 'End time must be after start time.');
      return;
    }

    setActionBusy(true);
    try {
      await apiClient.post(`/api/v1/lms/courses/${selectedCourse.id}/live-sessions`, {
        title: liveTitle.trim(),
        meetingUrl: liveUrl.trim(),
        ...(livePass.trim() ? { meetingPassword: livePass.trim() } : {}),
        scheduledStartTime: startDate.toISOString(),
        scheduledEndTime: endDate.toISOString(),
      });
      setLiveTitle('');
      setLiveUrl('');
      setLivePass('');
      setLiveStart('');
      setLiveEnd('');
      setSuccessMsg(
        isBn ? 'লাইভ ক্লাস সফলভাবে শিডিউল করা হয়েছে।' : 'Live virtual class scheduled successfully.',
      );
      await loadCourseDetails(selectedCourse.id);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          isBn ? 'লাইভ ক্লাস তৈরি করা যায়নি।' : 'Failed to schedule live session.',
        ),
      );
    } finally {
      setActionBusy(false);
    }
  };

  const totalModulesCount = selectedCourse?.modules?.length ?? 0;
  const totalLessonsCount = (selectedCourse?.modules ?? []).reduce(
    (sum, mod) => sum + (mod.lessons?.length ?? 0),
    0,
  );
  const liveSessionsCount = selectedCourse?.liveSessions?.length ?? 0;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isBn ? 'কোর্স ও ডিজিটাল ক্লাস ম্যানেজমেন্ট (LMS)' : 'Courses & Digital Classroom (LMS)'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isBn
              ? 'ক্লাস-ভিত্তিক কোর্স তৈরি করুন, অধ্যায় ও লেসন সাজান, ক্লাউড ফাইল যুক্ত করুন এবং লাইভ ক্লাস পরিচালনা করুন।'
              : 'Build structured courses, publish modules & lessons, share cloud materials, and manage live classes.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadBase()}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none transition-colors cursor-pointer"
          >
            {isBn ? 'রিফ্রেশ' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
              setShowCourseModal(true);
            }}
            className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer"
          >
            {isBn ? '+ নতুন কোর্স তৈরি করুন' : '+ Create New Course'}
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-none px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
            aria-label="Close alert"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-sm text-[#1B5E20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
            aria-label="Close notification"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar: Course Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {isBn ? 'কোর্স তালিকা' : 'Course Directory'} ({formatDigits(courses.length, lang)})
            </h2>
          </div>

          <div className="divide-y divide-slate-100 max-h-[700px] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {isBn ? 'কোর্স লোড হচ্ছে...' : 'Loading courses...'}
              </div>
            ) : courses.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  {isBn ? 'এখনো কোনো কোর্স তৈরি করা হয়নি।' : 'No courses created yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowCourseModal(true)}
                  className="px-3.5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                >
                  {isBn ? '+ প্রথম কোর্স তৈরি করুন' : '+ Create First Course'}
                </button>
              </div>
            ) : (
              courses.map((c) => {
                const isSelected = c.id === selectedCourseId;
                const subjectLabel = getBilingualLabel(c.subject, lang);
                const levelLabel = getBilingualLabel(c.level, lang);
                const teacherLabel = getBilingualLabel(c.teacher, lang);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCourse(c.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer border-l-4 ${
                      isSelected
                        ? 'bg-[#EDF7EE] border-l-[#2E7D32]'
                        : 'bg-white border-l-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 leading-snug">
                        {c.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 border rounded-none shrink-0 ${
                          c.status === 'PUBLISHED'
                            ? 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {c.status === 'PUBLISHED'
                          ? isBn
                            ? 'প্রকাশিত'
                            : 'Published'
                          : isBn
                            ? 'ড্রাফট'
                            : 'Draft'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {[subjectLabel, levelLabel, c.section?.name].filter(Boolean).join(' · ') ||
                        (isBn ? 'সাধারণ কোর্স' : 'General Course')}
                    </p>
                    {teacherLabel && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        {isBn ? 'শিক্ষক: ' : 'Instructor: '}
                        {teacherLabel}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Selected Course Workspace */}
        <div className="lg:col-span-8 space-y-4">
          {courseLoading && !selectedCourse ? (
            <div className="bg-white border border-slate-200 rounded-none p-10 text-center text-sm text-slate-500">
              {isBn ? 'কোর্সের তথ্য লোড হচ্ছে...' : 'Loading course workspace...'}
            </div>
          ) : !selectedCourse ? (
            <div className="bg-white border border-slate-200 rounded-none p-10 text-center">
              <p className="text-sm text-slate-500">
                {isBn
                  ? 'বিস্তারিত দেখতে বাম পাশের তালিকা থেকে একটি কোর্স নির্বাচন করুন অথবা নতুন কোর্স তৈরি করুন।'
                  : 'Select a course from the list on the left or create a new course to start building curriculum.'}
              </p>
            </div>
          ) : (
            <>
              {/* Course Summary Banner */}
              <div className="bg-white border border-slate-200 rounded-none p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">{selectedCourse.title}</h2>
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 border rounded-none ${
                          selectedCourse.status === 'PUBLISHED'
                            ? 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {selectedCourse.status === 'PUBLISHED'
                          ? isBn
                            ? 'প্রকাশিত'
                            : 'PUBLISHED'
                          : isBn
                            ? 'ড্রাফট'
                            : 'DRAFT'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1.5">
                      {[
                        getBilingualLabel(selectedCourse.subject, lang),
                        getBilingualLabel(selectedCourse.level, lang),
                        selectedCourse.section?.name
                          ? `${isBn ? 'শাখা' : 'Section'}: ${selectedCourse.section.name}`
                          : '',
                        getBilingualLabel(selectedCourse.teacher, lang)
                          ? `${isBn ? 'শিক্ষক' : 'Instructor'}: ${getBilingualLabel(selectedCourse.teacher, lang)}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' | ')}
                    </p>

                    {selectedCourse.description && (
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        {selectedCourse.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleToggleCoursePublish()}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-50 ${
                        selectedCourse.status === 'PUBLISHED'
                          ? 'border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900'
                          : 'bg-[#2E7D32] hover:bg-[#256628] text-white'
                      }`}
                    >
                      {selectedCourse.status === 'PUBLISHED'
                        ? isBn
                          ? 'ড্রাফট করুন'
                          : 'Unpublish Course'
                        : isBn
                          ? 'কোর্স প্রকাশ করুন'
                          : 'Publish Course'}
                    </button>
                  </div>
                </div>

                {/* Quick Metrics Row */}
                <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
                  <div className="bg-slate-50 border border-slate-200 rounded-none px-3 py-2.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      {isBn ? 'অধ্যায় / মডিউল' : 'Modules'}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(totalModulesCount, lang)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-none px-3 py-2.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      {isBn ? 'মোট লেসন' : 'Lessons'}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(totalLessonsCount, lang)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-none px-3 py-2.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      {isBn ? 'লাইভ সেশন' : 'Live Sessions'}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(liveSessionsCount, lang)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Boxed Navigation Tabs */}
              <div className="bg-white border border-slate-200 rounded-none p-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTabSwitch('curriculum')}
                  className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                    activeTab === 'curriculum'
                      ? 'bg-[#2E7D32] text-white'
                      : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
                  }`}
                >
                  {isBn ? 'পাঠ্যক্রম ও লেসন' : 'Curriculum & Lessons'}
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('live')}
                  className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                    activeTab === 'live'
                      ? 'bg-[#2E7D32] text-white'
                      : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
                  }`}
                >
                  {isBn ? 'লাইভ ভার্চুয়াল ক্লাস' : 'Live Virtual Classes'} (
                  {formatDigits(liveSessionsCount, lang)})
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('progress')}
                  className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                    activeTab === 'progress'
                      ? 'bg-[#2E7D32] text-white'
                      : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
                  }`}
                >
                  {isBn ? 'শিক্ষার্থীদের অগ্রগতি' : 'Student Progress'}
                </button>
              </div>

              {/* TAB 1: CURRICULUM & LESSONS */}
              {activeTab === 'curriculum' && (
                <div className="space-y-4">
                  {/* Add New Module Bar */}
                  <form
                    onSubmit={(e) => void handleCreateModule(e)}
                    className="bg-white border border-slate-200 rounded-none p-4 flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="text"
                      value={newModuleTitle}
                      onChange={(e) => setNewModuleTitle(e.target.value)}
                      placeholder={
                        isBn
                          ? 'নতুন অধ্যায় বা মডিউলের নাম লিখুন (যেমন: অধ্যায় ১ - বল ও গতি)...'
                          : 'Enter new module or chapter title...'
                      }
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {isBn ? '+ মডিউল যোগ করুন' : '+ Add Module'}
                    </button>
                  </form>

                  {/* Module Cards */}
                  {!selectedCourse.modules || selectedCourse.modules.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-none p-8 text-center text-sm text-slate-500">
                      {isBn
                        ? 'এই কোর্সে এখনো কোনো মডিউল যোগ করা হয়নি। উপরের ঘর থেকে প্রথম অধ্যায় যুক্ত করুন।'
                        : 'No modules added yet. Create the first module above to start adding lessons.'}
                    </div>
                  ) : (
                    selectedCourse.modules.map((mod, idx) => {
                      const draft = getLessonDraft(mod.id);
                      return (
                        <div
                          key={mod.id}
                          className="bg-white border border-slate-200 rounded-none overflow-hidden"
                        >
                          {/* Module Header */}
                          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="text-xs font-bold text-[#2E7D32] bg-[#EDF7EE] border border-[#C8E6C9] px-2 py-0.5 rounded-none">
                                {isBn
                                  ? `অধ্যায় ${formatDigits(idx + 1, lang)}`
                                  : `Module ${idx + 1}`}
                              </span>
                              <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 border rounded-none ${
                                  mod.isPublished
                                    ? 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {mod.isPublished
                                  ? isBn
                                    ? 'প্রকাশিত'
                                    : 'Published'
                                  : isBn
                                    ? 'ড্রাফট'
                                    : 'Draft'}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleToggleModulePublish(mod)}
                              className="px-3 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 rounded-none transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {mod.isPublished
                                ? isBn
                                  ? 'ড্রাফট করুন'
                                  : 'Set Draft'
                                : isBn
                                  ? 'মডিউল প্রকাশ করুন'
                                  : 'Publish Module'}
                            </button>
                          </div>

                          {/* Lessons List */}
                          <div className="p-4 space-y-3">
                            {mod.lessons && mod.lessons.length > 0 ? (
                              <div className="space-y-3">
                                {mod.lessons.map((lesson, lIdx) => (
                                  <div
                                    key={lesson.id}
                                    className="border border-slate-200 bg-white rounded-none p-3.5"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-xs font-bold text-slate-500">
                                            {formatDigits(lIdx + 1, lang)}.
                                          </span>
                                          <h4 className="text-sm font-semibold text-slate-900">
                                            {lesson.title}
                                          </h4>
                                          <span
                                            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 border rounded-none ${
                                              lesson.status === 'PUBLISHED'
                                                ? 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                                                : 'bg-amber-50 text-amber-800 border-amber-200'
                                            }`}
                                          >
                                            {lesson.status === 'PUBLISHED'
                                              ? isBn
                                                ? 'প্রকাশিত'
                                                : 'Published'
                                              : isBn
                                                ? 'ড্রাফট'
                                                : 'Draft'}
                                          </span>
                                        </div>

                                        {lesson.content && (
                                          <p className="text-xs text-slate-600 mt-1.5 whitespace-pre-line">
                                            {lesson.content.replace(/<[^>]*>?/gm, '')}
                                          </p>
                                        )}

                                        {lesson.videoUrl && (
                                          <div className="mt-2">
                                            <a
                                              href={lesson.videoUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E7D32] hover:underline"
                                            >
                                              <span>
                                                {isBn ? 'ভিডিও লেকচার দেখুন' : 'Watch Video Lecture'}
                                                {lesson.videoProvider &&
                                                lesson.videoProvider !== 'NONE'
                                                  ? ` (${lesson.videoProvider})`
                                                  : ''}
                                              </span>
                                            </a>
                                          </div>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={actionBusy}
                                          onClick={() => void handleToggleLessonPublish(lesson)}
                                          className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 rounded-none cursor-pointer disabled:opacity-50"
                                        >
                                          {lesson.status === 'PUBLISHED'
                                            ? isBn
                                              ? 'ড্রাফট'
                                              : 'Unpublish'
                                            : isBn
                                              ? 'প্রকাশ করুন'
                                              : 'Publish'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setUploadLessonId(lesson.id);
                                            setAttTitle('');
                                            setAttFile(null);
                                          }}
                                          className="px-2.5 py-1 text-xs font-semibold border border-[#C8E6C9] bg-[#EDF7EE] hover:bg-[#DCEDD9] text-[#1B5E20] rounded-none cursor-pointer"
                                        >
                                          {isBn ? '+ ফাইল যুক্ত করুন' : '+ Attach File'}
                                        </button>
                                      </div>
                                    </div>

                                    {/* Attachments List */}
                                    {lesson.attachments && lesson.attachments.length > 0 && (
                                      <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
                                        {lesson.attachments.map((att) => {
                                          const isBusy = downloadingAttId === att.id;
                                          const canPreview =
                                            att.mimeType === 'application/pdf' ||
                                            att.mimeType.startsWith('image/');
                                          return (
                                            <div
                                              key={att.id}
                                              className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-3 py-2 text-xs rounded-none"
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                <FileTextIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
                                                <div className="truncate">
                                                  <span className="font-semibold text-slate-800">
                                                    {att.title}
                                                  </span>
                                                  <span className="text-slate-500 ml-2">
                                                    ({att.fileName} ·{' '}
                                                    {formatFileSize(att.fileSizeBytes, lang)})
                                                  </span>
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-1.5 shrink-0">
                                                {canPreview && (
                                                  <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                      void handleOpenAttachment(att, false)
                                                    }
                                                    className="px-2.5 py-1 bg-[#2E7D32] hover:bg-[#256628] text-white font-semibold rounded-none cursor-pointer disabled:opacity-50"
                                                  >
                                                    {isBusy
                                                      ? isBn
                                                        ? 'খুলছে...'
                                                        : 'Opening...'
                                                      : isBn
                                                        ? 'দেখুন'
                                                        : 'View'}
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  disabled={isBusy}
                                                  onClick={() =>
                                                    void handleOpenAttachment(att, true)
                                                  }
                                                  className="px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-none cursor-pointer disabled:opacity-50"
                                                >
                                                  {isBn ? 'ডাউনলোড' : 'Download'}
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">
                                {isBn
                                  ? 'এই অধ্যায়ে এখনো কোনো লেসন যোগ করা হয়নি।'
                                  : 'No lessons added to this module yet.'}
                              </p>
                            )}

                            {/* Inline Add Lesson Form (per-module isolated state) */}
                            {(() => {
                              const liveVideoErr = draft.videoUrl.trim()
                                ? validateVideoHost(draft.videoUrl)
                                : null;
                              return (
                                <form
                                  onSubmit={(e) => void handleCreateLesson(e, mod.id)}
                                  className="border border-dashed border-slate-300 bg-slate-50/70 p-3.5 rounded-none space-y-2.5"
                                >
                                  <div className="text-xs font-bold text-slate-700">
                                    {isBn ? '+ নতুন লেসন যোগ করুন' : '+ Add New Lesson'}
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    <input
                                      type="text"
                                      value={draft.title}
                                      onChange={(e) =>
                                        updateLessonDraft(mod.id, { title: e.target.value })
                                      }
                                      placeholder={isBn ? 'লেসনের শিরোনাম *' : 'Lesson title *'}
                                      className="px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                                      required
                                    />
                                    <input
                                      type="url"
                                      value={draft.videoUrl}
                                      onChange={(e) =>
                                        updateLessonDraft(mod.id, { videoUrl: e.target.value })
                                      }
                                      placeholder={
                                        isBn
                                          ? 'ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)'
                                          : 'Video URL (YouTube, Vimeo, Google Drive only)'
                                      }
                                      className={`px-3 py-2 border bg-white rounded-none text-xs focus:outline-none ${
                                        liveVideoErr
                                          ? 'border-red-400 focus:border-red-500'
                                          : 'border-slate-300 focus:border-[#2E7D32]'
                                      }`}
                                    />
                                  </div>
                                  {liveVideoErr && (
                                    <div className="flex items-center gap-1.5 text-xs text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-none">
                                      <AlertTriangleIcon className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                      <span>{liveVideoErr}</span>
                                    </div>
                                  )}
                                  <textarea
                                    rows={2}
                                    value={draft.content}
                                    onChange={(e) =>
                                      updateLessonDraft(mod.id, { content: e.target.value })
                                    }
                                    placeholder={
                                      isBn
                                        ? 'লেসনের নোট বা বিস্তারিত বর্ণনা (ঐচ্ছিক)...'
                                        : 'Lesson notes or summary (optional)...'
                                    }
                                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                                  />
                                  <div className="flex justify-end">
                                    <button
                                      type="submit"
                                      disabled={actionBusy || Boolean(liveVideoErr)}
                                      className="px-4 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                                    >
                                      {isBn ? 'লেসন সংরক্ষণ করুন' : 'Save Lesson'}
                                    </button>
                                  </div>
                                </form>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: LIVE VIRTUAL CLASSES */}
              {activeTab === 'live' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => void handleCreateLiveSession(e)}
                    className="bg-white border border-slate-200 rounded-none p-5 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-slate-900">
                      {isBn ? 'নতুন লাইভ ক্লাস শিডিউল করুন' : 'Schedule New Live Virtual Class'}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isBn ? 'ক্লাসের শিরোনাম *' : 'Session Title *'}
                        </label>
                        <input
                          type="text"
                          value={liveTitle}
                          onChange={(e) => setLiveTitle(e.target.value)}
                          placeholder={
                            isBn ? 'যেমন: অধ্যায় ৩ প্রশ্নোত্তর লাইভ' : 'e.g. Chapter 3 Q&A Live'
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isBn
                            ? 'মিটিং লিঙ্ক (Zoom / Meet / Teams) *'
                            : 'Meeting URL (Zoom / Meet / Teams) *'}
                        </label>
                        <input
                          type="url"
                          value={liveUrl}
                          onChange={(e) => setLiveUrl(e.target.value)}
                          placeholder="https://meet.google.com/..."
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isBn ? 'শুরুর সময় (ঢাকা সময়) *' : 'Start Time (Asia/Dhaka) *'}
                        </label>
                        <input
                          type="datetime-local"
                          value={liveStart}
                          onChange={(e) => setLiveStart(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isBn ? 'শেষের সময় (ঢাকা সময়) *' : 'End Time (Asia/Dhaka) *'}
                        </label>
                        <input
                          type="datetime-local"
                          value={liveEnd}
                          onChange={(e) => setLiveEnd(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                      <div className="w-full sm:w-64">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isBn ? 'পাসকোড (ঐচ্ছিক)' : 'Meeting Passcode (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={livePass}
                          onChange={(e) => setLivePass(e.target.value)}
                          placeholder={isBn ? 'যেমন: 123456' : 'e.g. 123456'}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                      >
                        {isBn ? '+ লাইভ ক্লাস শিডিউল করুন' : '+ Schedule Live Class'}
                      </button>
                    </div>
                  </form>

                  {/* Scheduled Live Sessions List */}
                  <div className="bg-white border border-slate-200 rounded-none overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        {isBn ? 'নির্ধারিত লাইভ সেশন তালিকা' : 'Scheduled Live Sessions'}
                      </h3>
                    </div>

                    {!selectedCourse.liveSessions || selectedCourse.liveSessions.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        {isBn
                          ? 'এখনো কোনো লাইভ ক্লাস শিডিউল করা হয়নি।'
                          : 'No live sessions scheduled for this course yet.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {selectedCourse.liveSessions.map((session) => (
                          <div
                            key={session.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-sm text-slate-900">
                                  {session.title}
                                </span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#EDF7EE] text-[#1B5E20] border border-[#C8E6C9] rounded-none">
                                  {session.provider}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                {formatDhakaDateTime(session.scheduledStartTime, lang)} —{' '}
                                {formatDhakaDateTime(session.scheduledEndTime, lang)}
                              </p>
                              {session.meetingPassword && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {isBn ? 'পাসকোড: ' : 'Passcode: '}
                                  <span className="font-mono font-semibold text-slate-700">
                                    {session.meetingPassword}
                                  </span>
                                </p>
                              )}
                            </div>

                            {session.meetingUrl ? (
                              <a
                                href={session.meetingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none shrink-0 text-center"
                              >
                                {isBn ? 'ক্লাসে যোগ দিন' : 'Join Meeting'}
                              </a>
                            ) : (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium rounded-none shrink-0">
                                <LockIcon className="w-3.5 h-3.5 text-slate-500" />
                                <span>
                                  {isBn
                                    ? 'শুরুর ৩০ মিনিট আগে লিঙ্ক উন্মুক্ত হবে'
                                    : 'Link opens 30 mins before start'}
                                </span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: SECTION PROGRESS DASHBOARD */}
              {activeTab === 'progress' && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={progressLoading}
                      onClick={() => void loadProgress(selectedCourse.id)}
                      className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                    >
                      {progressLoading
                        ? isBn
                          ? 'লোড হচ্ছে...'
                          : 'Loading...'
                        : isBn
                          ? 'অগ্রগতি রিফ্রেশ করুন'
                          : 'Refresh Progress'}
                    </button>
                  </div>

                  {progressLoading ? (
                    <div className="bg-white border border-slate-200 rounded-none p-8 text-center text-sm text-slate-500">
                      {isBn ? 'শিক্ষার্থীদের অগ্রগতি লোড হচ্ছে...' : 'Loading student progress...'}
                    </div>
                  ) : !progressData ? (
                    <div className="bg-white border border-slate-200 rounded-none p-8 text-center text-sm text-slate-500">
                      {isBn
                        ? 'এই কোর্সের প্রগ্রেস ডেটা পাওয়া যায়নি।'
                        : 'No progress data available for this course.'}
                    </div>
                  ) : (
                    <>
                      {/* Summary KPI Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-white border border-slate-200 rounded-none p-4">
                          <div className="text-xs font-semibold text-slate-500 uppercase">
                            {isBn ? 'সক্রিয় শিক্ষার্থী' : 'Enrolled Students'}
                          </div>
                          <div className="text-2xl font-bold text-slate-900 mt-1">
                            {formatDigits(progressData.enrolledStudentsCount ?? 0, lang)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {isBn ? 'শাখা: ' : 'Section: '}
                            {progressData.sectionName}
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-none p-4">
                          <div className="text-xs font-semibold text-slate-500 uppercase">
                            {isBn ? 'প্রকাশিত লেসন' : 'Published Lessons'}
                          </div>
                          <div className="text-2xl font-bold text-slate-900 mt-1">
                            {formatDigits(progressData.totalLessons ?? 0, lang)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {isBn
                              ? 'শুধুমাত্র প্রকাশিত অধ্যায় ও লেসন গণনা করা হয়'
                              : 'Counts published modules & lessons only'}
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-none p-4">
                          <div className="text-xs font-semibold text-slate-500 uppercase">
                            {isBn ? 'গড় সমাপ্তি হার' : 'Average Completion'}
                          </div>
                          <div className="text-2xl font-bold text-[#2E7D32] mt-1">
                            {formatDigits(averageCompletionPercent, lang)}%
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 mt-2">
                            <div
                              className="h-full bg-[#2E7D32]"
                              style={{ width: `${Math.min(100, averageCompletionPercent)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Per-Student Progress Table */}
                      <div className="bg-white border border-slate-200 rounded-none overflow-hidden">
                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                            {isBn
                              ? 'শিক্ষার্থীভিত্তিক অগ্রগতি তালিকা'
                              : 'Per-Student Completion Breakdown'}
                          </h3>
                        </div>

                        {progressData.students.length === 0 ? (
                          <div className="p-8 text-center text-sm text-slate-500">
                            {isBn
                              ? 'এই শাখায় এখনো কোনো সক্রিয় শিক্ষার্থী ভর্তি নেই।'
                              : 'No active students enrolled in this section yet.'}
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                                  <th className="py-2.5 px-4 font-bold">{isBn ? 'রোল' : 'Roll'}</th>
                                  <th className="py-2.5 px-4 font-bold">
                                    {isBn ? 'শিক্ষার্থী' : 'Student'}
                                  </th>
                                  <th className="py-2.5 px-4 font-bold">
                                    {isBn ? 'সম্পন্ন লেসন' : 'Completed'}
                                  </th>
                                  <th className="py-2.5 px-4 font-bold">
                                    {isBn ? 'অগ্রগতি' : 'Progress'}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {progressData.students.map((stu) => (
                                  <tr key={stu.studentId} className="hover:bg-slate-50">
                                    <td className="py-2.5 px-4 font-mono text-slate-700">
                                      {stu.rollNumber ? formatDigits(stu.rollNumber, lang) : '—'}
                                    </td>
                                    <td className="py-2.5 px-4">
                                      <div className="font-semibold text-slate-900">
                                        {getBilingualLabel(stu, lang) || stu.studentCode}
                                      </div>
                                      <div className="text-[11px] text-slate-500 font-mono">
                                        {stu.studentCode}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4 font-semibold text-slate-700">
                                      {formatDigits(stu.completedLessons, lang)} /{' '}
                                      {formatDigits(stu.totalLessons, lang)}
                                    </td>
                                    <td className="py-2.5 px-4 w-48">
                                      <div className="flex items-center gap-2">
                                        <div className="flex-1 h-2 bg-slate-100 border border-slate-200">
                                          <div
                                            className="h-full bg-[#2E7D32]"
                                            style={{
                                              width: `${Math.min(100, stu.completionPercentage)}%`,
                                            }}
                                          />
                                        </div>
                                        <span className="font-bold text-slate-800 w-10 text-right">
                                          {formatDigits(stu.completionPercentage, lang)}%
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
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Course Modal */}
      {showCourseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {isBn ? 'নতুন কোর্স তৈরি করুন' : 'Create New LMS Course'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCourseModal(false)}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateCourse(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'কোর্সের শিরোনাম *' : 'Course Title *'}
                </label>
                <input
                  type="text"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder={isBn ? 'যেমন: নবম শ্রেণি — পদার্থবিজ্ঞান' : 'e.g. Class 9 — Physics'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'সংক্ষিপ্ত বর্ণনা (ঐচ্ছিক)' : 'Description (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'শিক্ষাবর্ষ *' : 'Academic Year *'}
                  </label>
                  <select
                    value={courseYearId}
                    onChange={(e) => setCourseYearId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{isBn ? 'নির্বাচন করুন' : 'Select year'}</option>
                    {years.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'শ্রেণি / স্তর *' : 'Class / Level *'}
                  </label>
                  <select
                    value={courseLevelId}
                    onChange={(e) => {
                      setCourseLevelId(e.target.value);
                      setCourseSectionId('');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{isBn ? 'নির্বাচন করুন' : 'Select class'}</option>
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {getBilingualLabel(l, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'শাখা *' : 'Section *'}
                  </label>
                  <select
                    value={courseSectionId}
                    onChange={(e) => setCourseSectionId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">
                      {filteredSections.length === 0
                        ? isBn
                          ? 'আগে শ্রেণি নির্বাচন করুন'
                          : 'Select class first'
                        : isBn
                          ? 'শাখা নির্বাচন করুন'
                          : 'Select section'}
                    </option>
                    {filteredSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'বিষয় *' : 'Subject *'}
                  </label>
                  <select
                    value={courseSubjectId}
                    onChange={(e) => setCourseSubjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{isBn ? 'নির্বাচন করুন' : 'Select subject'}</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {getBilingualLabel(sub, lang)}
                        {sub.code ? ` (${sub.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'দায়িত্বপ্রাপ্ত শিক্ষক *' : 'Assigned Instructor *'}
                </label>
                <select
                  value={courseTeacherId}
                  onChange={(e) => setCourseTeacherId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                >
                  <option value="">{isBn ? 'শিক্ষক নির্বাচন করুন' : 'Select instructor'}</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {getBilingualLabel(t, lang)}
                      {t.designation ? ` — ${t.designation}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCourseModal(false)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {actionBusy
                    ? isBn
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Creating...'
                    : isBn
                      ? 'কোর্স তৈরি করুন'
                      : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Attachment Modal */}
      {uploadLessonId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {isBn ? 'লেসনে ফাইল যুক্ত করুন' : 'Attach Lesson Material'}
              </h3>
              <button
                type="button"
                onClick={() => setUploadLessonId(null)}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleUploadAttachment(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'ফাইলের শিরোনাম *' : 'Material Title *'}
                </label>
                <input
                  type="text"
                  value={attTitle}
                  onChange={(e) => setAttTitle(e.target.value)}
                  placeholder={
                    isBn ? 'যেমন: অধ্যায় ১ লেকচার শিট (PDF)' : 'e.g. Chapter 1 Lecture Sheet'
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn
                    ? 'ফাইল নির্বাচন করুন (PDF, ছবি, Office — সর্বোচ্চ ১৫ MB) *'
                    : 'Choose File (PDF, Image, Office — max 15 MB) *'}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
                  onChange={(e) => setAttFile(e.target.files?.[0] ?? null)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-none text-xs bg-white"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {isBn
                    ? 'ফাইল স্বয়ংক্রিয়ভাবে যাচাই ও কমপ্রেস হয়ে Cloudflare R2 স্টোরেজে সংরক্ষিত হবে।'
                    : 'Files are verified, auto-compressed, and stored securely in Cloudflare R2.'}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadLessonId(null)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={actionBusy || !attFile}
                  className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {actionBusy
                    ? isBn
                      ? 'আপলোড হচ্ছে...'
                      : 'Uploading...'
                    : isBn
                      ? 'আপলোড করুন'
                      : 'Upload Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-Page Attachment Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">{previewFile.title}</h3>
                <p className="text-[11px] text-slate-500 truncate">{previewFile.fileName}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewFile.blobUrl}
                  download={previewFile.fileName}
                  className="px-3.5 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none"
                >
                  {isBn ? 'ডাউনলোড' : 'Download'}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewFile.blobUrl);
                    setPreviewFile(null);
                  }}
                  className="p-1.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded-none cursor-pointer"
                  aria-label="Close preview"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-2">
              {previewFile.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewFile.blobUrl}
                  title={previewFile.title}
                  className="w-full h-full bg-white border border-slate-200"
                />
              ) : (
                <img
                  src={previewFile.blobUrl}
                  alt={previewFile.title}
                  className="max-w-full max-h-full object-contain bg-white border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
