'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { SafeHtml } from '@/components/ui/safe-html';
import { Modal } from '@/components/ui/modal';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface RawAssignmentSummary {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  totalPoints: number;
  dueDate: string;
  status: string;
  gradesReleased?: boolean;
  subjectName?: string;
  teacherName?: string;
}

interface RawSubmission {
  id: string;
  studentId?: string;
  status: string;
  submittedAt: string;
  submissionText?: string | null;
  gradePoints?: number | null;
  feedback?: string | null;
}

interface RawAssignmentDetail {
  id: string;
  totalPoints: number;
  gradesReleased?: boolean;
  submissions?: RawSubmission[];
}

interface HomeworkDiaryItem {
  id: string;
  subjectName: string;
  teacherName: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxMarks: number;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  submission?:
    | {
        submittedAt: string;
        textResponse?: string | undefined;
        marksAwarded?: number | undefined;
        maxMarks?: number | undefined;
        teacherFeedback?: string | undefined;
      }
    | undefined;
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

export default function PortalHomeworkPage() {
  const { activeChild, isGuardian, isLoading: isChildLoading } = usePortalChild();

  const [homeworkList, setHomeworkList] = useState<HomeworkDiaryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'SUBMITTED' | 'GRADED'>('ALL');
  const [submitModalItem, setSubmitModalItem] = useState<HomeworkDiaryItem | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadHomework = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rawList = await apiClient.get<RawAssignmentSummary[]>(
        '/api/v1/lms/assignments?limit=50',
      );
      const published = (Array.isArray(rawList) ? rawList : []).filter(
        (item) => item.status === 'PUBLISHED',
      );

      const enriched = await Promise.all(
        published.map(async (item): Promise<HomeworkDiaryItem> => {
          const detail = await apiClient
            .get<RawAssignmentDetail>(`/api/v1/lms/assignments/${item.id}`)
            .catch(() => null);

          const ownSub =
            detail?.submissions?.find((s) =>
              isGuardian && activeChild?.id ? s.studentId === activeChild.id : true,
            ) ?? detail?.submissions?.[0];

          const status: HomeworkDiaryItem['status'] =
            ownSub?.status === 'GRADED'
              ? 'GRADED'
              : ownSub?.status === 'SUBMITTED'
                ? 'SUBMITTED'
                : 'PENDING';

          return {
            id: item.id,
            subjectName: item.subjectName || 'সাধারণ বিষয়',
            teacherName: item.teacherName || 'নির্ধারিত শিক্ষক',
            title: item.title,
            instructions:
              item.instructions || item.description || '<p>কোনো অতিরিক্ত নির্দেশনা নেই।</p>',
            dueDate: formatDateBn(item.dueDate),
            maxMarks: item.totalPoints,
            status,
            submission: ownSub
              ? {
                  submittedAt: formatDateBn(ownSub.submittedAt),
                  textResponse: ownSub.submissionText || undefined,
                  marksAwarded:
                    typeof ownSub.gradePoints === 'number' ? ownSub.gradePoints : undefined,
                  maxMarks: item.totalPoints,
                  teacherFeedback: ownSub.feedback || undefined,
                }
              : undefined,
          };
        }),
      );

      setHomeworkList(enriched);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : 'হোমওয়ার্ক তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [activeChild?.id, isGuardian]);

  useEffect(() => {
    if (!isChildLoading) {
      void loadHomework();
    }
  }, [isChildLoading, loadHomework]);

  const filteredList = homeworkList.filter((hw) => filter === 'ALL' || hw.status === filter);

  const handleOpenSubmit = (item: HomeworkDiaryItem) => {
    setSubmitModalItem(item);
    setSubmissionText(item.submission?.textResponse || '');
    setSubmissionFile(null);
    setSubmitError(null);
    setSuccessMessage(null);
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModalItem) return;

    const trimmedText = submissionText.trim();
    if (!trimmedText) {
      setSubmitError('অনুগ্রহ করে উত্তরের বিবরণ লিখুন।');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSuccessMessage(null);

    try {
      const result = await apiClient.post<RawSubmission>(
        `/api/v1/lms/assignments/${submitModalItem.id}/submit`,
        {
          submissionText: trimmedText,
        },
      );

      setHomeworkList((prev) =>
        prev.map((hw) =>
          hw.id === submitModalItem.id
            ? {
                ...hw,
                status: result.status === 'GRADED' ? 'GRADED' : 'SUBMITTED',
                submission: {
                  submittedAt: formatDateBn(result.submittedAt || new Date().toISOString()),
                  textResponse: result.submissionText || trimmedText,
                  marksAwarded:
                    typeof result.gradePoints === 'number' ? result.gradePoints : undefined,
                  maxMarks: hw.maxMarks,
                  teacherFeedback: result.feedback || undefined,
                },
              }
            : hw,
        ),
      );
      setSuccessMessage('হোমওয়ার্ক সফলভাবে জমা দেওয়া হয়েছে!');
      setSubmitModalItem(null);
    } catch (err) {
      setSubmitError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'হোমওয়ার্ক জমা দেওয়া সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          হোমওয়ার্ক ও দৈনিক ডায়রি
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {isGuardian && activeChild
            ? `${activeChild.nameBn || activeChild.nameEn}-এর নির্ধারিত শ্রেণির বাড়ির কাজ ও জমা দেওয়ার স্ট্যাটাস`
            : 'আপনার শ্রেণির সকল বিষয়ের বাড়ির কাজ ও মূল্যায়ন'}
        </p>
      </div>

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
          ✓ {successMessage}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto pb-1">
        {[
          { id: 'ALL', label: 'সকল বাড়ির কাজ' },
          { id: 'PENDING', label: 'বাকি আছে (Pending)' },
          { id: 'SUBMITTED', label: 'জমা দেওয়া হয়েছে' },
          { id: 'GRADED', label: 'মূল্যায়িত (Graded)' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              filter === tab.id
                ? 'bg-brand-primary text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Loading / Error / Homework Cards */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 animate-pulse"
            >
              <div className="h-4 w-24 bg-slate-200 rounded" />
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-12 w-full bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void loadHomework()}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredList.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
              এই তালিকায় কোনো বাড়ির কাজ নেই।
            </div>
          ) : (
            filteredList.map((hw) => (
              <div
                key={hw.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                      {hw.subjectName}
                    </span>
                    <h2 className="text-base font-bold text-slate-900 mt-1">{hw.title}</h2>
                    <p className="text-xs text-slate-500">শিক্ষক: {hw.teacherName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">জমার শেষ তারিখ: {hw.dueDate}</span>
                    {hw.status === 'PENDING' && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                        বাকি আছে
                      </span>
                    )}
                    {hw.status === 'SUBMITTED' && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                        জমা দেওয়া হয়েছে
                      </span>
                    )}
                    {hw.status === 'GRADED' && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                        {hw.submission?.marksAwarded !== undefined
                          ? `মূল্যায়িত (${hw.submission.marksAwarded} / ${hw.submission.maxMarks ?? hw.maxMarks})`
                          : 'মূল্যায়িত'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Instructions rendered safely */}
                <div className="text-xs sm:text-sm text-slate-700 bg-slate-50/60 p-3 rounded-xl">
                  <SafeHtml html={hw.instructions} />
                </div>

                {/* Submission details if submitted or graded */}
                {hw.submission && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
                    <p className="text-slate-500">
                      জমা দেওয়ার সময়: <strong>{hw.submission.submittedAt}</strong>
                    </p>
                    {hw.submission.textResponse && (
                      <div className="text-slate-700">
                        <strong>আপনার উত্তর:</strong> <SafeHtml html={hw.submission.textResponse} />
                      </div>
                    )}
                    {hw.submission.teacherFeedback && (
                      <div className="p-2 bg-emerald-50 text-emerald-900 rounded-lg mt-2">
                        <strong>শিক্ষকের মন্তব্য:</strong> {hw.submission.teacherFeedback}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions (Only students can submit) */}
                {!isGuardian && (
                  <div className="flex justify-end pt-1">
                    {hw.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenSubmit(hw)}
                        className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold hover:bg-brand-primary/90 transition-all shadow-xs"
                      >
                        উত্তর জমা দিন
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenSubmit(hw)}
                        className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs text-slate-700 hover:bg-slate-50 font-medium"
                      >
                        পুনরায় জমা দিন / পরিবর্তন করুন
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Submission Modal */}
      <Modal
        isOpen={!!submitModalItem}
        onClose={() => setSubmitModalItem(null)}
        title="হোমওয়ার্ক জমা দিন"
      >
        {submitModalItem && (
          <form onSubmit={(e) => void handleConfirmSubmit(e)} className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl text-xs">
              <p className="font-semibold text-slate-800">{submitModalItem.title}</p>
              <p className="text-slate-500">বিষয়: {submitModalItem.subjectName}</p>
              <p className="text-slate-500">শেষ সময়: {submitModalItem.dueDate}</p>
            </div>

            {submitError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                ⚠️ {submitError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                উত্তরের বিবরণ বা সারসংক্ষেপ
              </label>
              <textarea
                rows={4}
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                placeholder="আপনার উত্তরের বিবরণ লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-brand-primary"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                খাতা বা ডকুমেন্টের ফাইল আপলোড (PDF/JPG/PNG, সর্বোচ্চ ৫MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setSubmissionFile(e.target.files[0]);
                  }
                }}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-primary/10 file:text-brand-primary hover:file:bg-brand-primary/20"
              />
              {submissionFile && (
                <p className="text-[11px] text-slate-500 mt-1">
                  নির্বাচিত ফাইল: {submissionFile.name}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmitModalItem(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !submissionText.trim()}
                className="px-4 py-2 bg-brand-primary text-white rounded-none text-xs font-semibold hover:bg-brand-primary/90 disabled:opacity-50"
              >
                {isSubmitting ? 'জমা হচ্ছে...' : 'জমা দিন'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
