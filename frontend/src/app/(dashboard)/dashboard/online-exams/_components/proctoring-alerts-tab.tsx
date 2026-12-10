'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { AlertTriangleIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import type { Locale } from '@/lib/i18n/types';

interface ExamSummary {
  id: string;
  title: string;
  status: string;
  _count?: { attempts?: number };
}

interface ProctoringAttemptRow {
  id: string;
  examId: string;
  attemptNumber: number;
  status: string;
  totalScore?: number | string | null;
  isPassed?: boolean | null;
  startedAt: string;
  submittedAt?: string | null;
  isAutoSubmitted?: boolean;
  student?: {
    id: string;
    studentCode?: string | null;
    nameEn?: string | null;
    nameBn?: string | null;
  } | null;
  _count?: { cheatingSignals?: number };
}

interface TelemetrySignal {
  id: string;
  signalType: string;
  occurredAt?: string;
  contextSummary?: string | null;
}

interface SignalsSummaryResponse {
  totalSignals: number;
  tabSwitchCount: number;
  copyPasteCount: number;
  deviceChangeCount: number;
  abnormalSpeedCount: number;
  signals: TelemetrySignal[];
}

interface ProctoringAlertsTabProps {
  exams: ExamSummary[];
}

function extractErr(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.userMessage || err.message || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

function formatDhakaTime(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '—';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    const text = dt.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return formatDigits(text, locale);
  } catch {
    return iso;
  }
}

export function ProctoringAlertsTab({ exams }: ProctoringAlertsTabProps) {
  const { bi, locale } = useDashboardI18n();
  const isBn = locale === 'bn';

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [attempts, setAttempts] = useState<ProctoringAttemptRow[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);

  const [selectedAttemptId, setSelectedAttemptId] = useState<string>('');
  const [signalSummary, setSignalSummary] = useState<SignalsSummaryResponse | null>(null);
  const [signalsLoading, setSignalsLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const loadAttemptsForExam = useCallback(
    async (examId: string) => {
      if (!examId) return;
      setAttemptsLoading(true);
      setError(null);
      setSelectedAttemptId('');
      setSignalSummary(null);
      try {
        const res = await apiClient.get<{ attempts?: ProctoringAttemptRow[] }>(
          `/api/v1/online-exams/exams/${encodeURIComponent(examId)}/proctoring-attempts`,
        );
        setAttempts(Array.isArray(res?.attempts) ? res.attempts : []);
      } catch (err: unknown) {
        setAttempts([]);
        setError(
          extractErr(
            err,
            bi('Failed to load exam attempts.', 'পরীক্ষার অংশগ্রহণকারী তালিকা লোড করা যায়নি।'),
          ),
        );
      } finally {
        setAttemptsLoading(false);
      }
    },
    [bi],
  );

  const loadSignalsForAttempt = useCallback(
    async (attemptId: string) => {
      if (!attemptId) return;
      setSelectedAttemptId(attemptId);
      setSignalsLoading(true);
      setError(null);
      try {
        const res = await apiClient.get<SignalsSummaryResponse>(
          `/api/v1/online-exams/proctoring/${encodeURIComponent(attemptId)}/signals`,
        );
        setSignalSummary(res);
      } catch (err: unknown) {
        setSignalSummary(null);
        setError(
          extractErr(
            err,
            bi('Failed to load proctoring signals.', 'প্রক্টরিং সিগন্যাল লোড করা যায়নি।'),
          ),
        );
      } finally {
        setSignalsLoading(false);
      }
    },
    [bi],
  );

  useEffect(() => {
    if (exams.length > 0 && !selectedExamId) {
      const firstExam = exams[0]!;
      setSelectedExamId(firstExam.id);
      void loadAttemptsForExam(firstExam.id);
    }
  }, [exams, selectedExamId, loadAttemptsForExam]);

  const formatSignalLabel = (type: string) => {
    if (type === 'TAB_SWITCH') return bi('Tab Switch', 'ট্যাব পরিবর্তন');
    if (type === 'COPY_PASTE') return bi('Copy / Paste', 'কপি / পেস্ট');
    if (type === 'DEVICE_CHANGE') return bi('Device Change', 'ডিভাইস পরিবর্তন');
    if (type === 'ABNORMAL_SPEED') return bi('Abnormal Speed', 'অস্বাভাবিক গতি');
    return type;
  };

  return (
    <div className="space-y-4">
      {/* Child-Safe Proctoring Policy Banner */}
      <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-xs text-[#1B5E20] flex items-start gap-2.5">
        <ShieldCheckIcon className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" />
        <span>
          {bi(
            'Child-Safe Privacy Policy: No silent webcam or microphone recording is performed. Only advisory browser tab-switch, copy-paste, and session telemetry signals are recorded for teacher review — students are never auto-disqualified.',
            'শিশু-বান্ধব গোপনীয়তা নীতি: কোনো গোপন ক্যামেরা বা মাইক্রোফোন রেকর্ডিং করা হয় না। শুধুমাত্র ট্যাব পরিবর্তন, কপি-পেস্ট এবং সেশন টেলিমেট্রি অডিট করা হয় এবং কোনো শিক্ষার্থীকে স্বয়ংক্রিয়ভাবে বাতিল করা হয় না।',
          )}
        </span>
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

      {/* Exam Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-none p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Select Online Exam to Inspect', 'পর্যালোচনার জন্য অনলাইন পরীক্ষা নির্বাচন করুন')}
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              void loadAttemptsForExam(e.target.value);
            }}
            className="w-full sm:max-w-md px-3 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('-- Select Exam --', '-- পরীক্ষা নির্বাচন করুন --')}</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({formatDigits(ex._count?.attempts ?? 0, locale)}{' '}
                {bi('attempts', 'অংশগ্রহণ')})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={!selectedExamId || attemptsLoading}
          onClick={() => void loadAttemptsForExam(selectedExamId)}
          className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50 shrink-0"
        >
          {bi('Refresh Attempts', 'তালিকা রিফ্রেশ')}
        </button>
      </div>

      {/* Split Workspace: Attempts List + Telemetry Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Attempts for Selected Exam */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Student Attempts', 'শিক্ষার্থীদের অংশগ্রহণ')} (
              {formatDigits(attempts.length, locale)})
            </h3>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {attemptsLoading ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {bi('Loading student attempts...', 'অংশগ্রহণকারী তালিকা লোড হচ্ছে...')}
              </div>
            ) : attempts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {bi(
                  'No student attempts recorded for this exam yet.',
                  'এই পরীক্ষায় এখনো কোনো শিক্ষার্থী অংশগ্রহণ করেনি।',
                )}
              </div>
            ) : (
              attempts.map((att) => {
                const isSelected = att.id === selectedAttemptId;
                const flagCount = att._count?.cheatingSignals ?? 0;
                const studentName = isBn
                  ? att.student?.nameBn || att.student?.nameEn || att.student?.studentCode || att.id
                  : att.student?.nameEn ||
                    att.student?.nameBn ||
                    att.student?.studentCode ||
                    att.id;

                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => void loadSignalsForAttempt(att.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer border-l-4 ${
                      isSelected
                        ? 'bg-[#EDF7EE] border-l-[#2E7D32]'
                        : 'bg-white border-l-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{studentName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {att.student?.studentCode ? `${att.student.studentCode} · ` : ''}
                          {att.status}
                          {att.totalScore !== null && att.totalScore !== undefined
                            ? ` · ${bi('Score:', 'নম্বর:')} ${formatDigits(Number(att.totalScore), locale)}`
                            : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 border rounded-none shrink-0 ${
                          flagCount > 0
                            ? 'bg-red-50 text-red-800 border-red-200'
                            : 'bg-[#EDF7EE] text-[#1B5E20] border-[#C8E6C9]'
                        }`}
                      >
                        {formatDigits(flagCount, locale)} {bi('flags', 'সতর্কতা')}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {bi('Started:', 'শুরু:')} {formatDhakaTime(att.startedAt, locale)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Signals Breakdown & Timeline */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-none overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Advisory Telemetry Details', 'অ্যাডভাইজরি টেলিমেট্রি বিবরণ')}
            </h3>
          </div>

          <div className="p-4 space-y-4">
            {signalsLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi('Loading telemetry signals...', 'টেলিমেট্রি তথ্য লোড হচ্ছে...')}
              </div>
            ) : !signalSummary ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'Select a student attempt on the left to inspect its telemetry log.',
                  'টেলিমেট্রি লগ দেখতে বাম পাশের তালিকা থেকে একজন শিক্ষার্থীর অ্যাটেম্পট নির্বাচন করুন।',
                )}
              </div>
            ) : (
              <>
                {/* Signal Category Counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-slate-50 border border-slate-200 p-3 rounded-none">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      {bi('Tab Switches', 'ট্যাব পরিবর্তন')}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(signalSummary.tabSwitchCount, locale)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3 rounded-none">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      {bi('Copy / Paste', 'কপি / পেস্ট')}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(signalSummary.copyPasteCount, locale)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3 rounded-none">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      {bi('Device Change', 'ডিভাইস পরিবর্তন')}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(signalSummary.deviceChangeCount, locale)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3 rounded-none">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      {bi('Abnormal Speed', 'অস্বাভাবিক গতি')}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {formatDigits(signalSummary.abnormalSpeedCount, locale)}
                    </div>
                  </div>
                </div>

                {/* Signal Log */}
                {signalSummary.signals.length === 0 ? (
                  <div className="p-6 text-center bg-[#EDF7EE] border border-[#C8E6C9] text-xs text-[#1B5E20] rounded-none">
                    {bi(
                      'Clean attempt — no suspicious telemetry signals recorded.',
                      'কোনো সন্দেহজনক টেলিমেট্রি সিগন্যাল পাওয়া যায়নি।',
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto">
                    {signalSummary.signals.map((sig) => (
                      <div
                        key={sig.id}
                        className="p-3 bg-red-50/60 border border-red-200 rounded-none text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-red-800">
                            {formatSignalLabel(sig.signalType)}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {formatDhakaTime(sig.occurredAt, locale)}
                          </span>
                        </div>
                        {sig.contextSummary && (
                          <p className="text-slate-700">{sig.contextSummary}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
