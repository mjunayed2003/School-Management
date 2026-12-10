'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

interface ExamOption {
  id: string;
  title: string;
}

interface PendingGradingAnswer {
  id: string;
  attemptId: string;
  questionId: string;
  textAnswer?: string | null;
  autosavedAt?: string;
  attempt?: {
    id: string;
    examId: string;
    submittedAt?: string | null;
    exam?: { id: string; title: string } | null;
    student?: {
      id: string;
      nameEn?: string | null;
      nameBn?: string | null;
      studentCode?: string | null;
    } | null;
  } | null;
  question?: {
    id: string;
    questionText: string;
    defaultPoints: number | string;
  } | null;
}

interface ManualGradingTabProps {
  exams: ExamOption[];
  onCountChange?: (count: number) => void;
}

function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function extractErr(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.userMessage || err.message || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export function ManualGradingTab({ exams, onCountChange }: ManualGradingTabProps) {
  const { bi, locale } = useDashboardI18n();
  const isBn = locale === 'bn';

  const [selectedExamId, setSelectedExamId] = useState('');
  const [items, setItems] = useState<PendingGradingAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, string>>({});

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = selectedExamId
        ? `/api/v1/online-exams/grading/queue?examId=${encodeURIComponent(selectedExamId)}`
        : '/api/v1/online-exams/grading/queue';
      const res = await apiClient.get<unknown>(url);
      const list = unwrapList<PendingGradingAnswer>(res);
      setItems(list);
      onCountChange?.(list.length);
    } catch (err: unknown) {
      setItems([]);
      onCountChange?.(0);
      setError(
        extractErr(err, bi('Failed to load manual grading queue.', 'গ্রেডিং তালিকা লোড করা যায়নি।')),
      );
    } finally {
      setLoading(false);
    }
  }, [bi, onCountChange, selectedExamId]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleGradeSubmit = async (item: PendingGradingAnswer) => {
    const rawScore = scores[item.id];
    const maxPts = Number(item.question?.defaultPoints ?? 5);
    const parsedScore = Number.parseFloat(rawScore ?? '');

    if (Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > maxPts) {
      setError(
        bi(
          `Please enter a valid score between 0 and ${maxPts}.`,
          `অনুগ্রহ করে ০ থেকে ${formatDigits(maxPts, locale)}-এর মধ্যে সঠিক নম্বর দিন।`,
        ),
      );
      return;
    }

    setSubmittingId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const note = comments[item.id]?.trim();
      await apiClient.post(
        `/api/v1/online-exams/grading/${encodeURIComponent(item.attemptId)}/grade-answer`,
        {
          questionId: item.questionId,
          score: parsedScore,
          ...(note ? { feedback: note } : {}),
        },
      );
      setFeedback(bi('Grade saved successfully.', 'নম্বর সফলভাবে সংরক্ষিত হয়েছে।'));
      await loadQueue();
    } catch (err: unknown) {
      setError(extractErr(err, bi('Failed to save grade.', 'নম্বর সংরক্ষণ করা যায়নি।')));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-none p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Manual Grading Queue (Short Answers)', 'ম্যানুয়াল গ্রেডিং কিউ (সংক্ষিপ্ত উত্তরপত্র)')} (
            {formatDigits(items.length, locale)})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Review and score written short answers submitted by students in online exams.',
              'অনলাইন পরীক্ষায় শিক্ষার্থীদের জমা দেওয়া লিখিত সংক্ষিপ্ত উত্তরপত্র মূল্যায়ন ও নম্বর প্রদান করুন।',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('All Online Exams', 'সকল অনলাইন পরীক্ষা')}</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadQueue()}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-none px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-xs text-[#1B5E20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-none p-10 text-center text-sm text-slate-500">
          {bi('Loading grading queue...', 'মূল্যায়ন তালিকা লোড হচ্ছে...')}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-none p-10 text-center space-y-2">
          <div className="inline-flex items-center justify-center w-10 h-10 bg-[#EDF7EE] border border-[#C8E6C9] text-[#2E7D32] mx-auto">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700">
            {bi(
              'No answer scripts remaining for manual evaluation.',
              'মূল্যায়নের জন্য কোনো লিখিত উত্তরপত্র বাকি নেই।',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const student = item.attempt?.student;
            const studentName = isBn
              ? student?.nameBn || student?.nameEn || student?.studentCode || item.attemptId
              : student?.nameEn || student?.nameBn || student?.studentCode || item.attemptId;
            const examTitle = item.attempt?.exam?.title;
            const maxPts = Number(item.question?.defaultPoints ?? 5);

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-none p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{studentName}</h3>
                      {student?.studentCode && (
                        <span className="text-[11px] font-mono px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-none">
                          {student.studentCode}
                        </span>
                      )}
                      {examTitle && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] rounded-none">
                          {examTitle}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-2">
                      <span className="text-slate-500 font-semibold">
                        {bi('Question: ', 'প্রশ্ন: ')}
                      </span>
                      {item.question?.questionText ? (
                        <SafeHtml html={item.question.questionText} />
                      ) : (
                        item.questionId
                      )}
                    </div>
                  </div>

                  <span className="text-xs font-bold bg-slate-100 border border-slate-300 text-slate-800 px-2.5 py-1 rounded-none shrink-0">
                    {bi('Max Score:', 'সর্বোচ্চ নম্বর:')} {formatDigits(maxPts, locale)}
                  </span>
                </div>

                {/* Student Answer Box */}
                <div className="bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-800 whitespace-pre-wrap rounded-none">
                  <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
                    {bi("Student's Written Answer", 'শিক্ষার্থীর লিখিত উত্তর')}
                  </div>
                  {item.textAnswer?.trim() ||
                    bi('(Empty answer submitted)', '(কোনো উত্তর লেখা হয়নি)')}
                </div>

                {/* Grading Controls */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Awarded Score *', 'প্রাপ্ত নম্বর *')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={maxPts}
                      step="0.5"
                      value={scores[item.id] ?? ''}
                      onChange={(e) =>
                        setScores((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={`0 - ${maxPts}`}
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Teacher Feedback (Optional)', 'শিক্ষকের মন্তব্য (ঐচ্ছিক)')}
                    </label>
                    <input
                      type="text"
                      value={comments[item.id] ?? ''}
                      onChange={(e) =>
                        setComments((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={bi('Constructive feedback...', 'শিক্ষার্থীর জন্য মন্তব্য...')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => void handleGradeSubmit(item)}
                      className="w-full px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                    >
                      {submittingId === item.id
                        ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                        : bi('Save Grade', 'নম্বর সংরক্ষণ করুন')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
