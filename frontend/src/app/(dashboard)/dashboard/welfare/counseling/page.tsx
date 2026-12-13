'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  BreakGlassAuthorizationModal,
  CounselingSessionDetailModal,
  NewCounselingSessionModal,
} from './_components/CounselingModals';
import { CounselingRegisterSection } from './_components/CounselingRegisterSection';
import { CounselingSummaryCards } from './_components/CounselingSummaryCards';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  extractArray,
  normalizeSessionsResponse,
  type BreakGlassGrant,
  type CounselingPaginationMeta,
  type CounselingSessionDetail,
  type CounselingSessionSummary,
  type CounselingSessionType,
  type StudentOption,
} from './_components/types';

export default function CounselingPage() {
  const { bi } = useDashboardI18n();
  const { user } = useAuth();
  const roleUpper = (user?.role ?? '').toUpperCase();
  const isCounselor = roleUpper === 'COUNSELOR' || roleUpper === 'SUPER_ADMIN';
  const canBreakGlass = [
    'PRINCIPAL',
    'VICE_PRINCIPAL',
    'HEADMASTER',
    'OWNER',
    'SUPER_ADMIN',
  ].includes(roleUpper);

  const [sessions, setSessions] = useState<CounselingSessionSummary[]>([]);
  const [meta, setMeta] = useState<CounselingPaginationMeta>({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 1,
  });
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sessionTypeFilter, setSessionTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [activeBreakGlass, setActiveBreakGlass] = useState<BreakGlassGrant | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const [breakGlassModalOpen, setBreakGlassModalOpen] = useState(false);
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<CounselingSessionDetail | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const loadStudents = useCallback(async () => {
    try {
      const res = await apiClient.get<unknown>('/api/v1/students?limit=100');
      setStudents(extractArray<StudentOption>(res));
    } catch {
      // Non-fatal if role lacks general student directory access
    }
  }, []);

  const loadSessions = useCallback(
    async (studentIdOverride?: string) => {
      if (!isCounselor && !studentIdOverride) {
        setSessions([]);
        setMeta({ page: 1, limit: 20, totalItems: 0, totalPages: 1 });
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', '20');
        if (studentIdOverride) params.set('studentId', studentIdOverride);
        if (sessionTypeFilter !== 'ALL') params.set('sessionType', sessionTypeFilter);
        if (searchQuery.trim()) params.set('search', searchQuery.trim());

        const res = await apiClient.get<unknown>(
          `/api/v1/counseling/sessions?${params.toString()}`,
          { bypassCache: true },
        );
        const normalized = normalizeSessionsResponse(res, 20);
        setSessions(normalized.data);
        setMeta(normalized.meta);
      } catch (err) {
        setError(
          errMsg(err, bi('Failed to load counseling sessions', 'কাউন্সেলিং সেশন লোড ব্যর্থ হয়েছে')),
        );
      } finally {
        setLoading(false);
      }
    },
    [bi, errMsg, isCounselor, page, searchQuery, sessionTypeFilter],
  );

  useEffect(() => {
    if (isCounselor || canBreakGlass) {
      void loadStudents();
    }
    if (isCounselor) {
      void loadSessions();
    } else if (activeBreakGlass?.isActive) {
      void loadSessions(activeBreakGlass.studentId);
    }
  }, [
    activeBreakGlass?.isActive,
    activeBreakGlass?.studentId,
    canBreakGlass,
    isCounselor,
    loadSessions,
    loadStudents,
  ]);

  const activeBreakGlassStudentName = useMemo(() => {
    if (!activeBreakGlass) return '';
    const matchStudent = students.find((s) => s.id === activeBreakGlass.studentId);
    if (matchStudent) return matchStudent.nameBn || matchStudent.nameEn || 'Selected Student';
    const matchSession = sessions.find((s) => s.studentId === activeBreakGlass.studentId);
    return matchSession ? matchSession.studentName : bi('Selected Student', 'নির্বাচিত শিক্ষার্থী');
  }, [activeBreakGlass, bi, sessions, students]);

  useEffect(() => {
    if (!activeBreakGlass?.isActive) return;

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((activeBreakGlass.expiresAt - Date.now()) / 1000));
      setRemainingSeconds(diff);

      if (diff <= 0) {
        setActiveBreakGlass(null);
        setSelectedSession(null);
        setSessions([]);
        setFeedback(
          bi(
            'Break-glass emergency access has expired. Session notes are hidden again.',
            'ব্রেক-গ্লাস জরুরি এক্সেসের মেয়াদ শেষ হয়েছে। সেশন নোটসমূহ পুনরায় গোপন করা হয়েছে।',
          ),
        );
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeBreakGlass, bi]);

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return bi(
      `${mins} min ${secs < 10 ? '0' : ''}${secs} sec`,
      `${mins} মিনিট ${secs < 10 ? '0' : ''}${secs} সেকেন্ড`,
    );
  };

  const handleOpenSessionNotes = async (sessionId: string) => {
    setDetailLoadingId(sessionId);
    setError(null);
    try {
      const reasonCode = activeBreakGlass?.isActive ? 'EMERGENCY' : 'CARE';
      const detail = await apiClient.get<CounselingSessionDetail>(
        `/api/v1/counseling/sessions/${encodeURIComponent(sessionId)}?reasonCode=${reasonCode}`,
        { bypassCache: true },
      );
      setSelectedSession(detail);
    } catch (err) {
      setError(
        errMsg(
          err,
          bi('Unable to decrypt counseling session notes.', 'সেশন নোট ডিক্রিপ্ট ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setDetailLoadingId(null);
    }
  };

  const handleInitiateBreakGlass = async (
    studentId: string,
    reason: string,
    durationMinutes: number,
  ) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<{
        id: string;
        studentId: string;
        expiresAt: string;
        isActive: boolean;
      }>('/api/v1/counseling/break-glass', {
        studentId,
        reason,
        durationMinutes,
      });

      const expiresAtMs = res?.expiresAt
        ? new Date(res.expiresAt).getTime()
        : Date.now() + durationMinutes * 60 * 1000;

      setActiveBreakGlass({
        id: res.id,
        isActive: true,
        studentId,
        reason,
        expiresAt: expiresAtMs,
      });
      setRemainingSeconds(Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)));
      setBreakGlassModalOpen(false);
      setFeedback(
        bi(
          'Emergency break-glass access activated! The assigned counselor has been notified.',
          'জরুরি ব্রেক-গ্লাস অ্যাক্সেস সক্রিয় হয়েছে! নির্ধারিত কাউন্সেলরকে নোটিফাই করা হয়েছে।',
        ),
      );
      await loadSessions(studentId);
    } catch (err) {
      setError(
        errMsg(
          err,
          bi('Failed to activate break-glass access', 'ব্রেক-গ্লাস অ্যাক্সেস সক্রিয় করা ব্যর্থ হয়েছে'),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeBreakGlass = async () => {
    if (!activeBreakGlass) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(
        `/api/v1/counseling/break-glass/${encodeURIComponent(activeBreakGlass.id)}/revoke`,
        {},
      );
    } catch {
      // Clear local break-glass state immediately even if server already expired it
    } finally {
      setActiveBreakGlass(null);
      setSelectedSession(null);
      setRemainingSeconds(0);
      clearApiCache('/api/v1/counseling');
      if (!isCounselor) setSessions([]);
      setSubmitting(false);
      setFeedback(
        bi(
          'Emergency break-glass access has been revoked immediately.',
          'জরুরি ব্রেক-গ্লাস এক্সেস অবিলম্বে প্রত্যাহার (Revoke) করা হয়েছে।',
        ),
      );
    }
  };

  const handleCreateSession = async (payload: {
    studentId: string;
    sessionDate: string;
    sessionType: CounselingSessionType;
    notes: string;
    actionPlan?: string;
    sharedSummary?: string;
    isSharedWithGuardian: boolean;
  }) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<{ sessionNumber?: string }>('/api/v1/counseling/sessions', {
        ...payload,
        isSharedWithStudent: false,
      });
      setFeedback(
        bi(
          `Counseling session (${res?.sessionNumber ?? 'NEW'}) encrypted and saved.`,
          `কাউন্সেলিং সেশন (${res?.sessionNumber ?? 'NEW'}) সফলভাবে এনক্রিপ্ট ও সংরক্ষণ করা হয়েছে।`,
        ),
      );
      setNewSessionOpen(false);
      setPage(1);
      await loadSessions();
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to record counseling session', 'কাউন্সেলিং সেশন সংরক্ষণ ব্যর্থ হয়েছে')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateSession = async (
    sessionId: string,
    payload: {
      notes?: string;
      actionPlan?: string;
      sharedSummary?: string;
      isSharedWithGuardian: boolean;
    },
  ) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.put(`/api/v1/counseling/sessions/${encodeURIComponent(sessionId)}`, payload);
      setFeedback(
        bi(
          'Counseling session updates re-encrypted and saved.',
          'কাউন্সেলিং সেশনের আপডেট এনক্রিপ্ট করে সংরক্ষণ করা হয়েছে।',
        ),
      );
      setSelectedSession(null);
      await loadSessions();
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to update counseling session', 'কাউন্সেলিং সেশন আপডেট ব্যর্থ হয়েছে')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async (sessionId: string, sessionNumber: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.delete(`/api/v1/counseling/sessions/${encodeURIComponent(sessionId)}`);
      setFeedback(
        bi(
          `Counseling session ${sessionNumber} archived (soft-deleted).`,
          `কাউন্সেলিং সেশন ${sessionNumber} আর্কাইভ (সফট-ডিলিট) সম্পন্ন হয়েছে।`,
        ),
      );
      setSelectedSession(null);
      await loadSessions();
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to archive counseling session', 'কাউন্সেলিং সেশন আর্কাইভ ব্যর্থ হয়েছে')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SensitiveAccessNotice
        moduleName={bi('Mental Health & Counseling', 'মানসিক স্বাস্থ্য ও কাউন্সেলিং (Counseling)')}
      />

      {/* Active Break-Glass Sticky Countdown Banner */}
      {activeBreakGlass?.isActive && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-none bg-rose-700 border border-rose-800 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangleIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">
                {bi('Emergency Break-Glass Mode Active:', 'জরুরি ব্রেক-গ্লাস মোড সক্রিয়:')}{' '}
                {activeBreakGlassStudentName}
              </p>
              <p className="text-xs text-rose-100 mt-0.5">
                {bi('Time remaining:', 'সময় বাকি:')}{' '}
                <strong className="font-mono">{formatCountdown(remainingSeconds)}</strong> ·{' '}
                {bi(
                  'Counselor alerted and permanently audited.',
                  'কাউন্সেলরকে জানানো হয়েছে ও অডিট লগে সংরক্ষিত।',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleRevokeBreakGlass()}
            className="px-3 py-1.5 rounded-none bg-white text-rose-800 hover:bg-rose-50 text-xs font-bold cursor-pointer shrink-0"
          >
            {bi('Revoke Access', 'অ্যাক্সেস সমাপ্ত করুন (Revoke)')}
          </button>
        </div>
      )}

      {/* Header */}
      <div
        className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
            <ShieldCheckIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Counseling & Psychological Support Notes', 'কাউন্সেলিং ও মনস্তাত্ত্বিক সহায়তা নোটস')}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Strictly isolated to assigned counselors; written time-limited Break-Glass protocol for executive safety overrides.',
                'শুধুমাত্র দায়িত্বপ্রাপ্ত কাউন্সেলরের জন্য সংরক্ষিত; জরুরি সুরক্ষায় অধ্যক্ষের লিখিত কারণভিত্তিক ব্রেক-গ্লাস প্রটোকল।',
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(isCounselor || canBreakGlass) && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                clearApiCache('/api/v1/students');
                void loadStudents();
                if (isCounselor || activeBreakGlass?.isActive) {
                  void loadSessions(activeBreakGlass?.studentId);
                }
              }}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          )}

          {isCounselor && (
            <button
              type="button"
              onClick={() => setNewSessionOpen(true)}
              className={PRIMARY_BTN_CLASS}
            >
              <LockIcon className="w-3.5 h-3.5" />
              {bi('New Counseling Session', '+ নতুন কাউন্সেলিং সেশন')}
            </button>
          )}

          {!isCounselor && canBreakGlass && (
            <button
              type="button"
              onClick={() => setBreakGlassModalOpen(true)}
              className={DANGER_BTN_CLASS}
            >
              <AlertTriangleIcon className="w-3.5 h-3.5" />
              {bi('Request Emergency Break-Glass', 'জরুরি ব্রেক-গ্লাস অনুরোধ (Break-Glass)')}
            </button>
          )}
        </div>
      </div>

      <CounselingSummaryCards
        sessions={sessions}
        totalSessions={meta.totalItems}
        studentsCount={students.length}
        isCounselor={isCounselor}
        breakGlassActive={!!activeBreakGlass?.isActive}
        bi={bi}
      />

      {error && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
        >
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <CounselingRegisterSection
        sessions={sessions}
        meta={meta}
        loading={loading}
        detailLoadingId={detailLoadingId}
        isCounselor={isCounselor}
        canBreakGlass={canBreakGlass}
        breakGlassActive={!!activeBreakGlass?.isActive}
        breakGlassStudentId={activeBreakGlass?.studentId ?? null}
        searchQuery={searchQuery}
        sessionTypeFilter={sessionTypeFilter}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setPage(1);
        }}
        onSessionTypeFilterChange={(t) => {
          setSessionTypeFilter(t);
          setPage(1);
        }}
        onPageChange={setPage}
        onOpenNotes={handleOpenSessionNotes}
        bi={bi}
      />

      {newSessionOpen && (
        <NewCounselingSessionModal
          students={students}
          submitting={submitting}
          onClose={() => setNewSessionOpen(false)}
          onCreate={handleCreateSession}
          bi={bi}
        />
      )}

      {breakGlassModalOpen && (
        <BreakGlassAuthorizationModal
          students={students}
          submitting={submitting}
          onClose={() => setBreakGlassModalOpen(false)}
          onApprove={handleInitiateBreakGlass}
          bi={bi}
        />
      )}

      {selectedSession && (
        <CounselingSessionDetailModal
          session={selectedSession}
          isCounselor={isCounselor}
          submitting={submitting}
          onClose={() => setSelectedSession(null)}
          onUpdate={handleUpdateSession}
          onDelete={handleDeleteSession}
          bi={bi}
        />
      )}
    </div>
  );
}
