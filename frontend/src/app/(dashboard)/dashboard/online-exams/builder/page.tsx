'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Can } from '@/components/auth/can';
import { useAuth } from '@/lib/auth/auth-context';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import type { Locale } from '@/lib/i18n/types';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { QuestionBankTab } from '../_components/question-bank-tab';
import { ManualGradingTab } from '../_components/manual-grading-tab';
import { ProctoringAlertsTab } from '../_components/proctoring-alerts-tab';

type OnlineExamHubTab = 'builder' | 'questions' | 'grading' | 'proctoring';

interface OnlineExamRule {
  id: string;
  tag?: string | null;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD' | null;
  questionCount: number;
  pointsPerQuestion: number | string;
}

interface OnlineExamItem {
  id: string;
  title: string;
  description?: string | null;
  subjectId: string;
  levelId: string;
  sectionId?: string | null;
  durationMinutes: number;
  totalMarks: number | string;
  passMarks: number | string;
  negativeMarkingRate: number | string;
  attemptsAllowed?: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
  concurrencySetting: 'BLOCK_NEW' | 'INVALIDATE_EXISTING';
  showResultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
  startTime: string;
  endTime: string;
  subject?: {
    id: string;
    code?: string;
    name?: string | null;
    nameEn?: string | null;
    nameBn?: string | null;
  };
  level?: { id: string; name?: string | null; nameBn?: string | null };
  section?: { id: string; name?: string | null } | null;
  rules?: OnlineExamRule[];
  _count?: {
    examQuestions?: number;
    rules?: number;
    attempts?: number;
  };
}

interface LevelOption {
  id: string;
  name: string;
  nameBn?: string | null;
}

interface SectionOption {
  id: string;
  name: string;
  levelId: string;
}

interface SubjectOption {
  id: string;
  code?: string;
  name?: string | null;
  nameEn?: string | null;
  nameBn?: string | null;
}

interface QuestionBankItem {
  id: string;
  questionText: string;
  type: string;
  difficulty: string;
  tags?: string[];
  defaultPoints: number | string;
  isActive?: boolean;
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

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message || fallback;
  }
  return fallback;
}

function toLocalDateTimeInput(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDhakaDateTime(iso: string, locale: Locale): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    const formatted = dt.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return formatDigits(formatted, locale);
  } catch {
    return iso;
  }
}

function getBilingualLabel(
  obj: { nameBn?: string | null; nameEn?: string | null; name?: string | null } | undefined | null,
  locale: Locale,
): string {
  if (!obj) return '';
  if (locale === 'bn') {
    return obj.nameBn || obj.name || obj.nameEn || '';
  }
  return obj.nameEn || obj.name || obj.nameBn || '';
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>?/gm, '').trim();
}

function ExamBuilderHubContent() {
  const { bi, locale } = useDashboardI18n();
  const isBn = locale === 'bn';
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();

  const canManageExams = hasPermission('onlineexam.manage');
  const canManageQuestions = hasPermission('question.manage') || canManageExams;
  const canGrade = hasPermission('onlineexam.grade') || canManageExams;

  const initialTab = useMemo<OnlineExamHubTab>(() => {
    const raw = searchParams.get('tab');
    if (raw === 'questions' && canManageQuestions) return 'questions';
    if (raw === 'grading' && canGrade) return 'grading';
    if (raw === 'proctoring' && canManageExams) return 'proctoring';
    if (canManageExams) return 'builder';
    if (canManageQuestions) return 'questions';
    return 'grading';
  }, [searchParams, canManageExams, canManageQuestions, canGrade]);

  const [activeTab, setActiveTab] = useState<OnlineExamHubTab>(initialTab);
  const [questionBankCount, setQuestionBankCount] = useState<number | null>(null);
  const [gradingQueueCount, setGradingQueueCount] = useState<number | null>(null);

  useEffect(() => {
    const raw = searchParams.get('tab');
    if (raw === 'builder' && canManageExams) setActiveTab('builder');
    else if (raw === 'questions' && canManageQuestions) setActiveTab('questions');
    else if (raw === 'grading' && canGrade) setActiveTab('grading');
    else if (raw === 'proctoring' && canManageExams) setActiveTab('proctoring');
  }, [searchParams, canManageExams, canManageQuestions, canGrade]);

  const handleSelectTab = (tab: OnlineExamHubTab) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'builder') {
      params.delete('tab');
    } else {
      params.set('tab', tab);
    }
    const qs = params.toString();
    router.replace(
      qs ? `/dashboard/online-exams/builder?${qs}` : '/dashboard/online-exams/builder',
      {
        scroll: false,
      },
    );
  };

  const [exams, setExams] = useState<OnlineExamItem[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED' | 'CLOSED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Exam Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [levelId, setLevelId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [totalMarks, setTotalMarks] = useState('50');
  const [passMarks, setPassMarks] = useState('20');
  const [negativeMarkingRate, setNegativeMarkingRate] = useState('0');
  const [attemptsAllowed, setAttemptsAllowed] = useState('1');
  const [startTime, setStartTime] = useState(() => toLocalDateTimeInput(1));
  const [endTime, setEndTime] = useState(() => toLocalDateTimeInput(4));
  const [concurrencySetting, setConcurrencySetting] = useState<'BLOCK_NEW' | 'INVALIDATE_EXISTING'>(
    'BLOCK_NEW',
  );
  const [showResultsPolicy, setShowResultsPolicy] = useState<
    'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE'
  >('AFTER_EXAM_END');

  // Add Dynamic Question Rule Modal
  const [ruleExam, setRuleExam] = useState<OnlineExamItem | null>(null);
  const [ruleTag, setRuleTag] = useState('');
  const [ruleDifficulty, setRuleDifficulty] = useState<'ANY' | 'EASY' | 'MEDIUM' | 'HARD'>(
    'MEDIUM',
  );
  const [ruleCount, setRuleCount] = useState('10');
  const [rulePoints, setRulePoints] = useState('1');

  // Add Fixed Questions from Bank Modal
  const [bankExam, setBankExam] = useState<OnlineExamItem | null>(null);
  const [bankQuestions, setBankQuestions] = useState<QuestionBankItem[]>([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [selectedQuestionPoints, setSelectedQuestionPoints] = useState<Record<string, number>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examsRes, levelsRes, sectionsRes, subjectsRes] = await Promise.all([
        canManageExams
          ? apiClient.get<unknown>('/api/v1/online-exams/exams?limit=50')
          : Promise.resolve([]),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/sections').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
      ]);

      setExams(unwrapArray<OnlineExamItem>(examsRes));
      const levelList = unwrapArray<LevelOption>(levelsRes);
      const sectionList = unwrapArray<SectionOption>(sectionsRes);
      const subjectList = unwrapArray<SubjectOption>(subjectsRes);
      setLevels(levelList);
      setSections(sectionList);
      setSubjects(subjectList);

      if (levelList.length > 0) {
        const firstLevel = levelList[0];
        if (firstLevel) {
          setLevelId((prev) => prev || firstLevel.id);
        }
      }
      if (subjectList.length > 0) {
        const firstSubject = subjectList[0];
        if (firstSubject) {
          setSubjectId((prev) => prev || firstSubject.id);
        }
      }
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to load online exams.', 'অনলাইন পরীক্ষা তালিকা লোড করা যায়নি।'),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [bi, canManageExams]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableSections = useMemo(() => {
    if (!levelId) return [];
    return sections.filter((s) => s.levelId === levelId);
  }, [sections, levelId]);

  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      if (statusFilter !== 'ALL' && exam.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [
          exam.title,
          exam.subject?.name,
          exam.subject?.nameBn,
          exam.subject?.nameEn,
          exam.level?.name,
          exam.level?.nameBn,
          exam.section?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exams, statusFilter, searchQuery]);

  const kpiStats = useMemo(() => {
    const published = exams.filter((e) => e.status === 'PUBLISHED').length;
    const draft = exams.filter((e) => e.status === 'DRAFT').length;
    const totalAttempts = exams.reduce((acc, e) => acc + (e._count?.attempts ?? 0), 0);
    return {
      total: exams.length,
      published,
      draft,
      totalAttempts,
    };
  }, [exams]);

  const handleOpenCreateModal = () => {
    setError(null);
    setFeedback(null);
    setStartTime(toLocalDateTimeInput(1));
    setEndTime(toLocalDateTimeInput(4));
    setShowCreateModal(true);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!title.trim() || !levelId || !subjectId) {
      setError(
        bi(
          'Please enter exam title, class, and subject.',
          'পরীক্ষার শিরোনাম, শ্রেণি ও বিষয় নির্বাচন করুন।',
        ),
      );
      return;
    }

    const startDt = new Date(startTime);
    const endDt = new Date(endTime);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || endDt <= startDt) {
      setError(
        bi(
          'Exam end time must be strictly after start time.',
          'পরীক্ষা শেষের সময় শুরুর সময়ের পরে হতে হবে।',
        ),
      );
      return;
    }

    const numTotal = Math.max(1, Number(totalMarks) || 50);
    const numPass = Math.max(1, Number(passMarks) || 20);
    if (numPass > numTotal) {
      setError(
        bi('Pass marks cannot exceed total marks.', 'পাস নম্বর পূর্ণমানের চেয়ে বেশি হতে পারবে না।'),
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        levelId,
        subjectId,
        durationMinutes: Math.min(360, Math.max(1, Number(durationMinutes) || 45)),
        totalMarks: numTotal,
        passMarks: numPass,
        negativeMarkingRate: Math.min(1, Math.max(0, Number(negativeMarkingRate) || 0)),
        startTime: startDt.toISOString(),
        endTime: endDt.toISOString(),
        attemptsAllowed: Math.min(10, Math.max(1, Number(attemptsAllowed) || 1)),
        showResultsPolicy,
        concurrencySetting,
      };
      if (sectionId) payload.sectionId = sectionId;

      await apiClient.post('/api/v1/online-exams/exams', payload);
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setSectionId('');
      setFeedback(
        bi(
          'Online exam created in Draft. Add questions or dynamic rules before publishing.',
          'নতুন অনলাইন পরীক্ষা ড্রাফট হিসেবে তৈরি হয়েছে। প্রকাশের আগে প্রশ্ন অথবা প্রশ্ন রুল যুক্ত করুন।',
        ),
      );
      await loadData();
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to create online exam.', 'অনলাইন পরীক্ষা তৈরি করা যায়নি।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishOrClose = async (exam: OnlineExamItem, action: 'publish' | 'close') => {
    setError(null);
    setFeedback(null);

    if (
      action === 'publish' &&
      (exam._count?.examQuestions ?? 0) === 0 &&
      (exam.rules?.length ?? exam._count?.rules ?? 0) === 0
    ) {
      setError(
        bi(
          'Add at least one fixed question or dynamic question rule before publishing this exam.',
          'পরীক্ষা প্রকাশের আগে কমপক্ষে একটি প্রশ্ন অথবা ডাইনামিক প্রশ্ন রুল যুক্ত করুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post(
        `/api/v1/online-exams/exams/${encodeURIComponent(exam.id)}/${action}`,
        {},
      );
      setFeedback(
        action === 'publish'
          ? bi('Online exam published to students.', 'অনলাইন পরীক্ষা শিক্ষার্থীদের জন্য প্রকাশিত হয়েছে।')
          : bi('Online exam closed successfully.', 'অনলাইন পরীক্ষা সফলভাবে বন্ধ করা হয়েছে।'),
      );
      await loadData();
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          action === 'publish'
            ? bi('Failed to publish online exam.', 'অনলাইন পরীক্ষা প্রকাশ করা যায়নি।')
            : bi('Failed to close online exam.', 'অনলাইন পরীক্ষা বন্ধ করা যায়নি।'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleExam) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        questionCount: Math.min(200, Math.max(1, Number(ruleCount) || 5)),
        pointsPerQuestion: Math.min(100, Math.max(0.5, Number(rulePoints) || 1)),
      };
      if (ruleDifficulty !== 'ANY') payload.difficulty = ruleDifficulty;
      if (ruleTag.trim()) payload.tag = ruleTag.trim();

      await apiClient.post(
        `/api/v1/online-exams/exams/${encodeURIComponent(ruleExam.id)}/rules`,
        payload,
      );
      setRuleExam(null);
      setRuleTag('');
      setFeedback(bi('Dynamic question rule added.', 'ডাইনামিক প্রশ্ন রুল যুক্ত হয়েছে।'));
      await loadData();
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to add question rule.', 'প্রশ্ন রুল যোগ করা যায়নি।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRule = async (examId: string, ruleId: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.delete(
        `/api/v1/online-exams/exams/${encodeURIComponent(examId)}/rules/${encodeURIComponent(ruleId)}`,
      );
      setFeedback(bi('Question rule removed.', 'প্রশ্ন রুল মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, bi('Failed to delete question rule.', 'প্রশ্ন রুল মুছে ফেলা যায়নি।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBankPicker = async (exam: OnlineExamItem) => {
    setBankExam(exam);
    setBankQuestions([]);
    setSelectedQuestionPoints({});
    setBankLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        subjectId: exam.subjectId,
        levelId: exam.levelId,
        limit: '100',
      });
      let res = await apiClient.get<unknown>(`/api/v1/online-exams/questions?${qs.toString()}`);
      let items = unwrapArray<QuestionBankItem>(res).filter((q) => q.isActive !== false);

      // Fallback: if no exact level match, load questions for the subject
      if (items.length === 0) {
        res = await apiClient.get<unknown>(
          `/api/v1/online-exams/questions?subjectId=${encodeURIComponent(exam.subjectId)}&limit=100`,
        );
        items = unwrapArray<QuestionBankItem>(res).filter((q) => q.isActive !== false);
      }

      setBankQuestions(items);
    } catch (err: unknown) {
      setError(
        extractErrorMessage(
          err,
          bi('Failed to load questions from bank.', 'প্রশ্নব্যাংক থেকে প্রশ্ন লোড করা যায়নি।'),
        ),
      );
    } finally {
      setBankLoading(false);
    }
  };

  const toggleSelectBankQuestion = (q: QuestionBankItem) => {
    setSelectedQuestionPoints((prev) => {
      if (prev[q.id] !== undefined) {
        const next = { ...prev };
        delete next[q.id];
        return next;
      }
      return {
        ...prev,
        [q.id]: Math.max(0.5, Number(q.defaultPoints) || 1),
      };
    });
  };

  const handleAttachSelectedQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankExam) return;
    const entries = Object.entries(selectedQuestionPoints);
    if (entries.length === 0) {
      setError(bi('Select at least one question to attach.', 'কমপক্ষে একটি প্রশ্ন নির্বাচন করুন।'));
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/online-exams/exams/${encodeURIComponent(bankExam.id)}/questions`,
        {
          questions: entries.map(([questionId, points], idx) => ({
            questionId,
            points: Math.max(0.5, Number(points) || 1),
            orderIndex: idx,
          })),
        },
      );
      setBankExam(null);
      setSelectedQuestionPoints({});
      setFeedback(
        bi(
          `${entries.length} question(s) attached to the exam.`,
          `${formatDigits(entries.length, locale)}টি প্রশ্ন পরীক্ষায় যুক্ত করা হয়েছে।`,
        ),
      );
      await loadData();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, bi('Failed to attach questions.', 'প্রশ্ন যুক্ত করা যায়নি।')));
    } finally {
      setSubmitting(false);
    }
  };

  const formatConcurrencyLabel = (val: OnlineExamItem['concurrencySetting']) =>
    val === 'BLOCK_NEW'
      ? bi('Single Device (Block New)', 'একক ডিভাইস (নতুন লগইন ব্লক)')
      : bi('Allow Reconnect (Invalidate Old)', 'রিকানেক্ট অনুমোদিত (আগের সেশন বাতিল)');

  const formatResultsPolicyLabel = (val: OnlineExamItem['showResultsPolicy']) => {
    if (val === 'IMMEDIATELY') return bi('Immediately After Submit', 'জমার সাথে সাথেই');
    if (val === 'MANUAL_RELEASE') return bi('Manual Teacher Release', 'শিক্ষক প্রকাশ করলে');
    return bi('After Exam Window Ends', 'পরীক্ষার সময় শেষে');
  };

  const formatStatusLabel = (status: OnlineExamItem['status']) => {
    if (status === 'PUBLISHED') return bi('Published', 'প্রকাশিত');
    if (status === 'CLOSED') return bi('Closed', 'বন্ধ');
    if (status === 'ARCHIVED') return bi('Archived', 'আর্কাইভ');
    return bi('Draft', 'ড্রাফট');
  };

  return (
    <Can
      anyPermissions={['onlineexam.manage', 'question.manage', 'onlineexam.grade']}
      fallback={
        <div className="bg-white border border-red-200 rounded-none p-6 text-sm text-red-700 flex items-center gap-2.5">
          <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
          <span>
            {bi(
              'Unauthorized access. Permission is required to manage online exams.',
              'অননুমোদিত অ্যাক্সেস। অনলাইন পরীক্ষা পরিচালনা করতে অনুমতি প্রয়োজন।',
            )}
          </span>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Header Card */}
        <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Online Exams & Question Bank', 'অনলাইন পরীক্ষা ও প্রশ্নব্যাংক')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Manage online exams, reusable question bank, short-answer manual grading, and proctoring alerts in one place.',
                'একই জায়গা থেকে অনলাইন পরীক্ষা তৈরি, প্রশ্নব্যাংক, লিখিত উত্তরপত্র মূল্যায়ন ও প্রক্টরিং সতর্কতা পরিচালনা করুন।',
              )}
            </p>
          </div>
          {activeTab === 'builder' && canManageExams && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadData()}
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none transition-colors cursor-pointer"
              >
                {bi('Refresh', 'রিফ্রেশ')}
              </button>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer"
              >
                {bi('+ Create New Exam', '+ নতুন পরীক্ষা তৈরি করুন')}
              </button>
            </div>
          )}
        </div>

        {/* Unified Boxed Tabs Bar */}
        <div className="bg-white border border-slate-200 rounded-none p-2 flex flex-wrap gap-1.5">
          {canManageExams && (
            <button
              type="button"
              onClick={() => handleSelectTab('builder')}
              className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                activeTab === 'builder'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
              }`}
            >
              {bi('Exam Builder', 'পরীক্ষা বিল্ডার')} ({formatDigits(exams.length, locale)})
            </button>
          )}
          {canManageQuestions && (
            <button
              type="button"
              onClick={() => handleSelectTab('questions')}
              className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                activeTab === 'questions'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
              }`}
            >
              {bi('Question Bank', 'প্রশ্নব্যাংক')}
              {questionBankCount !== null ? ` (${formatDigits(questionBankCount, locale)})` : ''}
            </button>
          )}
          {canGrade && (
            <button
              type="button"
              onClick={() => handleSelectTab('grading')}
              className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                activeTab === 'grading'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
              }`}
            >
              {bi('Manual Grading Queue', 'ম্যানুয়াল গ্রেডিং')}
              {gradingQueueCount !== null ? ` (${formatDigits(gradingQueueCount, locale)})` : ''}
            </button>
          )}
          {canManageExams && (
            <button
              type="button"
              onClick={() => handleSelectTab('proctoring')}
              className={`px-4 py-2 text-xs font-semibold rounded-none transition-colors cursor-pointer ${
                activeTab === 'proctoring'
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white text-slate-700 hover:bg-[#EDF7EE] border border-slate-200'
              }`}
            >
              {bi('Proctoring Alerts', 'প্রক্টরিং সতর্কতা')}
            </button>
          )}
        </div>

        {/* TAB: QUESTION BANK */}
        {activeTab === 'questions' && canManageQuestions && (
          <QuestionBankTab
            levels={levels}
            subjects={subjects}
            onCountChange={setQuestionBankCount}
          />
        )}

        {/* TAB: MANUAL GRADING QUEUE */}
        {activeTab === 'grading' && canGrade && (
          <ManualGradingTab exams={exams} onCountChange={setGradingQueueCount} />
        )}

        {/* TAB: PROCTORING ALERTS */}
        {activeTab === 'proctoring' && canManageExams && <ProctoringAlertsTab exams={exams} />}

        {/* TAB: EXAM BUILDER */}
        {activeTab === 'builder' && canManageExams && (
          <>
            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-none p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {bi('Total Online Exams', 'মোট অনলাইন পরীক্ষা')}
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {formatDigits(kpiStats.total, locale)}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-none p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {bi('Published / Live', 'প্রকাশিত / চালু')}
                </div>
                <div className="text-2xl font-bold text-[#2E7D32] mt-1">
                  {formatDigits(kpiStats.published, locale)}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-none p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {bi('Draft Exams', 'ড্রাফট পরীক্ষা')}
                </div>
                <div className="text-2xl font-bold text-amber-700 mt-1">
                  {formatDigits(kpiStats.draft, locale)}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-none p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {bi('Student Attempts', 'মোট অংশগ্রহণ')}
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {formatDigits(kpiStats.totalAttempts, locale)}
                </div>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-none px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                  aria-label="Close alert"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {feedback && (
              <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-sm text-[#1B5E20] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
                  <span>{feedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
                  aria-label="Close notification"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-none p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'DRAFT', 'PUBLISHED', 'CLOSED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
                    }`}
                  >
                    {st === 'ALL'
                      ? bi('All', 'সকল')
                      : st === 'DRAFT'
                        ? bi('Draft', 'ড্রাফট')
                        : st === 'PUBLISHED'
                          ? bi('Published', 'প্রকাশিত')
                          : bi('Closed', 'বন্ধ')}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={bi(
                  'Search by exam title, subject, or class...',
                  'পরীক্ষার নাম, বিষয় বা শ্রেণি দিয়ে খুঁজুন...',
                )}
                className="w-full sm:w-72 px-3 py-1.5 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            </div>

            {/* Exams List */}
            {loading ? (
              <div className="bg-white border border-slate-200 rounded-none p-10 text-center text-sm text-slate-500">
                {bi('Loading online exams...', 'অনলাইন পরীক্ষা লোড হচ্ছে...')}
              </div>
            ) : filteredExams.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-none p-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  {exams.length === 0
                    ? bi(
                        'No online exams created yet. Click "+ Create New Exam" to configure your first exam.',
                        'এখনো কোনো অনলাইন পরীক্ষা তৈরি করা হয়নি। প্রথম পরীক্ষা তৈরি করতে "+ নতুন পরীক্ষা তৈরি করুন" ক্লিক করুন।',
                      )
                    : bi(
                        'No exams match the current filter.',
                        'নির্বাচিত ফিল্টারের সাথে কোনো পরীক্ষা মেলেনি।',
                      )}
                </p>
                {exams.length === 0 && (
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                  >
                    {bi('+ Create First Exam', '+ প্রথম পরীক্ষা তৈরি করুন')}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredExams.map((exam) => {
                  const fixedCount = exam._count?.examQuestions ?? 0;
                  const rulesList = exam.rules ?? [];
                  const attemptsCount = exam._count?.attempts ?? 0;
                  const levelLabel = getBilingualLabel(exam.level, locale);
                  const subjectLabel = getBilingualLabel(exam.subject, locale);
                  const isDraft = exam.status === 'DRAFT';

                  return (
                    <div
                      key={exam.id}
                      className="bg-white border border-slate-200 rounded-none p-5 space-y-4"
                    >
                      {/* Top Row */}
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-base font-bold text-slate-900">{exam.title}</h3>
                            <span
                              className={`text-[11px] font-bold uppercase px-2 py-0.5 border rounded-none ${
                                exam.status === 'PUBLISHED'
                                  ? 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                                  : exam.status === 'CLOSED'
                                    ? 'bg-red-50 text-red-800 border-red-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {formatStatusLabel(exam.status)}
                            </span>
                          </div>

                          <p className="text-xs text-slate-600">
                            {[
                              levelLabel,
                              exam.section?.name
                                ? `${bi('Section', 'শাখা')}: ${exam.section.name}`
                                : bi('All Sections', 'সকল শাখা'),
                              subjectLabel,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>

                          <p className="text-xs text-slate-500">
                            {bi('Window:', 'সময়সীমা:')}{' '}
                            {formatDhakaDateTime(exam.startTime, locale)} —{' '}
                            {formatDhakaDateTime(exam.endTime, locale)}
                          </p>

                          {exam.description && (
                            <p className="text-xs text-slate-500 pt-0.5">{exam.description}</p>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isDraft && (
                            <>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleOpenBankPicker(exam)}
                                className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {bi('+ Add Questions', '+ প্রশ্ন যুক্ত করুন')}
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => {
                                  setRuleExam(exam);
                                  setRuleTag('');
                                  setRuleDifficulty('MEDIUM');
                                  setRuleCount('10');
                                  setRulePoints('1');
                                }}
                                className="px-3 py-1.5 border border-[#C8E6C9] bg-[#EDF7EE] hover:bg-[#DCEDD9] text-[#1B5E20] text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {bi('+ Add Question Rule', '+ প্রশ্ন রুল যোগ করুন')}
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handlePublishOrClose(exam, 'publish')}
                                className="px-3.5 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {bi('Publish Exam', 'পরীক্ষা প্রকাশ করুন')}
                              </button>
                            </>
                          )}
                          {exam.status === 'PUBLISHED' && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handlePublishOrClose(exam, 'close')}
                              className="px-3.5 py-1.5 border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {bi('Close Exam', 'পরীক্ষা বন্ধ করুন')}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Specs Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-slate-50 border border-slate-200 p-3.5 text-xs rounded-none">
                        <div>
                          <p className="text-slate-500">{bi('Duration', 'সময়')}</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {formatDigits(exam.durationMinutes, locale)} {bi('mins', 'মিনিট')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">{bi('Total / Pass', 'পূর্ণমান / পাস')}</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {formatDigits(Number(exam.totalMarks), locale)} /{' '}
                            {formatDigits(Number(exam.passMarks), locale)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">
                            {bi('Negative Marking', 'নেগেটিভ মার্কিং')}
                          </p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {formatDigits(
                              Math.round(Number(exam.negativeMarkingRate || 0) * 100),
                              locale,
                            )}
                            % {bi('deduction', 'কর্তন')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">
                            {bi('Questions / Attempts', 'প্রশ্ন / অংশগ্রহণ')}
                          </p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {formatDigits(fixedCount, locale)} {bi('fixed', 'নির্দিষ্ট')} ·{' '}
                            {formatDigits(attemptsCount, locale)} {bi('attempts', 'জন')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">{bi('Session Control', 'সেশন কন্ট্রোল')}</p>
                          <p className="font-semibold text-slate-800 mt-0.5">
                            {formatConcurrencyLabel(exam.concurrencySetting)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">{bi('Results Policy', 'ফলাফল প্রকাশ')}</p>
                          <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1">
                            <ShieldCheckIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                            <span>{formatResultsPolicyLabel(exam.showResultsPolicy)}</span>
                          </p>
                        </div>
                      </div>

                      {/* Dynamic Question Rules Chips */}
                      {rulesList.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-500 uppercase">
                            {bi('Dynamic Question Selection Rules', 'ডাইনামিক প্রশ্ন নির্বাচন রুলসমূহ')}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {rulesList.map((r) => (
                              <span
                                key={r.id}
                                className="inline-flex items-center gap-2 text-xs px-3 py-1 bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] font-medium rounded-none"
                              >
                                <FileTextIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                                <span>
                                  {r.tag ? `#${r.tag}` : bi('All Tags', 'সকল ট্যাগ')}
                                  {r.difficulty ? ` (${r.difficulty})` : ''} —{' '}
                                  {formatDigits(r.questionCount, locale)} {bi('Qs', 'প্রশ্ন')} (
                                  {formatDigits(Number(r.pointsPerQuestion), locale)}{' '}
                                  {bi('pts/Q', 'নম্বর')})
                                </span>
                                {isDraft && (
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => void handleDeleteRule(exam.id, r.id)}
                                    className="text-[#1B5E20] hover:text-red-700 p-0.5 cursor-pointer"
                                    aria-label="Remove rule"
                                    title={bi('Remove rule', 'রুল মুছুন')}
                                  >
                                    <XIcon className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Helper notice on empty draft */}
                      {isDraft && fixedCount === 0 && rulesList.length === 0 && (
                        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-none">
                          {bi(
                            'This exam has no questions yet. Attach fixed questions from the Question Bank or add a Dynamic Rule to enable publishing.',
                            'এই পরীক্ষায় এখনো কোনো প্রশ্ন যুক্ত হয়নি। প্রকাশ করার জন্য প্রশ্নব্যাংক থেকে প্রশ্ন যুক্ত করুন অথবা একটি ডাইনামিক রুল যোগ করুন।',
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Create Online Exam Modal */}
            {showCreateModal && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-300 rounded-none w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between sticky top-0">
                    <h2 className="text-sm font-bold text-slate-900">
                      {bi('Create New Online Exam', 'নতুন অনলাইন পরীক্ষা তৈরি করুন')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                      aria-label="Close modal"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={(e) => void handleCreateExam(e)} className="p-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {bi('Exam Title *', 'পরীক্ষার শিরোনাম *')}
                      </label>
                      <input
                        type="text"
                        placeholder={bi(
                          'e.g., Class 10 Midterm Online Math Exam',
                          'যেমন: দশম শ্রেণি মিডটার্ম অনলাইন গণিত পরীক্ষা',
                        )}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {bi('Instructions / Description (Optional)', 'নির্দেশনা / বর্ণনা (ঐচ্ছিক)')}
                      </label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={bi(
                          'Instructions shown to students before starting...',
                          'পরীক্ষা শুরুর আগে শিক্ষার্থীদের জন্য নির্দেশনা...',
                        )}
                        className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Class / Level *', 'শ্রেণি *')}
                        </label>
                        <select
                          value={levelId}
                          onChange={(e) => {
                            setLevelId(e.target.value);
                            setSectionId('');
                          }}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        >
                          <option value="">{bi('Select class', 'শ্রেণি নির্বাচন করুন')}</option>
                          {levels.map((l) => (
                            <option key={l.id} value={l.id}>
                              {getBilingualLabel(l, locale)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Section (Optional)', 'শাখা (ঐচ্ছিক)')}
                        </label>
                        <select
                          value={sectionId}
                          onChange={(e) => setSectionId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        >
                          <option value="">{bi('All Sections', 'সকল শাখা')}</option>
                          {availableSections.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Subject *', 'বিষয় *')}
                        </label>
                        <select
                          value={subjectId}
                          onChange={(e) => setSubjectId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        >
                          <option value="">{bi('Select subject', 'বিষয় নির্বাচন করুন')}</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {getBilingualLabel(s, locale)}
                              {s.code ? ` (${s.code})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Duration (Mins) *', 'সময় (মিনিট) *')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={360}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Total Marks *', 'পূর্ণমান *')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={totalMarks}
                          onChange={(e) => setTotalMarks(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Pass Marks *', 'পাস নম্বর *')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={passMarks}
                          onChange={(e) => setPassMarks(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Neg. Rate (0-1)', 'নেগেটিভ (০-১)')}
                        </label>
                        <input
                          type="number"
                          step="0.05"
                          min={0}
                          max={1}
                          value={negativeMarkingRate}
                          onChange={(e) => setNegativeMarkingRate(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Max Attempts', 'সর্বোচ্চ বার')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={attemptsAllowed}
                          onChange={(e) => setAttemptsAllowed(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Exam Window Start (Asia/Dhaka) *', 'পরীক্ষা শুরুর সময় (ঢাকা) *')}
                        </label>
                        <input
                          type="datetime-local"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Exam Window End (Asia/Dhaka) *', 'পরীক্ষা শেষের সময় (ঢাকা) *')}
                        </label>
                        <input
                          type="datetime-local"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Session Control Policy', 'সেশন কন্ট্রোল নীতি')}
                        </label>
                        <select
                          value={concurrencySetting}
                          onChange={(e) =>
                            setConcurrencySetting(
                              e.target.value as 'BLOCK_NEW' | 'INVALIDATE_EXISTING',
                            )
                          }
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        >
                          <option value="BLOCK_NEW">
                            {bi('Strict Single Device (Block New)', 'একক ডিভাইস (নতুন লগইন ব্লক)')}
                          </option>
                          <option value="INVALIDATE_EXISTING">
                            {bi(
                              'Allow Reconnect (Invalidate Old Session)',
                              'রিকানেক্ট অনুমোদিত (আগের সেশন বাতিল)',
                            )}
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Results Release Policy', 'ফলাফল প্রকাশের নীতি')}
                        </label>
                        <select
                          value={showResultsPolicy}
                          onChange={(e) =>
                            setShowResultsPolicy(
                              e.target.value as 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE',
                            )
                          }
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        >
                          <option value="AFTER_EXAM_END">
                            {bi('After Exam Window Ends', 'পরীক্ষার সময় শেষে')}
                          </option>
                          <option value="MANUAL_RELEASE">
                            {bi('Manual Teacher Release', 'শিক্ষক প্রকাশ করলে')}
                          </option>
                          <option value="IMMEDIATELY">
                            {bi('Immediately After Submit', 'জমার সাথে সাথেই')}
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setShowCreateModal(false)}
                        className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                      >
                        {bi('Cancel', 'বাতিল')}
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                      >
                        {submitting
                          ? bi('Creating...', 'তৈরি হচ্ছে...')
                          : bi('Create Exam', 'পরীক্ষা তৈরি করুন')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Add Question Rule Modal */}
            {ruleExam && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-300 rounded-none w-full max-w-lg shadow-xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      {bi('Add Dynamic Question Rule', 'ডাইনামিক প্রশ্ন নির্বাচন রুল যোগ করুন')}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setRuleExam(null)}
                      className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                      aria-label="Close modal"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={(e) => void handleAddRule(e)} className="p-5 space-y-4">
                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 px-3 py-2 rounded-none">
                      {bi('Target Exam:', 'নির্বাচিত পরীক্ষা:')}{' '}
                      <span className="font-bold text-slate-900">{ruleExam.title}</span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {bi('Topic / Tag (Optional)', 'টপিক / ট্যাগ (ঐচ্ছিক)')}
                      </label>
                      <input
                        type="text"
                        placeholder={bi('e.g., algebra, chapter-1', 'যেমন: algebra, অধ্যায়-১')}
                        value={ruleTag}
                        onChange={(e) => setRuleTag(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Difficulty', 'কঠিনতার মাত্রা')}
                        </label>
                        <select
                          value={ruleDifficulty}
                          onChange={(e) =>
                            setRuleDifficulty(e.target.value as 'ANY' | 'EASY' | 'MEDIUM' | 'HARD')
                          }
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                        >
                          <option value="ANY">{bi('Any', 'যেকোনো')}</option>
                          <option value="EASY">{bi('Easy', 'সহজ')}</option>
                          <option value="MEDIUM">{bi('Medium', 'মাঝারি')}</option>
                          <option value="HARD">{bi('Hard', 'কঠিন')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Question Count *', 'প্রশ্নের সংখ্যা *')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={ruleCount}
                          onChange={(e) => setRuleCount(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {bi('Points / Question *', 'প্রতি প্রশ্নের নম্বর *')}
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min={0.5}
                          max={100}
                          value={rulePoints}
                          onChange={(e) => setRulePoints(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setRuleExam(null)}
                        className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                      >
                        {bi('Cancel', 'বাতিল')}
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                      >
                        {submitting
                          ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                          : bi('Save Rule', 'রুল সংরক্ষণ করুন')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Attach Fixed Questions from Question Bank Modal */}
            {bankExam && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-300 rounded-none w-full max-w-3xl max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {bi('Attach Questions from Question Bank', 'প্রশ্নব্যাংক থেকে প্রশ্ন যুক্ত করুন')}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">{bankExam.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBankExam(null)}
                      className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                      aria-label="Close modal"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => void handleAttachSelectedQuestions(e)}
                    className="flex-1 flex flex-col min-h-0"
                  >
                    <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
                      {bankLoading ? (
                        <div className="p-8 text-center text-sm text-slate-500">
                          {bi(
                            'Loading questions from Question Bank...',
                            'প্রশ্নব্যাংক থেকে প্রশ্ন লোড হচ্ছে...',
                          )}
                        </div>
                      ) : bankQuestions.length === 0 ? (
                        <div className="p-8 text-center space-y-3">
                          <p className="text-sm text-slate-500">
                            {bi(
                              'No active questions found for this subject in the Question Bank.',
                              'এই বিষয়ের জন্য প্রশ্নব্যাংকে কোনো সক্রিয় প্রশ্ন পাওয়া যায়নি।',
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setBankExam(null);
                              handleSelectTab('questions');
                            }}
                            className="inline-block px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
                          >
                            {bi('Go to Question Bank', 'প্রশ্নব্যাংকে যান')}
                          </button>
                        </div>
                      ) : (
                        bankQuestions.map((q) => {
                          const isChecked = selectedQuestionPoints[q.id] !== undefined;
                          return (
                            <div
                              key={q.id}
                              className={`p-3 border rounded-none flex items-start justify-between gap-3 ${
                                isChecked
                                  ? 'bg-[#EDF7EE] border-[#2E7D32]'
                                  : 'bg-white border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <label className="flex items-start gap-2.5 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectBankQuestion(q)}
                                  className="mt-0.5 accent-[#2E7D32]"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 leading-snug">
                                    {stripHtml(q.questionText)}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-1">
                                    {q.type} · {q.difficulty}
                                    {q.tags && q.tags.length > 0 ? ` · #${q.tags.join(' #')}` : ''}
                                  </p>
                                </div>
                              </label>

                              {isChecked && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[11px] text-slate-600">
                                    {bi('Pts:', 'নম্বর:')}
                                  </span>
                                  <input
                                    type="number"
                                    step="0.5"
                                    min={0.5}
                                    max={100}
                                    value={selectedQuestionPoints[q.id]}
                                    onChange={(e) =>
                                      setSelectedQuestionPoints((prev) => ({
                                        ...prev,
                                        [q.id]: Math.max(0.5, Number(e.target.value) || 1),
                                      }))
                                    }
                                    className="w-16 px-2 py-1 border border-slate-300 bg-white rounded-none text-xs text-right"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-700">
                        {isBn
                          ? `নির্বাচিত প্রশ্ন: ${formatDigits(Object.keys(selectedQuestionPoints).length, locale)}টি`
                          : `Selected: ${Object.keys(selectedQuestionPoints).length} question(s)`}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBankExam(null)}
                          className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                        >
                          {bi('Cancel', 'বাতিল')}
                        </button>
                        <button
                          type="submit"
                          disabled={submitting || Object.keys(selectedQuestionPoints).length === 0}
                          className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                        >
                          {submitting
                            ? bi('Attaching...', 'যুক্ত হচ্ছে...')
                            : bi('Attach Selected Questions', 'নির্বাচিত প্রশ্ন যুক্ত করুন')}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Can>
  );
}

export default function ExamBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-10 text-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <ExamBuilderHubContent />
    </Suspense>
  );
}
