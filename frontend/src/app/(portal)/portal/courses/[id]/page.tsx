'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { SafeHtml } from '@/components/ui/safe-html';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { usePortalChild } from '@/lib/portal/portal-child-context';

interface LessonAttachment {
  id: string;
  fileName: string;
  sizeBytes: number;
}

interface Lesson {
  id: string;
  title: string;
  order: number;
  isPublished: boolean;
  releaseDate?: string | null;
  content: string;
  videoUrl?: string | null;
  attachments: LessonAttachment[];
  isCompleted: boolean;
}

interface CourseModule {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

interface AssignmentItem {
  id: string;
  title: string;
  dueDate: string;
  maxPoints: number;
  rubric: { criterion: string; maxScore: number }[];
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  obtainedScore?: number | null;
  teacherFeedback?: string | null;
}

interface QnaReply {
  id: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  text: string;
}

interface QnaQuestion {
  id: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  title?: string | undefined;
  text: string;
  isModerated: boolean;
  replies: QnaReply[];
}

interface LiveSessionBanner {
  id: string;
  title: string;
  startTime: string;
  meetingUrl: string;
}

interface RawCourseDetail {
  id: string;
  title: string;
  modules?: Array<{
    id: string;
    title: string;
    orderIndex: number;
    lessons?: Array<{
      id: string;
      title: string;
      orderIndex: number;
      status: string;
      releaseDate?: string | null;
      content?: string | null;
      videoUrl?: string | null;
      attachments?: Array<{
        id: string;
        fileName: string;
        fileSizeBytes: number;
      }>;
    }>;
  }>;
  assignments?: Array<{
    id: string;
    title: string;
    dueDate: string;
    totalPoints: number;
    rubricCriteria?: Array<{
      title?: string;
      criterion?: string;
      maxPoints?: number;
      maxScore?: number;
    }> | null;
  }>;
  liveSessions?: Array<{
    id: string;
    title: string;
    scheduledStartTime: string;
    meetingUrl?: string | null;
    isLinkAvailable?: boolean;
  }>;
}

interface RawProgressResponse {
  lessons?: Array<{
    lessonId: string;
    status: string;
  }>;
}

interface RawAssignmentDetail {
  id: string;
  gradesReleased?: boolean;
  submissions?: Array<{
    studentId?: string;
    status?: string;
    gradePoints?: number | null;
    feedback?: string | null;
  }>;
}

interface RawDiscussionQuestion {
  id: string;
  authorName: string;
  authorRole: string;
  title?: string;
  content: string;
  status?: string;
  createdAt: string;
  replies?: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    content: string;
    createdAt: string;
  }>;
}

function formatDateBn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Allowlisted video provider helper
function renderSanitizedVideo(url?: string | null) {
  if (!url) return null;

  const isYouTube = url.includes('youtube.com') || url.includes('youtu.be');
  const isVimeo = url.includes('vimeo.com');

  if (!isYouTube && !isVimeo) {
    return (
      <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex items-center gap-2">
        <span>
          ⚠️ ভিডিও লিংকটি অনুমোদিত প্রদানকারী (YouTube / Vimeo) নয়। সুরক্ষাজনিত কারণে ভিডিও লোড করা
          হয়নি।
        </span>
      </div>
    );
  }

  let embedUrl = url;
  if (isYouTube) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    const videoId = match && match[2] && match[2].length === 11 ? match[2] : null;
    if (videoId) {
      embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
    }
  }

  return (
    <div className="aspect-video w-full rounded-xl overflow-hidden bg-black/90 shadow-xs mb-4">
      <iframe
        src={embedUrl}
        title="Course Video"
        className="w-full h-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        sandbox="allow-scripts allow-same-origin allow-presentation"
      />
    </div>
  );
}

export default function StudentCoursePlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const courseId = resolvedParams.id;
  const { activeChild, isGuardian, isLoading: isChildLoading } = usePortalChild();

  const [activeTab, setActiveTab] = useState<'content' | 'assignments' | 'discussion'>('content');
  const [courseTitle, setCourseTitle] = useState<string>('');
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [liveSession, setLiveSession] = useState<LiveSessionBanner | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [questions, setQuestions] = useState<QnaQuestion[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMarkingComplete, setIsMarkingComplete] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null);

  const [newQuestionText, setNewQuestionText] = useState('');
  const [isPostingQuestion, setIsPostingQuestion] = useState(false);
  const [qnaNotice, setQnaNotice] = useState<string | null>(null);
  const [qnaError, setQnaError] = useState<string | null>(null);

  const loadCourseData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const progressQuery =
        isGuardian && activeChild?.id ? `?studentId=${encodeURIComponent(activeChild.id)}` : '';

      const [courseData, progressData, discussionsData] = await Promise.all([
        apiClient.get<RawCourseDetail>(`/api/v1/lms/courses/${courseId}`),
        apiClient
          .get<RawProgressResponse>(`/api/v1/lms/courses/${courseId}/progress${progressQuery}`)
          .catch(() => null),
        apiClient
          .get<RawDiscussionQuestion[]>(`/api/v1/lms/courses/${courseId}/discussions`)
          .catch(() => []),
      ]);

      setCourseTitle(courseData.title || '');

      const completedSet = new Set(
        (progressData?.lessons ?? [])
          .filter((l) => l.status === 'COMPLETED')
          .map((l) => l.lessonId),
      );

      const mappedModules: CourseModule[] = (courseData.modules ?? []).map((mod) => ({
        id: mod.id,
        title: mod.title,
        order: mod.orderIndex,
        lessons: (mod.lessons ?? []).map((les) => ({
          id: les.id,
          title: les.title,
          order: les.orderIndex,
          isPublished: les.status === 'PUBLISHED',
          releaseDate: les.releaseDate ?? null,
          content: les.content || '<p>এই পাঠে কোনো লিখিত বিবরণ যুক্ত করা হয়নি।</p>',
          videoUrl: les.videoUrl ?? null,
          attachments: (les.attachments ?? []).map((att) => ({
            id: att.id,
            fileName: att.fileName,
            sizeBytes: att.fileSizeBytes,
          })),
          isCompleted: completedSet.has(les.id),
        })),
      }));

      setModules(mappedModules);

      const firstPublished = mappedModules.flatMap((m) => m.lessons).find((l) => l.isPublished);
      setSelectedLessonId((prev) => {
        const stillExists = mappedModules.some((m) => m.lessons.some((l) => l.id === prev));
        return stillExists ? prev : (firstPublished?.id ?? '');
      });

      const activeLive = (courseData.liveSessions ?? []).find(
        (ls) => ls.isLinkAvailable && Boolean(ls.meetingUrl),
      );
      setLiveSession(
        activeLive && activeLive.meetingUrl
          ? {
              id: activeLive.id,
              title: activeLive.title,
              startTime: formatDateBn(activeLive.scheduledStartTime),
              meetingUrl: activeLive.meetingUrl,
            }
          : null,
      );

      // Enrich assignments with submission status via GET /lms/assignments/:id
      const rawAssignments = courseData.assignments ?? [];
      const enrichedAssignments = await Promise.all(
        rawAssignments.map(async (asg): Promise<AssignmentItem> => {
          const detail = await apiClient
            .get<RawAssignmentDetail>(`/api/v1/lms/assignments/${asg.id}`)
            .catch(() => null);

          const submission =
            detail?.submissions?.find((s) =>
              isGuardian && activeChild?.id ? s.studentId === activeChild.id : true,
            ) ?? detail?.submissions?.[0];

          const status: AssignmentItem['status'] =
            submission?.status === 'GRADED'
              ? 'GRADED'
              : submission?.status === 'SUBMITTED'
                ? 'SUBMITTED'
                : 'PENDING';

          const rubric = Array.isArray(asg.rubricCriteria)
            ? asg.rubricCriteria.map((r) => ({
                criterion: r.title || r.criterion || 'মূল্যায়ন মানদণ্ড',
                maxScore: r.maxPoints ?? r.maxScore ?? 0,
              }))
            : [];

          return {
            id: asg.id,
            title: asg.title,
            dueDate: formatDateBn(asg.dueDate),
            maxPoints: asg.totalPoints,
            rubric,
            status,
            obtainedScore: submission?.gradePoints ?? null,
            teacherFeedback: submission?.feedback ?? null,
          };
        }),
      );
      setAssignments(enrichedAssignments);

      const mappedQuestions: QnaQuestion[] = (
        Array.isArray(discussionsData) ? discussionsData : []
      ).map((q) => ({
        id: q.id,
        authorName: q.authorName,
        authorRole: q.authorRole,
        createdAt: formatDateBn(q.createdAt),
        title: q.title,
        text: q.content,
        isModerated: q.status === 'APPROVED',
        replies: (q.replies ?? []).map((r) => ({
          id: r.id,
          authorName: r.authorName,
          authorRole: r.authorRole,
          createdAt: formatDateBn(r.createdAt),
          text: r.content,
        })),
      }));
      setQuestions(mappedQuestions);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : 'কোর্সের তথ্য লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [activeChild?.id, courseId, isGuardian]);

  useEffect(() => {
    if (!isChildLoading) {
      void loadCourseData();
    }
  }, [isChildLoading, loadCourseData]);

  const currentLesson = modules.flatMap((m) => m.lessons).find((l) => l.id === selectedLessonId);

  const handleMarkComplete = async (lessonId: string) => {
    setActionError(null);
    setIsMarkingComplete(true);
    try {
      await apiClient.post(`/api/v1/lms/lessons/${lessonId}/progress`, {});
      setModules((prev) =>
        prev.map((mod) => ({
          ...mod,
          lessons: mod.lessons.map((les) =>
            les.id === lessonId ? { ...les, isCompleted: true } : les,
          ),
        })),
      );
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'পাঠের অগ্রগতি সংরক্ষণ করা সম্ভব হয়নি।',
      );
    } finally {
      setIsMarkingComplete(false);
    }
  };

  const handleDownloadAttachment = async (attachmentId: string) => {
    setActionError(null);
    setDownloadingAttachmentId(attachmentId);
    try {
      const res = await apiClient.get<{ token: string; expiresAt: number }>(
        `/api/v1/lms/attachments/${attachmentId}/download-token`,
      );
      const downloadUrl = `/api/v1/lms/attachments/${attachmentId}/download?token=${encodeURIComponent(
        res.token,
      )}`;
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'ডাউনলোড লিংক তৈরি করা সম্ভব হয়নি।',
      );
    } finally {
      setDownloadingAttachmentId(null);
    }
  };

  const handlePostQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;

    setIsPostingQuestion(true);
    setQnaError(null);
    setQnaNotice(null);

    try {
      const title = trimmed.split('\n')[0]?.slice(0, 120) || trimmed.slice(0, 120);
      const created = await apiClient.post<RawDiscussionQuestion>(
        `/api/v1/lms/courses/${courseId}/discussions`,
        {
          title,
          content: trimmed,
          ...(selectedLessonId ? { lessonId: selectedLessonId } : {}),
        },
      );

      const newQ: QnaQuestion = {
        id: created.id,
        authorName: created.authorName,
        authorRole: created.authorRole,
        createdAt: formatDateBn(created.createdAt),
        title: created.title,
        text: created.content,
        isModerated: created.status === 'APPROVED',
        replies: [],
      };

      setQuestions((prev) => [newQ, ...prev]);
      setNewQuestionText('');
      setQnaNotice('আপনার প্রশ্নটি সাবমিট হয়েছে এবং মডারেশন ফিল্টার উত্তীর্ণ হয়ে আলোচনায় যুক্ত হয়েছে।');
    } catch (err) {
      setQnaError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'প্রশ্নটি পোস্ট করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      );
    } finally {
      setIsPostingQuestion(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto pb-16">
        <div className="flex items-center justify-between">
          <Link
            href="/portal/courses"
            className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1"
          >
            ← সকল কোর্সে ফিরে যান
          </Link>
        </div>
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
          কোর্সের পাঠপরিক্রমা লোড হচ্ছে...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto pb-16">
        <div className="flex items-center justify-between">
          <Link
            href="/portal/courses"
            className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1"
          >
            ← সকল কোর্সে ফিরে যান
          </Link>
        </div>
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <Button size="sm" onClick={() => void loadCourseData()}>
            আবার চেষ্টা করুন
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Breadcrumb & Course Title */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/portal/courses"
          className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1"
        >
          ← সকল কোর্সে ফিরে যান
        </Link>
        <span className="text-xs text-slate-500 font-medium">
          {courseTitle ? `${courseTitle} (${courseId})` : `কোর্স আইডি: ${courseId}`}
        </span>
      </div>

      {/* Live Class Notice (Visible only near session time) */}
      {liveSession && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping mt-1 shrink-0"></span>
            <div>
              <h2 className="text-sm font-bold text-rose-950">
                🔴 লাইভ ক্লাস সেশন চলমান / আসন্ন: {liveSession.title}
              </h2>
              <p className="text-xs text-rose-800 mt-0.5">
                নির্ধারিত সময়: {liveSession.startTime} (শুধুমাত্র নিবন্ধিত শিক্ষার্থী ও অভিভাবকদের জন্য
                উন্মুক্ত)
              </p>
            </div>
          </div>
          <a
            href={liveSession.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-none transition-all shadow-xs shrink-0"
          >
            সরাসরি ক্লাসে যোগ দিন ➔
          </a>
        </div>
      )}

      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium">
          ⚠️ {actionError}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('content')}
          className={`px-5 py-2.5 text-sm font-bold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'content'
              ? 'border-brand-primary text-brand-primary bg-brand-primary/5 rounded-t-xl'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          📖 পাঠপরিক্রমা ও লেকচার (Lessons)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`px-5 py-2.5 text-sm font-bold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'assignments'
              ? 'border-brand-primary text-brand-primary bg-brand-primary/5 rounded-t-xl'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          📝 অ্যাসাইনমেন্ট ও মূল্যায়ন ({assignments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('discussion')}
          className={`px-5 py-2.5 text-sm font-bold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'discussion'
              ? 'border-brand-primary text-brand-primary bg-brand-primary/5 rounded-t-xl'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          💬 প্রশ্ন ও উত্তর ফোরাম (Q&A)
        </button>
      </div>

      {/* TAB 1: CONTENT / LESSON PLAYER */}
      {activeTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Modules & Lessons Navigation */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">কোর্স সূচিপত্র</h2>
              {modules.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  এই কোর্সে এখনো কোনো মডিউল প্রকাশিত হয়নি।
                </p>
              ) : (
                <div className="space-y-4">
                  {modules.map((mod) => (
                    <div key={mod.id} className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-700 bg-slate-100 p-2 rounded-lg">
                        {mod.title}
                      </h3>
                      <div className="space-y-1 pl-2">
                        {mod.lessons.length === 0 ? (
                          <p className="text-[11px] text-slate-400 py-1 px-2">কোনো পাঠ নেই</p>
                        ) : (
                          mod.lessons.map((les) => {
                            const isSelected = les.id === selectedLessonId;
                            return (
                              <button
                                key={les.id}
                                type="button"
                                disabled={!les.isPublished}
                                onClick={() => setSelectedLessonId(les.id)}
                                className={`w-full text-left p-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-between ${
                                  !les.isPublished
                                    ? 'opacity-50 cursor-not-allowed bg-slate-50 text-slate-400'
                                    : isSelected
                                      ? 'bg-brand-primary text-white font-bold shadow-xs'
                                      : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <span className="truncate pr-2">
                                  {les.isCompleted ? '✓ ' : '○ '}
                                  {les.title}
                                </span>
                                {!les.isPublished && (
                                  <span className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                                    আনপাবলিশড
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Main Lesson Player */}
          <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
            {currentLesson ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">{currentLesson.title}</h1>
                    <span className="text-xs text-slate-500">
                      অবস্থা: {currentLesson.isCompleted ? 'সম্পূর্ণ করা হয়েছে' : 'অধ্যয়নরত'}
                    </span>
                  </div>

                  {!isGuardian && (
                    <Button
                      size="sm"
                      variant={currentLesson.isCompleted ? 'secondary' : 'primary'}
                      disabled={currentLesson.isCompleted || isMarkingComplete}
                      onClick={() => void handleMarkComplete(currentLesson.id)}
                    >
                      {currentLesson.isCompleted
                        ? '✓ পাঠ সম্পূর্ণ'
                        : isMarkingComplete
                          ? 'সংরক্ষণ হচ্ছে...'
                          : 'পাঠ সম্পূর্ণ হিসেবে চিহ্নিত করুন'}
                    </Button>
                  )}
                </div>

                {/* Sanitized Video Embed (Allowlisted hosts only) */}
                {currentLesson.videoUrl && renderSanitizedVideo(currentLesson.videoUrl)}

                {/* Sanitized Limited Rich Text */}
                <div className="prose prose-sm max-w-none text-slate-800 leading-relaxed">
                  <SafeHtml html={currentLesson.content} />
                </div>

                {/* Secure File Attachments */}
                {currentLesson.attachments.length > 0 && (
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-800 mb-2">
                      সংযুক্ত পাঠ্যসামগ্রী (Attachments):
                    </h4>
                    <div className="space-y-2">
                      {currentLesson.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span>📄</span>
                            <span className="font-semibold text-slate-900">{att.fileName}</span>
                            <span className="text-slate-400">
                              ({(att.sizeBytes / (1024 * 1024)).toFixed(2)} MB)
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={downloadingAttachmentId === att.id}
                            onClick={() => void handleDownloadAttachment(att.id)}
                            className="px-3 py-1 bg-brand-primary text-white rounded-lg font-bold hover:bg-brand-primary/90 text-xs disabled:opacity-50"
                          >
                            {downloadingAttachmentId === att.id
                              ? 'প্রস্তুত হচ্ছে...'
                              : 'ডাউনলোড (Signed URL)'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-12 text-center text-slate-400">
                পড়ার জন্য বাম পাশ থেকে একটি পাঠ নির্বাচন করুন।
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 mb-1">কোর্স অ্যাসাইনমেন্ট ও মূল্যায়ন</h2>
            <p className="text-xs text-slate-500">
              হোমওয়ার্ক মডিউলের সাথে সংযুক্ত রুব্রিক্স এবং প্রাপ্ত নম্বর।
            </p>
          </div>

          {assignments.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-sm">
              এই কোর্সে এখনো কোনো অ্যাসাইনমেন্ট প্রকাশিত হয়নি।
            </div>
          ) : (
            <div className="space-y-4">
              {assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{asg.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        জমা দেওয়ার শেষ সময়: {asg.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          asg.status === 'GRADED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : asg.status === 'SUBMITTED'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {asg.status === 'GRADED'
                          ? asg.obtainedScore !== null && asg.obtainedScore !== undefined
                            ? `মূল্যায়িত (${asg.obtainedScore}/${asg.maxPoints})`
                            : 'মূল্যায়িত (নম্বর অপেক্ষমাণ)'
                          : asg.status === 'SUBMITTED'
                            ? 'মূল্যায়ন অপেক্ষমাণ'
                            : 'বাকি আছে'}
                      </span>
                    </div>
                  </div>

                  {/* Rubrics */}
                  {asg.rubric.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 mb-2">
                        মূল্যায়ন রুব্রিক্স (Rubrics):
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {asg.rubric.map((r, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between items-center"
                          >
                            <span className="text-slate-700">{r.criterion}</span>
                            <span className="font-bold text-slate-900">{r.maxScore} নম্বর</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Teacher Feedback if Graded */}
                  {asg.teacherFeedback && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                      <strong>শিক্ষকের মন্তব্য:</strong> {asg.teacherFeedback}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DISCUSSION Q&A */}
      {activeTab === 'discussion' && (
        <div className="space-y-6">
          {/* Anti-DM & Moderation Safeguard Banner */}
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl text-xs text-purple-950 flex items-start gap-3">
            <span className="text-lg">🛡️</span>
            <div>
              <strong className="block font-bold mb-0.5">সুরক্ষিত কোর্স প্রশ্নোত্তর ফোরাম</strong>
              শিক্ষার্থীদের মধ্যে সরাসরি কোনো ব্যক্তিগত মেসেজিং (DM) অনুমোদিত নয়। সকল প্রশ্ন ও আলোচনা
              সার্বজনীন, ফিল্টারকৃত এবং শিক্ষকদের দ্বারা সার্বক্ষণিক মডারেটেড।
            </div>
          </div>

          {qnaNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium">
              ✓ {qnaNotice}
            </div>
          )}

          {qnaError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium">
              ⚠️ {qnaError}
            </div>
          )}

          {/* Ask Question Box */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">নতুন প্রশ্ন জিজ্ঞাসা করুন</h3>
            <form onSubmit={(e) => void handlePostQuestion(e)} className="space-y-3">
              <Textarea
                rows={3}
                placeholder="পাঠ সংক্রান্ত আপনার প্রশ্নটি এখানে পরিষ্কারভাবে লিখুন..."
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value)}
                required
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={isPostingQuestion || !newQuestionText.trim()}>
                  {isPostingQuestion ? 'পোস্ট হচ্ছে...' : 'প্রশ্ন পোস্ট করুন'}
                </Button>
              </div>
            </form>
          </div>

          {/* Q&A Thread List */}
          {questions.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-sm">
              এই কোর্সে এখনো কোনো প্রশ্ন পোস্ট করা হয়নি। প্রথম প্রশ্নটি আপনি করুন!
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{q.authorName}</span>
                      <span className="text-[10px] text-slate-400">{q.createdAt}</span>
                    </div>
                    {q.isModerated && (
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                        ✓ মডারেটেড
                      </span>
                    )}
                  </div>

                  <div className="text-sm text-slate-800 leading-relaxed">
                    <SafeHtml html={q.text} />
                  </div>

                  {/* Replies */}
                  {q.replies.length > 0 && (
                    <div className="mt-3 pl-4 border-l-2 border-brand-primary space-y-2">
                      {q.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-slate-900">{rep.authorName}</span>
                            <span className="text-[10px] text-slate-400">{rep.createdAt}</span>
                          </div>
                          <div className="text-slate-700">
                            <SafeHtml html={rep.text} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
