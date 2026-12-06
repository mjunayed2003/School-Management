'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient } from '@/lib/api-client';
import { Button, Input, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface PendingGradingItem {
  id: string;
  attemptId: string;
  questionId: string;
  studentName?: string;
  studentCode?: string;
  questionText?: string;
  submittedText?: string;
  answerText?: string;
  maxPoints?: number;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function ManualGradingQueuePage() {
  const { bi } = useDashboardI18n();
  const [items, setItems] = useState<PendingGradingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [gradedSuccess, setGradedSuccess] = useState<Record<string, boolean>>({});

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<unknown>('/api/v1/online-exams/grading/queue');
      setItems(extractList<PendingGradingItem>(res));
    } catch (err) {
      setItems([]);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load manual grading queue.', 'গ্রেডিং কিউ লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleSubmitGrade = async (item: PendingGradingItem) => {
    const score = scores[item.id] ?? 0;
    const feedback = feedbacks[item.id]?.trim();
    setSubmittingId(item.id);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/v1/online-exams/grading/${item.attemptId}/grade-answer`, {
        questionId: item.questionId,
        score,
        ...(feedback ? { feedback } : {}),
      });
      setGradedSuccess((prev) => ({ ...prev, [item.id]: true }));
      await loadQueue();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to submit grade.', 'নম্বর সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <Can
      permission="onlineexam.grade"
      fallback={
        <div className="p-6 text-rose-600">
          <LiveApiSyncBadge
            endpoint="/api/v1/online-exams/grading/queue"
            label="Manual Grading API"
          />
          {bi(
            'Unauthorized access. onlineexam.grade permission is required for manual grading.',
            'অননুমোদিত অ্যাক্সেস। ম্যানুয়াল মূল্যায়নের জন্য onlineexam.grade পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        <LiveApiSyncBadge
          endpoint="/api/v1/online-exams/grading/queue"
          label="Manual Grading API"
        />

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi(
                'Manual Grading Queue (Short Answer Evaluation)',
                'ম্যানুয়াল গ্রেডিং কিউ (Short Answer Evaluation)',
              )}
            </h1>
            <p className="text-sm text-slate-500">
              {bi(
                'Teacher evaluation and feedback for students’ written short answers in online exams',
                'অনলাইন পরীক্ষায় শিক্ষার্থীদের লিখিত সংক্ষিপ্ত উত্তরপত্রের শিক্ষক মূল্যায়ন ও ফিডব্যাক প্রদান',
              )}
            </p>
          </div>
          <Button variant="outline" onClick={() => void loadQueue()} disabled={isLoading}>
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-500 text-sm">
            {bi('Loading grading queue...', 'মূল্যায়ন তালিকা লোড হচ্ছে...')}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-500">
            {bi(
              '🎉 No answer scripts remaining for evaluation!',
              '🎉 মূল্যায়নের জন্য কোনো উত্তরপত্র বাকি নেই!',
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {item.studentName || item.attemptId}{' '}
                      {item.studentCode && (
                        <span className="text-xs font-mono text-slate-500">
                          ({item.studentCode})
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      {item.questionText || item.questionId}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full">
                    {bi('Max:', 'সর্বোচ্চ:')} {item.maxPoints ?? 5}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                  {item.submittedText || item.answerText || bi('(Empty answer)', '(ফাঁকা উত্তর)')}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <Input
                    label={bi('Awarded Score', 'প্রাপ্ত নম্বর')}
                    type="number"
                    min="0"
                    max={String(item.maxPoints ?? 100)}
                    step="0.5"
                    value={scores[item.id] ?? ''}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [item.id]: Number.parseFloat(e.target.value) || 0,
                      }))
                    }
                  />
                  <Textarea
                    label={bi('Teacher Feedback (Optional)', 'শিক্ষকের মন্তব্য (ঐচ্ছিক)')}
                    rows={1}
                    value={feedbacks[item.id] ?? ''}
                    onChange={(e) =>
                      setFeedbacks((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                  />
                  <Button
                    variant="primary"
                    disabled={submittingId === item.id || gradedSuccess[item.id]}
                    onClick={() => void handleSubmitGrade(item)}
                  >
                    {gradedSuccess[item.id]
                      ? bi('✓ Graded', '✓ মূল্যায়িত')
                      : submittingId === item.id
                        ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                        : bi('Save Grade', 'নম্বর সংরক্ষণ করুন')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Can>
  );
}
