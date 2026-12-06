'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { useAuth } from '@/lib/auth/auth-context';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

type CounselingSessionType =
  'ACADEMIC' | 'BEHAVIORAL' | 'TRAUMA' | 'CRISIS' | 'INDIVIDUAL' | 'CAREER' | 'FAMILY';

interface CounselingSessionSummary {
  id: string;
  sessionNumber: string;
  studentId: string;
  studentName: string;
  counselorName: string;
  sessionDate: string;
  sessionType: string;
  sharedSummary?: string | null;
  isSharedWithGuardian: boolean;
  isSharedWithStudent: boolean;
}

interface CounselingSessionDetail extends CounselingSessionSummary {
  notes?: string | null;
  actionPlan?: string | null;
}

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

interface BreakGlassGrant {
  id: string;
  isActive: boolean;
  studentId: string;
  reason: string;
  expiresAt: number;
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

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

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
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ en: string; bn: string } | null>(null);

  // Active Break-Glass State
  const [activeBreakGlass, setActiveBreakGlass] = useState<BreakGlassGrant | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [breakGlassModalOpen, setBreakGlassModalOpen] = useState(false);
  const [breakGlassStudentId, setBreakGlassStudentId] = useState('');
  const [breakGlassReason, setBreakGlassReason] = useState('');
  const [breakGlassDuration, setBreakGlassDuration] = useState('60');

  // New Session Modal (Counselor / Super Admin only)
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [newStudentId, setNewStudentId] = useState('');
  const [newSessionDate, setNewSessionDate] = useState(new Date().toISOString().split('T')[0]!);
  const [newSessionType, setNewSessionType] = useState<CounselingSessionType>('INDIVIDUAL');
  const [newNotes, setNewNotes] = useState('');
  const [newActionPlan, setNewActionPlan] = useState('');
  const [newSharedSummary, setNewSharedSummary] = useState('');
  const [newShareGuardian, setNewShareGuardian] = useState(false);

  // Decrypted Session Detail Modal
  const [selectedSession, setSelectedSession] = useState<CounselingSessionDetail | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    try {
      const res = await apiClient.get<unknown>('/api/v1/students?limit=100');
      const list = unwrapArray<StudentOption>(res);
      setStudents(list);
      if (list.length > 0 && !breakGlassStudentId) {
        setBreakGlassStudentId(list[0]!.id);
      }
    } catch {
      // Non-fatal if role has restricted student listing
    }
  }, [breakGlassStudentId]);

  const loadSessions = useCallback(
    async (studentIdOverride?: string) => {
      if (!isCounselor && !studentIdOverride) {
        setSessions([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const query = studentIdOverride
          ? `?studentId=${encodeURIComponent(studentIdOverride)}&limit=100`
          : '?limit=100';
        const res = await apiClient.get<unknown>(`/api/v1/counseling/sessions${query}`);
        setSessions(unwrapArray<CounselingSessionSummary>(res));
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load counseling sessions'));
      } finally {
        setLoading(false);
      }
    },
    [isCounselor],
  );

  useEffect(() => {
    if (isCounselor || canBreakGlass) {
      void loadStudents();
    }
    if (isCounselor) {
      void loadSessions();
    }
  }, [isCounselor, canBreakGlass, loadStudents, loadSessions]);

  const activeBreakGlassStudentName = useMemo(() => {
    if (!activeBreakGlass) return '';
    const matchStudent = students.find((s) => s.id === activeBreakGlass.studentId);
    if (matchStudent) return matchStudent.nameBn || matchStudent.nameEn || 'Selected Student';
    const matchSession = sessions.find((s) => s.studentId === activeBreakGlass.studentId);
    return matchSession ? matchSession.studentName : bi('Selected Student', 'নির্বাচিত শিক্ষার্থী');
  }, [activeBreakGlass, students, sessions, bi]);

  // Live Countdown Timer for Active Break-Glass
  useEffect(() => {
    if (!activeBreakGlass?.isActive) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((activeBreakGlass.expiresAt - now) / 1000));
      setRemainingSeconds(diff);

      if (diff <= 0) {
        setActiveBreakGlass(null);
        setSelectedSession(null);
        setSessions([]);
        setFeedback({
          en: 'Break-glass emergency access has expired. Session notes have been hidden again.',
          bn: 'ব্রেক-গ্লাস জরুরি এক্সেসের মেয়াদ শেষ হয়েছে। সেশন নোটসমূহ পুনরায় গোপন করা হয়েছে।',
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeBreakGlass]);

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
      );
      setSelectedSession(detail);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to decrypt counseling session notes'));
    } finally {
      setDetailLoadingId(null);
    }
  };

  const handleInitiateBreakGlass = async () => {
    if (!breakGlassStudentId || breakGlassReason.trim().length < 10) return;

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const durationMinutes = parseInt(breakGlassDuration, 10) || 60;
      const res = await apiClient.post<{
        id: string;
        studentId: string;
        expiresAt: string;
        isActive: boolean;
      }>('/api/v1/counseling/break-glass', {
        studentId: breakGlassStudentId,
        reason: breakGlassReason.trim(),
        durationMinutes,
      });

      const expiresAtMs = res?.expiresAt
        ? new Date(res.expiresAt).getTime()
        : Date.now() + durationMinutes * 60 * 1000;

      setActiveBreakGlass({
        id: res.id,
        isActive: true,
        studentId: breakGlassStudentId,
        reason: breakGlassReason.trim(),
        expiresAt: expiresAtMs,
      });
      setRemainingSeconds(Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)));
      setBreakGlassModalOpen(false);
      setBreakGlassReason('');
      setFeedback({
        en: 'Emergency break-glass access activated! The assigned counselor has been notified.',
        bn: 'জরুরি ব্রেক-গ্লাস অ্যাক্সেস সক্রিয় হয়েছে! নির্ধারিত কাউন্সেলরকে নোটিফাই করা হয়েছে।',
      });

      await loadSessions(breakGlassStudentId);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to activate emergency break-glass access'));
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
      // Even if already expired server-side, clear local state immediately
    } finally {
      setActiveBreakGlass(null);
      setSelectedSession(null);
      setRemainingSeconds(0);
      if (!isCounselor) setSessions([]);
      setSubmitting(false);
      setFeedback({
        en: 'Emergency break-glass access has been revoked immediately.',
        bn: 'জরুরি ব্রেক-গ্লাস এক্সেস অবিলম্বে প্রত্যাহার (Revoke) করা হয়েছে।',
      });
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentId || newNotes.trim().length < 5) {
      setError(
        bi(
          'Please select a student and enter session notes (min 5 characters).',
          'অনুগ্রহ করে শিক্ষার্থী নির্বাচন করুন এবং সেশন নোটস (কমপক্ষে ৫ অক্ষর) লিখুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        studentId: newStudentId,
        sessionDate: newSessionDate,
        sessionType: newSessionType,
        notes: newNotes.trim(),
        isSharedWithGuardian: newShareGuardian,
        isSharedWithStudent: false,
      };
      if (newActionPlan.trim()) payload.actionPlan = newActionPlan.trim();
      if (newSharedSummary.trim()) payload.sharedSummary = newSharedSummary.trim();

      const res = await apiClient.post<{ sessionNumber?: string }>(
        '/api/v1/counseling/sessions',
        payload,
      );
      setFeedback({
        en: `Counseling session (${res?.sessionNumber ?? 'NEW'}) encrypted and saved.`,
        bn: `কাউন্সেলিং সেশন (${res?.sessionNumber ?? 'NEW'}) সফলভাবে এনক্রিপ্ট ও সংরক্ষণ করা হয়েছে।`,
      });
      setNewSessionOpen(false);
      setNewStudentId('');
      setNewNotes('');
      setNewActionPlan('');
      setNewSharedSummary('');
      setNewShareGuardian(false);
      await loadSessions();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to record counseling session'));
    } finally {
      setSubmitting(false);
    }
  };

  const canReadNotes = (session: CounselingSessionSummary) => {
    if (isCounselor) return true;
    if (activeBreakGlass?.isActive && activeBreakGlass.studentId === session.studentId) {
      return true;
    }
    return false;
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint={isCounselor ? '/api/v1/counseling/sessions' : '/api/v1/students?limit=20'}
        label="Counseling Sessions API"
      />

      {/* Audit Access Notice Banner */}
      <SensitiveAccessNotice
        moduleName={bi('Mental Health & Counseling', 'মানসিক স্বাস্থ্য ও কাউন্সেলিং (Counseling)')}
      />

      {/* Active Break-Glass Countdown Sticky Banner */}
      {activeBreakGlass?.isActive && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-2xl bg-rose-600 text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-bold text-sm sm:text-base">
                {bi('Emergency Break-Glass Mode Active:', 'জরুরি ব্রেক-গ্লাস মোড সক্রিয়:')}{' '}
                {activeBreakGlassStudentName}
              </p>
              <p className="text-xs text-rose-100">
                {bi('Time remaining:', 'সময় বাকি:')}{' '}
                <strong>{formatCountdown(remainingSeconds)}</strong> •{' '}
                {bi(
                  'Counselor notified and recorded in audit log.',
                  'কাউন্সেলরকে অবহিত করা হয়েছে ও অডিটে সংরক্ষিত।',
                )}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={submitting}
            onClick={() => void handleRevokeBreakGlass()}
            className="bg-white text-rose-700 hover:bg-rose-50 border-white text-xs font-bold"
          >
            {bi('Revoke Access', 'অ্যাক্সেস সমাপ্ত করুন (Revoke)')}
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Counseling & Psychological Support Notes',
              'কাউন্সেলিং ও মনস্তাত্ত্বিক সহায়তা নোটস (Counseling Notes)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Restricted to assigned counselors only. Reason-based written break-glass protocol for Principal & Leadership.',
              'শুধুমাত্র দায়িত্বপ্রাপ্ত কাউন্সেলরদের জন্য সংরক্ষিত। অধ্যক্ষ ও নেতৃত্বের জন্য লিখিত কারণভিত্তিক ব্রেক-গ্লাস প্রটোকল।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {isCounselor && (
            <Button variant="primary" onClick={() => setNewSessionOpen(true)}>
              {bi('+ New Counseling Session', '+ নতুন কাউন্সেলিং সেশন')}
            </Button>
          )}
          {!isCounselor && canBreakGlass && (
            <Button
              variant="danger"
              onClick={() => setBreakGlassModalOpen(true)}
              className="flex items-center gap-2 shadow-sm font-semibold"
            >
              {bi('🔓 Request Emergency Break-Glass', '🔓 জরুরি ব্রেক-গ্লাস অনুরোধ (Break-Glass)')}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {bi(feedback.en, feedback.bn)}
        </div>
      )}

      {/* Counselor View vs Non-Counselor Protection View */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {bi('Counseling Session Register', 'কাউন্সেলিং সেশন রেজিস্টার')}
            </h2>
            <p className="text-xs text-slate-500">
              {isCounselor
                ? bi(
                    'Counselor Dashboard: All notes and action plans are protected under your custody.',
                    'কাউন্সেলর ড্যাশবোর্ড: সকল নোটস ও একশন প্ল্যান আপনার দায়িত্বে সংরক্ষিত।',
                  )
                : bi(
                    'Privacy Protection Mode: Counseling notes are hidden by default from general staff and the Principal.',
                    'গোপনীয়তা সুরক্ষা মোড: কাউন্সেলিং নোটসমূহ সাধারণ স্টাফ ও অধ্যক্ষের নিকট পূর্বনির্ধারিতভাবে অপ্রকাশিত।',
                  )}
            </p>
          </div>
          {!isCounselor && !activeBreakGlass?.isActive && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
              {bi('🔒 Protected', '🔒 সুরক্ষিত')}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {bi('Loading counseling sessions...', 'কাউন্সেলিং সেশন লোড হচ্ছে...')}
            </div>
          ) : !isCounselor && !activeBreakGlass?.isActive ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                {bi('🔒 Protected Counseling Vault', '🔒 সুরক্ষিত কাউন্সেলিং ভল্ট')}
              </p>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                {canBreakGlass
                  ? bi(
                      'Session records are locked by default. Click "Request Emergency Break-Glass" and select a student with written justification to review sessions during a safety emergency.',
                      'সেশন রেকর্ডসমূহ পূর্বনির্ধারিতভাবে লক করা আছে। জরুরি নিরাপত্তা পরিস্থিতিতে "জরুরি ব্রেক-গ্লাস অনুরোধ" বাটনে ক্লিক করে লিখিত কারণ দিয়ে নির্দিষ্ট শিক্ষার্থীর সেশন পর্যালোচনা করুন।',
                    )
                  : bi(
                      'Only assigned counselors can view counseling sessions.',
                      'শুধুমাত্র দায়িত্বপ্রাপ্ত কাউন্সেলররা কাউন্সেলিং সেশন দেখতে পারবেন।',
                    )}
              </p>
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi('No counseling sessions recorded yet.', 'এখনো কোনো কাউন্সেলিং সেশন নথিভুক্ত হয়নি।')}
            </div>
          ) : (
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Session No.', 'সেশন নং')}</th>
                  <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                  <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                  <th className="py-3 px-4">{bi('Session Type', 'সেশনের ধরন')}</th>
                  <th className="py-3 px-4">{bi('Counselor', 'কাউন্সেলর')}</th>
                  <th className="py-3 px-4">{bi('Guardian Summary', 'অভিভাবক সারসংক্ষেপ')}</th>
                  <th className="py-3 px-4 text-center">{bi('Notes Access', 'নোটস অ্যাক্সেস')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {sessions.map((s) => {
                  const hasAccess = canReadNotes(s);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                        {s.sessionNumber}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono">{s.sessionDate}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{s.studentName}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-800">
                          {s.sessionType}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{s.counselorName}</td>
                      <td className="py-3 px-4 text-xs">
                        {s.isSharedWithGuardian ? (
                          <span className="text-emerald-600 font-medium">
                            {bi('Published Summary', 'প্রকাশিত সারসংক্ষেপ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {bi('Completely Private', 'সম্পূর্ণ অপ্রকাশিত')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {hasAccess ? (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={detailLoadingId === s.id}
                            onClick={() => void handleOpenSessionNotes(s.id)}
                          >
                            {detailLoadingId === s.id
                              ? bi('Decrypting...', 'ডিক্রিপ্ট হচ্ছে...')
                              : bi('Read Notes 🔓', 'নোট পড়ুন 🔓')}
                          </Button>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                            <span>{bi('🔒 Protected', '🔒 সুরক্ষিত')}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Non-Counselor Protection Callout */}
      {!isCounselor && !activeBreakGlass?.isActive && (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-4">
          <div className="text-3xl">🛡️</div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              {bi(
                'Counseling Note Privacy Protection Guarantee',
                'কাউন্সেলিং নোটের গোপনীয়তা সুরক্ষা নিশ্চয়তা',
              )}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bi(
                "To ensure maximum protection of students' mental health and personal counseling records, general staff including the school Principal cannot read notes directly. In emergency situations for student safety, the 'Break-Glass' protocol must be used with a written justification and time limit.",
                "শিক্ষার্থীদের মানসিক স্বাস্থ্য ও ব্যক্তিগত কাউন্সেলিং রেকর্ডের সর্বোচ্চ সুরক্ষা নিশ্চিত করতে বিদ্যালয়ের অধ্যক্ষসহ কোনো সাধারণ স্টাফ সরাসরি নোট পড়তে পারেন না। জরুরি পরিস্থিতিতে শিক্ষার্থী সুরক্ষার স্বার্থে লিখিত কারণ এবং সময়সীমা উল্লেখপূর্বক 'ব্রেক-গ্লাস' সুবিধা ব্যবহার করতে হবে।",
              )}
            </p>
          </div>
        </div>
      )}

      {/* New Counseling Session Modal (Counselor / Super Admin) */}
      {newSessionOpen && (
        <Modal
          isOpen={newSessionOpen}
          onClose={() => setNewSessionOpen(false)}
          title={bi('Record New Counseling Session', 'নতুন কাউন্সেলিং সেশন নথিভুক্ত করুন')}
        >
          <form onSubmit={(e) => void handleCreateSession(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
                value={newStudentId}
                onChange={(e) => setNewStudentId(e.target.value)}
                required
                options={[
                  {
                    label: bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --'),
                    value: '',
                  },
                  ...students.map((s) => ({
                    value: s.id,
                    label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
                  })),
                ]}
              />
              <Input
                label={bi('Session Date *', 'সেশনের তারিখ *')}
                type="date"
                value={newSessionDate}
                onChange={(e) => setNewSessionDate(e.target.value)}
                required
              />
            </div>

            <Select
              label={bi('Session Type *', 'সেশনের ধরন *')}
              value={newSessionType}
              onChange={(e) => setNewSessionType(e.target.value as CounselingSessionType)}
              options={[
                { label: bi('Individual', 'ব্যক্তিগত (INDIVIDUAL)'), value: 'INDIVIDUAL' },
                { label: bi('Academic', 'একাডেমিক (ACADEMIC)'), value: 'ACADEMIC' },
                { label: bi('Behavioral', 'আচরণগত (BEHAVIORAL)'), value: 'BEHAVIORAL' },
                { label: bi('Trauma Support', 'ট্রমা সহায়তা (TRAUMA)'), value: 'TRAUMA' },
                { label: bi('Crisis Intervention', 'সংকটকালীন সহায়তা (CRISIS)'), value: 'CRISIS' },
                { label: bi('Family', 'পারিবারিক (FAMILY)'), value: 'FAMILY' },
                { label: bi('Career Guidance', 'ক্যারিয়ার নির্দেশনা (CAREER)'), value: 'CAREER' },
              ]}
            />

            <Textarea
              label={bi(
                'Confidential Session Notes (AES-256-GCM Encrypted) *',
                'গোপনীয় সেশন নোটস (AES-256-GCM এনক্রিপ্টেড) *',
              )}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              rows={4}
              minLength={5}
              required
            />

            <Textarea
              label={bi('Action Plan (Encrypted, Optional)', 'কার্যপরিকল্পনা (এনক্রিপ্টেড, ঐচ্ছিক)')}
              value={newActionPlan}
              onChange={(e) => setNewActionPlan(e.target.value)}
              rows={2}
            />

            <Textarea
              label={bi(
                'Guardian-Safe Summary (Optional)',
                'অভিভাবকের জন্য নিরাপদ সারসংক্ষেপ (ঐচ্ছিক)',
              )}
              value={newSharedSummary}
              onChange={(e) => setNewSharedSummary(e.target.value)}
              rows={2}
            />

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="newShareGuardian"
                checked={newShareGuardian}
                onChange={(e) => setNewShareGuardian(e.target.checked)}
                className="w-4 h-4 rounded text-brand-primary"
              />
              <label htmlFor="newShareGuardian" className="text-xs text-slate-700">
                {bi(
                  'Share only the safe summary with guardian (full notes remain strictly private)',
                  'শুধুমাত্র নিরাপদ সারসংক্ষেপ অভিভাবকের সাথে শেয়ার করুন (পূর্ণ নোট গোপন থাকবে)',
                )}
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setNewSessionOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সেভ হচ্ছে...')
                  : bi('🔒 Encrypt & Save Session', '🔒 এনক্রিপ্ট ও সেভ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Break-Glass Authorization Modal */}
      {breakGlassModalOpen && (
        <Modal
          isOpen={breakGlassModalOpen}
          onClose={() => setBreakGlassModalOpen(false)}
          title={bi(
            '🚨 Emergency Break-Glass Access Authorization Form',
            '🚨 জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম',
          )}
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
              ⚠️ <strong>{bi('Legal & Policy Warning:', 'আইনি ও নীতিগত সতর্কতা:')}</strong>{' '}
              {bi(
                'The written justification and duration for this emergency access will be permanently stored in the security audit chain and an immediate alert will be sent to the assigned counselor.',
                'এই জরুরি এক্সেসের লিখিত কারণ ও সময়সীমা বিদ্যালয়ের সিকিউরিটি অডিট চেইনে স্থায়ীভাবে সংরক্ষিত হবে এবং দায়িত্বপ্রাপ্ত কাউন্সেলরকে তাৎক্ষণিক অ্যালার্ট পাঠানো হবে।',
              )}
            </div>

            <Select
              label={bi('Target Student *', 'লক্ষ্য শিক্ষার্থী *')}
              value={breakGlassStudentId}
              onChange={(e) => setBreakGlassStudentId(e.target.value)}
              options={[
                {
                  label: bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --'),
                  value: '',
                },
                ...students.map((s) => ({
                  label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
                  value: s.id,
                })),
              ]}
            />

            <Select
              label={bi('Maximum Access Duration *', 'এক্সেসের সর্বোচ্চ সময়সীমা *')}
              value={breakGlassDuration}
              onChange={(e) => setBreakGlassDuration(e.target.value)}
              options={[
                {
                  label: bi('15 Minutes (Quick Emergency Review)', '১৫ মিনিট (দ্রুত জরুরি পর্যালোচনা)'),
                  value: '15',
                },
                {
                  label: bi(
                    '30 Minutes (Standard Emergency Meeting)',
                    '৩০ মিনিট (সাধারণ জরুরি মিটিং)',
                  ),
                  value: '30',
                },
                {
                  label: bi('60 Minutes (Full Review)', '৬০ মিনিট (পূর্ণ পর্যালোচনা)'),
                  value: '60',
                },
              ]}
            />

            <Textarea
              label={bi(
                'Specific Reason for Emergency Break-Glass (Min 10 chars) *',
                'জরুরি ব্রেক-গ্লাস ব্যবহারের সুনির্দিষ্ট কারণ (কমপক্ষে ১০ অক্ষর) *',
              )}
              placeholder={bi(
                'e.g., Immediate physical or psychological safety risk to the student...',
                'যেমন: শিক্ষার্থীর তাৎক্ষণিক শারীরিক বা মানসিক নিরাপত্তার জরুরি ঝুঁকি...',
              )}
              value={breakGlassReason}
              onChange={(e) => setBreakGlassReason(e.target.value)}
              rows={3}
              required
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setBreakGlassModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                variant="danger"
                disabled={submitting || !breakGlassStudentId || breakGlassReason.trim().length < 10}
                onClick={() => void handleInitiateBreakGlass()}
              >
                {submitting
                  ? bi('Authorizing...', 'অনুমোদন হচ্ছে...')
                  : bi('Approve Break-Glass & Reveal Notes', 'ব্রেক-গ্লাস অনুমোদন ও নোট প্রকাশ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Counseling Session Detail Modal */}
      {selectedSession && (
        <Modal
          isOpen={!!selectedSession}
          onClose={() => setSelectedSession(null)}
          title={bi(
            `Counseling Notes: ${selectedSession.studentName}`,
            `কাউন্সেলিং নোট: ${selectedSession.studentName}`,
          )}
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs">
              <div>
                <p className="font-bold text-slate-900">{selectedSession.counselorName}</p>
                <p className="text-slate-500">
                  {bi('Date:', 'তারিখ:')} {selectedSession.sessionDate} • {bi('Session:', 'সেশন:')}{' '}
                  {selectedSession.sessionNumber}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded font-bold bg-purple-100 text-purple-800">
                {selectedSession.sessionType}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-600 uppercase">
                {bi(
                  '🔒 Session Notes (AES-256-GCM Decrypted)',
                  '🔒 সেশন নোটস (AES-256-GCM Decrypted)',
                )}
              </h4>
              <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-4 rounded-xl border border-slate-200 leading-relaxed font-sans">
                {selectedSession.notes || bi('No notes recorded.', 'কোনো নোট পাওয়া যায়নি।')}
              </p>
            </div>

            {selectedSession.actionPlan && (
              <div>
                <h4 className="text-xs font-bold text-slate-600 uppercase">
                  {bi('Action Plan & Follow-up', 'কার্যপরিকল্পনা ও ফলো-আপ (Action Plan)')}
                </h4>
                <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {selectedSession.actionPlan}
                </p>
              </div>
            )}

            {selectedSession.sharedSummary && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-bold text-emerald-900 uppercase">
                  {bi('Summary Shared with Guardian:', 'অভিভাবকের সাথে শেয়ারকৃত সারসংক্ষেপ:')}
                </span>
                <p className="mt-1 text-emerald-800">{selectedSession.sharedSummary}</p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setSelectedSession(null)}>
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
