'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient } from '@/lib/api-client';
import { Button, Input } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface ProctoringSignal {
  id: string;
  signalType: string;
  occurredAt?: string;
  createdAt?: string;
  contextSummary?: string;
  metadata?: Record<string, unknown>;
}

interface OnlineExamSummary {
  id: string;
  title: string;
  status: string;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.signals)) return obj.signals as T[];
  }
  return [];
}

export default function AntiCheatProctoringPage() {
  const { locale, bi } = useDashboardI18n();
  const [exams, setExams] = useState<OnlineExamSummary[]>([]);
  const [attemptIdInput, setAttemptIdInput] = useState('');
  const [signals, setSignals] = useState<ProctoringSignal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isInspecting, setIsInspecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadExams = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<unknown>('/api/v1/online-exams/exams');
      setExams(extractList<OnlineExamSummary>(res));
    } catch (err) {
      setExams([]);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load exams.', 'পরীক্ষার তালিকা লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const handleInspectAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attemptIdInput.trim()) return;
    setIsInspecting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<unknown>(
        `/api/v1/online-exams/proctoring/${encodeURIComponent(attemptIdInput.trim())}/signals`,
      );
      setSignals(extractList<ProctoringSignal>(res));
    } catch (err) {
      setSignals([]);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load proctoring signals.', 'প্রক্টরিং সিগন্যাল লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsInspecting(false);
    }
  };

  return (
    <Can
      permission="onlineexam.manage"
      fallback={
        <div className="p-6 text-rose-600">
          <LiveApiSyncBadge endpoint="/api/v1/online-exams/exams" label="Exam Proctoring API" />
          {bi(
            'Unauthorized access. Permission is required to view proctoring telemetry.',
            'অননুমোদিত অ্যাক্সেস। প্রক্টরিং টেলিমেট্রি দেখতে পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        <LiveApiSyncBadge endpoint="/api/v1/online-exams/exams" label="Exam Proctoring API" />

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi(
                'Anti-Cheat Telemetry & Proctoring Monitor',
                'অ্যান্টি-চিট টেলিমেট্রি ও প্রক্টরিং মনিটর',
              )}
            </h1>
            <p className="text-sm text-slate-500">
              {bi(
                'Inspect tab-switch, copy-paste, and device change signals for online exam attempts',
                'অনলাইন পরীক্ষায় ট্যাব পরিবর্তন, কপি-পেস্ট ও ডিভাইস পরিবর্তনের অডিট সিগন্যাল পর্যালোচনা করুন',
              )}
            </p>
          </div>
          <Button variant="outline" onClick={() => void loadExams()} disabled={isLoading}>
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>

        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
          {bi(
            '🛡️ Privacy & Child-Safe Proctoring Policy: No silent webcam or microphone recording is performed. Only browser tab-switch, copy-paste, and session metadata signals are audited.',
            '🛡️ শিশু-বান্ধব গোপনীয়তা নীতি: কোনো গোপন ক্যামেরা বা মাইক্রোফোন রেকর্ডিং করা হয় না। শুধুমাত্র ট্যাব পরিবর্তন, কপি-পেস্ট ও সেশন মেটাডাটা অডিট করা হয়।',
          )}
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}

        <form
          onSubmit={(e) => void handleInspectAttempt(e)}
          className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-end gap-3"
        >
          <div className="flex-1 w-full">
            <Input
              label={bi('Inspect Attempt ID (UUID)', 'অ্যাটেম্পট আইডি দিয়ে যাচাই করুন (UUID)')}
              value={attemptIdInput}
              onChange={(e) => setAttemptIdInput(e.target.value)}
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
            />
          </div>
          <Button type="submit" variant="primary" disabled={isInspecting || !attemptIdInput.trim()}>
            {isInspecting ? bi('Checking...', 'যাচাই হচ্ছে...') : bi('Load Signals', 'সিগন্যাল দেখুন')}
          </Button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi(`Online Exams (${exams.length})`, `অনলাইন পরীক্ষাসমূহ (${exams.length})`)}
            </h2>
            {exams.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {bi('No online exams created yet.', 'এখনো কোনো অনলাইন পরীক্ষা তৈরি করা হয়নি।')}
              </p>
            ) : (
              <div className="space-y-2">
                {exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-800">{ex.title}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                      {ex.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi(`Telemetry Signals (${signals.length})`, `টেলিমেট্রি সিগন্যাল (${signals.length})`)}
            </h2>
            {signals.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {bi(
                  'No proctoring signals loaded. Enter an exam attempt ID above to inspect its telemetry log.',
                  'কোনো প্রক্টরিং সিগন্যাল লোড করা হয়নি। টেলিমেট্রি দেখতে উপরে অ্যাটেম্পট আইডি দিন।',
                )}
              </p>
            ) : (
              <div className="space-y-2">
                {signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="p-3 rounded-lg bg-rose-50/60 border border-rose-200 text-xs space-y-1"
                  >
                    <div className="flex justify-between">
                      <span className="font-mono font-bold text-rose-700">{sig.signalType}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {sig.occurredAt || sig.createdAt
                          ? new Date(sig.occurredAt || sig.createdAt!).toLocaleString(
                              locale === 'bn' ? 'bn-BD' : 'en-US',
                              { timeZone: 'Asia/Dhaka' },
                            )
                          : '-'}
                      </span>
                    </div>
                    {sig.contextSummary && <p className="text-slate-700">{sig.contextSummary}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Can>
  );
}
