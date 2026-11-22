'use client';

import React, { useState, useEffect, useRef, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';

// STRICT ZERO-LEAKAGE INVARIANT:
// Question data delivered to student client MUST NOT contain `isCorrect`,
// correct options, or answer keys under ANY circumstances.
interface ClientExamQuestion {
  id: string;
  order: number;
  type: 'MCQ' | 'MULTIPLE_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  text: string;
  points: number;
  options?: { id: string; text: string }[] | undefined; // strictly id and text ONLY!
}

interface AttemptSession {
  attemptId: string;
  examId: string;
  examTitle: string;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string; // Server authoritative ISO string
  questions: ClientExamQuestion[];
  savedAnswers: Record<string, string | string[]>;
  resultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
}

export default function OnlineExamTakingPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const resolvedParams = use(params);
  const examId = resolvedParams.examId;
  const router = useRouter();

  // Attempt session state
  const [session, setSession] = useState<AttemptSession | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string | string[]>>({});
  const [autosaveStatus, setAutosaveStatus] = useState<'IDLE' | 'SAVING' | 'SAVED' | 'ERROR'>('IDLE');
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  // Authoritative server-driven timer countdown
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  // Anti-cheating advisory telemetry signals
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [clipboardCount, setClipboardCount] = useState(0);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<{
    score?: number;
    maxScore?: number;
    message: string;
  } | null>(null);

  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize or Reconnect session on mount
  useEffect(() => {
    // In production, loads from `/api/online-exams/:examId/attempts/start`
    // Returns randomized questions for this attempt seed WITHOUT answer keys
    const mockSession: AttemptSession = {
      attemptId: `att-${examId}-student-01`,
      examId,
      examTitle: 'পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)',
      durationMinutes: 30,
      startedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      expiresAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(), // 25 mins left
      resultsPolicy: 'AFTER_EXAM_END',
      questions: [
        {
          id: 'q-101',
          order: 1,
          type: 'MCQ',
          text: 'নিচের কোনটি ভেক্টর রাশি?',
          points: 1,
          options: [
            { id: 'opt-a', text: 'দ্রুতি' },
            { id: 'opt-b', text: 'বেগ' },
            { id: 'opt-c', text: 'কাজ' },
            { id: 'opt-d', text: 'শক্তি' },
          ],
        },
        {
          id: 'q-102',
          order: 2,
          type: 'MULTIPLE_SELECT',
          text: 'গতির সমীকরণ সম্পর্কিত সঠিক সম্পর্ক কোনগুলো? (একাধিক উত্তর হতে পারে)',
          points: 2,
          options: [
            { id: 'opt-2a', text: 'v = u + at' },
            { id: 'opt-2b', text: 's = ut + (1/2)at²' },
            { id: 'opt-2c', text: 'v² = u² + 2as' },
            { id: 'opt-2d', text: 's = (u + v)t' },
          ],
        },
        {
          id: 'q-103',
          order: 3,
          type: 'TRUE_FALSE',
          text: 'সমবেগে চলমান কোনো বস্তুর ত্বরণ সর্বদা শূন্য।',
          points: 1,
          options: [
            { id: 'opt-tf-true', text: 'সত্য (True)' },
            { id: 'opt-tf-false', text: 'মিথ্যা (False)' },
          ],
        },
        {
          id: 'q-104',
          order: 4,
          type: 'SHORT_ANSWER',
          text: 'নিউটনের গতির ১ম সূত্রটি বিবৃত কর এবং এর থেকে জড়তার ধারণা কীভাবে পাওয়া যায় ব্যাখ্যা কর।',
          points: 4,
        },
      ],
      savedAnswers: {
        'q-101': 'opt-b', // reconnected with saved answer
      },
    };

    setSession(mockSession);
    setSelectedAnswers(mockSession.savedAnswers);

    // Initial countdown calculation against authoritative server expiresAt
    const initialSeconds = Math.max(
      0,
      Math.floor((new Date(mockSession.expiresAt).getTime() - Date.now()) / 1000),
    );
    setRemainingSeconds(initialSeconds);
  }, [examId]);

  // Authoritative server-driven timer countdown tick
  useEffect(() => {
    if (!session || isExpired || submissionResult) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const expiresAtMs = new Date(session.expiresAt).getTime();
      const diff = Math.floor((expiresAtMs - now) / 1000);

      if (diff <= 0) {
        setRemainingSeconds(0);
        setIsExpired(true);
        clearInterval(interval);
        // Server authoritative expiry trigger
        handleAutoSubmitOnExpiry();
      } else {
        setRemainingSeconds(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session, isExpired, submissionResult]);

  // Warning before leaving / closing tab
  useEffect(() => {
    if (submissionResult) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'আপনি পরীক্ষার মাঝপথে আছেন! পেজ ত্যাগ করলে অসম্পূর্ণ পরীক্ষা জমা হয়ে যেতে পারে।';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [submissionResult]);

  // Anti-cheating advisory telemetry listener (tab switch & paste detection)
  useEffect(() => {
    if (submissionResult) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount((prev) => prev + 1);
        // Telemetry beacon to backend (advisory flag)
        if (session) {
          fetch(`/api/online-exams/attempts/${session.attemptId}/telemetry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventType: 'TAB_SWITCH', timestamp: new Date().toISOString() }),
            keepalive: true,
          }).catch(() => {});
        }
      }
    };

    const handleCopyPaste = (e: ClipboardEvent) => {
      setClipboardCount((prev) => prev + 1);
      if (session) {
        fetch(`/api/online-exams/attempts/${session.attemptId}/telemetry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'CLIPBOARD_PASTE',
            timestamp: new Date().toISOString(),
          }),
          keepalive: true,
        }).catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('paste', handleCopyPaste);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('paste', handleCopyPaste);
    };
  }, [session, submissionResult]);

  // Autosave answers with debounce
  const triggerAutosave = useCallback(
    (updatedAnswers: Record<string, string | string[]>) => {
      if (!session) return;
      setAutosaveStatus('SAVING');

      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current);
      }

      autosaveTimeoutRef.current = setTimeout(async () => {
        try {
          // Simulate PATCH /api/online-exams/attempts/:id/answers
          await new Promise((resolve) => setTimeout(resolve, 400));
          setAutosaveStatus('SAVED');
          setLastSavedTime(new Date().toLocaleTimeString('bn-BD'));
        } catch {
          setAutosaveStatus('ERROR');
        }
      }, 600);
    },
    [session],
  );

  const handleSelectOption = (questionId: string, optionId: string) => {
    const updated = { ...selectedAnswers, [questionId]: optionId };
    setSelectedAnswers(updated);
    triggerAutosave(updated);
  };

  const handleToggleMultiOption = (questionId: string, optionId: string) => {
    const current = (selectedAnswers[questionId] as string[]) || [];
    const updatedList = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];

    const updated = { ...selectedAnswers, [questionId]: updatedList };
    setSelectedAnswers(updated);
    triggerAutosave(updated);
  };

  const handleShortAnswerChange = (questionId: string, text: string) => {
    const updated = { ...selectedAnswers, [questionId]: text };
    setSelectedAnswers(updated);
    triggerAutosave(updated);
  };

  const handleAutoSubmitOnExpiry = async () => {
    if (!session || submissionResult) return;
    setIsSubmitting(true);
    // Submit current answers before server closes attempt
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmissionResult({
        message: 'পরীক্ষার নির্ধারিত সময় সমাপ্ত হয়েছে। আপনার উত্তরপত্র স্বয়ংক্রিয়ভাবে জমা নেওয়া হয়েছে।',
      });
    }, 800);
  };

  const handleManualSubmit = async () => {
    if (!session) return;
    setIsSubmitting(true);
    setShowSubmitModal(false);

    // Call submit endpoint
    setTimeout(() => {
      setIsSubmitting(false);
      if (session.resultsPolicy === 'IMMEDIATELY') {
        setSubmissionResult({
          score: 3,
          maxScore: 4,
          message: 'আপনার উত্তরপত্র সফলভাবে জমা হয়েছে। অটো-গ্রেডিং ফলাফল নিচে প্রদর্শিত হলো:',
        });
      } else if (session.resultsPolicy === 'AFTER_EXAM_END') {
        setSubmissionResult({
          message:
            'আপনার উত্তরপত্র সফলভাবে জমা হয়েছে। প্রতিষ্ঠানের নীতি অনুযায়ী পরীক্ষার নির্ধারিত সময় শেষ হওয়ার পর পূর্ণ ফলাফল প্রকাশিত হবে।',
        });
      } else {
        setSubmissionResult({
          message:
            'আপনার উত্তরপত্র সফলভাবে জমা হয়েছে। সংক্ষিপ্ত লিখিত উত্তরসমূহ শিক্ষক কর্তৃক মূল্যায়িত হওয়ার পর ফলাফল দেখতে পাবেন।',
        });
      }
    }, 800);
  };

  if (!session) {
    return (
      <div className="p-12 text-center text-slate-500 text-sm">
        পরীক্ষা সেশন লোড হচ্ছে...
      </div>
    );
  }

  // Submission Complete View
  if (submissionResult) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center space-y-5">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-3xl mx-auto font-bold">
          ✓
        </div>
        <h1 className="text-2xl font-bold text-slate-900">পরীক্ষা সমাপ্ত ও উত্তরপত্র জমা সম্পন্ন</h1>
        <p className="text-sm text-slate-600 leading-relaxed">{submissionResult.message}</p>

        {submissionResult.score !== undefined && (
          <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl max-w-sm mx-auto">
            <span className="text-xs text-emerald-800 font-semibold block">প্রাপ্ত নম্বর</span>
            <span className="text-3xl font-black text-emerald-900 mt-1 block">
              {submissionResult.score} / {submissionResult.maxScore}
            </span>
          </div>
        )}

        <div className="pt-4">
          <Button onClick={() => router.push('/portal/online-exams')} className="w-full sm:w-auto">
            অনলাইন পরীক্ষা তালিকায় ফিরে যান
          </Button>
        </div>
      </div>
    );
  }

  const currentQ = session.questions[currentQuestionIndex];
  if (!currentQ) {
    return (
      <div className="p-12 text-center text-slate-500 text-sm">
        প্রশ্ন পাওয়া যায়নি।
      </div>
    );
  }
  const minutes = Math.floor((remainingSeconds || 0) / 60);
  const seconds = (remainingSeconds || 0) % 60;
  const answeredCount = Object.keys(selectedAnswers).filter(
    (k) =>
      selectedAnswers[k] &&
      (Array.isArray(selectedAnswers[k]) ? (selectedAnswers[k] as string[]).length > 0 : true),
  ).length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 select-none">
      {/* Top Authoritative Timer & Status Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs sticky top-16 z-20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-sm font-bold text-slate-900">{session.examTitle}</h1>
          <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
            <span>
              প্রশ্ন: {currentQuestionIndex + 1}/{session.questions.length}
            </span>
            <span>• উত্তর দেওয়া হয়েছে: {answeredCount} টি</span>
          </div>
        </div>

        {/* Server Authoritative Timer Countdown */}
        <div className="flex items-center gap-4">
          {/* Autosave Indicator */}
          <div className="text-right hidden sm:block">
            <span className="text-[11px] font-medium flex items-center gap-1.5 justify-end">
              {autosaveStatus === 'SAVING' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-spin"></span>
                  <span className="text-amber-700">সংরক্ষিত হচ্ছে...</span>
                </>
              ) : autosaveStatus === 'SAVED' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-emerald-700">সংরক্ষিত ({lastSavedTime || 'এখন'})</span>
                </>
              ) : autosaveStatus === 'ERROR' ? (
                <span className="text-rose-600">সংরক্ষণে ত্রুটি</span>
              ) : (
                <span className="text-slate-400">খসড়া সংরক্ষিত</span>
              )}
            </span>
          </div>

          <div
            className={`px-4 py-2 rounded-xl border flex items-center gap-2 font-mono font-bold text-sm ${
              remainingSeconds !== null && remainingSeconds < 300
                ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
                : 'bg-slate-50 text-slate-800 border-slate-200'
            }`}
          >
            <span>⏱️</span>
            <span>
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
          </div>

          <Button
            size="sm"
            onClick={() => setShowSubmitModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            পরীক্ষা জমা দিন ➔
          </Button>
        </div>
      </div>

      {/* Warning banner for anti-cheat proctoring */}
      {(tabSwitchCount > 0 || clipboardCount > 0) && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>
              দৃষ্টি আকর্ষণ: স্ক্রিন পরিবর্তন ({tabSwitchCount} বার) বা কপি-পেস্ট সনাক্ত হয়েছে। এই তথ্য শিক্ষকের অডিট লগে সংরক্ষিত হচ্ছে।
            </span>
          </div>
          <span className="text-[10px] text-amber-700 font-semibold">সতর্কতামূলক সংকেত</span>
        </div>
      )}

      {/* Question Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <span className="px-3 py-1 bg-slate-100 text-slate-800 text-xs font-bold rounded-lg">
            প্রশ্ন নং {currentQuestionIndex + 1}
          </span>
          <span className="text-xs font-semibold text-slate-500">
            নম্বর: {currentQ.points} | ধরন:{' '}
            {currentQ.type === 'MCQ'
              ? 'একক পছন্দ'
              : currentQ.type === 'MULTIPLE_SELECT'
              ? 'একাধিক পছন্দ'
              : currentQ.type === 'TRUE_FALSE'
              ? 'সত্য / মিথ্যা'
              : 'সংক্ষিপ্ত উত্তর'}
          </span>
        </div>

        {/* Question Text */}
        <h2 className="text-base font-bold text-slate-900 leading-relaxed">{currentQ.text}</h2>

        {/* Question Options or Textarea (NO answer keys present in client state) */}
        {currentQ.type === 'MCQ' || currentQ.type === 'TRUE_FALSE' ? (
          <div className="space-y-3">
            {currentQ.options?.map((opt) => {
              const isSelected = selectedAnswers[currentQ.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(currentQ.id, opt.id)}
                  className={`w-full text-left p-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-between ${
                    isSelected
                      ? 'border-brand-primary bg-brand-primary/5 text-brand-primary font-bold shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <span>{opt.text}</span>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      isSelected ? 'border-brand-primary bg-brand-primary text-white' : 'border-slate-300'
                    }`}
                  >
                    {isSelected && <span className="text-xs font-bold">●</span>}
                  </div>
                </button>
              );
            })}
          </div>
        ) : currentQ.type === 'MULTIPLE_SELECT' ? (
          <div className="space-y-3">
            {currentQ.options?.map((opt) => {
              const currentList = (selectedAnswers[currentQ.id] as string[]) || [];
              const isSelected = currentList.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleToggleMultiOption(currentQ.id, opt.id)}
                  className={`w-full text-left p-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-between ${
                    isSelected
                      ? 'border-brand-primary bg-brand-primary/5 text-brand-primary font-bold shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <span>{opt.text}</span>
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center ${
                      isSelected ? 'border-brand-primary bg-brand-primary text-white' : 'border-slate-300'
                    }`}
                  >
                    {isSelected && <span className="text-xs font-bold">✓</span>}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              আপনার উত্তর এখানে পরিষ্কারভাবে লিখুন (সর্বোচ্চ ৫০০ শব্দ):
            </label>
            <Textarea
              rows={6}
              placeholder="এখানে উত্তর লিখুন..."
              value={(selectedAnswers[currentQ.id] as string) || ''}
              onChange={(e) => handleShortAnswerChange(currentQ.id, e.target.value)}
            />
          </div>
        )}

        {/* Navigation buttons */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <Button
            variant="secondary"
            disabled={currentQuestionIndex === 0}
            onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
          >
            ← পূর্ববর্তী প্রশ্ন
          </Button>

          {currentQuestionIndex < session.questions.length - 1 ? (
            <Button
              onClick={() =>
                setCurrentQuestionIndex((prev) => Math.min(session.questions.length - 1, prev + 1))
              }
            >
              পরবর্তী প্রশ্ন ➔
            </Button>
          ) : (
            <Button
              onClick={() => setShowSubmitModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              পরীক্ষা পর্যালোচনা ও জমা দিন
            </Button>
          )}
        </div>
      </div>

      {/* Question Palette / Quick Jumper */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <h3 className="text-xs font-bold text-slate-700 mb-3">সকল প্রশ্নের তালিকা (Question Palette):</h3>
        <div className="flex flex-wrap gap-2">
          {session.questions.map((q, idx) => {
            const hasAnswer =
              selectedAnswers[q.id] &&
              (Array.isArray(selectedAnswers[q.id])
                ? (selectedAnswers[q.id] as string[]).length > 0
                : true);
            const isCurrent = idx === currentQuestionIndex;

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`w-9 h-9 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                  isCurrent
                    ? 'ring-2 ring-brand-primary font-black bg-brand-primary text-white shadow-xs'
                    : hasAnswer
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      <Modal
        isOpen={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        title="উত্তরপত্র জমা নিশ্চিতকরণ"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            আপনি মোট <strong>{session.questions.length}</strong> টির মধ্যে{' '}
            <strong>{answeredCount}</strong> টি প্রশ্নের উত্তর দিয়েছেন।
          </p>

          {answeredCount < session.questions.length && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs">
              ⚠️ এখনও {session.questions.length - answeredCount} টি প্রশ্ন অনুত্তরিত রয়েছে। একবার জমা দেওয়ার পর আর পরিবর্তন করা সম্ভব হবে না।
            </div>
          )}

          <p className="text-xs text-slate-500">
            আপনি কি নিশ্চিত যে আপনার উত্তরপত্র জমা দিতে চান?
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowSubmitModal(false)}>
              ফিরে যান ও পরীক্ষা চালিয়ে যান
            </Button>
            <Button
              onClick={handleManualSubmit}
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              {isSubmitting ? 'জমা হচ্ছে...' : 'হ্যাঁ, নিশ্চিতভাবে জমা দিন'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
