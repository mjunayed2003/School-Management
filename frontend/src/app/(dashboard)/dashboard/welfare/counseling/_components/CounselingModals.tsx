'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangleIcon, LockIcon, XIcon } from '@/components/ui/icons';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  todayInDhakaIso,
  type BiHelper,
  type CounselingSessionDetail,
  type CounselingSessionType,
  type StudentOption,
} from './types';

interface NewSessionModalProps {
  students: StudentOption[];
  submitting: boolean;
  onClose: () => void;
  onCreate: (payload: {
    studentId: string;
    sessionDate: string;
    sessionType: CounselingSessionType;
    notes: string;
    actionPlan?: string;
    sharedSummary?: string;
    isSharedWithGuardian: boolean;
  }) => Promise<void>;
  bi: BiHelper;
}

export function NewCounselingSessionModal({
  students,
  submitting,
  onClose,
  onCreate,
  bi,
}: NewSessionModalProps) {
  const [studentId, setStudentId] = useState('');
  const [sessionDate, setSessionDate] = useState(() => todayInDhakaIso());
  const [sessionType, setSessionType] = useState<CounselingSessionType>('INDIVIDUAL');
  const [notes, setNotes] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [sharedSummary, setSharedSummary] = useState('');
  const [shareGuardian, setShareGuardian] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreate({
      studentId,
      sessionDate,
      sessionType,
      notes: notes.trim(),
      ...(actionPlan.trim() ? { actionPlan: actionPlan.trim() } : {}),
      ...(sharedSummary.trim() ? { sharedSummary: sharedSummary.trim() } : {}),
      isSharedWithGuardian: shareGuardian,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi('Record New Counseling Session', 'নতুন কাউন্সেলিং সেশন নথিভুক্ত করুন')}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-none p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {bi('Record New Counseling Session', 'নতুন কাউন্সেলিং সেশন নথিভুক্ত করুন')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cs-student"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <select
                id="cs-student"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --')}</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {`${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cs-date" className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Session Date *', 'সেশনের তারিখ *')}
              </label>
              <input
                id="cs-date"
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cs-type" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Session Type *', 'সেশনের ধরন *')}
            </label>
            <select
              id="cs-type"
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value as CounselingSessionType)}
              className={INPUT_CLASS}
            >
              <option value="INDIVIDUAL">{bi('Individual', 'ব্যক্তিগত (INDIVIDUAL)')}</option>
              <option value="ACADEMIC">{bi('Academic', 'একাডেমিক (ACADEMIC)')}</option>
              <option value="BEHAVIORAL">{bi('Behavioral', 'আচরণগত (BEHAVIORAL)')}</option>
              <option value="TRAUMA">{bi('Trauma Support', 'ট্রমা সহায়তা (TRAUMA)')}</option>
              <option value="CRISIS">
                {bi('Crisis Intervention', 'সংকটকালীন সহায়তা (CRISIS)')}
              </option>
              <option value="FAMILY">{bi('Family', 'পারিবারিক (FAMILY)')}</option>
              <option value="CAREER">{bi('Career Guidance', 'ক্যারিয়ার নির্দেশনা (CAREER)')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="cs-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi(
                'Confidential Session Notes (AES-256-GCM Encrypted) *',
                'গোপনীয় সেশন নোটস (AES-256-GCM এনক্রিপ্টেড) *',
              )}
            </label>
            <textarea
              id="cs-notes"
              required
              minLength={5}
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="cs-action" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Action Plan (Encrypted, Optional)', 'কার্যপরিকল্পনা (এনক্রিপ্টেড, ঐচ্ছিক)')}
            </label>
            <textarea
              id="cs-action"
              rows={2}
              maxLength={2000}
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="cs-summary" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Guardian-Safe Summary (Optional)', 'অভিভাবকের জন্য নিরাপদ সারসংক্ষেপ (ঐচ্ছিক)')}
            </label>
            <textarea
              id="cs-summary"
              rows={2}
              maxLength={1000}
              value={sharedSummary}
              onChange={(e) => setSharedSummary(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={shareGuardian}
              onChange={(e) => setShareGuardian(e.target.checked)}
              className="w-4 h-4 accent-[#2E7D32]"
            />
            <span>
              {bi(
                'Share only the safe summary with guardian (full notes remain strictly private)',
                'শুধুমাত্র নিরাপদ সারসংক্ষেপ অভিভাবকের সাথে শেয়ার করুন (পূর্ণ নোট গোপন থাকবে)',
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              <LockIcon className="w-3.5 h-3.5" />
              {submitting
                ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সেভ হচ্ছে...')
                : bi('Encrypt & Save Session', 'এনক্রিপ্ট ও সেভ করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BreakGlassModalProps {
  students: StudentOption[];
  submitting: boolean;
  onClose: () => void;
  onApprove: (studentId: string, reason: string, durationMinutes: number) => Promise<void>;
  bi: BiHelper;
}

export function BreakGlassAuthorizationModal({
  students,
  submitting,
  onClose,
  onApprove,
  bi,
}: BreakGlassModalProps) {
  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!studentId && students.length > 0) {
      setStudentId(students[0]!.id);
    }
  }, [studentId, students]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || reason.trim().length < 10) return;
    await onApprove(studentId, reason.trim(), parseInt(durationMinutes, 10) || 60);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi(
        'Emergency Break-Glass Access Authorization Form',
        'জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম',
      )}
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-none p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {bi(
              'Emergency Break-Glass Access Authorization Form',
              'জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম',
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed flex gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-700 mt-0.5" />
            <div>
              <strong>{bi('Legal & Policy Warning:', 'আইনি ও নীতিগত সতর্কতা:')}</strong>{' '}
              {bi(
                'The written justification and duration for this emergency access will be permanently stored in the security audit chain and the assigned counselor is immediately alerted.',
                'এই জরুরি এক্সেসের লিখিত কারণ ও সময়সীমা সিকিউরিটি অডিট চেইনে স্থায়ীভাবে সংরক্ষিত হবে এবং দায়িত্বপ্রাপ্ত কাউন্সেলরকে তাৎক্ষণিক অ্যালার্ট পাঠানো হবে।',
              )}
            </div>
          </div>

          <div>
            <label htmlFor="bg-student" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Target Student *', 'লক্ষ্য শিক্ষার্থী *')}
            </label>
            <select
              id="bg-student"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --')}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {`${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bg-duration"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Maximum Access Duration *', 'এক্সেসের সর্বোচ্চ সময়সীমা *')}
            </label>
            <select
              id="bg-duration"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="15">
                {bi('15 Minutes (Quick Review)', '১৫ মিনিট (দ্রুত পর্যালোচনা)')}
              </option>
              <option value="30">
                {bi('30 Minutes (Emergency Meeting)', '৩০ মিনিট (জরুরি মিটিং)')}
              </option>
              <option value="60">
                {bi('60 Minutes (Full Review)', '৬০ মিনিট (পূর্ণ পর্যালোচনা)')}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="breakglass-reason-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi(
                'Specific Reason for Emergency Break-Glass (Min 10 chars) *',
                'জরুরি ব্রেক-গ্লাস ব্যবহারের সুনির্দিষ্ট কারণ (কমপক্ষে ১০ অক্ষর) *',
              )}
            </label>
            <textarea
              id="breakglass-reason-input"
              required
              minLength={10}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={bi(
                'Immediate physical or psychological safety risk...',
                'শিক্ষার্থীর তাৎক্ষণিক নিরাপত্তা সংক্রান্ত কারণ...',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
              {bi('Cancel', 'বাতিল')}
            </button>
            <button
              type="submit"
              disabled={submitting || !studentId || reason.trim().length < 10}
              className={DANGER_BTN_CLASS}
            >
              {submitting
                ? bi('Authorizing...', 'অনুমোদন হচ্ছে...')
                : bi('Approve Break-Glass & Reveal Notes', 'ব্রেক-গ্লাস অনুমোদন ও নোট প্রকাশ করুন')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SessionDetailModalProps {
  session: CounselingSessionDetail;
  isCounselor: boolean;
  submitting: boolean;
  onClose: () => void;
  onUpdate: (
    sessionId: string,
    payload: {
      notes?: string;
      actionPlan?: string;
      sharedSummary?: string;
      isSharedWithGuardian: boolean;
    },
  ) => Promise<void>;
  onDelete: (sessionId: string, sessionNumber: string) => Promise<void>;
  bi: BiHelper;
}

export function CounselingSessionDetailModal({
  session,
  isCounselor,
  submitting,
  onClose,
  onUpdate,
  onDelete,
  bi,
}: SessionDetailModalProps) {
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(session.notes ?? '');
  const [actionPlan, setActionPlan] = useState(session.actionPlan ?? '');
  const [sharedSummary, setSharedSummary] = useState(session.sharedSummary ?? '');
  const [shareGuardian, setShareGuardian] = useState(session.isSharedWithGuardian);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdate(session.id, {
      ...(notes.trim().length >= 5 ? { notes: notes.trim() } : {}),
      actionPlan: actionPlan.trim(),
      sharedSummary: sharedSummary.trim(),
      isSharedWithGuardian: shareGuardian,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi(
        `Counseling Notes: ${session.studentName}`,
        `কাউন্সেলিং নোট: ${session.studentName}`,
      )}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-none p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {bi(
                `Counseling Notes: ${session.studentName}`,
                `কাউন্সেলিং নোট: ${session.studentName}`,
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi('Access recorded in welfare audit trail', 'ওয়েলফেয়ার অডিট লগে সংরক্ষিত হয়েছে')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
          <div>
            <p className="font-bold text-slate-900">{session.counselorName}</p>
            <p className="text-slate-500">
              {bi('Date:', 'তারিখ:')} {formatDhakaDate(session.sessionDate)} ·{' '}
              {bi('Session:', 'সেশন:')} {session.sessionNumber}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-none border border-purple-200 font-bold bg-purple-50 text-purple-800">
            {session.sessionType}
          </span>
        </div>

        {!editing ? (
          <>
            <div>
              <h4 className="text-xs font-bold text-slate-600 uppercase">
                {bi(
                  '🔒 Session Notes (AES-256-GCM Decrypted)',
                  '🔒 সেশন নোটস (AES-256-GCM Decrypted)',
                )}
              </h4>
              <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-4 border border-slate-200 leading-relaxed whitespace-pre-wrap">
                {session.notes || bi('No notes recorded.', 'কোনো নোট পাওয়া যায়নি।')}
              </p>
            </div>

            {session.actionPlan && (
              <div>
                <h4 className="text-xs font-bold text-slate-600 uppercase">
                  {bi('Action Plan & Follow-up', 'কার্যপরিকল্পনা ও ফলো-আপ')}
                </h4>
                <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-3 border border-slate-200 whitespace-pre-wrap">
                  {session.actionPlan}
                </p>
              </div>
            )}

            {session.sharedSummary && (
              <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/25 text-xs">
                <span className="font-bold text-[#2E7D32] uppercase">
                  {bi('Summary Shared with Guardian:', 'অভিভাবকের সাথে শেয়ারকৃত সারসংক্ষেপ:')}
                </span>
                <p className="mt-1 text-slate-800">{session.sharedSummary}</p>
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-slate-200">
              {isCounselor && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className={OUTLINE_BTN_CLASS}
                  >
                    {bi('Edit Session', 'সম্পাদনা করুন')}
                  </button>
                  {!confirmArchive ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmArchive(true)}
                      className={`${OUTLINE_BTN_CLASS} text-rose-700 border-rose-200 hover:bg-rose-50`}
                    >
                      {bi('Archive Session', 'আর্কাইভ করুন')}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onDelete(session.id, session.sessionNumber)}
                        className={DANGER_BTN_CLASS}
                      >
                        {bi('Confirm Archive', 'আর্কাইভ নিশ্চিত করুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmArchive(false)}
                        className={OUTLINE_BTN_CLASS}
                      >
                        {bi('Cancel', 'বাতিল')}
                      </button>
                    </>
                  )}
                </div>
              )}

              <button type="button" onClick={onClose} className={`${OUTLINE_BTN_CLASS} ml-auto`}>
                {bi('Close', 'বন্ধ করুন')}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            <div>
              <label
                htmlFor="edit-cs-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Session Notes (Encrypted, min 5 chars)', 'সেশন নোটস (এনক্রিপ্টেড)')}
              </label>
              <textarea
                id="edit-cs-notes"
                rows={4}
                required
                minLength={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="edit-cs-plan"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Action Plan', 'কার্যপরিকল্পনা')}
              </label>
              <textarea
                id="edit-cs-plan"
                rows={2}
                maxLength={2000}
                value={actionPlan}
                onChange={(e) => setActionPlan(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="edit-cs-summary"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {bi('Guardian-Safe Summary', 'অভিভাবকের জন্য সারসংক্ষেপ')}
              </label>
              <textarea
                id="edit-cs-summary"
                rows={2}
                maxLength={1000}
                value={sharedSummary}
                onChange={(e) => setSharedSummary(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shareGuardian}
                onChange={(e) => setShareGuardian(e.target.checked)}
                className="w-4 h-4 accent-[#2E7D32]"
              />
              <span>{bi('Share summary with guardian', 'অভিভাবকের সাথে সারসংক্ষেপ শেয়ার করুন')}</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setEditing(false)} className={OUTLINE_BTN_CLASS}>
                {bi('Cancel', 'বাতিল')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Changes', 'পরিবর্তন সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
